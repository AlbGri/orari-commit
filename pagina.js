'use strict';

const $ = s => document.querySelector(s);
// tutte le date e le ore sono quelle di Roma, per chiunque apra la pagina
const FUSO = 'Europe/Rome';
const INIZIO = 2026;
const PRIMO = `${INIZIO}-01-01`; // inizio della raccolta
const CHIAVE_LINGUA = 'orari-commit/lang';
const CHIAVE_TEMA = 'orari-commit/tema';
const COLORE_BARRA = { chiaro: '#f4f6fa', scuro: '#232025' }; // stile:consentito, i meta theme-color non leggono le variabili
// repo con un nome diverso dal progetto; null e' il repo privato, che compare con un numero
const REPO = { ro: 'ragnarok', pages: 'albgri-sito', null: '576' };
// cinque gradini di colore in ogni riquadro, fissi, cosi' mesi e anni si confrontano; il primo e'
// sempre "raro o poco" e un valore pari alla soglia sale al gradino. Gli altri stanno in MISURE
const GRADINI_QUOTA = [1, 10, 25, 50, 75]; // griglia, % dei giorni con attivita' in quell'ora

const leggi = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const salva = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* archivio del browser non disponibile */ } };

let lingua = leggi(CHIAVE_LINGUA) === 'en' ? 'en' : 'it';
let tema = document.documentElement.dataset.tema || null;

const tr = (it, en) => ({ it, en });
const TESTI = {
  titolo: tr('Orari dei miei progetti', 'My project times'),
  intro: tr('Quando mi dedico ai miei progetti personali, misurato in tre modi. Il codice lo scrivo con Claude, un\'intelligenza artificiale a cui chiedo per iscritto cosa fare.',
    'When I spend time on my personal projects, measured in three ways. I write the code with Claude, an artificial intelligence that I tell in writing what to do.'),
  comeLink: tr('Come leggere i dati', 'How to read the data'),
  misura: tr('Cosa misurare', 'What to measure'),
  feriali: tr('Solo giorni feriali', 'Weekdays only'),
  anni: tr('Periodo', 'Period'),
  ultimi: tr('Ultimi 12 mesi', 'Last 12 months'),
  calendario: tr('Calendario', 'Calendar'),
  legSegnato: tr('Giorno libero', 'Day off'),
  legPermesso: tr('Ore libere', 'Hours off'),
  chiudi: tr('Chiudi', 'Close'),
  giornoPerGiorno: tr('giorno per giorno (Roma)', 'day by day (Rome)'),
  festivo: tr('festivo', 'holiday'),
  libero: tr('giorno libero', 'day off'),
  liberoOre: tr('libero', 'time off'),
  griglia: tr('Giorno e ora', 'Day and hour'),
  perOra: tr('per giorno della settimana e ora (Roma)', 'by weekday and hour (Rome)'),
  in: tr('in', 'on'),
  su: tr('su', 'out of'),
  media: tr('media', 'mean'),
  inMedia: tr('in media', 'on average'),
  vuolDire: tr('vuol dire', 'means'),
  legRaro: tr('meno del 10% o un giorno solo', 'under 10% or a single day'),
  mesi: tr('Mesi', 'Months'),
  tuttiMesi: tr('Tutti i mesi', 'All months'),
  progetti: tr('Progetti', 'Projects'),
  progetto: tr('progetto', 'project'),
  interoPeriodo: tr('intero periodo', 'whole period'),
  totale: tr('totale', 'total'),
  somma: tr('somma', 'sum'),
  effettive: tr('ore effettive', 'actual hours'),
  come: tr('Come leggere', 'How to read'),
  comeComune: tr('Ore di Roma. Un punto segna i festivi e i giorni liberi che cadono dal lunedì al venerdì. "Solo giorni feriali" toglie da tutta la pagina i weekend, i festivi e i giorni liberi interi.',
    'Times are Rome time. A dot marks holidays and days off falling Monday to Friday. "Weekdays only" removes weekends, holidays and whole days off from the whole page.'),
  piede: tr('Codice su <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, licenza AGPL-3.0.',
    'Code on <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, AGPL-3.0 licence.'),
  errore: tr('<b>Dati non disponibili</b>, riprova più tardi.', '<b>Data unavailable</b>, try again later.'),
};
const t = chiave => TESTI[chiave][lingua];
const maiuscola = s => s[0].toUpperCase() + s.slice(1);
const due = n => String(n).padStart(2, '0');
const locale = () => (lingua === 'it' ? 'it-IT' : 'en-GB');
const somma = valori => (valori || []).reduce((s, x) => s + x, 0);

// ---- Le tre misure: testi, gradini e come si scrivono i valori. Il colore segue il numero scritto.
// I dati li aggiungono caricaCommit e caricaOre:
//   attivita: giorno -> 24 valori, commit o minuti o messaggi; progetti: nome o numero -> giorno -> totale
//   primo e ultimo: giorni da disegnare; primoProgetti: primo giorno diviso per progetto
//   fine: giorno e ora di Roma dell'ultima raccolta

const cifra = (x, min = 0, max = min) => new Intl.NumberFormat(locale(), { minimumFractionDigits: min, maximumFractionDigits: max }).format(x);
const intero = x => Math.max(1, Math.round(x));
// ore con un decimale; sotto i 3 minuti 0,1, perche' una conversazione breve resti visibile
const inOre = m => Math.max(1, Math.round(m / 6)) / 10;
const durata = m => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const nCommit = n => `${cifra(n)} ${lingua === 'en' && n !== 1 ? 'commits' : 'commit'}`;
const nMessaggi = n => `${cifra(n)} ${lingua === 'it' ? (n === 1 ? 'messaggio' : 'messaggi') : (n === 1 ? 'message' : 'messages')}`;

const COME_CLAUDE = tr('Entrano le conversazioni con Claude sul computer di casa, nei miei progetti personali. Arrivano qui una volta a settimana, di solito il lunedì, già ridotte a minuti e messaggi per ogni ora e a un totale al giorno per ogni progetto. Non pubblico né il testo delle conversazioni né gli orari precisi. I progetti che non nomino compaiono con un numero.',
  'It covers the conversations with Claude on my home computer, in my personal projects. They arrive here once a week, usually on Monday, already reduced to minutes and messages for each hour and to a daily total for each project. I publish neither the text of the conversations nor the exact times. Projects I do not name appear with a number.');

const MISURE = {
  commit: {
    nome: tr('Commit', 'Commits'),
    spiega: tr('Ogni commit è un salvataggio del codice. Sono raccolti ogni notte da GitHub e Codeberg, dal 1° gennaio 2026.',
      'Each commit is a save of the code. They are collected every night from GitHub and Codeberg, since 1 January 2026.'),
    come: [
      tr('Ogni commit compare nel giorno e nell\'ora in cui l\'ho salvato, presi dall\'orologio del computer su cui lavoro.',
        'Each commit appears on the day and at the hour I saved it, taken from the clock of the computer I work on.'),
      tr('Un commit può raccogliere il lavoro di più giorni, quindi i numeri descrivono un\'abitudine e non hanno valore di prova.',
        'One commit can gather several days of work, so the numbers describe a habit and carry no weight as evidence.'),
      tr('Nella griglia ogni numero è una percentuale di giorni. Un 20 la domenica alle 15 vuol dire che una domenica su cinque, nei mesi scelti, ha almeno un commit fra le 15 e le 16. Più commit nella stessa ora contano una volta sola. Se il giorno con commit è uno solo, il colore resta il primo della legenda, perché in un mese un lunedì su quattro fa già 25%. Nel calendario e nel mese il numero è quello dei commit.',
        'Each number in the grid is a percentage of days. A 20 on Sunday at 15 means that one Sunday in five, in the chosen months, has at least one commit between 15:00 and 16:00. Several commits in the same hour count once. If only one day has commits, the colour stays the first in the legend, because in a single month one Monday in four already makes 25%. In the calendar and the month view the number is the count of commits.'),
      tr('Entrano tutti i miei repository su GitHub e Codeberg, fork esclusi. Di ogni commit compaiono l\'ora e il progetto, con un numero al posto del nome per quelli che non nomino. Un commit raccolto resta qui anche se sparisce dal repository.',
        'It covers all my repositories on GitHub and Codeberg, forks excluded. Each commit shows its time and its project, with a number in place of the name for those I do not name. A collected commit stays here even if it disappears from the repository.'),
    ],
    nessuna: tr('nessun commit', 'no commits'),
    totale: n => n,
    cosa: n => tr('commit', n === 1 ? 'commit' : 'commits'),
    arrotonda: n => n,
    scriviGiorno: n => cifra(n),
    scriviMese: n => cifra(n),
    testoOra: nCommit,
    testoGiorno: nCommit,
    testoMese: nCommit,
    gradiniOra: [1, 2, 3, 5, 8],
    gradini: [1, 3, 6, 11, 21],
    gradiniMese: [1, 5, 20, 50, 100],
    legOra: tr('Commit nell\'ora', 'Commits in the hour'),
    legGiorno: tr('Commit al giorno', 'Commits per day'),
    legMese: tr('Commit nel mese', 'Commits in the month'),
    legQuota: tr('Giorni con commit nell\'ora', 'Days with a commit in the hour'),
    grigliaNota: tr('Percentuale dei giorni con almeno un commit', 'Percentage of days with at least one commit'),
    meseNota: tr('Commit per ora', 'Commits per hour'),
    progettiNota: tr('Commit per progetto e mese', 'Commits by project and month'),
  },
  ore: {
    nome: tr('Ore con Claude', 'Hours with Claude'),
    spiega: tr('Il tempo passato con Claude, ricavato dagli orari in cui gli scrivo. Le pause fino a 15 minuti contano, quelle più lunghe no.',
      'The time spent with Claude, worked out from the times I write to it. Breaks of up to 15 minutes count, longer ones do not.'),
    come: [
      tr('Le ore partono da ogni mio intervento, cioè un messaggio a Claude, una conferma che mi chiede o un\'interruzione. Se fra due interventi passano al massimo 15 minuti conta tutto il tempo in mezzo. Dopo una pausa più lunga il conteggio si ferma 5 minuti dopo la fine della risposta, e mai oltre 15 minuti dall\'intervento.',
        'The hours start from each action of mine, that is a message to Claude, a confirmation it asks for or an interruption. If at most 15 minutes pass between two actions, all the time in between counts. After a longer break the count stops 5 minutes after the end of the answer, and never more than 15 minutes after the action.'),
      tr('Due conversazioni aperte insieme contano una volta sola. Nella tabella dei progetti ognuno conta invece tutto il suo tempo, quindi la somma supera le ore effettive. Il tempo in cui provo o leggo qualcosa senza scrivere a Claude resta fuori se supera i 15 minuti, e per questo le ore sono una stima.',
        'Two conversations open together count once. In the project table each one counts all of its time instead, so the sum exceeds the actual hours. Time spent trying or reading something without writing to Claude is left out if it exceeds 15 minutes, which makes the hours an estimate.'),
      tr('Nella griglia il numero dice quanto e il colore quanto spesso. Un 41 il lunedì alle 22 vuol dire che, nei lunedì in cui a quell\'ora c\'ero, ho passato con Claude in media 41 minuti fra le 22 e le 23. Il colore dice in quanti lunedì è successo, e con uno solo resta il primo della legenda. Anche la media del giorno intero, accanto al suo nome o in fondo alla colonna, lascia fuori i giorni senza Claude. Non conta nemmeno il giorno dell\'ultima raccolta, che è ancora a metà. Nel calendario e nel mese numero e colore dicono la stessa cosa, le ore del giorno o i minuti dell\'ora.',
        'In the grid the number shows how long and the colour how often. A 41 on Monday at 22 means that, on the Mondays when I was there at that hour, I spent 41 minutes on average with Claude between 22:00 and 23:00. The colour shows on how many Mondays it happened, and with a single one it stays the first in the legend. The mean of the whole day, next to its name or below the column, also leaves out the days without Claude. The day of the last collection does not count either, because it is not over yet. In the calendar and the month view number and colour say the same thing, the hours of the day or the minutes of the hour.'),
      COME_CLAUDE,
    ],
    nessuna: tr('nessuna ora con Claude', 'no hours with Claude'),
    totale: m => Math.round(m / 60),
    cosa: n => tr(n === 1 ? 'ora con Claude' : 'ore con Claude', n === 1 ? 'hour with Claude' : 'hours with Claude'),
    arrotonda: inOre,
    scriviGiorno: h => cifra(h, 0, h < 10 ? 1 : 0), // da 10 ore in su il decimale non sta nella casella del telefono
    scriviMese: h => cifra(h, 1),
    unita: ' h',
    unitaEstesa: tr('ore', 'hours'),
    testoOra: m => `${m} min`,
    testoGiorno: durata,
    testoMese: h => `${cifra(h, 1)} h`,
    gradiniOra: [1, 15, 30, 45, 60],
    gradini: [0.1, 1, 2, 4, 8],
    gradiniMese: [0.1, 2, 5, 10, 20],
    testiOra: ['1-14', '15-29', '30-44', '45-59', '60 min'],
    testiGradini: ['<1 h', '1-2 h', '2-4 h', '4-8 h', '8+ h'],
    testiMese: ['<2 h', '2-5 h', '5-10 h', '10-20 h', '20+ h'],
    legOra: tr('Minuti con Claude nell\'ora', 'Minutes with Claude in the hour'),
    legGiorno: tr('Ore con Claude al giorno', 'Hours with Claude per day'),
    legMese: tr('Ore nel mese', 'Hours in the month'),
    legQuota: tr('Giorni con Claude nell\'ora', 'Days with Claude in the hour'),
    legNumero: tr('Il numero è la media dei minuti in quei giorni', 'The number is the mean of the minutes on those days'),
    grigliaNota: tr('Minuti con Claude in media, nei giorni in cui a quell\'ora c\'ero', 'Mean minutes with Claude, on days when I was there at that hour'),
    meseNota: tr('Minuti con Claude per ora', 'Minutes with Claude per hour'),
    progettiNota: tr('Ore con Claude per progetto e mese', 'Hours with Claude by project and month'),
  },
  messaggi: {
    nome: tr('Messaggi a Claude', 'Messages to Claude'),
    spiega: tr('Quante volte scrivo a Claude. I messaggi dicono quanto è fitta la conversazione, le ore quanto dura.',
      'How many times I write to Claude. The messages show how dense the conversation is, the hours how long it lasts.'),
    come: [
      tr('Conta ogni messaggio che scrivo a Claude, anche quelli mandati mentre sta ancora rispondendo. Le conferme date con un clic e le interruzioni restano fuori.',
        'Every message I write to Claude counts, including those sent while it is still answering. Confirmations given with a click and interruptions are left out.'),
      tr('Un messaggio può essere una parola o una pagina, quindi il numero non dice quanto ho scritto né quanto tempo è passato.',
        'A message can be one word or one page, so the number does not show how much I wrote or how much time went by.'),
      tr('Nella griglia il numero dice quanti e il colore quanto spesso. Un 6 il lunedì alle 22 vuol dire che, nei lunedì con messaggi a quell\'ora, ne ho scritti in media 6 fra le 22 e le 23. Il colore dice in quanti lunedì è successo, e con uno solo resta il primo della legenda. Anche la media del giorno intero, accanto al suo nome o in fondo alla colonna, lascia fuori i giorni senza messaggi. Non conta nemmeno il giorno dell\'ultima raccolta, che è ancora a metà. Nel calendario e nel mese numero e colore dicono la stessa cosa, i messaggi del giorno o dell\'ora.',
        'In the grid the number shows how many and the colour how often. A 6 on Monday at 22 means that, on the Mondays with messages at that hour, I wrote 6 on average between 22:00 and 23:00. The colour shows on how many Mondays it happened, and with a single one it stays the first in the legend. The mean of the whole day, next to its name or below the column, also leaves out the days without messages. The day of the last collection does not count either, because it is not over yet. In the calendar and the month view number and colour say the same thing, the messages of the day or of the hour.'),
      COME_CLAUDE,
    ],
    nessuna: tr('nessun messaggio', 'no messages'),
    totale: n => n,
    cosa: n => tr(n === 1 ? 'messaggio a Claude' : 'messaggi a Claude', n === 1 ? 'message to Claude' : 'messages to Claude'),
    arrotonda: intero,
    scriviGiorno: n => cifra(n),
    scriviMese: n => cifra(n),
    unita: '',
    unitaEstesa: tr('messaggi', 'messages'),
    testoOra: nMessaggi,
    testoGiorno: nMessaggi,
    testoMese: nMessaggi,
    gradiniOra: [1, 4, 8, 16, 31],
    gradini: [1, 11, 26, 51, 101],
    gradiniMese: [1, 20, 50, 100, 200],
    legOra: tr('Messaggi nell\'ora', 'Messages in the hour'),
    legGiorno: tr('Messaggi al giorno', 'Messages per day'),
    legMese: tr('Messaggi nel mese', 'Messages in the month'),
    legQuota: tr('Giorni con messaggi nell\'ora', 'Days with messages in the hour'),
    legNumero: tr('Il numero è la media dei messaggi in quei giorni', 'The number is the mean of the messages on those days'),
    grigliaNota: tr('Messaggi in media nei giorni con messaggi in quell\'ora', 'Mean messages on days with messages in that hour'),
    meseNota: tr('Messaggi per ora', 'Messages per hour'),
    progettiNota: tr('Messaggi a Claude per progetto e mese', 'Messages to Claude by project and month'),
  },
};

// bandiere disegnate: su Windows le emoji delle bandiere diventano due lettere
const BANDIERE = {
  EN: '<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#012169"/><path d="M0 0l60 40M60 0L0 40" stroke="#fff" stroke-width="8"/>' // stile:consentito
    + '<path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="12"/>' // stile:consentito
    + '<path d="M30 0v40M0 20h60" stroke="#c8102e" stroke-width="7"/></svg>', // stile:consentito
  IT: '<svg viewBox="0 0 3 2" aria-hidden="true"><rect width="1" height="2" fill="#009246"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ce2b37"/></svg>', // stile:consentito
};

// ---- Date: chiavi "AAAA-MM-GG" nell'ora di Roma

const PARTI = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function roma(data) {
  const p = Object.fromEntries(PARTI.formatToParts(data).map(x => [x.type, x.value]));
  return { giorno: `${p.year}-${p.month}-${p.day}`, ora: Number(p.hour), hhmm: `${p.hour}:${p.minute}` };
}
const daChiave = k => new Date(k + 'T12:00:00Z');
const chiave = d => d.toISOString().slice(0, 10);
const giornoSettimana = k => (daChiave(k).getUTCDay() + 6) % 7; // lunedi' = 0
const spostaGiorni = (k, n) => chiave(new Date(daChiave(k).getTime() + n * 864e5));

function dataLunga(k) {
  const d = daChiave(k), g = d.getUTCDate();
  const nome = opz => new Intl.DateTimeFormat(locale(), { ...opz, timeZone: 'UTC' }).format(d);
  const sett = nome({ weekday: 'long' });
  if (lingua === 'en') return `${sett} ${g} ${nome({ month: 'long' })} ${d.getUTCFullYear()}`;
  return `${maiuscola(sett)} ${g === 1 ? '1°' : g} ${nome({ month: 'long' })} ${d.getUTCFullYear()}`;
}
const dataBreve = k => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(daChiave(k));
const nomeGiorno = (i, forma) => new Intl.DateTimeFormat(locale(), { weekday: forma, timeZone: 'UTC' })
  .format(daChiave(spostaGiorni('2026-01-05', i))); // 5/1/2026 e' un lunedi'

// Pasqua gregoriana (algoritmo di Meeus): serve per Pasquetta
function pasqua(anno) {
  const a = anno % 19, b = Math.floor(anno / 100), c = anno % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31), giorno = ((h + l - 7 * m + 114) % 31) + 1;
  return chiave(new Date(Date.UTC(anno, mese - 1, giorno, 12)));
}
const festiviCache = new Map();
function festivi(anno) {
  if (!festiviCache.has(anno)) {
    const fissi = ['01-01', '01-06', '04-25', '05-01', '06-02', '06-29', '08-15', '11-01', '12-08', '12-25', '12-26'];
    // il 4 ottobre e' festa nazionale dal 2026
    if (anno >= 2026) fissi.push('10-04');
    festiviCache.set(anno, new Set([...fissi.map(f => `${anno}-${f}`), spostaGiorni(pasqua(anno), 1)]));
  }
  return festiviCache.get(anno);
}

// ---- Dati

let assenze = new Map(); // giorno -> fascia ("09:30-11:00") o null per il giorno intero

function leggiAssenze(testo) {
  const m = new Map();
  for (const riga of testo.split(/\r?\n/)) {
    const r = riga.trim();
    if (!r || r.startsWith('#')) continue;
    const [data, fascia] = r.split(/\s+/);
    if (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}-\d{2}:\d{2})?$/.test(fascia ? `${data} ${fascia}` : data)) { console.warn('Riga di assenze.txt non valida:', r); continue; }
    m.set(data, fascia || null);
  }
  return m;
}

function caricaCommit(dati) {
  const attivita = new Map(), progetti = new Map();
  dati.commit.forEach(c => {
    const { giorno, ora } = roma(new Date(c.autore));
    const id = REPO[c.repo] || c.repo;
    if (!attivita.has(giorno)) attivita.set(giorno, new Array(24).fill(0));
    attivita.get(giorno)[ora]++;
    if (!progetti.has(id)) progetti.set(id, new Map());
    progetti.get(id).set(giorno, (progetti.get(id).get(giorno) || 0) + 1);
  });
  // i giorni dopo l'ultima raccolta non si disegnano, perche' vuoti sembrerebbero giorni senza attivita'
  const fine = roma(new Date(dati.aggiornato));
  Object.assign(MISURE.commit, { attivita, progetti, primo: PRIMO, ultimo: fine.giorno, primoProgetti: PRIMO, fine });
}

// ore e messaggi arrivano dal computer di casa una volta a settimana
function caricaOre(dati) {
  const fine = roma(new Date(dati.aggiornato));
  const primoProgetti = Object.values(dati.progetti).flatMap(giorni => Object.keys(giorni)).sort()[0];
  [['ore', dati.minuti], ['messaggi', dati.messaggi]].forEach(([nome, giorni], i) => {
    const progetti = new Map(Object.entries(dati.progetti).map(([id, totali]) =>
      [id, new Map(Object.entries(totali).map(([k, v]) => [k, v[i]]))]));
    Object.assign(MISURE[nome], { attivita: new Map(Object.entries(giorni)), progetti, primo: Object.keys(giorni).sort()[0],
      ultimo: fine.giorno, primoProgetti, fine });
  });
}

function tipo(k) {
  // il weekend prima di tutto: un festivo o un giorno libero di sabato o domenica non toglie niente al lavoro
  if (giornoSettimana(k) >= 5) return 'weekend';
  if (festivi(Number(k.slice(0, 4))).has(k)) return 'festivo';
  if (assenze.has(k)) return assenze.get(k) ? 'parziale' : 'libero';
  return 'feriale';
}
const feriale = k => ['feriale', 'parziale'].includes(tipo(k));
const segnato = k => ['festivo', 'libero', 'parziale'].includes(tipo(k));
function tipoTesto(k) {
  const ti = tipo(k);
  if (ti === 'festivo') return t('festivo');
  if (ti === 'libero') return t('libero');
  if (ti === 'parziale') return `${t('liberoOre')} ${assenze.get(k)}`;
  return '';
}

// ---- Stato

const oggi = roma(new Date()).giorno;
let misura = MISURE.commit;
let anno = null; // null = ultimi 12 mesi, cosi' a gennaio la pagina non riparte vuota
let soloFeriali = false;
let scelto = null;
let progetto = null; // progetto con i giorni aperti sotto la sua riga
let mesi = new Set(); // mesi scelti per la griglia, "AAAA-MM"; vuoto = tutti quelli del periodo

const inScelta = k => !soloFeriali || feriale(k);
// ore e messaggi: una raccolta a settimana, e nella griglia il numero e' una media
const conClaude = () => misura !== MISURE.commit;

// ---- Disegno

// "8 novembre 2026", senza il giorno della settimana
const dataSola = k => dataLunga(k).replace(/^\S+ /, '');
// "dal 9 novembre", "dall'8 novembre"
const conArticolo = (preposizione, data) => preposizione + (/^(8|11) /.test(data) ? 'l\'' : ' ') + data;
// da quando a quando ci sono dati nel periodo scelto: gli stessi giorni che il totale accanto somma
function periodoDati(primo) {
  const giorni = mesiPeriodo(primo, misura.ultimo).flatMap(m => giorniMese(`${m}-01`)).filter(k => k >= primo);
  const da = giorni[0], a = giorni[giorni.length - 1];
  const inizio = da.slice(0, 4) === a.slice(0, 4) ? dataSola(da).replace(/ \d+$/, '') : dataSola(da);
  return lingua === 'it' ? `${conArticolo('dal', inizio)} ${conArticolo('al', dataSola(a))}` : `from ${inizio} to ${dataSola(a)}`;
}

function testiFissi() {
  document.documentElement.lang = lingua;
  document.title = t('titolo');
  document.querySelectorAll('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t); });
  document.querySelectorAll('[data-come]').forEach((el, i) => { el.textContent = misura.come[i][lingua]; });
  $('#spiega').textContent = misura.spiega[lingua];
  $('#anni').setAttribute('aria-label', t('anni'));
  const altra = lingua === 'it' ? 'EN' : 'IT';
  $('#lingua').innerHTML = BANDIERE[altra] + `<span class="et">${altra}</span>`;
  $('#lingua').setAttribute('aria-label', altra === 'EN' ? 'Read in English' : 'Leggi in italiano');
  if (misura.fine) {
    const { giorno, hhmm } = misura.fine;
    const testo = lingua === 'it'
      ? `Dati aggiornati ${conArticolo('al', dataSola(giorno))}, ${hhmm} (Roma)`
      : `Data updated ${dataSola(giorno)}, ${hhmm} (Rome)`;
    $('#aggiornato').textContent = testo;
    $('#aggiornato-telefono').textContent = testo;
  }
}

function selettore() {
  const box = $('#misura');
  box.hidden = !MISURE.ore.fine;
  box.setAttribute('aria-label', t('misura'));
  box.innerHTML = Object.entries(MISURE).map(([k, m]) =>
    `<button type="button" class="btn" data-misura="${k}" aria-pressed="${m === misura}">${m.nome[lingua]}</button>`).join('');
}

function aspettoTema() {
  const scuro = (tema || (matchMedia('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro')) === 'scuro';
  if (tema) document.documentElement.dataset.tema = tema;
  const etichetta = lingua === 'it' ? (scuro ? 'Chiaro' : 'Scuro') : (scuro ? 'Light' : 'Dark');
  $('#tema .et').textContent = etichetta;
  $('#tema').setAttribute('aria-label', lingua === 'it' ? `Passa al tema ${etichetta.toLowerCase()}`
    : `Switch to ${etichetta.toLowerCase()} theme`);
  // con un tema scelto a mano la barra del telefono prende il suo colore, se no vince quello del sistema
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    m.content = tema ? COLORE_BARRA[tema] : (m.media.includes('dark') ? COLORE_BARRA.scuro : COLORE_BARRA.chiaro);
  });
}

// ---- Periodo: gli ultimi 12 mesi, quello in corso compreso, o un anno

// mesi "AAAA-MM" del periodo, dal primo all'ultimo giorno per cui ci sono dati
function mesiPeriodo(primo, ultimo) {
  const a = anno || Number(oggi.slice(0, 4));
  const m = anno ? 0 : Number(oggi.slice(5, 7)) - 12;
  return Array.from({ length: 12 }, (_, i) => chiave(new Date(Date.UTC(a, m + i, 1, 12))).slice(0, 7))
    .filter(k => k >= primo.slice(0, 7) && k <= ultimo.slice(0, 7));
}
// con un anno solo i 12 mesi sono quell'anno: niente pulsanti, e il suo nome sta nella riga dei numeri
const unAnno = oggi.startsWith(`${INIZIO}-`);
const nomeDelMese = (mese, opzioni) => new Intl.DateTimeFormat(locale(), { ...opzioni, timeZone: 'UTC' }).format(daChiave(`${mese}-01`));
// nome del mese i dell'elenco; con mesi di due anni diversi l'anno sta sul primo e su ogni gennaio
function nomeMese(elenco, i, forma) {
  const conAnno = elenco[0].slice(0, 4) !== elenco[elenco.length - 1].slice(0, 4) && (!i || elenco[i].endsWith('-01'));
  return nomeDelMese(elenco[i], { month: forma, ...(conAnno && { year: 'numeric' }) });
}

function anni() {
  const elenco = [''];
  for (let a = Number(oggi.slice(0, 4)); a >= INIZIO; a--) elenco.push(a);
  const box = $('#anni');
  box.hidden = unAnno;
  box.innerHTML = elenco.map(a =>
    `<button type="button" class="btn" data-anno="${a}" aria-pressed="${(a || null) === anno}">${a || t('ultimi')}</button>`).join('');
}

function numeri() {
  const { attivita, primo, ultimo, fine } = misura;
  const elenco = mesiPeriodo(primo, ultimo);
  if (!elenco.length) {
    // a inizio anno, prima della prima raccolta: uno zero sembrerebbe un periodo senza attivita'
    const data = dataSola(fine.giorno);
    $('#sintesi').textContent = lingua === 'it' ? `Ancora nessun dato, l'ultima raccolta è ${conArticolo('del', data)}`
      : `No data yet, the last collection was on ${data}`;
    return;
  }
  const giorni = [...attivita.keys()].filter(k => elenco.includes(k.slice(0, 7)) && inScelta(k));
  const n = misura.totale(giorni.reduce((s, k) => s + somma(attivita.get(k)), 0));
  const g = giorni.length;
  const b = x => `<b>${cifra(x)}</b>`;
  const inGiorni = lingua === 'it' ? `in ${b(g)} ${g === 1 ? 'giorno' : 'giorni'}` : `on ${b(g)} ${g === 1 ? 'day' : 'days'}`;
  const quando = conClaude() ? `, ${periodoDati(primo)}` : unAnno ? ` ${lingua === 'it' ? 'nel' : 'in'} ${INIZIO}` : '';
  $('#sintesi').innerHTML = `${b(n)} ${misura.cosa(n)[lingua]} ${inGiorni}${quando}`;
}

const livello = (n, gradini) => gradini.filter(s => n >= s).length;
// testi della legenda: [1, 3, 6, 11, 21] -> 1-2, 3-5, 6-10, 11-20, 21+
const intervalli = gradini => gradini.map((s, j) =>
  (j < gradini.length - 1 ? (gradini[j + 1] - 1 > s ? `${s}-${gradini[j + 1] - 1}` : `${s}`) : `${s}+`));
function legenda(dove, titolo, testi, altro = '') {
  $(dove).innerHTML = `<span>${titolo}</span>`
    + testi.map((s, j) => `<span><i class="campione l${j + 1}"></i>${s}</span>`).join('') + altro;
}
const legSegnato = () => `<span><i class="punto"></i>${t('legSegnato')}</span>`;

// giorni del mese di k, dal primo all'ultimo per cui ci sono dati
function giorniMese(k) {
  const elenco = [];
  for (let g = k.slice(0, 8) + '01'; g.slice(0, 7) === k.slice(0, 7) && g <= misura.ultimo; g = spostaGiorni(g, 1)) {
    if (g >= misura.primo) elenco.push(g);
  }
  return elenco;
}

// "a gennaio", "da aprile ad agosto"
function inMesi(primo, ultimo) {
  if (lingua === 'en') return primo === ultimo ? `in ${primo}` : `from ${primo} to ${ultimo}`;
  const a = `${ultimo.startsWith('a') ? 'ad' : 'a'} ${ultimo}`;
  return primo === ultimo ? a : `da ${primo} ${a}`;
}

// il periodo a mesi, come un calendario da muro, per il totale o per un progetto. I mesi futuri o prima dei
// dati non ci sono; quelli senza attivita' stanno in una riga, perche' un salto da marzo a settembre
// passerebbe inosservato
function mesiMuro(primo, attivi, casella) {
  const iniziali = Array.from({ length: 7 }, (_, i) => `<span class="iniziale">${nomeGiorno(i, 'narrow')}</span>`).join('');
  const parti = [];
  let fermi = [];
  const scriviFermi = () => {
    if (!fermi.length) return;
    parti.push(`<p class="tenue fermi">${maiuscola(misura.nessuna[lingua])} ${inMesi(fermi[0], fermi[fermi.length - 1])}</p>`);
    fermi = [];
  };
  mesiPeriodo(primo, misura.ultimo).forEach((mese, i, elenco) => {
    const giorni = giorniMese(`${mese}-01`).filter(k => k >= primo);
    if (!giorni.some(k => attivi.get(k))) { fermi.push(nomeMese(elenco, i, 'long')); return; }
    scriviFermi();
    const nome = maiuscola(nomeMese(elenco, i, 'long'));
    parti.push(`<div class="mese" role="group" aria-label="${nome}"><span class="nome">${nome}</span>${iniziali}${giorni.map(casella).join('')}</div>`);
  });
  scriviFermi();
  return parti.join('');
}

// attributi e numero della casella di un giorno. Un giorno tolto da "Solo giorni feriali" resta disegnato,
// vuoto e senza valore nel testo
function casellaGiorno(k, valore) {
  const conta = inScelta(k);
  const totale = conta ? valore : 0;
  const n = totale && misura.arrotonda(totale);
  const testo = [dataLunga(k), tipoTesto(k), conta && (n ? misura.testoGiorno(totale) : misura.nessuna[lingua])].filter(Boolean).join(', ');
  return { numero: n ? misura.scriviGiorno(n) : '', attributi: `class="giorno l${livello(n, misura.gradini)}${segnato(k) ? ' segnato' : ''}" `
    + `style="grid-column: ${giornoSettimana(k) + 1}" title="${testo}" aria-label="${testo}"` };
}
const legendaGiorni = dove => legenda(dove, misura.legGiorno[lingua], misura.testiGradini || intervalli(misura.gradini), legSegnato());

function calendario() {
  const cal = $('#cal');
  cal.innerHTML = mesiMuro(misura.primo, misura.attivita, k => {
    const { numero, attributi } = casellaGiorno(k, somma(misura.attivita.get(k)));
    return `<button type="button" ${attributi} data-g="${k}" aria-pressed="${k === scelto}" tabindex="-1">${numero}</button>`; // stile:consentito, e' una casella
  });
  const primoFuoco = cal.querySelector('[aria-pressed="true"]') || cal.querySelector('.giorno');
  if (primoFuoco) primoFuoco.tabIndex = 0;
  legendaGiorni('#legenda-cal');
}

// il mese del giorno scelto, una riga di 24 ore per giorno; le ore sopra e sotto, perche' le righe sono tante
function dettaglio() {
  // compare solo dopo il clic su un giorno
  $('#giorno').hidden = !scelto;
  if (!scelto) return;
  const { attivita, primo, ultimo, gradiniOra } = misura;
  const giorni = giorniMese(scelto);
  const parti = [etichetteOre(1, ' alto')];
  let riga = 2;
  giorni.forEach(k => {
    // un po' di spazio prima di ogni lunedi': le settimane si staccano
    if (riga > 2 && giornoSettimana(k) === 0) parti.push(`<span class="pausa" style="grid-row: ${riga++}"></span>`);
    if (k === scelto) parti.push(`<span class="scelta" style="grid-area: ${riga} / 1 / auto / -1"></span>`);
    parti.push(nomiRiga(riga, nomeRigaMese(k), k === scelto ? 'scelto' : ''));
    const conta = inScelta(k);
    for (let h = 0; h < 24; h++) {
      const n = conta ? attivita.get(k)?.[h] || 0 : 0;
      const testo = [dataBreve(k), tipoTesto(k), fasciaOra(h), conta && (n ? misura.testoOra(n) : misura.nessuna[lingua])].filter(Boolean).join(', ');
      parti.push(cellaOra(riga, h, { numero: n, gradino: livello(n, gradiniOra), testo }, inPermesso(k, h) ? ' permesso' : ''));
    }
    riga++;
  });
  const box = $('#striscia');
  box.innerHTML = parti.join('') + etichetteOre(riga);
  box.dataset.righe = riga;
  $('#giorno-titolo').textContent = maiuscola(nomeDelMese(scelto.slice(0, 7), { month: 'long', year: 'numeric' }));
  // un mese in cui i dati iniziano o si fermano e' tagliato: la nota dice perche'
  const tagliato = !giorni[0].endsWith('-01') || (scelto.slice(0, 7) === ultimo.slice(0, 7) && ultimo < oggi);
  $('#giorno-nota').textContent = `${misura.meseNota[lingua]}, ${t('giornoPerGiorno')}${tagliato ? `, ${periodoDati(primo)}` : ''}.`;
  legenda('#legenda-giorno', misura.legOra[lingua], misura.testiOra || intervalli(gradiniOra), legSegnato()
    + (giorni.some(k => tipo(k) === 'parziale') ? `<span><i class="campione permesso"></i>${t('legPermesso')}</span>` : ''));
}

// ---- Righe di ore: la griglia e la striscia del mese usano le stesse celle. Il posto sta in --g
// (riga del giorno) e --h (colonna dell'ora), cosi' sul telefono il foglio di stile gira la griglia

const fasciaOra = h => `${due(h)}-${due(h + 1)}`;
const cellaOra = (riga, h, c, classe = '') => `<span class="ora l${c.gradino}${classe}" style="--g: ${riga}; --h: ${h + 2}" `
  + `title="${c.testo}" role="img" aria-label="${c.testo}">${c.numero || ''}</span>`;
const etichetteOre = (riga, classe = '') => Array.from({ length: 24 }, (_, h) =>
  `<span class="h${h % 3 ? ' fitta' : ''}${classe}" style="--g: ${riga}; --h: ${h + 2}">${h}</span>`).join('');
// il nome del giorno ai due capi della riga, cosi' una cella lontana dal primo resta vicina al secondo
const nomiRiga = (riga, nome, classe = '') => ['', ' destra'].map(lato =>
  `<span class="gs${lato}${classe && ' ' + classe}" style="--g: ${riga}">${nome}</span>`).join('');
const nomeRigaMese = k => `${nomeGiorno(giornoSettimana(k), 'short')} ${daChiave(k).getUTCDate()}`
  + (segnato(k) ? '<i class="punto"></i>' : '');

// ore toccate da un permesso, anche solo in parte: "09:30-11:00" tocca le 9 e le 10
function inPermesso(k, h) {
  if (tipo(k) !== 'parziale') return false;
  const [da, a] = assenze.get(k).split('-');
  return da < `${due(h + 1)}:00` && a > `${due(h)}:00`;
}

// solo i mesi con dati; quelli senza attivita' restano ma spenti, perche' la griglia sarebbe vuota
function pulsantiMesi() {
  const elenco = mesiPeriodo(misura.primo, misura.fine.giorno);
  const attivi = new Set([...misura.attivita.keys()].map(k => k.slice(0, 7)));
  mesi = new Set([...mesi].filter(m => elenco.includes(m) && attivi.has(m)));
  const box = $('#mesi');
  box.hidden = elenco.length < 2;
  box.setAttribute('aria-label', t('mesi'));
  box.innerHTML = `<button type="button" class="btn" data-mese="tutti" aria-pressed="${!mesi.size}">${t('tuttiMesi')}</button>`
    + elenco.map((m, i) => `<button type="button" class="btn" data-mese="${m}" aria-pressed="${mesi.has(m)}"`
      + `${attivi.has(m) ? '' : ' disabled'}>${nomeMese(elenco, i, 'short')}</button>`).join('');
}

// giorni del periodo e dei mesi scelti fino all'ultima raccolta
function giorniPeriodo() {
  const { primo, fine } = misura;
  return mesiPeriodo(primo, fine.giorno).filter(m => !mesi.size || mesi.has(m))
    .flatMap(m => giorniMese(`${m}-01`)).filter(k => k <= fine.giorno);
}
function suSettimane(giorni) {
  const n = giorni && Math.max(1, Math.round(giorni / 7));
  return lingua === 'it' ? `su ${n} ${n === 1 ? 'settimana' : 'settimane'}` : `over ${n} ${n === 1 ? 'week' : 'weeks'}`;
}

// per ogni giorno della settimana e ora: su quanti giorni si conta, e i valori di quelli con attivita'
function calcolaGriglia(periodo) {
  const { attivita, fine } = misura;
  const celle = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ giorni: 0, valori: [] })));
  periodo.filter(inScelta).forEach(k => {
    const ore = attivita.get(k) || [];
    celle[giornoSettimana(k)].forEach((c, h) => {
      // le ore non ancora raccolte non sono ore senza attivita'
      if (k === fine.giorno && h >= fine.ora && !ore[h]) return;
      c.giorni++;
      if (ore[h]) c.valori.push(ore[h]);
    });
  });
  return celle;
}
// il colore segue la percentuale gia' arrotondata; una cella con un giorno solo resta al primo
// gradino, se no in un mese un'eccezione sembrerebbe un'abitudine
const quota = c => c.valori.length && Math.max(1, Math.round(100 * c.valori.length / c.giorni));
const livelloQuota = c => (c.valori.length > 1 ? livello(quota(c), GRADINI_QUOTA) : c.valori.length);
// "3 domeniche"
function nGiorni(g, n) {
  const nome = nomeGiorno(g, 'long');
  if (n === 1) return `1 ${nome}`;
  if (lingua === 'en') return `${n} ${nome}s`;
  return `${n} ${g < 5 ? nome : ['sabati', 'domeniche'][g - 5]}`;
}

// il colore dice quanto spesso. Il numero dice lo stesso in percentuale con i commit, perche' quanti
// ne nascono non dice quanto si lavora; con ore e messaggi dice quanto, in media nei giorni con attivita'
function cellaGriglia(g, c) {
  const n = c.valori.length;
  // con i soli feriali un weekend non ha giorni da contare
  if (!c.giorni) return { testo: nomeGiorno(g, 'long') };
  if (!n) return { testo: `${misura.nessuna[lingua]} ${t('in')} ${nGiorni(g, c.giorni)}` };
  const media = intero(somma(c.valori) / n);
  const cosa = conClaude() ? `${t('inMedia')} ${misura.testoOra(media)},` : misura.nome[lingua].toLowerCase();
  return { numero: conClaude() ? media : quota(c),
    testo: `${cosa} ${t('in')} ${nGiorni(g, n)} ${t('su')} ${c.giorni} (${quota(c)}%)` };
}

function griglia() {
  const periodo = giorniPeriodo();
  $('#griglia-nota').textContent = `${misura.grigliaNota[lingua]}, ${t('perOra')}, ${suSettimane(periodo.length)}.`;
  $('#ore').innerHTML = calcolaGriglia(periodo).map((riga, g) => nomiRiga(g + 1, nomeGiorno(g, 'short'))
    + riga.map((c, h) => {
      const { numero, testo } = cellaGriglia(g, c);
      return cellaOra(g + 1, h, { numero, gradino: livelloQuota(c), testo: `${fasciaOra(h)}, ${testo}` });
    }).join('')).join('') + etichetteOre(8);
  const soglie = intervalli(GRADINI_QUOTA).slice(1).map(s => s.replace(/\+?$/, '%$&'));
  legenda('#legenda-ore', misura.legQuota[lingua], [t('legRaro'), ...soglie],
    conClaude() ? `<span>${misura.legNumero[lingua]}</span><span>${mediaGiorni(periodo)}</span>` : '');
}

// accanto al nome di destra la media del giorno intero e in quanti giorni; sul telefono in fondo alla colonna.
// Restituisce per la legenda un esempio preso dai dati, meglio se con giorni a zero, che la media esclude
function mediaGiorni(periodo) {
  const esempi = [];
  $('#ore').querySelectorAll('.gs.destra').forEach((nome, g) => {
    // il giorno dell'ultima raccolta e' ancora a meta'
    const giorni = periodo.filter(k => k < misura.fine.giorno && giornoSettimana(k) === g && inScelta(k));
    if (!giorni.length) return;
    const totali = giorni.map(k => somma(misura.attivita.get(k))).filter(Boolean);
    const quanti = `${totali.length}/${giorni.length}`;
    let valore = '', frase = '';
    if (totali.length) {
      const media = misura.scriviGiorno(misura.arrotonda(somma(totali) / totali.length));
      valore = media + misura.unita;
      frase = `${media} ${misura.unitaEstesa[lingua]} ${t('inMedia')}, ${t('in')} ${nGiorni(g, totali.length)} ${t('su')} ${giorni.length}`;
      esempi.push({ saltati: totali.length < giorni.length, testo: `${nome.textContent} ${valore} ${quanti} ${t('vuolDire')} ${frase}` });
    }
    nome.insertAdjacentHTML('beforeend', `<span class="media" title="${frase}">${valore && `<span>${valore}</span>`}<span class="su">${quanti}</span></span>`);
  });
  $('#ore').insertAdjacentHTML('beforeend', `<span class="nome-media">${t('media')}</span>`);
  return (esempi.find(x => x.saltati) || esempi[0])?.testo || '';
}

// una riga per progetto: il totale, che da' l'ordine, e i mesi. In fondo la somma e, per le ore,
// quelle effettive, perche' due progetti insieme contano tutti e due il loro tempo. Il progetto aperto ha
// i suoi giorni sotto la riga, senza il mese ora per ora: per ore e messaggi si pubblica solo il totale del giorno
function sezioneProgetti() {
  const { attivita, progetti, primoProgetti, ultimo, arrotonda, gradiniMese } = misura;
  const elenco = mesiPeriodo(primoProgetti, ultimo);
  const riga = (nome, giorni) => {
    const valori = new Array(elenco.length + 1).fill(0); // l'intero periodo, poi i mesi
    giorni.forEach((n, k) => {
      const i = elenco.indexOf(k.slice(0, 7));
      if (i < 0 || k < primoProgetti || !inScelta(k)) return;
      valori[0] += n;
      valori[i + 1] += n;
    });
    return { nome, valori };
  };
  const righe = [...progetti].map(([id, giorni]) => ({ id, giorni, ...riga(/^\d+$/.test(id) ? `${t('progetto')} ${id}` : id, giorni) }))
    .filter(r => r.valori[0]).sort((a, b) => b.valori[0] - a.valori[0]);
  $('#progetti').hidden = !righe.length;
  if (!righe.length) return;
  const conOre = misura === MISURE.ore;
  const fondo = [{ nome: t(conOre ? 'somma' : 'totale'), valori: righe[0].valori.map((_, i) => somma(righe.map(r => r.valori[i]))) }];
  if (conOre) fondo.push(riga(t('effettive'), new Map([...attivita].map(([k, ore]) => [k, somma(ore)]))));
  const aperto = righe.findIndex(r => r.id === progetto);
  const giorniAperti = ({ nome, giorni }) => `<div class="giorni-progetto" role="group" aria-label="${nome}" style="--g: ${aperto + 3}"><div class="cal">`
    + mesiMuro(primoProgetti, giorni, k => {
      const { numero, attributi } = casellaGiorno(k, giorni.get(k) || 0);
      return `<span role="img" ${attributi}>${numero}</span>`;
    }) + '</div><div class="legenda" id="legenda-progetto"></div></div>';
  const disegna = (r, j, classe) => {
    const g = j + 2 + (aperto >= 0 && j > aperto);
    const nome = r.id ? `<button type="button" class="gs nome-progetto" data-p="${r.id}" aria-expanded="${j === aperto}" style="--g: ${g}">${r.nome}</button>` // stile:consentito, e' un nome che si apre
      : `<span class="gs${classe}" style="--g: ${g}">${r.nome}</span>`;
    return nome + r.valori.map((totale, i) => {
      const n = totale && arrotonda(totale);
      const quando = i ? nomeDelMese(elenco[i - 1], { month: 'long', year: 'numeric' }) : t(r === fondo[0] && !conOre ? 'interoPeriodo' : 'totale');
      return cellaOra(g, i, { numero: n && misura.scriviMese(n), gradino: i && !classe ? livello(n, gradiniMese) : 0,
        testo: `${r.nome}, ${quando}, ${n ? misura.testoMese(n) : misura.nessuna[lingua]}` }, `${i ? '' : ' intero'}${classe}`);
    }).join('') + (j === aperto ? giorniAperti(r) : '');
  };
  const box = $('#pesi');
  box.style.setProperty('--mesi', elenco.length);
  box.classList.toggle('fitti', elenco.length > 6);
  box.dataset.righe = 1 + righe.length + fondo.length + (aperto >= 0);
  box.innerHTML = `<span class="h" style="--g: 1; --h: 2">${t('totale')}</span>`
    + elenco.map((m, i) => `<span class="h" style="--g: 1; --h: ${i + 3}"><span class="nome-lungo">${nomeMese(elenco, i, 'short')}</span>`
      + `<span class="nome-corto">${nomeDelMese(m, { month: 'narrow' })}</span></span>`).join('')
    + righe.map((r, j) => disegna(r, j, '')).join('')
    + fondo.map((r, j) => disegna(r, righe.length + j, j ? ' fondo' : ' fondo primo')).join('');
  if (aperto >= 0) legendaGiorni('#legenda-progetto');
  $('#progetti-nota').textContent = `${misura.progettiNota[lingua]}, ${periodoDati(primoProgetti)}.`;
  legenda('#legenda-progetti', misura.legMese[lingua], misura.testiMese || intervalli(gradiniMese));
}

function tutto() {
  testiFissi();
  aspettoTema();
  if (!misura.fine) return;
  selettore();
  anni();
  numeri();
  calendario();
  dettaglio();
  pulsantiMesi();
  griglia();
  sezioneProgetti();
}

// ---- Comandi

$('#tema').onclick = () => {
  const scuro = (tema || (matchMedia('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro')) === 'scuro';
  tema = scuro ? 'chiaro' : 'scuro';
  salva(CHIAVE_TEMA, tema);
  aspettoTema();
};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aspettoTema);
$('#lingua').onclick = () => { lingua = lingua === 'it' ? 'en' : 'it'; salva(CHIAVE_LINGUA, lingua); tutto(); };
// il rimando dell'introduzione apre "Come leggere", che parte chiuso
$('.rimando').onclick = () => { $('#come-leggere').open = true; };
// clic su un mese: lo aggiunge o lo toglie; "Tutti i mesi" azzera la scelta
$('#mesi').onclick = e => {
  const b = e.target.closest('[data-mese]');
  if (!b) return;
  const m = b.dataset.mese;
  if (m === 'tutti') mesi.clear();
  else if (!mesi.delete(m)) mesi.add(m);
  $('#mesi').querySelectorAll('[data-mese]').forEach(x => x.setAttribute('aria-pressed',
    x.dataset.mese === 'tutti' ? !mesi.size : mesi.has(x.dataset.mese)));
  griglia();
};
$('#feriali').onchange = e => { soloFeriali = e.target.checked; numeri(); griglia(); calendario(); dettaglio(); sezioneProgetti(); };
$('#misura').onclick = e => {
  const b = e.target.closest('[data-misura]');
  if (!b) return;
  misura = MISURE[b.dataset.misura];
  // la classe cambia la scala di colore
  document.body.className = `misura-${b.dataset.misura}`;
  // un giorno scelto fuori dai dati della misura sparisce dal calendario: il mese si chiude
  if (scelto && (scelto < misura.primo || scelto > misura.ultimo)) scelto = null;
  tutto();
};
// al passaggio del mouse riga e colonna della cella si evidenziano dietro le celle, fino ai nomi dei
// giorni e all'ora: guidano l'occhio lungo righe lunghe; nella finestra stretta la griglia e' girata e corta
const stretta = matchMedia('(max-width: 760px)');
function croce(box, fine = -1) {
  const el = $(box);
  const togli = () => el.querySelectorAll('.croce').forEach(x => x.remove());
  el.addEventListener('mouseover', e => {
    togli();
    const c = e.target.closest('.ora, .gs');
    if (!c || stretta.matches) return;
    const colonna = c.style.getPropertyValue('--h');
    let parti = `<span class="croce" style="grid-area: ${c.style.getPropertyValue('--g')} / 1 / auto / ${fine}"></span>`;
    if (colonna) parti += `<span class="croce" style="grid-area: 1 / ${colonna} / span ${el.dataset.righe}"></span>`;
    el.insertAdjacentHTML('afterbegin', parti);
  });
  el.addEventListener('mouseleave', togli);
}
croce('#ore');
croce('#striscia');
croce('#pesi', -2); // l'ultima colonna e' vuota, serve ai giorni del progetto aperto

// sul telefono il title non compare: al tocco il testo della cella va in un fumetto sopra di essa,
// che resta finche' non si tocca altrove; un secondo tocco sulla cella lo chiude
const senzaMouse = matchMedia('(hover: none)');
function chiudiFumetto() {
  document.querySelector('.fumetto')?.remove();
  document.querySelector('.toccata')?.classList.remove('toccata');
}
document.addEventListener('click', e => {
  if (!senzaMouse.matches) return;
  const cella = e.target.closest('.ora, .giorni-progetto .giorno');
  const stessa = cella?.classList.contains('toccata');
  chiudiFumetto();
  if (!cella || stessa) return;
  cella.classList.add('toccata');
  const punta = document.createElement('span');
  punta.className = 'punta fumetto';
  punta.textContent = cella.title;
  document.body.append(punta);
  const r = cella.getBoundingClientRect();
  const margine = 16;
  const x = Math.min(Math.max(margine, r.left + r.width / 2 - punta.offsetWidth / 2),
    document.documentElement.clientWidth - margine - punta.offsetWidth);
  punta.style.left = `${x + scrollX}px`;
  punta.style.top = `${r.top + scrollY - punta.offsetHeight - 6}px`;
});
$('#anni').onclick = e => {
  const b = e.target.closest('[data-anno]');
  if (!b) return;
  anno = Number(b.dataset.anno) || null;
  scelto = null;
  mesi.clear();
  tutto();
};

function scegli(k, fuoco) {
  const nuovo = $(`.giorno[data-g="${k}"]`);
  document.querySelectorAll('.giorno[aria-pressed="true"], .giorno[tabindex="0"]').forEach(b => {
    b.setAttribute('aria-pressed', 'false');
    b.tabIndex = -1;
  });
  nuovo.setAttribute('aria-pressed', 'true');
  nuovo.tabIndex = 0;
  if (fuoco) nuovo.focus();
  scelto = k;
  dettaglio();
}
// il giorno chiuso resta raggiungibile con il tasto Tab; il fuoco ci torna, cosi' sul telefono si rivede il calendario
function chiudi(fuoco) {
  const b = $(`.giorno[data-g="${scelto}"]`);
  b.setAttribute('aria-pressed', 'false');
  if (fuoco) b.focus();
  scelto = null;
  dettaglio();
}
$('#chiudi').onclick = () => chiudi(true);
$('#cal').onclick = e => {
  const b = e.target.closest('.giorno');
  if (!b) return;
  if (b.dataset.g === scelto) chiudi(false);
  else {
    scegli(b.dataset.g, false);
    // il mese si apre sotto il calendario, spesso fuori dallo schermo; con le frecce no, si resta sulle caselle
    $('#giorno').scrollIntoView({ block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
};
// clic sul nome di un progetto: i suoi giorni si aprono sotto la riga, uno alla volta, e si chiudono con un secondo clic
$('#pesi').onclick = e => {
  const id = e.target.closest('[data-p]')?.dataset.p;
  if (!id) return;
  const nome = () => $(`[data-p="${id}"]`);
  const prima = nome().getBoundingClientRect().top;
  progetto = id === progetto ? null : id;
  sezioneProgetti();
  // il pulsante e' stato ridisegnato: da tastiera il fuoco ci torna, con il mouse mostrerebbe un contorno inutile
  if (!e.detail) nome().focus({ preventScroll: true });
  // la riga resta sotto il dito anche quando sopra se ne chiude un'altra
  scrollBy({ top: nome().getBoundingClientRect().top - prima, behavior: 'instant' });
};
// frecce come in un calendario: destra e sinistra un giorno, su e giu' una settimana; si muovono fra
// le caselle disegnate, cosi' i mesi compressi si saltano
const PASSI = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
$('#cal').onkeydown = e => {
  const b = e.target.closest('.giorno');
  if (!b || !(e.key in PASSI)) return;
  e.preventDefault();
  const caselle = [...$('#cal').querySelectorAll('.giorno')];
  const nuova = caselle[caselle.indexOf(b) + PASSI[e.key]];
  if (nuova) scegli(nuova.dataset.g, true);
};

// ---- Avvio

testiFissi();
aspettoTema();
async function scarica(indirizzo, comeTesto) {
  const r = await fetch(indirizzo, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${indirizzo}: HTTP ${r.status}`);
  return comeTesto ? r.text() : r.json();
}
Promise.all([scarica('dati/commit.json'), scarica('config/assenze.txt', true),
  // senza ore e messaggi la pagina resta con i soli commit
  scarica('dati/ore.json').catch(err => { console.error(err); return null; })]).then(([commit, testoAssenze, ore]) => {
  assenze = leggiAssenze(testoAssenze);
  caricaCommit(commit);
  if (ore) caricaOre(ore);
  tutto();
}).catch(err => {
  console.error(err);
  const box = $('#errore');
  box.innerHTML = t('errore');
  box.hidden = false;
});
