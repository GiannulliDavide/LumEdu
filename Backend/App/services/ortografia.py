import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

EsitoValutazioneTestuale = Literal["esatta", "esatta_con_avviso", "errata"]
TipoTolleranzaApplicata = Literal[
    "omissione_doppia",
    "inversione_adiacente",
    "grafema_omofono",
    "combinazione_minore",
]


@dataclass
class RisultatoValutazioneTestuale:
    esito: EsitoValutazioneTestuale
    punteggio_pieno: bool
    avviso_non_punitivo: str | None = None
    grafia_corretta: str | None = None
    motivo_tolleranza: TipoTolleranzaApplicata | None = None


# 39 coppie minime italiane in cui omissione/raddoppiamento, h muta o omofonia
# alterano il significato: NON vanno mai tollerate.
COPPIE_SIGNIFICATO_DIVERSO: tuple[tuple[str, str], ...] = (
    ("anno", "hanno"),
    ("a", "ha"),
    ("o", "ho"),
    ("ai", "hai"),
    ("casa", "cassa"),
    ("caro", "carro"),
    ("pala", "palla"),
    ("note", "notte"),
    ("rosa", "rossa"),
    ("nono", "nonno"),
    ("polo", "pollo"),
    ("seta", "setta"),
    ("fato", "fatto"),
    ("moto", "motto"),
    ("tono", "tonno"),
    ("vano", "vanno"),
    ("sono", "sonno"),
    ("copia", "coppia"),
    ("pena", "penna"),
    ("bara", "barra"),
    ("faro", "farro"),
    ("mola", "molla"),
    ("camino", "cammino"),
    ("capello", "cappello"),
    ("dita", "ditta"),
    ("mole", "molle"),
    ("papa", "pappa"),
    ("tore", "torre"),
    ("sera", "serra"),
    ("spala", "spalla"),
    ("tufo", "tuffo"),
    ("cane", "canne"),
    ("bevi", "bevvi"),
    ("belo", "bello"),
    ("cieco", "ceco"),
    ("mago", "maggio"),
    ("sede", "sedie"),
    ("messo", "meso"),
    ("fuso", "fusso"),
)

_MAPPA_COPPIE_SET: frozenset[str] = frozenset(
    parola
    for a, b in COPPIE_SIGNIFICATO_DIVERSO
    for parola in (f"{a}|{b}", f"{b}|{a}")
)

_REGEX_PUNTEGGIATURA = re.compile(r"""[.,;:!?()«»"’'\[\]{}]""")
_REGEX_SPAZI = re.compile(r"\s+")
_REGEX_ACCENTI = re.compile(r"[\u0300-\u036f]")
_REGEX_NUMERICO = re.compile(r"^[+-]?\d+([.,]\d+)?$")
_REGEX_DOPPIE = re.compile(r"(.)\1+")
_REGEX_CU = re.compile(r"cu(?=[aeio])")
_REGEX_GLI = re.compile(r"gli(?=[aeou])")
_REGEX_CH = re.compile(r"ch(?=[ei])")
_REGEX_K = re.compile(r"k(?=[aouei])")
_REGEX_C = re.compile(r"c(?=[aou])")


def _pulisci_base(testo: str) -> str:
    t = testo.strip().lower()
    t = _REGEX_PUNTEGGIATURA.sub(" ", t)
    t = _REGEX_SPAZI.sub(" ", t)
    return t.strip()


def _rimuovi_accenti(testo: str) -> str:
    return _REGEX_ACCENTI.sub("", unicodedata.normalize("NFD", testo))


def _is_solo_numerica(parola: str) -> bool:
    return _REGEX_NUMERICO.fullmatch(parola) is not None


def _altera_significato(studente: str, attesa: str) -> bool:
    s = _rimuovi_accenti(studente)
    a = _rimuovi_accenti(attesa)
    if s == a:
        return False
    return f"{s}|{a}" in _MAPPA_COPPIE_SET


def _collassa_doppie(parola: str) -> str:
    return _REGEX_DOPPIE.sub(r"\1", parola)


def _is_errore_doppie(studente: str, attesa: str) -> bool:
    s = _rimuovi_accenti(studente)
    a = _rimuovi_accenti(attesa)
    if s == a or len(s) < 4 or len(a) < 4:
        return False
    if _is_solo_numerica(s) or _is_solo_numerica(a):
        return False

    diff_lunghezza = abs(len(s) - len(a))
    limite_diff = 2 if len(a) >= 8 else 1
    if diff_lunghezza == 0 or diff_lunghezza > limite_diff:
        return False

    return _collassa_doppie(s) == _collassa_doppie(a)


def _is_inversione_adiacente(studente: str, attesa: str) -> bool:
    s = _rimuovi_accenti(studente)
    a = _rimuovi_accenti(attesa)
    if s == a or len(s) != len(a) or len(a) < 4:
        return False
    if _is_solo_numerica(s) or _is_solo_numerica(a):
        return False

    differenze: list[int] = []
    for i, ch in enumerate(s):
        if ch != a[i]:
            differenze.append(i)
            if len(differenze) > 2:
                return False

    if len(differenze) != 2:
        return False
    i, j = differenze
    return j == i + 1 and s[i] == a[j] and s[j] == a[i]


def _normalizza_omofoni(parola: str) -> str:
    t = _rimuovi_accenti(parola)
    t = t.replace("ph", "f")
    t = t.replace("y", "i")
    t = t.replace("np", "mp")
    t = t.replace("nb", "mb")
    t = t.replace("cqu", "ku")
    t = t.replace("qqu", "ku")
    t = t.replace("cq", "k")
    t = t.replace("qu", "ku")
    t = _REGEX_CU.sub("ku", t)
    t = t.replace("scie", "sce")
    t = t.replace("cie", "ce")
    t = t.replace("gie", "ge")
    t = _REGEX_GLI.sub("li", t)
    t = t.replace("gni", "ni")
    t = t.replace("gn", "ni")
    t = _REGEX_CH.sub("k", t)
    t = _REGEX_K.sub("k", t)
    t = _REGEX_C.sub("k", t)
    return t


def _distanza_damerau_levenshtein(a: str, b: str) -> int:
    len_a, len_b = len(a), len(b)
    if a == b:
        return 0
    if len_a == 0:
        return len_b
    if len_b == 0:
        return len_a

    dp = [[0] * (len_b + 1) for _ in range(len_a + 1)]
    for i in range(len_a + 1):
        dp[i][0] = i
    for j in range(len_b + 1):
        dp[0][j] = j

    for i in range(1, len_a + 1):
        for j in range(1, len_b + 1):
            costo = 0 if a[i - 1] == b[j - 1] else 1
            val = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + costo,
            )
            if (
                i > 1
                and j > 1
                and a[i - 1] == b[j - 2]
                and a[i - 2] == b[j - 1]
            ):
                val = min(val, dp[i - 2][j - 2] + 1)
            dp[i][j] = val
    return dp[len_a][len_b]


def _is_scambio_omofono(studente: str, attesa: str) -> bool:
    s = _rimuovi_accenti(studente)
    a = _rimuovi_accenti(attesa)
    if s == a or len(a) < 3:
        return False
    if _is_solo_numerica(s) or _is_solo_numerica(a):
        return False

    return _normalizza_omofoni(s) == _normalizza_omofoni(a)


def _valuta_coppia_parole(
    studente: str,
    attesa: str,
) -> tuple[bool, TipoTolleranzaApplicata | None]:
    s_norm = _rimuovi_accenti(studente)
    a_norm = _rimuovi_accenti(attesa)

    if s_norm == a_norm:
        return True, None

    # Guardia semantica prioritaria: se cambia significato, rifiuta sempre.
    if _altera_significato(studente, attesa):
        return False, None

    if _is_errore_doppie(studente, attesa):
        return True, "omissione_doppia"

    if _is_inversione_adiacente(studente, attesa):
        return True, "inversione_adiacente"

    if _is_scambio_omofono(studente, attesa):
        return True, "grafema_omofono"

    # Combinazione minore sicura (es. "insuficente" -> cie/ce + doppia f mancante)
    s_combo = _collassa_doppie(_normalizza_omofoni(studente))
    a_combo = _collassa_doppie(_normalizza_omofoni(attesa))
    if (
        len(a_norm) >= 5
        and not _is_solo_numerica(s_norm)
        and not _is_solo_numerica(a_norm)
        and abs(len(s_norm) - len(a_norm)) <= 2
        and s_combo == a_combo
    ):
        return True, "combinazione_minore"

    # Tolleranza lieve Damerau-Levenshtein (anche combinata con omofoni/doppie)
    if (
        len(a_norm) >= 5
        and not _is_solo_numerica(s_norm)
        and not _is_solo_numerica(a_norm)
    ):
        s_omof = _normalizza_omofoni(s_norm)
        a_omof = _normalizza_omofoni(a_norm)
        dist = min(
            _distanza_damerau_levenshtein(s_norm, a_norm),
            _distanza_damerau_levenshtein(s_omof, a_omof),
        )
        soglia = 2 if len(a_norm) >= 9 else 1
        if dist <= soglia:
            return True, "combinazione_minore"

    return False, None


def _confronta_con_candidata(
    risposta_studente: str,
    soluzione_canon: str,
    is_materia_linguistica: bool,
    tolleranza_attiva: bool,
) -> RisultatoValutazioneTestuale:
    s_pulita = _pulisci_base(risposta_studente)
    a_pulita = _pulisci_base(soluzione_canon)

    if not s_pulita or not a_pulita:
        return RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)

    # Nelle materie linguistiche accenti e grafia devono coincidere esattamente.
    if is_materia_linguistica:
        if s_pulita == a_pulita:
            return RisultatoValutazioneTestuale(esito="esatta", punteggio_pieno=True)
        return RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)

    # Nelle materie non linguistiche il match esatto (o solo accenti) vale punteggio pieno.
    if s_pulita == a_pulita or _rimuovi_accenti(s_pulita) == _rimuovi_accenti(a_pulita):
        return RisultatoValutazioneTestuale(esito="esatta", punteggio_pieno=True)

    if not tolleranza_attiva:
        return RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)

    parole_studente = s_pulita.split(" ")
    parole_attese = a_pulita.split(" ")
    if len(parole_studente) != len(parole_attese):
        return RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)

    motivi_rilevati: list[TipoTolleranzaApplicata] = []
    for p_stu, p_att in zip(parole_studente, parole_attese):
        valida, motivo = _valuta_coppia_parole(p_stu, p_att)
        if not valida:
            return RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)
        if motivo is not None:
            motivi_rilevati.append(motivo)

    if not motivi_rilevati:
        motivo_finale: TipoTolleranzaApplicata | None = None
    elif len(set(motivi_rilevati)) == 1:
        motivo_finale = motivi_rilevati[0]
    else:
        motivo_finale = "combinazione_minore"

    grafia = soluzione_canon.strip()
    return RisultatoValutazioneTestuale(
        esito="esatta_con_avviso",
        punteggio_pieno=True,
        grafia_corretta=grafia,
        motivo_tolleranza=motivo_finale,
        avviso_non_punitivo=(
            f"Risposta esatta! Punteggio pieno assegnato. "
            f"Piccolo promemoria di grafia: «{grafia}»."
        ),
    )


def valuta_risposta_testuale(
    risposta_studente: str,
    soluzione_attesa: str,
    is_materia_linguistica: bool,
    tolleranza_attiva: bool,
    sinonimi_accettati: list[str] | None = None,
) -> RisultatoValutazioneTestuale:
    candidate = [
        c
        for c in [soluzione_attesa, *(sinonimi_accettati or [])]
        if isinstance(c, str) and c.strip()
    ]

    miglior_avviso: RisultatoValutazioneTestuale | None = None
    for candidata in candidate:
        esito = _confronta_con_candidata(
            risposta_studente=risposta_studente,
            soluzione_canon=candidata,
            is_materia_linguistica=is_materia_linguistica,
            tolleranza_attiva=tolleranza_attiva,
        )
        if esito.esito == "esatta":
            return esito
        if esito.esito == "esatta_con_avviso" and miglior_avviso is None:
            miglior_avviso = esito

    return (
        miglior_avviso
        if miglior_avviso is not None
        else RisultatoValutazioneTestuale(esito="errata", punteggio_pieno=False)
    )