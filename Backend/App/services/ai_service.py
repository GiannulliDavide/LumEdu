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
    from pathlib import Path
    from dotenv import load_dotenv

    _env_backend = Path(__file__).resolve().parents[2] / ".env"
    if _env_backend.exists():
        load_dotenv(dotenv_path=_env_backend)
    else:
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


@dataclass
class RisultatoAvvisoFamiglia:
    titolo: str
    messaggio: str
    modalita_ai: str
    variante_id: int
    tempo_elaborazione_ms: int


@dataclass
class RisultatoMaterialeAI:
    titolo: str
    contenuto: str
    contenuto_semplificato: str
    parole_chiave: list[str]
    nodi_mappa: list[dict[str, str]]
    modalita_ai: str
    tempo_elaborazione_ms: int


@dataclass
class RisultatoMappaConcettualeAI:
    titolo: str
    nodi: list[dict[str, str]]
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


def _chiama_llm_compatibile(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> str | None:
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
            "temperature": temperature,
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


# ---------------------------------------------------------------------------
# Generazione variata di avvisi AI per la famiglia
# ---------------------------------------------------------------------------

def genera_avviso_famiglia_ai(
    studente_nome: str,
    materia: str,
    classe_nome: str,
    errori_consecutivi: int = 0,
    argomento_errore: str | None = None,
    xp_materia: float = 0.0,
    quiz_completati: int = 0,
    variante_seed: int = 0,
    testo_precedente: str | None = None,
) -> RisultatoAvvisoFamiglia:
    """Genera ogni volta un avviso scuola-famiglia diverso e personalizzato."""
    import random

    t0 = time.perf_counter()
    nome = studente_nome.strip() or "lo studente"
    mat = materia.strip() or "la materia"
    cls = classe_nome.strip() or "classe"
    arg = (argomento_errore or "").strip()
    rif_arg = f' su "{arg}"' if arg else ""
    xp_txt = f"{int(xp_materia) if float(xp_materia).is_integer() else round(xp_materia, 1)}"

    system_prompt = (
        "Sei un assistente didattico inclusivo che scrive comunicazioni brevi, cordiali "
        "e professionali dai docenti italiani alle famiglie di studenti con DSA. "
        "Scrivi sempre una formulazione NUOVA e diversa da eventuali messaggi precedenti. "
        "Non usare corsivo né markdown. Rispondi SOLO in JSON valido: "
        '{"titolo": "...", "messaggio": "..."}'
    )
    user_prompt = (
        f"Studente: {nome}\nClasse: {cls}\nMateria: {mat}\n"
        f"Errori consecutivi: {errori_consecutivi}\nArgomento: {arg or 'non specificato'}\n"
        f"Quiz completati: {quiz_completati}\nPunti XP nella materia: {xp_txt}\n"
        f"Numero variante richiesta: {variante_seed}\n"
        f"Testo precedente da NON ripetere: {(testo_precedente or 'nessuno')[:300]}\n"
        "Genera un nuovo oggetto e un nuovo testo diverso, empatico e concreto."
    )
    risposta_llm = _chiama_llm_compatibile(system_prompt, user_prompt, temperature=0.9)
    if risposta_llm:
        dati = _estrai_json(risposta_llm)
        if dati:
            tit_llm = str(dati.get("titolo", "")).strip()
            msg_llm = str(dati.get("messaggio", "")).strip()
            if tit_llm and msg_llm and msg_llm != (testo_precedente or "").strip():
                ms = int((time.perf_counter() - t0) * 1000)
                return RisultatoAvvisoFamiglia(
                    titolo=tit_llm,
                    messaggio=msg_llm,
                    modalita_ai="api_esterna",
                    variante_id=variante_seed,
                    tempo_elaborazione_ms=ms,
                )

    # Libreria locale ricca e variata (garantisce un testo sempre diverso a ogni clic)
    if errori_consecutivi > 0:
        varianti = [
            (
                f"Supporto mirato in {mat} per {nome}",
                f"Gentile Famiglia di {nome} (Classe {cls}), nelle ultime attività di {mat}{rif_arg} "
                f"abbiamo notato qualche incertezza ({errori_consecutivi} tentativi consecutivi da consolidare). "
                "A casa può essere molto utile rileggere insieme la scheda semplificata attivando la sintesi vocale TTS.",
            ),
            (
                f"Aggiornamento su {mat}: piccolo ripasso consigliato",
                f"Buongiorno, scriviamo alla famiglia di {nome} ({cls}) riguardo a {mat}{rif_arg}. "
                f"Lo studente ha incontrato un ostacolo ripetuto ({errori_consecutivi} errori di seguito), "
                "normale nel percorso di apprendimento: suggeriamo un ripasso breve di 10 minuti senza fretta, usando il righello di lettura.",
            ),
            (
                f"Suggerimento di ripasso guidato — {mat} ({cls})",
                f"Cari genitori di {nome}, vorremmo condividere un riscontro costruttivo sulle esercitazioni di {mat}{rif_arg}. "
                f"Dopo {errori_consecutivi} passaggi errati consecutivi, proponiamo di rivedere le spiegazioni passo dopo passo "
                "e di ripetere il quiz in modalità serena tramite la piattaforma.",
            ),
            (
                f"Attenzione positiva su {mat}: consolidiamo insieme",
                f"Gentile Famiglia, per accompagnare al meglio {nome} ({cls}) in {mat}{rif_arg}, segnaliamo "
                f"{errori_consecutivi} tentativi consecutivi sotto soglia sullo stesso quesito. "
                "Consigliamo di partire dalle parole chiave della lezione e provare la dettatura vocale o i supporti visivi.",
            ),
            (
                f"Promemoria collaborativo per {mat} ({nome})",
                f"Salve alla famiglia di {nome} (Classe {cls}): stiamo lavorando con cura su {mat}{rif_arg}. "
                f"In seguito a {errori_consecutivi} errori consecutivi sullo stesso esercizio, vi invitiamo a fare "
                "un rapido ripasso condiviso delle schede inclusive prima della prossima attività in aula.",
            ),
            (
                f"Percorso personalizzato di {mat} — {nome}",
                f"Gentili familiari di {nome}, vi aggiorniamo sul percorso in {mat}{rif_arg} ({cls}). "
                f"L'esercizio ha richiesto {errori_consecutivi} tentativi non ancora superati: "
                "dividere il ripasso in due brevi momenti da 5 minuti aiuterà a consolidare il concetto senza affaticare lo studente.",
            ),
        ]
    elif quiz_completati > 0:
        varianti = [
            (
                f"Ottima partecipazione in {mat} ({nome})",
                f"Gentile Famiglia di {nome} (Classe {cls}), desideriamo condividere un feedback positivo sul lavoro in {mat}: "
                f"sono già stati completati {quiz_completati} quiz con {xp_txt} punti complessivi. "
                "Complimenti per l'impegno costante!",
            ),
            (
                f"Progressi concreti in {mat} — Classe {cls}",
                f"Buongiorno! Vi comunichiamo con piacere i buoni risultati di {nome} nelle attività di {mat}: "
                f"{quiz_completati} prove svolte e {xp_txt} punti acquisiti. Continuate così, il percorso procede nel modo giusto.",
            ),
            (
                f"Feedback positivo dal docente di {mat}",
                f"Cari genitori di {nome} ({cls}), in {mat} si evidenzia una crescita incoraggiante: "
                f"lo studente ha affrontato {quiz_completati} quiz raggiungendo {xp_txt} punti nel proprio percorso individuale. "
                "Un breve ripasso periodico manterrà ben saldi gli argomenti appresi.",
            ),
            (
                f"Un bel traguardo raggiunto in {mat}!",
                f"Salve alla famiglia di {nome}! Volevamo sottolineare la costanza mostrata in {mat} (Classe {cls}), "
                f"dove ha totalizzato {xp_txt} punti in {quiz_completati} quiz. "
                "Vi invitiamo a valorizzare insieme questo risultato positivo.",
            ),
            (
                f"Aggiornamento incoraggiante — {mat} ({nome})",
                f"Gentile Famiglia, il percorso di {nome} in {mat} sta dando ottimi frutti: "
                f"{quiz_completati} attività completate e {xp_txt} punti maturati nella classe {cls}. "
                "Restiamo a disposizione per qualsiasi confronto.",
            ),
            (
                f"Complimenti per l'impegno in {mat}",
                f"Buongiorno alla famiglia di {nome} ({cls}). Segnaliamo con soddisfazione la continuità nello studio di {mat} "
                f"({quiz_completati} quiz completati, {xp_txt} punti). "
                "L'uso regolare degli strumenti di accessibilità sta supportando molto bene la comprensione.",
            ),
        ]
    else:
        varianti = [
            (
                f"Nuove attività disponibili in {mat} — {cls}",
                f"Gentile Famiglia di {nome} (Classe {cls}), informiamo che nella sezione Materiale e Quiz di {mat} "
                "sono stati pubblicati nuovi contenuti inclusivi da esplorare insieme con calma durante la settimana.",
            ),
            (
                f"Promemoria studio settimanale: {mat}",
                f"Buongiorno, ricordiamo alla famiglia di {nome} ({cls}) di dare uno sguardo alle schede semplificate "
                f"e alle prime esercitazioni di {mat} disponibili su LumEdu. La sintesi vocale può facilitare il primo approccio.",
            ),
            (
                f"Avvio percorso guidato in {mat} ({nome})",
                f"Cari genitori di {nome}, nella classe {cls} sono pronte le risorse didattiche di {mat}. "
                "Invitiamo lo studente a iniziare dal primo quiz di allenamento per familiarizzare con i supporti compensativi.",
            ),
            (
                f"Materiali pronti in piattaforma — {mat}",
                f"Salve alla famiglia di {nome} ({cls}): vi segnaliamo che le nuove lezioni di {mat} sono accessibili in formato ad alta leggibilità. "
                "Bastano pochi minuti per avviare il percorso e monitorare insieme i progressi.",
            ),
            (
                f"Invito al ripasso introduttivo di {mat}",
                f"Gentile Famiglia, per aiutare {nome} a partire al meglio in {mat} (Classe {cls}), "
                "consigliamo di consultare le schede riassuntive caricate in piattaforma e verificare le preferenze visive più comode.",
            ),
            (
                f"Aggiornamento materiali di {mat} per {nome}",
                f"Buongiorno alla famiglia di {nome}: in {mat} ({cls}) è ora disponibile una nuova serie di attività guidate pensate per studenti con DSA. "
                "Siamo a disposizione per eventuali chiarimenti o suggerimenti personalizzati.",
            ),
        ]

    idx_scelto = abs(variante_seed) % len(varianti)
    if testo_precedente and varianti[idx_scelto][1].strip() == testo_precedente.strip():
        idx_scelto = (idx_scelto + 1) % len(varianti)
    # Se il chiamante passa seed casuale/uguale, garantisce comunque varietà con un piccolo offset
    if variante_seed == 0 and not testo_precedente:
        idx_scelto = random.randrange(len(varianti))

    titolo_out, msg_out = varianti[idx_scelto]
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoAvvisoFamiglia(
        titolo=titolo_out,
        messaggio=msg_out,
        modalita_ai="locale_gratuita",
        variante_id=idx_scelto,
        tempo_elaborazione_ms=ms,
    )


# ---------------------------------------------------------------------------
# Motore di conoscenza per generazione quiz su misura per argomento
# ---------------------------------------------------------------------------

_KNOWLEDGE_BASE_QUIZ: tuple[tuple[tuple[str, ...], str, list[dict[str, Any]]], ...] = (
    (
        ("fotosintesi", "clorofilliana", "clorofilla"),
        "Fotosintesi clorofilliana",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "In quale organulo della cellula vegetale avviene la fotosintesi clorofilliana?", "opzioni": ["Cloroplasto", "Mitocondrio", "Ribosoma", "Nucleo"], "indice_corretto": 0, "spiegazione": "I cloroplasti contengono la clorofilla che cattura la luce solare."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale gas viene assorbito dalle foglie durante la fotosintesi?", "opzioni": ["Anidride carbonica (CO2)", "Azoto (N2)", "Ossigeno (O2)", "Idrogeno (H2)"], "indice_corretto": 0, "spiegazione": "Le piante assorbono anidride carbonica dagli stomi e rilasciano ossigeno."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale sostanza organica producono le piante come nutrimento con la fotosintesi?", "opzioni": ["Glucosio", "Cloruro di sodio", "Ferro", "Metano"], "indice_corretto": 0, "spiegazione": "Dalla reazione tra acqua, CO2 e luce solare le piante producono glucosio e ossigeno."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale fonte di energia rende possibile la fotosintesi?", "opzioni": ["La luce solare", "La gravità", "Il vento", "Il suono"], "indice_corretto": 0, "spiegazione": "Senza luce solare la clorofilla non può innescare le reazioni della fase luminosa."},
            {"tipo": "aperta", "testo": "Spiega con parole tue perché la fotosintesi è fondamentale per gli esseri viventi.", "risposta_attesa": "Produce ossigeno e zuccheri necessari alla vita", "spiegazione": "La fotosintesi libera l'ossigeno che respiriamo ed è alla base delle catene alimentari."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Attraverso quali piccole aperture delle foglie passano i gas?", "opzioni": ["Stomi", "Radici", "Semi", "Petali"], "indice_corretto": 0, "spiegazione": "Gli stomi sono pori microscopici sulla pagina inferiore della foglia."},
        ],
    ),
    (
        ("vulcan", "placche", "tettonic", "magma", "lava", "terremot"),
        "Vulcani e placche tettoniche",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è la differenza tra magma e lava?", "opzioni": ["Il magma è sotto terra, la lava è uscita in superficie", "Il magma è freddo, la lava è solida", "La lava si trova solo in mare", "Sono due metalli diversi"], "indice_corretto": 0, "spiegazione": "Quando il magma fuoriesce dal cratere e perde parte dei gas prende il nome di lava."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si chiama la parte superiore del vulcano da cui escono lava e gas?", "opzioni": ["Cratere", "Faglia", "Epidermide", "Alveolo"], "indice_corretto": 0, "spiegazione": "Il cratere è l'apertura sommitale collegata alla camera magmatica tramite il camino vulcanico."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Su quale strato della Terra si muovono le placche tettoniche?", "opzioni": ["Astenosfera", "Atmosfera", "Idrosfera", "Biosfera"], "indice_corretto": 0, "spiegazione": "Le placche litosferiche galleggiano lentamente sull'astenosfera più calda e duttile."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Cosa avviene spesso lungo i margini tra due placche tettoniche?", "opzioni": ["Terremoti ed eruzioni vulcaniche", "Solo nevicate intense", "Assenza di movimenti", "Formazione di nuvole"], "indice_corretto": 0, "spiegazione": "L'attrito e lo scontro tra placche generano sismi e fenomeni vulcanici."},
            {"tipo": "aperta", "testo": "Descrivi la differenza tra un'eruzione effusiva e una esplosiva.", "risposta_attesa": "Effusiva con lava fluida, esplosiva con lava viscosa e gas", "spiegazione": "La lava fluida scorre velocemente (effusiva), mentre la lava viscosa intrappola i gas causando esplosioni."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale celebre vulcano attivo si trova in Sicilia?", "opzioni": ["Etna", "Cervino", "Gran Sasso", "Monte Bianco"], "indice_corretto": 0, "spiegazione": "L'Etna è il più grande vulcano attivo d'Europa e si trova in Sicilia."},
        ],
    ),
    (
        ("equazion", "primo grado", "incognita"),
        "Equazioni di primo grado",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è la soluzione dell'equazione 2x + 4 = 10?", "opzioni": ["x = 3", "x = 7", "x = 2", "x = 6"], "indice_corretto": 0, "spiegazione": "Sottrai 4 da entrambi i lati (2x = 6) e poi dividi per 2: x = 3."},
            {"tipo": "numerica", "testo": "Risolvi l'equazione 5x - 10 = 15. Inserisci il valore di x.", "valore_numerico": 5, "risposta_attesa": "5", "spiegazione": "Aggiungi 10 a entrambi i membri (5x = 25) e dividi per 5: x = 5."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Cosa permette di fare il primo principio di equivalenza?", "opzioni": ["Aggiungere o sottrarre lo stesso numero a entrambi i membri", "Cancellare la x a piacere", "Moltiplicare solo il primo membro", "Cambiare i risultati"], "indice_corretto": 0, "spiegazione": "Sommando o sottraendo la stessa quantità a sinistra e destra la soluzione non cambia."},
            {"tipo": "numerica", "testo": "Trova la soluzione di 3x = 18.", "valore_numerico": 6, "risposta_attesa": "6", "spiegazione": "Dividendo entrambi i membri per 3 si ottiene x = 6."},
            {"tipo": "aperta", "testo": "Spiega con parole tue i passaggi per risolvere 4x - 8 = 0.", "risposta_attesa": "Spostare 8 a destra e dividere per 4, ottenendo x = 2", "spiegazione": "Prima 4x = 8, poi x = 8/4 = 2."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale tra queste è un'equazione di primo grado?", "opzioni": ["7x - 3 = 11", "x² + 1 = 5", "x³ = 8", "3 + 5 = 8"], "indice_corretto": 0, "spiegazione": "Un'equazione è di primo grado quando l'incognita x ha esponente 1."},
        ],
    ),
    (
        ("frazion", "numeratore", "denominatore", "proporzion"),
        "Frazioni e proporzioni",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si chiama il numero scritto in alto in una frazione?", "opzioni": ["Numeratore", "Denominatore", "Quoziente", "Prodotto"], "indice_corretto": 0, "spiegazione": "Il numeratore indica quante parti uguali consideriamo."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale frazione è equivalente a 1/2?", "opzioni": ["2/4", "1/3", "3/4", "2/5"], "indice_corretto": 0, "spiegazione": "Moltiplicando numeratore e denominatore per 2 si ottiene 2/4."},
            {"tipo": "numerica", "testo": "Calcola il valore di x nella proporzione 2 : 5 = 4 : x.", "valore_numerico": 10, "risposta_attesa": "10", "spiegazione": "Prodotto dei medi diviso l'estremo noto: (5 × 4) / 2 = 10."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quanto fa 1/3 + 1/6?", "opzioni": ["1/2", "2/9", "1/9", "2/3"], "indice_corretto": 0, "spiegazione": "Con denominatore comune 6: 2/6 + 1/6 = 3/6 = 1/2."},
            {"tipo": "aperta", "testo": "Spiega cosa indica il denominatore di una frazione usando l'esempio di una pizza.", "risposta_attesa": "Indica in quante fette uguali è divisa la pizza", "spiegazione": "Il denominatore rappresenta il numero totale di parti uguali in cui è diviso l'intero."},
            {"tipo": "numerica", "testo": "Calcola 3/4 di 20.", "valore_numerico": 15, "risposta_attesa": "15", "spiegazione": "Dividi 20 per 4 (= 5) e moltiplica per 3 (= 15)."},
        ],
    ),
    (
        ("cellul", "dna", "mitocondr", "procariot", "eucariot"),
        "La cellula e il DNA",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale struttura della cellula eucariote contiene il DNA?", "opzioni": ["Nucleo", "Membrana plasmatica", "Parete cellulare", "Vacuolo"], "indice_corretto": 0, "spiegazione": "Il nucleo custodisce il materiale genetico (DNA) negli eucarioti."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quali organuli producono energia (ATP) nella cellula?", "opzioni": ["Mitocondri", "Lisosomi", "Cloroplasti", "Ribosomi"], "indice_corretto": 0, "spiegazione": "I mitocondri sono la centrale energetica grazie alla respirazione cellulare."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale elemento è presente nelle cellule vegetali ma NON in quelle animali?", "opzioni": ["Parete cellulare e cloroplasti", "Nucleo", "Membrana plasmatica", "Citoplasma"], "indice_corretto": 0, "spiegazione": "La parete cellulare dà rigidità alla pianta e i cloroplasti svolgono la fotosintesi."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è la principale differenza tra cellula procariote ed eucariote?", "opzioni": ["La procariote non ha un nucleo delimitato da membrana", "La procariote è sempre più grande", "L'eucariote non ha citoplasma", "Non esiste alcuna differenza"], "indice_corretto": 0, "spiegazione": "Nei procarioti (come i batteri) il DNA è libero nel citoplasma."},
            {"tipo": "aperta", "testo": "Quale funzione svolge la membrana plasmatica per la cellula?", "risposta_attesa": "Protegge la cellula e regola gli scambi con l'esterno", "spiegazione": "La membrana è selettivamente permeabile: decide cosa può entrare e uscire."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale forma ha la molecola del DNA?", "opzioni": ["Doppia elica", "Cubo", "Sfera", "Triangolo"], "indice_corretto": 0, "spiegazione": "Watson e Crick descrissero il DNA come una doppia elica avvolta a spirale."},
        ],
    ),
    (
        ("roma", "impero romano", "cesare", "repubblica romana", "gladiat"),
        "Antica Roma",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Secondo la tradizione, in quale anno fu fondata Roma?", "opzioni": ["753 a.C.", "476 d.C.", "1492 d.C.", "509 a.C."], "indice_corretto": 0, "spiegazione": "La fondazione leggendaria di Roma da parte di Romolo è datata 753 a.C."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Chi fu il primo imperatore romano?", "opzioni": ["Augusto", "Giulio Cesare", "Nerone", "Costantino"], "indice_corretto": 0, "spiegazione": "Ottaviano ricevette il titolo di Augusto nel 27 a.C., dando inizio all'Impero."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual era il principale organo politico durante la Repubblica romana?", "opzioni": ["Il Senato", "Il Parlamento moderno", "Il Consiglio feudale", "L'ONU"], "indice_corretto": 0, "spiegazione": "Il Senato guidava la politica estera e le decisioni fondamentali della Repubblica."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "In quale anno si colloca la caduta dell'Impero Romano d'Occidente?", "opzioni": ["476 d.C.", "753 a.C.", "1000 d.C.", "1453 d.C."], "indice_corretto": 0, "spiegazione": "Nel 476 d.C. Romolo Augustolo fu deposto da Odoacre, segnando l'inizio del Medioevo."},
            {"tipo": "aperta", "testo": "Spiega l'importanza delle strade e degli acquedotti nell'Impero Romano.", "risposta_attesa": "Collegavano le province e portavano acqua pulita nelle città", "spiegazione": "Le infrastrutture romane favorirono commerci, difesa militare e sviluppo urbano."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si chiamava la lingua parlata dagli antichi Romani?", "opzioni": ["Latino", "Greco moderno", "Inglese", "Arabo"], "indice_corretto": 0, "spiegazione": "Dal latino derivano le lingue romanze come l'italiano, il francese e lo spagnolo."},
        ],
    ),
    (
        ("rivoluzione francese", "bastiglia", "luigi xvi", "ghigliottina", "napoleon"),
        "Rivoluzione francese",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "In quale anno iniziò la Rivoluzione francese con la presa della Bastiglia?", "opzioni": ["1789", "1492", "1861", "1914"], "indice_corretto": 0, "spiegazione": "Il 14 luglio 1789 il popolo parigino assaltò la Bastiglia, simbolo dell'assolutismo."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale dei tre stati raggruppava la maggioranza della popolazione e pagava le tasse?", "opzioni": ["Terzo Stato", "Primo Stato (Clero)", "Secondo Stato (Nobiltà)", "La corte reale"], "indice_corretto": 0, "spiegazione": "Il Terzo Stato rappresentava circa il 98% della popolazione francese."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quali sono i tre principi celebri della Rivoluzione francese?", "opzioni": ["Libertà, Uguaglianza, Fratellanza", "Forza, Ordine, Silenzio", "Guerra, Commercio, Tasse", "Terra, Aria, Acqua"], "indice_corretto": 0, "spiegazione": "Il motto rivoluzionario è 'Liberté, Égalité, Fraternité'."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale documento fondamentale fu approvato nel 1789?", "opzioni": ["Dichiarazione dei diritti dell'uomo e del cittadino", "Trattato di Versailles", "Statuto Albertino", "Costituzione Europea"], "indice_corretto": 0, "spiegazione": "La Dichiarazione sanciva la fine dei privilegi feudali e l'uguaglianza davanti alla legge."},
            {"tipo": "aperta", "testo": "Indica due cause principali che portarono allo scoppio della Rivoluzione francese.", "risposta_attesa": "Crisi economica, carestie e ingiustizie fiscali verso il Terzo Stato", "spiegazione": "Le spese della corte e delle guerre aggravarono la povertà del Terzo Stato."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Chi era il re di Francia all'inizio della Rivoluzione?", "opzioni": ["Luigi XVI", "Carlo Magno", "Filippo II", "Enrico VIII"], "indice_corretto": 0, "spiegazione": "Luigi XVI regnava sulla Francia insieme a Maria Antonietta."},
        ],
    ),
    (
        ("sistema solare", "pianet", "sole", "orbita", "terra", "marte", "giove"),
        "Il Sistema Solare",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è il pianeta più grande del Sistema Solare?", "opzioni": ["Giove", "Marte", "Venere", "Mercurio"], "indice_corretto": 0, "spiegazione": "Giove è un gigante gassoso con diametro oltre 11 volte quello della Terra."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è il pianeta più vicino al Sole?", "opzioni": ["Mercurio", "Terra", "Saturno", "Nettuno"], "indice_corretto": 0, "spiegazione": "Mercurio percorre l'orbita più interna attorno al Sole."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale pianeta è famoso per il suo sistema di anelli visibili?", "opzioni": ["Saturno", "Marte", "Mercurio", "Venere"], "indice_corretto": 0, "spiegazione": "Gli anelli di Saturno sono formati principalmente da ghiaccio e polveri."},
            {"tipo": "numerica", "testo": "Quanti sono i pianeti del Sistema Solare riconosciuti oggi?", "valore_numerico": 8, "risposta_attesa": "8", "spiegazione": "I pianeti sono 8: Mercurio, Venere, Terra, Marte, Giove, Saturno, Urano e Nettuno."},
            {"tipo": "aperta", "testo": "Spiega la differenza tra moto di rotazione e moto di rivoluzione della Terra.", "risposta_attesa": "Rotazione su sé stessa (giorno/notte), rivoluzione attorno al Sole (stagioni)", "spiegazione": "La rotazione dura circa 24 ore, la rivoluzione circa 365 giorni."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si chiama il pianeta rosso?", "opzioni": ["Marte", "Venere", "Urano", "Terra"], "indice_corretto": 0, "spiegazione": "Marte appare rossastro per gli ossidi di ferro presenti sul suo suolo."},
        ],
    ),
    (
        ("analisi grammaticale", "aggettiv", "verbo", "sostantiv", "avverbi", "congiunzion"),
        "Analisi grammaticale",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Nella frase 'La penna blu è sul tavolo', cos'è la parola 'blu'?", "opzioni": ["Aggettivo qualificativo", "Verbo", "Avverbio", "Articolo"], "indice_corretto": 0, "spiegazione": "'Blu' esprime una qualità del nome 'penna'."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale tra queste è una congiunzione avversativa?", "opzioni": ["Ma", "E", "Oppure", "Quindi"], "indice_corretto": 0, "spiegazione": "'Ma' e 'però' esprimono contrasto tra due idee."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale parte del discorso è la parola 'velocemente'?", "opzioni": ["Avverbio di modo", "Nome proprio", "Pronome", "Preposizione"], "indice_corretto": 0, "spiegazione": "Gli avverbi in -mente indicano quasi sempre il modo in cui avviene un'azione."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Qual è il modo del verbo 'mangiare'?", "opzioni": ["Infinito", "Indicativo", "Congiuntivo", "Imperativo"], "indice_corretto": 0, "spiegazione": "Le forme in -are, -ere, -ire sono al modo infinito."},
            {"tipo": "aperta", "testo": "Scrivi una breve frase che contenga un aggettivo qualificativo e un verbo al passato.", "risposta_attesa": "Esempio: Il cane allegro ha corso nel parco.", "spiegazione": "Individua prima la qualità del nome e poi l'azione già conclusa."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale tra questi è un articolo indeterminativo?", "opzioni": ["Una", "Il", "Lo", "Gli"], "indice_corretto": 0, "spiegazione": "Gli articoli indeterminativi sono un, uno, una, un'."},
        ],
    ),
    (
        ("dante", "divina commedia", "inferno", "purgatorio", "paradiso", "virgilio"),
        "La Divina Commedia di Dante",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Chi guida Dante durante il viaggio nell'Inferno e nel Purgatorio?", "opzioni": ["Virgilio", "Omero", "Boccaccio", "Petrarca"], "indice_corretto": 0, "spiegazione": "Il poeta latino Virgilio rappresenta la ragione umana."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quante sono le cantiche della Divina Commedia?", "opzioni": ["3 (Inferno, Purgatorio, Paradiso)", "2", "4", "10"], "indice_corretto": 0, "spiegazione": "Il numero 3 ricorre in tutta l'opera come simbolo della Trinità."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Chi accompagna Dante nel Paradiso?", "opzioni": ["Beatrice", "Laura", "Lucia", "Caronte"], "indice_corretto": 0, "spiegazione": "Beatrice guida Dante verso Dio rappresentando la teologia e la grazia."},
            {"tipo": "numerica", "testo": "Quanti sono in totale i canti della Divina Commedia?", "valore_numerico": 100, "risposta_attesa": "100", "spiegazione": "34 nell'Inferno, 33 nel Purgatorio e 33 nel Paradiso = 100 canti."},
            {"tipo": "aperta", "testo": "Spiega brevemente che cosa si intende per legge del contrappasso nell'Inferno.", "risposta_attesa": "La pena corrisponde al peccato per analogia o per contrasto", "spiegazione": "Ogni peccatore subisce una punizione legata alla colpa commessa in vita."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come inizia il primo canto dell'Inferno?", "opzioni": ["Nel mezzo del cammin di nostra vita", "Sempre caro mi fu quest'ermo colle", "Quel ramo del lago di Como", "Tanto gentile e tanto onesta pare"], "indice_corretto": 0, "spiegazione": "Dante ha 35 anni, a metà della vita umana stimata allora in 70 anni."},
        ],
    ),
    (
        ("past simple", "present perfect", "english", "inglese", "verbi ingles"),
        "Past Simple e Present Perfect",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Choose the correct form: 'I ___ to London last summer.'", "opzioni": ["went", "have gone", "go", "going"], "indice_corretto": 0, "spiegazione": "'Last summer' indica un tempo concluso nel passato: si usa il Past Simple."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Choose the correct form: 'She ___ her homework yet.'", "opzioni": ["hasn't finished", "didn't finish", "finishes", "finish"], "indice_corretto": 0, "spiegazione": "Con 'yet' nelle frasi negative si usa il Present Perfect."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale espressione si usa tipicamente con il Past Simple?", "opzioni": ["Yesterday", "Since 2020", "Already", "Just"], "indice_corretto": 0, "spiegazione": "'Yesterday' colloca l'azione in un momento preciso e concluso."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si forma il Present Perfect?", "opzioni": ["have/has + participio passato", "did + forma base", "am/is/are + -ing", "will + forma base"], "indice_corretto": 0, "spiegazione": "Si usa l'ausiliare have/has seguito dal participio passato del verbo."},
            {"tipo": "aperta", "testo": "Scrivi una frase in inglese usando 'yesterday' con il Past Simple.", "risposta_attesa": "Esempio: I watched a film yesterday.", "spiegazione": "Ricorda di coniugare il verbo al passato (regolare -ed o forma irregolare)."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Which sentence is correct?", "opzioni": ["Have you ever visited Rome?", "Did you ever visited Rome?", "Have you yesterday visited Rome?", "Did you ever visit Rome last?"], "indice_corretto": 0, "spiegazione": "Con 'ever' per chiedere esperienze di vita si usa il Present Perfect."},
        ],
    ),
    (
        ("algoritm", "database", "sql", "informatic", "python", "rete", "reti", "computer"),
        "Fondamenti di Informatica",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Che cos'è un algoritmo?", "opzioni": ["Una sequenza finita e ordinata di passi per risolvere un problema", "Un cavo di rete", "Un tipo di schermo", "Una password segreta"], "indice_corretto": 0, "spiegazione": "Un algoritmo deve essere chiaro, finito ed eseguibile in ordine preciso."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale comando SQL si usa per leggere dati da una tabella?", "opzioni": ["SELECT", "DELETE", "DROP", "ALTER"], "indice_corretto": 0, "spiegazione": "SELECT estrae le righe richieste da una o più tabelle del database."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale unità misura la quantità di informazione digitale di base (0 o 1)?", "opzioni": ["Bit", "Metro", "Volt", "Watt"], "indice_corretto": 0, "spiegazione": "Un bit può assumere solo due valori: 0 oppure 1."},
            {"tipo": "numerica", "testo": "Quanti bit formano 1 byte?", "valore_numerico": 8, "risposta_attesa": "8", "spiegazione": "Per convenzione 1 byte è composto da 8 bit."},
            {"tipo": "aperta", "testo": "Spiega la differenza tra hardware e software con un esempio.", "risposta_attesa": "Hardware sono le parti fisiche (tastiera), software sono i programmi (browser)", "spiegazione": "L'hardware si può toccare, il software è costituito da istruzioni e app."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale clausola SQL filtra le righe in base a una condizione?", "opzioni": ["WHERE", "ORDER BY", "FROM", "VALUES"], "indice_corretto": 0, "spiegazione": "WHERE seleziona solo i record che soddisfano una determinata condizione."},
        ],
    ),
    (
        ("guerra mondiale", "prima guerra", "seconda guerra", "novecento", "resistenza"),
        "Le Guerre Mondiali",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "In quale anno scoppiò la Prima guerra mondiale?", "opzioni": ["1914", "1939", "1945", "1861"], "indice_corretto": 0, "spiegazione": "Il conflitto iniziò nell'estate del 1914 dopo l'attentato di Sarajevo."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "In quale anno l'Italia entrò nella Prima guerra mondiale?", "opzioni": ["1915", "1914", "1918", "1940"], "indice_corretto": 0, "spiegazione": "L'Italia entrò in guerra il 24 maggio 1915 al fianco dell'Intesa."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quando terminò la Seconda guerra mondiale in Europa?", "opzioni": ["1945", "1918", "1939", "1955"], "indice_corretto": 0, "spiegazione": "Il conflitto si concluse nel 1945 con la liberazione e la sconfitta delle potenze dell'Asse."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come venivano chiamate le lunghe fosse scavate sul fronte durante la Prima guerra mondiale?", "opzioni": ["Trincee", "Bastioni", "Acquedotti", "Tunnel autostradali"], "indice_corretto": 0, "spiegazione": "La Prima guerra mondiale fu soprattutto una logorante guerra di trincea."},
            {"tipo": "aperta", "testo": "Spiega brevemente perché le alleanze tra Stati resero globale il conflitto del 1914.", "risposta_attesa": "Le alleanze trascinarono molti Paesi in guerra a catena", "spiegazione": "Una crisi locale si trasformò in conflitto mondiale per gli accordi difensivi reciproci."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale organizzazione internazionale nacque nel 1945 per tutelare la pace?", "opzioni": ["ONU (Nazioni Unite)", "Triplice Alleanza", "Impero Austro-Ungarico", "Stati Generali"], "indice_corretto": 0, "spiegazione": "L'ONU fu fondata nel 1945 per promuovere pace e cooperazione."},
        ],
    ),
    (
        ("acqua", "ciclo dell", "evaporazion", "condensazion", "precipitazion"),
        "Il ciclo dell'acqua",
        [
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Come si chiama il passaggio dell'acqua da liquida a vapore grazie al calore del Sole?", "opzioni": ["Evaporazione", "Condensazione", "Solidificazione", "Erosione"], "indice_corretto": 0, "spiegazione": "Il calore solare riscalda mari e fiumi facendo evaporare l'acqua."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Cosa forma le nuvole quando il vapore si raffredda in alto?", "opzioni": ["Condensazione", "Evaporazione", "Fusione", "Sublimazione"], "indice_corretto": 0, "spiegazione": "Il vapore si trasforma in minuscole goccioline formando le nubi."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Pioggia, neve e grandine sono esempi di:", "opzioni": ["Precipitazioni", "Falde acquifere", "Ondata di calore", "Maree"], "indice_corretto": 0, "spiegazione": "Quando le gocce diventano troppo pesanti cadono al suolo come precipitazioni."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Quale stella fornisce l'energia che alimenta tutto il ciclo dell'acqua?", "opzioni": ["Il Sole", "La Luna", "Marte", "Sirio"], "indice_corretto": 0, "spiegazione": "L'energia solare è il motore dell'evaporazione."},
            {"tipo": "aperta", "testo": "Descrivi con parole tue il viaggio di una goccia d'acqua dal mare alla pioggia.", "risposta_attesa": "Evapora, forma nuvole (condensazione) e ricade come pioggia (precipitazione)", "spiegazione": "È un ciclo continuo che collega mare, atmosfera e terraferma."},
            {"tipo": "chiusa", "sottotipo_chiusa": "scelta_multipla", "testo": "Dove si raccoglie parte dell'acqua piovana che penetra nel sottosuolo?", "opzioni": ["Falde acquifere", "Stratosfera", "Crateri lunari", "Desertificazione"], "indice_corretto": 0, "spiegazione": "Le falde trattengono l'acqua filtrata dal terreno."},
        ],
    ),
)


def genera_quiz_da_prompt_e_materiale(
    titolo: str,
    contenuto: str,
    is_materia_linguistica: bool,
    num_domande: int = 3,
    variante_seed: int = 0,
) -> RisultatoGenerazioneQuiz:
    """Genera domande realmente pertinenti all'argomento (LLM o Knowledge Base + NLP)."""
    import random

    t0 = time.perf_counter()
    testo_tot = f"{titolo} {contenuto}".strip()
    num_parole = len(contenuto.strip().split())
    tolleranza = not is_materia_linguistica

    # 1. Se configurato un LLM esterno, usalo con temperatura adeguata e richiesta su misura
    system_prompt = (
        "Sei un docente italiano esperto in didattica inclusiva DSA. "
        f"Devi creare ESATTAMENTE {num_domande} domande autentiche, specifiche e su misura "
        "sull'argomento indicato (con 4 opzioni plausibili per le domande a scelta multipla, "
        "non generiche o banali!). Rispondi SOLO in JSON valido: "
        '{"bozze_domande": [{"tipo": "chiusa"|"aperta"|"numerica", '
        '"sottotipo_chiusa": "scelta_multipla"|"risposta_breve"|null, '
        '"testo": "...", "opzioni": ["...","...","...","..."]|null, "indice_corretto": 0|null, '
        '"risposta_attesa": "..."|null, "valore_numerico": 1.0|null, '
        '"punti_max": 10, "spiegazione": "...", "tolleranza_ortografica": true}]}'
    )
    user_prompt = (
        f"Titolo / Argomento: {titolo}\n"
        f"Testo / Dettagli: {contenuto}\n"
        f"Variante seed: {variante_seed}\n"
        "Genera domande didattiche concrete e realmente relative all'argomento."
    )
    risposta_llm = _chiama_llm_compatibile(
        system_prompt,
        user_prompt,
        temperature=0.6,
    )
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

    # 2. Motore locale intelligente: cerca prima la corrispondenza nella Knowledge Base tematica
    testo_lower = testo_tot.lower()
    rng = random.Random(variante_seed if variante_seed else None)

    for keywords, _nome_tema, pool_domande in _KNOWLEDGE_BASE_QUIZ:
        if any(kw in testo_lower for kw in keywords):
            pool_copia = list(pool_domande)
            if variante_seed > 0:
                rng.shuffle(pool_copia)
            scelte = pool_copia[:num_domande]
            bozze_kb: list[BozzaDomandaAI] = []
            for item in scelte:
                tipo = item["tipo"]
                if tipo == "chiusa" and item.get("opzioni"):
                    opzioni = list(item["opzioni"])
                    corr_txt = opzioni[item.get("indice_corretto", 0)]
                    rng.shuffle(opzioni)
                    idx_corr = opzioni.index(corr_txt)
                    bozze_kb.append(
                        BozzaDomandaAI(
                            tipo="chiusa",
                            sottotipo_chiusa="scelta_multipla",
                            testo=item["testo"],
                            opzioni=opzioni,
                            indice_corretto=idx_corr,
                            risposta_attesa=corr_txt,
                            punti_max=10,
                            spiegazione=item.get("spiegazione"),
                            tolleranza_ortografica=False,
                        )
                    )
                elif tipo == "numerica":
                    val = float(item["valore_numerico"])
                    bozze_kb.append(
                        BozzaDomandaAI(
                            tipo="numerica",
                            sottotipo_chiusa=None,
                            testo=item["testo"],
                            valore_numerico=val,
                            risposta_attesa=item.get("risposta_attesa") or str(item["valore_numerico"]),
                            punti_max=10,
                            spiegazione=item.get("spiegazione"),
                            tolleranza_ortografica=False,
                        )
                    )
                else:
                    bozze_kb.append(
                        BozzaDomandaAI(
                            tipo="aperta",
                            sottotipo_chiusa=None,
                            testo=item["testo"],
                            risposta_attesa=item.get("risposta_attesa"),
                            punti_max=15,
                            spiegazione=item.get("spiegazione"),
                            tolleranza_ortografica=tolleranza,
                        )
                    )
            ms = int((time.perf_counter() - t0) * 1000)
            return RisultatoGenerazioneQuiz(
                bozze_domande=bozze_kb,
                num_parole=num_parole,
                modalita_ai="locale_knowledge_base",
                tempo_elaborazione_ms=ms,
            )

    # 3. Fallback NLP sul testo/prompt fornito (mischia opzioni ed estrae concetti reali)
    bozze_loc = _genera_bozze_locale(
        titolo=titolo.strip(),
        contenuto=contenuto.strip(),
        is_materia_linguistica=is_materia_linguistica,
        num_domande=num_domande,
    )
    if variante_seed > 0:
        for b in bozze_loc:
            if b.opzioni and b.indice_corretto is not None and 0 <= b.indice_corretto < len(b.opzioni):
                corr = b.opzioni[b.indice_corretto]
                rng.shuffle(b.opzioni)
                b.indice_corretto = b.opzioni.index(corr)
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoGenerazioneQuiz(
        bozze_domande=bozze_loc,
        num_parole=num_parole,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )


def genera_materiale_ai(
    prompt: str,
    materia: str,
) -> RisultatoMaterialeAI:
    """Genera una scheda didattica completa (testo, versione semplificata DSA, parole chiave e nodi mappa) tramite Gemini API."""
    t0 = time.perf_counter()
    prompt_pulito = prompt.strip()
    materia_pulita = materia.strip() or "Disciplina scolastica"

    system_prompt = (
        "Sei un docente italiano esperto di didattica inclusiva DSA. "
        "Genera una scheda didattica chiara, accurata e completa in italiano, senza corsivo né markdown pesante. "
        "Rispondi SOLO con JSON valido nel formato esatto: "
        '{"titolo": "...", "contenuto": "...", '
        '"contenuto_semplificato": "Frasi brevi separate da \\n", '
        '"parole_chiave": ["parola1", "parola2", "..."], '
        '"nodi_mappa": [{"etichetta": "...", "dettaglio": "..."}]}'
    )
    user_prompt = f"Materia: {materia_pulita}\nRichiesta del docente: {prompt_pulito}"

    risposta_llm = _chiama_llm_compatibile(system_prompt, user_prompt, temperature=0.5)
    if risposta_llm:
        dati = _estrai_json(risposta_llm)
        if dati:
            titolo = str(dati.get("titolo", "")).strip() or prompt_pulito[:80]
            contenuto = str(dati.get("contenuto", "")).strip()
            sempl = str(dati.get("contenuto_semplificato", "")).strip()
            pk_raw = dati.get("parole_chiave")
            pk = (
                [str(x).strip() for x in pk_raw if str(x).strip()][:8]
                if isinstance(pk_raw, list)
                else []
            )
            nodi_raw = dati.get("nodi_mappa")
            nodi: list[dict[str, str]] = []
            if isinstance(nodi_raw, list):
                for n in nodi_raw[:6]:
                    if isinstance(n, dict) and str(n.get("etichetta", "")).strip():
                        nodi.append(
                            {
                                "etichetta": str(n.get("etichetta", "")).strip(),
                                "dettaglio": str(n.get("dettaglio", "")).strip(),
                            }
                        )
            if contenuto:
                if not sempl:
                    sempl, pk_loc = _semplifica_locale(contenuto)
                    if not pk:
                        pk = pk_loc
                if not pk:
                    pk = _estrai_parole_chiave(contenuto, limite=8)
                if not nodi:
                    nodi = [
                        {"etichetta": k.capitalize(), "dettaglio": f"Concetto chiave di {materia_pulita}"}
                        for k in pk[:5]
                    ]
                ms = int((time.perf_counter() - t0) * 1000)
                return RisultatoMaterialeAI(
                    titolo=titolo,
                    contenuto=contenuto,
                    contenuto_semplificato=sempl,
                    parole_chiave=pk,
                    nodi_mappa=nodi,
                    modalita_ai="api_esterna",
                    tempo_elaborazione_ms=ms,
                )

    # Fallback locale intelligente
    titolo_loc = prompt_pulito[:70].strip().capitalize()
    contenuto_loc = (
        f"Scheda didattica di {materia_pulita} dedicata a: {prompt_pulito}. "
        f"Individua i concetti principali, collegali agli esempi visti in classe e "
        f"usa le parole chiave per organizzare un ripasso semplice e ordinato."
    )
    sempl_loc, pk_loc = _semplifica_locale(contenuto_loc)
    nodi_loc = [
        {"etichetta": k.capitalize(), "dettaglio": f"Punto chiave su {titolo_loc}"}
        for k in pk_loc[:4]
    ]
    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoMaterialeAI(
        titolo=titolo_loc,
        contenuto=contenuto_loc,
        contenuto_semplificato=sempl_loc,
        parole_chiave=pk_loc,
        nodi_mappa=nodi_loc,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )


def genera_mappa_concettuale_ai(
    titolo: str,
    contenuto: str,
    max_nodi: int = 5,
) -> RisultatoMappaConcettualeAI:
    """Genera i nodi sintetici di una mappa concettuale inclusiva DSA tramite Gemini API."""
    t0 = time.perf_counter()
    titolo_pulito = titolo.strip() or "Argomento"
    testo_pulito = contenuto.strip()
    limite = max(2, min(8, max_nodi))

    system_prompt = (
        "Sei un esperto di didattica inclusiva DSA. "
        f"Estrai esattamente {limite} concetti chiave collegati al titolo e al testo forniti "
        "per costruire una mappa concettuale rapida e chiarissima in italiano (senza corsivo). "
        "Ogni nodo deve avere un'etichetta breve (1-3 parole) e un dettaglio semplicissimo (max 10 parole). "
        "Rispondi SOLO con JSON valido nel formato: "
        '{"titolo": "...", "nodi": [{"etichetta": "...", "dettaglio": "..."}]}'
    )
    user_prompt = f"Titolo: {titolo_pulito}\n\nTesto:\n{testo_pulito}"

    risposta_llm = _chiama_llm_compatibile(system_prompt, user_prompt, temperature=0.3)
    if risposta_llm:
        dati = _estrai_json(risposta_llm)
        if dati:
            nodi_raw = dati.get("nodi")
            nodi: list[dict[str, str]] = []
            if isinstance(nodi_raw, list):
                for n in nodi_raw[:limite]:
                    if isinstance(n, dict):
                        et = str(n.get("etichetta", "")).strip()
                        det = str(n.get("dettaglio", "")).strip()
                        if et:
                            nodi.append({"etichetta": et, "dettaglio": det})
            if len(nodi) >= 2:
                ms = int((time.perf_counter() - t0) * 1000)
                return RisultatoMappaConcettualeAI(
                    titolo=str(dati.get("titolo", "")).strip() or titolo_pulito,
                    nodi=nodi,
                    modalita_ai="api_esterna",
                    tempo_elaborazione_ms=ms,
                )

    keywords = _estrai_parole_chiave(f"{titolo_pulito} {testo_pulito}", limite=limite)
    frasi = _dividi_frasi_pulite(testo_pulito)
    nodi_loc: list[dict[str, str]] = []
    for k in keywords[:limite]:
        frase_match = next((f for f in frasi if k.lower() in f.lower()), "")
        dettaglio = frase_match[:75].strip() if frase_match else f"Concetto legato a {titolo_pulito}"
        nodi_loc.append({"etichetta": k.capitalize(), "dettaglio": dettaglio})
    if not nodi_loc:
        nodi_loc.append({"etichetta": titolo_pulito, "dettaglio": "Concetto principale"})

    ms = int((time.perf_counter() - t0) * 1000)
    return RisultatoMappaConcettualeAI(
        titolo=titolo_pulito,
        nodi=nodi_loc,
        modalita_ai="locale_gratuita",
        tempo_elaborazione_ms=ms,
    )