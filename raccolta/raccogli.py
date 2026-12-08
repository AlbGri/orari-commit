"""Raccoglie ora di autore e ora di push dei commit di AlbGri e le aggiunge a dati/commit.json.

Variabili d'ambiente:
    GITHUB_TOKEN: token per i repo pubblici di GitHub (facoltativo, alza il limite delle API).
    TOKEN_PRIVATI: token in lettura sui repo in PRIVATI.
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
PRIVATI = ["factotum"]
CODEBERG = ["AlbGri/pages"]
# Mezzanotte del 1/1/2026 a Roma, che d'inverno e' UTC+1
INIZIO = datetime(2025, 12, 31, 23, 0, tzinfo=timezone.utc)
SHA_NULLO = "0" * 40

log = logging.getLogger("raccogli")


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
        raise SystemExit("Manca TOKEN_PRIVATI per " + ", ".join(PRIVATI))
    for nome in PRIVATI:
        url = f"https://github.com/{UTENTE_GITHUB}/{nome}.git"
        elenco.append((nome, url, token_privati, True))
    return elenco


def push_github(nome: str, token: str | None) -> list[tuple[datetime, str | None, str]]:
    """Legge lo storico dei push di un repo GitHub dal 2026.

    Returns:
        Tuple (ora del push, sha di partenza o None, sha di arrivo).
    """
    push = []
    url = f"https://api.github.com/repos/{UTENTE_GITHUB}/{nome}/activity?per_page=100"
    while url:
        pagina, url = leggi_json(url, token)
        for evento in pagina:
            momento = utc(evento["timestamp"])
            if momento < INIZIO:
                return push
            if evento["activity_type"] != "branch_deletion":
                prima = None if evento["before"] == SHA_NULLO else evento["before"]
                push.append((momento, prima, evento["after"]))
    return push


def push_codeberg(percorso: str) -> list[tuple[datetime, str | None, str]]:
    """Legge lo storico dei push di un repo Codeberg dal 2026.

    Il feed elenca al massimo 5 commit per push, quindi conta solo l'intervallo
    prima...dopo di CompareURL, o il commit di testa per un ramo nuovo.

    Returns:
        Tuple (ora del push, sha di partenza o None, sha di arrivo).
    """
    push = []
    numero = 1
    while True:
        url = f"https://codeberg.org/api/v1/repos/{percorso}/activities/feeds?limit=50&page={numero}"
        pagina, _ = leggi_json(url)
        if not pagina:
            return push
        for evento in pagina:
            momento = utc(evento["created"])
            if momento < INIZIO:
                return push
            if evento["op_type"] != "commit_repo":
                continue
            contenuto = json.loads(evento["content"])
            intervallo = re.search(r"/compare/(\w+)\.\.\.(\w+)$", contenuto.get("CompareURL") or "")
            if intervallo:
                push.append((momento, intervallo.group(1), intervallo.group(2)))
            elif contenuto.get("HeadCommit"):
                push.append((momento, None, contenuto["HeadCommit"]["Sha1"]))
        numero += 1


def git(cartella: Path, *argomenti: str, verifica: bool = True) -> subprocess.CompletedProcess:
    """Esegue git nella cartella data e ne restituisce l'esito."""
    return subprocess.run(
        ["git", "-C", str(cartella), *argomenti],
        capture_output=True, text=True, encoding="utf-8", check=verifica,
    )


def clona(url: str, token: str | None, cartella: Path) -> None:
    """Clona solo la storia di tutti i rami, senza il contenuto dei file.

    Il token passa da variabili d'ambiente di git, cosi' non compare nella riga di comando
    ne' nei messaggi d'errore.
    """
    ambiente = dict(os.environ, GIT_TERMINAL_PROMPT="0")
    if token:
        credenziali = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        ambiente.update(
            GIT_CONFIG_COUNT="1",
            GIT_CONFIG_KEY_0="http.extraHeader",
            GIT_CONFIG_VALUE_0=f"Authorization: Basic {credenziali}",
        )
    subprocess.run(
        ["git", "clone", "--bare", "--quiet", "--filter=blob:none", url, str(cartella)],
        env=ambiente, capture_output=True, text=True, check=True,
    )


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


def ore_di_push(cartella: Path, push: list[tuple[datetime, str | None, str]]) -> dict[str, datetime]:
    """Assegna a ogni commit l'ora del primo push che lo contiene.

    Returns:
        Dizionario sha -> ora del push.
    """
    assegnate: dict[str, datetime] = {}
    for momento, prima, dopo in sorted(push):
        argomenti = ["rev-list", dopo] + ([f"^{prima}"] if prima else [])
        esito = git(cartella, *argomenti, verifica=False)
        # Un push sparito con un force push non e' piu' nel clone
        if esito.returncode != 0:
            esito = git(cartella, "rev-list", dopo, verifica=False)
        for sha in esito.stdout.split():
            assegnate.setdefault(sha, momento)
    return assegnate


def raccogli_repo(
    nome: str,
    url: str,
    token: str | None,
    privato: bool,
    push: list[tuple[datetime, str | None, str]],
    autori: set[str],
) -> list[dict]:
    """Clona un repo e restituisce i suoi commit nel formato di dati/commit.json."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporanea:
        cartella = Path(temporanea) / "repo.git"
        clona(url, token, cartella)
        commit = commit_del_repo(cartella, autori)
        ore = ore_di_push(cartella, push)
    voci = []
    for sha, autore in commit.items():
        voce = {"repo": None} if privato else {"repo": nome, "sha": sha}
        voce["autore"] = autore
        voce["push"] = testo_utc(ore[sha]) if sha in ore else None
        voci.append(voce)
    senza_push = sum(1 for voce in voci if voce["push"] is None)
    log.info("%s: %d commit, %d senza ora di push", nome, len(voci), senza_push)
    return voci


def chiave(voce: dict) -> tuple:
    """Identifica un commit: repo e sha se pubblico, ore di autore e di push se privato."""
    if voce["repo"]:
        return (voce["repo"], voce["sha"])
    return (None, voce["autore"], voce["push"])


def unisci(vecchi: list[dict], nuovi: list[dict]) -> list[dict]:
    """Aggiunge i commit nuovi a quelli salvati, senza togliere nulla.

    Un commit gia' salvato senza ora di push la prende se ora c'e'.
    """
    tutti = {chiave(voce): voce for voce in vecchi}
    for voce in nuovi:
        salvata = tutti.get(chiave(voce))
        if salvata is None:
            tutti[chiave(voce)] = voce
        elif salvata["push"] is None:
            salvata["push"] = voce["push"]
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
        push = push_github(nome, token)
        nuovi += raccogli_repo(nome, url, token, privato, push, autori)
        if not privato:
            indirizzi[nome] = f"https://github.com/{UTENTE_GITHUB}/{nome}"
    for percorso in CODEBERG:
        nome = percorso.split("/")[1]
        url = f"https://codeberg.org/{percorso}.git"
        nuovi += raccogli_repo(nome, url, None, False, push_codeberg(percorso), autori)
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
