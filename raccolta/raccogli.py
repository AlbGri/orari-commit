"""Raccoglie i commit di AlbGri, con l'ora di autore, e li aggiunge a dati/commit.json.

Variabili d'ambiente:
    GITHUB_TOKEN: token per i repo pubblici di GitHub (facoltativo, alza il limite delle API).
    TOKEN_PRIVATI: token in lettura sui repo privati da raccogliere.
"""

import base64
import json
import logging
import os
import re
import subprocess
import tempfile
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
FILE_DATI = RADICE / "dati" / "commit.json"
FILE_AUTORI = RADICE / "config" / "autori.json"

UTENTE_GITHUB = "AlbGri"
CODEBERG = ["AlbGri/pages"]
# Mezzanotte del 1/1/2026 a Roma, che d'inverno e' UTC+1
INIZIO = datetime(2025, 12, 31, 23, 0, tzinfo=timezone.utc)
# un clone dura pochi secondi, ma a volte il server smette di rispondere: meglio riprovare che aspettarlo
SECONDI_CLONE = 60
TENTATIVI_CLONE = 3

log = logging.getLogger("raccogli")


class CloneFallito(Exception):
    """Nessun tentativo di clonare un repo e' riuscito."""


def leggi_json(url: str, token: str | None = None) -> tuple[object, str | None]:
    """Scarica un JSON e restituisce anche l'indirizzo della pagina successiva, se c'e'.

    Args:
        url: indirizzo dell'API.
        token: token da mandare come Bearer.

    Returns:
        Il JSON decodificato e il link rel="next" dell'intestazione Link.
    """
    richiesta = urllib.request.Request(url, headers={"User-Agent": "orari-commit"})
    if token:
        richiesta.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(richiesta, timeout=60) as risposta:
        link = risposta.headers.get("Link") or ""
        successiva = re.search(r'<([^>]+)>;\s*rel="next"', link)
        return json.load(risposta), successiva.group(1) if successiva else None


def utc(testo: str) -> datetime:
    """Converte una data ISO 8601 in un datetime UTC."""
    return datetime.fromisoformat(testo).astimezone(timezone.utc)


def testo_utc(momento: datetime) -> str:
    """Scrive un datetime UTC come 2026-01-01T12:00:00Z."""
    return momento.strftime("%Y-%m-%dT%H:%M:%SZ")


def repo_github() -> list[tuple[str, str, str | None, bool]]:
    """Elenca i repo di GitHub da raccogliere: pubblici senza fork, piu' i privati.

    Returns:
        Tuple (nome, url di clone, token, privato).
    """
    token_pubblici = os.environ.get("GITHUB_TOKEN")
    token_privati = os.environ.get("TOKEN_PRIVATI")
    elenco = []
    url = f"https://api.github.com/users/{UTENTE_GITHUB}/repos?per_page=100&type=owner"
    while url:
        pagina, url = leggi_json(url, token_pubblici)
        for repo in pagina:
            if not repo["fork"] and not repo["private"]:
                elenco.append((repo["name"], repo["clone_url"], token_pubblici, False))
    if not token_privati:
        raise SystemExit("Manca TOKEN_PRIVATI")
    # i privati sono i repo che il token vede: il codice e' pubblico e non li nomina
    privati = []
    url = "https://api.github.com/user/repos?visibility=private&affiliation=owner&per_page=100"
    while url:
        pagina, url = leggi_json(url, token_privati)
        for repo in pagina:
            if repo["private"]:
                privati.append((repo["name"], repo["clone_url"], token_privati, True))
    if not privati:
        raise SystemExit("TOKEN_PRIVATI non vede nessun repo privato")
    for nome, *_ in privati:
        # comando per GitHub Actions: da qui in poi il nome e' *** in tutto il log, errori compresi
        print(f"::add-mask::{nome}", flush=True)
    return elenco + privati


def git(cartella: Path, *argomenti: str) -> subprocess.CompletedProcess:
    """Esegue git nella cartella data e ne restituisce l'esito."""
    return subprocess.run(
        ["git", "-C", str(cartella), *argomenti],
        capture_output=True, text=True, encoding="utf-8", check=True,
    )


def clona(url: str, token: str | None, destinazione: Path) -> Path:
    """Clona solo la storia di tutti i rami, senza il contenuto dei file.

    Il token passa da variabili d'ambiente di git, cosi' non compare nella riga di comando
    ne' nei messaggi d'errore.

    Returns:
        La cartella del clone, dentro destinazione.

    Raises:
        CloneFallito: se nessun tentativo e' riuscito.
    """
    ambiente = dict(os.environ, GIT_TERMINAL_PROMPT="0")
    if token:
        credenziali = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        ambiente.update(
            GIT_CONFIG_COUNT="1",
            GIT_CONFIG_KEY_0="http.extraHeader",
            GIT_CONFIG_VALUE_0=f"Authorization: Basic {credenziali}",
        )
    for tentativo in range(1, TENTATIVI_CLONE + 1):
        # una cartella per tentativo: un git interrotto lascia la sua a meta'
        cartella = destinazione / f"{tentativo}.git"
        try:
            subprocess.run(
                ["git", "clone", "--bare", "--quiet", "--filter=blob:none", url, str(cartella)],
                env=ambiente, capture_output=True, text=True, check=True, timeout=SECONDI_CLONE,
            )
            return cartella
        except subprocess.TimeoutExpired:
            motivo = f"nessuna risposta in {SECONDI_CLONE} secondi"
        except subprocess.CalledProcessError as errore:
            motivo = errore.stderr.strip()
        log.warning("%s: tentativo %d di %d fallito, %s", url, tentativo, TENTATIVI_CLONE, motivo)
    raise CloneFallito(url)


def commit_del_repo(cartella: Path, autori: set[str]) -> dict[str, str]:
    """Commit degli autori dati, su tutti i rami, con l'ora di autore dal 2026.

    Returns:
        Dizionario sha -> ora di autore ISO 8601 con il fuso del PC.
    """
    uscita = git(cartella, "log", "--all", "--format=%H%x09%aI%x09%ae").stdout
    trovati = {}
    for riga in uscita.splitlines():
        sha, autore, email = riga.split("\t")
        if email.lower() in autori and utc(autore) >= INIZIO:
            trovati[sha] = autore
    return trovati


def raccogli_repo(
    nome: str,
    url: str,
    token: str | None,
    privato: bool,
    autori: set[str],
) -> list[dict]:
    """Clona un repo e restituisce i suoi commit nel formato di dati/commit.json."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporanea:
        commit = commit_del_repo(clona(url, token, Path(temporanea)), autori)
    voci = []
    for sha, autore in commit.items():
        voce = {"repo": None} if privato else {"repo": nome, "sha": sha}
        voce["autore"] = autore
        voci.append(voce)
    log.info("%s: %d commit", nome, len(voci))
    return voci


def chiave(voce: dict) -> str:
    """Identifica un commit: lo sha se pubblico, l'ora di autore al secondo se privato."""
    return voce["sha"] if voce["repo"] else voce["autore"]


def unisci(vecchi: list[dict], nuovi: list[dict]) -> list[dict]:
    """Aggiunge i commit nuovi a quelli salvati, senza togliere nulla.

    Un commit gia' salvato prende il nome che il suo repo ha adesso: cosi' un repo rinominato non
    conta due volte.
    """
    tutti = {chiave(voce): voce for voce in vecchi + nuovi}
    return sorted(tutti.values(), key=lambda voce: utc(voce["autore"]))


def scrivi(dati: dict) -> None:
    """Scrive dati/commit.json con un commit per riga, cosi' le differenze restano leggibili."""
    righe = ",\n".join("    " + json.dumps(voce, ensure_ascii=False) for voce in dati["commit"])
    testo = (
        "{\n"
        f'  "aggiornato": {json.dumps(dati["aggiornato"])},\n'
        f'  "repo": {json.dumps(dati["repo"], ensure_ascii=False, sort_keys=True)},\n'
        f'  "commit": [\n{righe}\n  ]\n'
        "}\n"
    )
    FILE_DATI.parent.mkdir(exist_ok=True)
    FILE_DATI.write_text(testo, encoding="utf-8", newline="\n")


def main() -> None:
    """Raccoglie i commit di tutte le fonti e aggiorna dati/commit.json."""
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    autori = {email.lower() for email in json.loads(FILE_AUTORI.read_text("utf-8"))["email"]}
    salvati = (
        json.loads(FILE_DATI.read_text("utf-8")) if FILE_DATI.exists()
        else {"repo": {}, "commit": []}
    )
    indirizzi = dict(salvati["repo"])
    nuovi = []
    for nome, url, token, privato in repo_github():
        nuovi += raccogli_repo(nome, url, token, privato, autori)
        if not privato:
            indirizzi[nome] = f"https://github.com/{UTENTE_GITHUB}/{nome}"
    for percorso in CODEBERG:
        nome = percorso.split("/")[1]
        url = f"https://codeberg.org/{percorso}.git"
        try:
            nuovi += raccogli_repo(nome, url, None, False, autori)
        except CloneFallito:
            # Codeberg fermo non blocca i commit di GitHub: i suoi nuovi entrano la volta dopo
            log.warning("%s: saltato, restano i commit gia' salvati", nome)
            continue
        indirizzi[nome] = f"https://codeberg.org/{percorso}"
    commit = unisci(salvati["commit"], nuovi)
    usati = {voce["repo"] for voce in commit if voce["repo"]}
    scrivi({
        "aggiornato": testo_utc(datetime.now(timezone.utc)),
        "repo": {nome: url for nome, url in indirizzi.items() if nome in usati},
        "commit": commit,
    })
    log.info("Totale: %d commit in %s", len(commit), FILE_DATI.relative_to(RADICE))


if __name__ == "__main__":
    main()
