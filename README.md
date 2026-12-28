# Orari dei miei progetti

Pagina che mostra quando mi dedico ai miei progetti personali. È su https://orari-commit.albgri.com/, con una riserva su https://albgri.github.io/orari-commit/.

Conta i commit dal 1° gennaio 2026, le ore con Claude, l'intelligenza artificiale con cui scrivo il codice, dall'11 novembre 2026 e i messaggi che gli scrivo dal 16 novembre 2026.

Un commit dice quando è nato e non quanto tempo c'è voluto, e le ore sono una stima ricavata dagli orari dei messaggi. La pagina descrive un'abitudine e non ha valore di prova.

## Cosa mostra

- Il selettore fra commit, ore con Claude e messaggi a Claude, che cambia tutto quello che sta sotto
- Una riga con il totale e i giorni con attività degli ultimi 12 mesi o, dal 2027, di un anno a scelta
- L'interruttore "Solo giorni feriali", che toglie da tutta la pagina i weekend, i festivi e i giorni liberi
- La griglia giorno della settimana per ora, con il filtro dei mesi. Con i commit il numero è la percentuale dei giorni che ne hanno almeno uno in quell'ora. Con ore e messaggi il numero è la media dei giorni con attività in quell'ora, e il colore dice quanto sono frequenti
- Il calendario dello stesso periodo diviso per mesi, con il totale del giorno in ogni casella e un punto sui festivi e sui giorni liberi dal lunedì al venerdì
- Al clic su un giorno, il suo mese con una riga di 24 ore per ogni giorno e il valore di ogni ora, che sul telefono compare al tocco. Un secondo clic sul giorno o "Chiudi" lo richiude
- La tabella dei progetti, con il totale e i mesi di ognuno. Quelli che non nomino hanno un numero al posto del nome. Al clic su un nome si aprono i suoi giorni, in un calendario come quello sopra

Le ore sono quelle di Roma. La pagina è in italiano e in inglese.

## Dati

Ogni notte una GitHub Action clona i miei repository su GitHub e Codeberg, fork esclusi, e raccoglie i commit di tutti i rami dal 2026. Per ogni commit salva l'ora dell'autore. Dei repository pubblici salva anche lo sha, che evita di contare due volte un commit presente su più rami. Dei privati salva solo l'ora.

`dati/commit.json` cresce soltanto, e un commit raccolto resta anche se sparisce dal repository. I giorni liberi stanno in `config/assenze.txt`, con la sola data. I festivi li calcola la pagina.

Ore e messaggi vengono dalle sessioni di Claude Code sul mio computer e arrivano nel repository una volta a settimana, in `dati/ore.json`. Il file contiene minuti e messaggi per giorno e ora e, per ogni progetto, solo il totale del giorno. Due interventi a non più di 15 minuti l'uno dall'altro contano come tempo continuo. Dopo una pausa più lunga il conteggio si ferma 5 minuti dopo la risposta di Claude, e mai oltre 15 minuti dall'intervento. Gli script che preparano il file restano fuori dal repository, perché leggono le conversazioni intere.

La raccolta dei commit è in `raccolta/raccogli.py`, con la sola libreria standard di Python. Il workflow è in `.github/workflows/aggiorna.yml`.

## Provarla in locale

Dalla cartella del repository:

    python -m http.server 8000

poi http://127.0.0.1:8000/. Non serve nessuna build.

## Licenza

[AGPL-3.0](LICENSE). I caratteri in `stile/caratteri/` hanno la loro licenza, SIL Open Font License 1.1 (file `OFL-*.txt`).
