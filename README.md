# Orari dei commit

Pagina che mostra a che ora faccio commit nei miei progetti personali, dal 1° gennaio 2026: https://orari-commit.albgri.com/ (riserva https://albgri.github.io/orari-commit/).

Misura l'ora in cui nasce un commit. Il lavoro fatto prima, a leggere o a provare, non lascia traccia, quindi la pagina descrive un'abitudine e non ha valore di prova.

## Cosa mostra

- Una riga con i commit e i giorni con commit degli ultimi 12 mesi o, dal 2027, di un anno a scelta
- L'interruttore "Solo giorni feriali", che toglie da numeri e griglia i weekend, i festivi e i giorni liberi
- La griglia giorno della settimana per ora, con la percentuale dei giorni che hanno almeno un commit in quell'ora e il filtro dei mesi
- Il calendario dello stesso periodo diviso per mesi, con il numero di commit in ogni casella e un punto sui festivi e sui giorni liberi dal lunedì al venerdì
- Al clic su un giorno, il suo mese con una riga di 24 ore per ogni giorno e il numero di commit di ogni ora, che sul telefono compare al tocco. Un secondo clic sul giorno o "Chiudi" lo richiude

Le ore sono quelle di Roma. La pagina è in italiano e in inglese.

## Dati

Ogni notte una GitHub Action clona i miei repository su GitHub e Codeberg, fork esclusi, e raccoglie i commit di tutti i rami dal 2026. Per ogni commit salva l'ora dell'autore. Dei repository pubblici salva anche lo sha, che evita di contare due volte un commit presente su più rami. Dei privati salva solo l'ora.

`dati/commit.json` cresce soltanto, e un commit raccolto resta anche se sparisce dal repository. I giorni liberi stanno in `config/assenze.txt`, con la sola data. I festivi li calcola la pagina.

La raccolta è in `raccolta/raccogli.py`, con la sola libreria standard di Python; il workflow in `.github/workflows/aggiorna.yml`.

## Provarla in locale

Dalla cartella del repository:

    python -m http.server 8000

poi http://127.0.0.1:8000/. Non serve nessuna build.

## Licenza

[AGPL-3.0](LICENSE). I caratteri in `stile/caratteri/` hanno la loro licenza, SIL Open Font License 1.1 (file `OFL-*.txt`).
