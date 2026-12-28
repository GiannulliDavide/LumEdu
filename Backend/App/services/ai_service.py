import json
import os
import re
import time
import urllib.error
import urllib.request
from collections import Counter
from dataclasses import dataclass
from typing import Any

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

MAX_PAROLE_AI = 2000
TIMEOUT_ESTERNO_SEC = 12.0


@dataclass
class RisultatoSemplificazione:
    contenuto_semplificato: str
    parole_chiave: list[str]
    num_parole: int
    modalita_ai: str
    tempo_elaborazione_ms: int


@dataclass
class BozzaDomandaAI:
    tipo: str
    sottotipo_chiusa: str | None = None
    testo: str = ""
    opzioni: list[str] | None = None
    indice_corretto: int | None = None
    risposta_attesa: str | None = None
    valore_numerico: float | None = None
    punti_max: int = 10
    spiegazione: str | None = None
    tolleranza_ortografica: bool = True


@dataclass
class RisultatoGenerazioneQuiz:
    bozze_domande: list[BozzaDomandaAI]
    num_parole: int
    modalita_ai: str
    tempo_elaborazione_ms: int


@dataclass
class RisultatoSpiegazioneRisposta:
    spiegazione_ai: str
    modalita_ai: str
    tempo_elaborazione_ms: int


_SOSTITUZIONI_LESSICALI: tuple[tuple[str, str], ...] = (
    ("al fine di", "per"),
    ("in grado di", "capace di"),
    ("per mezzo di", "con"),
    ("all'interno di", "dentro"),
    ("all'esterno di", "fuori da"),
    ("di conseguenza", "quindi"),
    ("approssimativamente", "circa"),
    ("principalmente", "soprattutto"),
    ("successivamente", "poi"),
    ("precedentemente", "prima"),
    ("immediatamente", "subito"),
    ("frequentemente", "spesso"),
    ("generalmente", "di solito"),
    ("fondamentali", "molto importanti"),
    ("fondamentale", "molto importante"),
    ("indispensabile", "molto importante"),
    ("attualmente", "oggi"),
    ("incrementano", "aumentano"),
    ("incrementare", "aumentare"),
    ("incrementa", "aumenta"),
    ("individuano", "trovano"),
    ("individuare", "trovare"),
    ("individua", "trova"),
    ("utilizzano", "usano"),
    ("utilizzare", "usare"),
    ("utilizza", "usa"),
    ("consentono", "permettono"),
    ("consentire", "permettere"),
    ("consente", "permette"),
    ("effettuano", "fanno"),
    ("effettuare", "fare"),
    ("effettua", "fa"),
    ("comprendere", "capire"),
    ("svolgono", "fanno"),
    ("svolgere", "fare"),
    ("svolge", "fa"),
    ("pertanto", "quindi"),
    ("tuttavia", "però"),
    ("mediante", "con"),
    ("inoltre", "in più"),
    ("poiché", "perché"),
    ("giacché", "perché"),
    ("ovvero", "cioè"),
    ("ossia", "cioè"),
)

_STOPWORDS_IT: frozenset[str] = frozenset(
    {
        "della", "delle", "dello", "degli", "nella", "nelle", "nello", "negli",
        "sulla", "sulle", "sullo", "sugli", "dalla", "dalle", "dallo", "dagli",
        "alla", "alle", "allo", "agli", "come", "sono", "siamo", "siete",
        "hanno", "aveva", "essere", "stato", "stata", "stati", "state",
        "anche", "ancora", "sempre", "molto", "molta", "molti", "molte",
        "poco", "poca", "pochi", "poche", "tanto", "tanta", "tanti", "tante",
        "tutto", "tutta", "tutti", "tutte", "questo", "questa", "questi", "queste",
        "quello", "quella", "quelli", "quelle", "quale", "quali", "quanto",
        "quanta", "quanti", "quante", "quando", "dove", "perché", "perche",
        "però", "pero", "quindi", "invece", "mentre", "inoltre", "dopo",
        "prima", "senza", "verso", "sopra", "sotto", "dentro", "fuori",
        "contro", "attraverso", "durante", "tramite", "proprio", "propria",
        "propri", "proprie", "loro", "nostro", "nostra", "vostro", "vostra",
        "altri", "altre", "altro", "altra", "ogni", "solo", "sola", "soli",
        "sole", "così", "cosi", "infatti", "cioè", "cioe", "oppure", "quasi",
        "circa", "può", "possono", "deve", "devono", "fare", "fanno",
        "viene", "vengono", "parte", "parti", "modo", "volta", "volte",
        "punto", "punti", "usare", "usano", "importante", "importanti",
        "soprattutto", "spesso", "solito", "subito", "breve", "lungo",
    }
)

_DISTRATTORI_BASE: tuple[str, ...] = (
    "equilibrio",
    "struttura",
    "energia",
    "movimento",
    "processo",
    "memoria",
    "sistema",
    "metodo",
    "reazione",
    "funzione",
)

_REGEX_SPLIT_FRASI = re.compile(r"(?<=[.!?])\s+|\s*;\s*")
_REGEX_SPLIT_LUNGA = re.compile(
    r",\s+(?=(?:perché|mentre|ma|quindi|però|in più|oppure|poi|infatti)\b)",
    re.IGNORECASE,
)
_REGEX_PAROLE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]{5,}")
_REGEX_NUMERO = re.compile(r"(?<!\w)(\d+(?:[.,]\d+)?)(?!\w)")


def _adatta_maiuscola(originale: str, sostituzione: str) -> str:
    if originale and originale[0].isupper():
        return sostituzione[0].upper() + sostituzione[1:]
    return sostituzione


def _applica_sostituzioni_lessicali(testo: str) -> str:
    risultato = testo
    for origine, destino in _SOSTITUZIONI_LESSICALI:
        pattern = re.compile(rf"\b{re.escape(origine)}\b", re.IGNORECASE)
        risultato = pattern.sub(
            lambda m, d=destino: _adatta_maiuscola(m.group(0), d),
            risultato,
        )
    return risultato


def _dividi_frasi_pulite(testo: str) -> list[str]:
    frasi: list[str] = []
    for riga in testo.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        riga_pulita = riga.strip()
        if not riga_pulita:
            continue
        for pezzo in _REGEX_SPLIT_FRASI.split(riga_pulita):
            p = pezzo.strip()
            if p:
                frasi.append(p)
    return frasi


def _estrai_parole_chiave(testo: str, limite: int = 8) -> list[str]:
    parole = [
        p.lower()
        for p in _REGEX_PAROLE.findall(testo)
        if p.lower() not in _STOPWORDS_IT
    ]
    conteggio = Counter(parole)
    return [parola for parola, _ in conteggio.most_common(limite)]


def _estrai_json(testo: str) -> dict[str, Any] | None:
    pulito = re.sub(r"```(?:json)?", "", testo, flags=re.IGNORECASE).replace("```", "").strip()
    inizio = pulito.find("{")
    fine = pulito.rfind("}")
    if inizio == -1 or fine == -1 or fine <= inizio:
        return None
    try:
        dato = json.loads(pulito[inizio : fine + 1])
    except json.JSONDecodeError:
        return None
    return dato if isinstance(dato, dict) else None


def _chiama_llm_compatibile(system_prompt: str, user_prompt: str) -> str | None:
    """Supporta opzionalmente qualsiasi endpoint gratuito OpenAI-compatible (es. Ollama o API free)."""
    base_url = os.getenv("AI_BASE_URL", "").strip()
    model = os.getenv("AI_MODEL", "").strip()
    api_key = os.getenv("AI_API_KEY", "").strip()

    if not base_url or not model:
        return None

    endpoint = base_url.rstrip("/")
    if not endpoint.endswith("/chat/completions"):
        endpoint = f"{endpoint}/chat/completions"

    payload = json.dumps(
        {
            "model": model,
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
    ).encode("utf-8")

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    req = urllib.request.Request(endpoint, data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_ESTERNO_SEC) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        return content if isinstance(content, str) and content.strip() else None
    except (
        urllib.error.URLError,
        TimeoutError,
        KeyError,
        IndexError,
        ValueError,
        json.JSONDecodeError,
        OSError,
    ):
        return None


def _semplifica_locale(testo: str) -> tuple[str, list[str]]:
    righe_out: list[str] = []

    for frase in _dividi_frasi_pulite(testo):
        frase_semplice = _applica_sostituzioni_lessicali(frase)
        blocchi = (
            _REGEX_SPLIT_LUNGA.split(frase_semplice)
            if len(frase_semplice.split()) > 20
            else [frase_semplice]
        )
        for blocco in blocchi:
            pulito = re.sub(r"\s+", " ", blocco).strip(" ,;:")
            if not pulito:
                continue
            pulito = pulito[0].upper() + pulito[1:]
            if pulito[-1] not in ".!?":
                pulito += "."
            righe_out.append(pulito)

    testo_finale = "\n".join(righe_out) if righe_out else testo.strip()
    parole_chiave = _estrai_parole_chiave(testo, limite=8)
    return testo_finale, parole_chiave


def _oscura_parola(frase: str, parola: str) -> str:
    return re.sub(
        rf"\b{re.escape(parola)}\b",
        "______",
        frase,
        count=1,
        flags=re.IGNORECASE,
    )


def _genera_bozze_locale(
    titolo: str,
    contenuto: str,
    is_materia_linguistica: bool,
    num_domande: int,
) -> list[BozzaDomandaAI]:
    frasi = [f for f in _dividi_frasi_pulite(contenuto) if len(f) >= 25]
    if not frasi:
        frasi = [contenuto.strip()]

    keywords = _estrai_parole_chiave(contenuto, limite=20)
    if not keywords:
        keywords = _estrai_parole_chiave(titolo, limite=5) or ["concetto"]

    tolleranza = not is_materia_linguistica
    bozze: list[BozzaDomandaAI] = []

    # Cerca una frase con un valore numerico per offrire eventualmente una domanda numerica
    cand_numerica: tuple[str, str, float] | None = None
    for f in frasi:
        m = _REGEX_NUMERO.search(f)
        if m and m.start() > 3:
            raw_num = m.group(1)
            try:
                val = float(raw_num.replace(",", "."))
            except ValueError:
                continue
            cand_numerica = (f, raw_num, val)
            break

    usata_numerica = False

    for slot in range(num_domande):
        frase = frasi[slot % len(frasi)]
        parole_frase = [
            p.lower()
            for p in _REGEX_PAROLE.findall(frase)
            if p.lower() not in _STOPWORDS_IT
        ]
        target = parole_frase[0] if parole_frase else keywords[slot % len(keywords)]

        # Alterna tipologie per dare al docente una bozza completa (chiuse, breve, numerica, aperta)
        if num_domande >= 3 and slot == num_domande - 1:
            tipo_slot = "aperta"
        elif cand_numerica is not None and not usata_numerica and slot == 2:
            tipo_slot = "numerica"
        elif slot % 2 == 0:
            tipo_slot = "scelta_multipla"
        else:
            tipo_slot = "risposta_breve"

        if tipo_slot == "numerica" and cand_numerica is not None:
            f_num, raw_num, val_num = cand_numerica
            testo_q = re.sub(
                rf"(?<!\w){re.escape(raw_num)}(?!\w)",
                "______",
                f_num,
                count=1,
            )
            bozze.append(
                BozzaDomandaAI(
                    tipo="numerica",
                    sottotipo_chiusa=None,
                    testo=f"Inserisci il valore numerico mancante: «{testo_q}»",
                    valore_numerico=val_num,
                    risposta_attesa=raw_num,
                    punti_max=10,
                    spiegazione=f"Dal testo: {f_num}",
                    tolleranza_ortografica=False,
                )
            )
            usata_numerica = True

        elif tipo_slot == "aperta":
            bozze.append(
                BozzaDomandaAI(
                    tipo="aperta",
                    sottotipo_chiusa=None,
                    testo=(
                        f"Spiega con parole tue che cosa riguarda «{target}» "
                        f"nel tema '{titolo}'."
                    ),
                    risposta_attesa=frase,
                    punti_max=10,
                    spiegazione=f"Riferimento dal materiale: {frase}",
                    tolleranza_ortografica=tolleranza,
                )
            )

        elif tipo_slot == "risposta_breve" and _oscura_parola(frase, target) != frase:
            bozze.append(
                BozzaDomandaAI(
                    tipo="chiusa",
                    sottotipo_chiusa="risposta_breve",
                    testo=(
                        f"Completa la frase con una parola: "
                        f"«{_oscura_parola(frase, target)}»"
                    ),
                    risposta_attesa=target,
                    punti_max=10,
                    spiegazione=f"La frase corretta è: {frase}",
                    tolleranza_ortografica=tolleranza,
                )
            )

        else:
            frase_oscurata = _oscura_parola(frase, target)
            if frase_oscurata == frase:
                testo_domanda = (
                    f"Quale termine è collegato più direttamente al tema '{titolo}'?"
                )
            else:
                testo_domanda = f"Quale parola completa la frase? «{frase_oscurata}»"

            candidati_distrattori = [
                k for k in keywords if k.lower() != target.lower()
            ] + [
                d
                for d in _DISTRATTORI_BASE
                if d.lower() != target.lower()
                and d.lower() not in {k.lower() for k in keywords}
            ]
            distrattori = candidati_distrattori[:3]
            idx_corretto = slot % (len(distrattori) + 1)
            opzioni = [d.capitalize() for d in distrattori]
            opzioni.insert(idx_corretto, target.capitalize())

            bozze.append(
                BozzaDomandaAI(
                    tipo="chiusa",
                    sottotipo_chiusa="scelta_multipla",
                    testo=testo_domanda,
                    opzioni=opzioni,
                    indice_corretto=idx_corretto,
                    risposta_attesa=target,
                    punti_max=10,
                    spiegazione=f"Dal testo: {frase}",
                    tolleranza_ortografica=tolleranza,
                )
            )

    return bozze


def _valida_bozze_llm(
    grezze: Any,
    is_materia_linguistica: bool,
    num_domande: int,
) -> list[BozzaDomandaAI] | None:
    if not isinstance(grezze, list):
        return None

    risultato: list[BozzaDomandaAI] = []
    for voce in grezze:
        if not isinstance(voce, dict):
            continue
        tipo = str(voce.get("tipo", "")).strip().lower()
        testo_domanda = str(voce.get("testo", "")).strip()
        if tipo not in {"chiusa", "aperta", "numerica"} or not testo_domanda:
            continue

        spiegazione = str(voce.get("spiegazione", "")).strip() or None
        punti_raw = voce.get("punti_max", 10)
        punti_max = punti_raw if isinstance(punti_raw, int) and punti_raw >= 1 else 10
        tolleranza = False if is_materia_linguistica else bool(
            voce.get("tolleranza_ortografica", True)
        )

        if tipo == "chiusa":
            sottotipo = str(voce.get("sottotipo_chiusa", "")).strip().lower()
            opzioni_raw = voce.get("opzioni")
            if isinstance(opzioni_raw, list) and len(opzioni_raw) >= 2:
                opzioni = [str(o).strip() for o in opzioni_raw if str(o).strip()]
                idx = voce.get("indice_corretto")
                if len(opzioni) >= 2 and isinstance(idx, int) and 0 <= idx < len(opzioni):
                    risultato.append(
                        BozzaDomandaAI(
                            tipo="chiusa",
                            sottotipo_chiusa="scelta_multipla",
                            testo=testo_domanda,
                            opzioni=opzioni,
                            indice_corretto=idx,
                            risposta_attesa=opzioni[idx],
                            punti_max=punti_max,
                            spiegazione=spiegazione,
                            tolleranza_ortografica=tolleranza,
                        )
                    )
            elif sottotipo == "risposta_breve" or voce.get("risposta_attesa"):
                risp = str(voce.get("risposta_attesa", "")).strip()
                if risp:
                    risultato.append(
                        BozzaDomandaAI(
                            tipo="chiusa",
                            sottotipo_chiusa="risposta_breve",
                            testo=testo_domanda,
                            risposta_attesa=risp,
                            punti_max=punti_max,
                            spiegazione=spiegazione,
                            tolleranza_ortografica=tolleranza,
                        )
                    )

        elif tipo == "numerica":
            val_raw = voce.get("valore_numerico")
            if isinstance(val_raw, (int, float)):
                val_num = float(val_raw)
            else:
                continue
            risultato.append(
                BozzaDomandaAI(
                    tipo="numerica",
                    sottotipo_chiusa=None,
                    testo=testo_domanda,
                    valore_numerico=val_num,
                    risposta_attesa=str(val_raw),
                    punti_max=punti_max,
                    spiegazione=spiegazione,
                    tolleranza_ortografica=False,
                )
            )

        else:
            risp_rif = str(voce.get("risposta_attesa", "")).strip() or None
            risultato.append(
                BozzaDomandaAI(
                    tipo="aperta",
                    sottotipo_chiusa=None,
                    testo=testo_domanda,
                    risposta_attesa=risp_rif,
                    punti_max=punti_max,
                    spiegazione=spiegazione,
                    tolleranza_ortografica=tolleranza,
                )
            )

        if len(risultato) >= num_domande:
            break

    return risultato if risultato else None


# ---------------------------------------------------------------------------
# Funzioni pubbliche
# ---------------------------------------------------------------------------


def semplifica_testo(testo: str) -> RisultatoSemplificazione:
    t0 = time.perf_counter()
    testo_pulito = testo.strip()
    num_parole = len(testo_pulito.split())

    system_prompt = (
        "Sei un esperto di didattica inclusiva per studenti con DSA in italiano. "
        "Semplifica lessico e sintassi mantenendo intatti tutti i concetti corretti. "
        "Usa frasi brevi e chiare (una frase per riga), senza corsivo e senza markdown. "
        "Rispondi SOLO con JSON valido nel formato: "
        '{"contenuto_semplificato": "...", "parole_chiave": ["...", "..."]}'
    )
    risposta_llm = _chiama_llm_compatibile(system_prompt, testo_pulito)
    if risposta_llm:
        dati = _estrai_json(risposta_llm)
        if dati:
            sempl = str(dati.get("contenuto_semplificato", "")).strip()
            pk_raw = dati.get("parole_chiave")
            pk = (
                [str(x).strip().lower() for x in pk_raw if str(x).strip()][:8]
                if isinstance(pk_raw, list)
                else _estrai_parole_chiave(testo_pulito, limite=8)
            )
            if sempl:
                ms = int((time.perf_counter() - t0) * 1000)
                return RisultatoSemplificazione(
                    contenuto_semplificato=sempl,
                    parole_chiave=pk,
                    num_parole=num_parole,
                    modalita_ai="api_esterna",
                    tempo_elaborazione_ms=ms,
                )

    sempl_loc, pk_loc = _semplifica_locale(testo_pulito)
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoSemplificazione(
        contenuto_semplificato=sempl_loc,
        parole_chiave=pk_loc,
        num_parole=num_parole,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )


def genera_bozze_quiz(
    titolo: str,
    contenuto: str,
    is_materia_linguistica: bool,
    num_domande: int = 3,
) -> RisultatoGenerazioneQuiz:
    t0 = time.perf_counter()
    contenuto_pulito = contenuto.strip()
    num_parole = len(contenuto_pulito.split())

    system_prompt = (
        "Sei un docente esperto in didattica inclusiva DSA. "
        f"Genera esattamente {num_domande} bozze di domande chiare e brevi in italiano "
        "basate esclusivamente sul testo fornito. "
        "Rispondi SOLO con JSON valido nel formato: "
        '{"bozze_domande": [{"tipo": "chiusa"|"aperta"|"numerica", '
        '"sottotipo_chiusa": "scelta_multipla"|"risposta_breve"|null, '
        '"testo": "...", "opzioni": ["..."]|null, "indice_corretto": 0|null, '
        '"risposta_attesa": "..."|null, "valore_numerico": 1.0|null, '
        '"punti_max": 10, "spiegazione": "...", "tolleranza_ortografica": true}]}'
    )
    user_prompt = f"Titolo: {titolo}\n\nTesto:\n{contenuto_pulito}"
    risposta_llm = _chiama_llm_compatibile(system_prompt, user_prompt)
    if risposta_llm:
        dati = _estrai_json(risposta_llm)
        if dati:
            validate = _valida_bozze_llm(
                dati.get("bozze_domande"),
                is_materia_linguistica=is_materia_linguistica,
                num_domande=num_domande,
            )
            if validate:
                ms = int((time.perf_counter() - t0) * 1000)
                return RisultatoGenerazioneQuiz(
                    bozze_domande=validate,
                    num_parole=num_parole,
                    modalita_ai="api_esterna",
                    tempo_elaborazione_ms=ms,
                )

    bozze_loc = _genera_bozze_locale(
        titolo=titolo.strip(),
        contenuto=contenuto_pulito,
        is_materia_linguistica=is_materia_linguistica,
        num_domande=num_domande,
    )
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoGenerazioneQuiz(
        bozze_domande=bozze_loc,
        num_parole=num_parole,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )


def spiega_risposta_ai(
    domanda: str,
    risposta_studente: str,
    soluzione_corretta: str,
    esito: str,
    spiegazione_base: str | None = None,
    materia: str | None = None,
    is_materia_linguistica: bool = False,
) -> RisultatoSpiegazioneRisposta:
    """Genera una breve spiegazione inclusiva e non punitiva (RF-19) per lo studente."""
    t0 = time.perf_counter()
    dom_p = domanda.strip()
    risp_p = risposta_studente.strip() or "Nessuna risposta inserita"
    sol_p = soluzione_corretta.strip()
    base_p = (spiegazione_base or "").strip()
    mat_p = (materia or "questa materia").strip()

    system_prompt = (
        "Sei un tutor AI di didattica inclusiva per studenti italiani con DSA. "
        "Fornisci una spiegazione BREVE (massimo 3 frasi corte e semplici), incoraggiante, "
        "non punitiva e priva di corsivo o markdown, per aiutare lo studente a capire "
        "la risposta corretta a un quesito. Rispondi SOLO in testo semplice in italiano."
    )
    user_prompt = (
        f"Materia: {mat_p} ({'linguistica' if is_materia_linguistica else 'non linguistica'})\n"
        f"Domanda: {dom_p}\n"
        f"Risposta dello studente: {risp_p}\n"
        f"Soluzione di riferimento: {sol_p}\n"
        f"Esito: {esito}\n"
        f"Nota docente: {base_p or 'Non disponibile'}\n"
        "Spiega brevemente perché la soluzione è corretta."
    )

    risposta_llm = _chiama_llm_compatibile(system_prompt, user_prompt)
    if risposta_llm:
        testo_pulito = re.sub(r"[*_`#]+", "", risposta_llm).strip()
        if testo_pulito:
            ms = int((time.perf_counter() - t0) * 1000)
            return RisultatoSpiegazioneRisposta(
                spiegazione_ai=testo_pulito,
                modalita_ai="api_esterna",
                tempo_elaborazione_ms=ms,
            )

    # Motore locale inclusivo (fallback gratuito quando non è configurato un LLM esterno)
    parti: list[str] = []
    if esito == "esatta":
        parti.append("Ottimo lavoro! La tua risposta è corretta.")
    elif esito == "esatta_con_avviso":
        parti.append(
            f"Ottimo lavoro! Il concetto è corretto e hai ottenuto il punteggio pieno. "
            f"Ricorda solo la grafia: «{sol_p}»."
        )
    elif esito == "in_attesa_docente":
        parti.append(
            "Questa risposta sarà valutata dal docente. Intanto puoi confrontarla con la traccia di riferimento."
        )
    else:
        if risp_p.lower().startswith("nessuna"):
            parti.append(f"Nessun problema: la risposta corretta per questo quesito è «{sol_p}».")
        else:
            parti.append(
                f"Hai risposto «{risp_p}», mentre la soluzione corretta è «{sol_p}». "
                "Rivediamolo insieme con calma."
            )

    if base_p:
        sempl, _ = _semplifica_locale(base_p)
        parti.append(sempl.replace("\n", " "))
    elif sol_p and esito != "esatta_con_avviso":
        parti.append(
            f"In {mat_p}, il punto chiave da ricordare è proprio «{sol_p}»."
        )

    spiegazione_loc = " ".join(p.strip() for p in parti if p.strip())
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoSpiegazioneRisposta(
        spiegazione_ai=spiegazione_loc,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )