'use strict';

const $ = s => document.querySelector(s);
// tutte le date e le ore sono quelle di Roma, per chiunque apra la pagina
const FUSO = 'Europe/Rome';
const INIZIO = 2026;
const PRIMO = `${INIZIO}-01-01`; // inizio della raccolta
const CHIAVE_LINGUA = 'orari-commit/lang';
const CHIAVE_TEMA = 'orari-commit/tema';
const COLORE_BARRA = { chiaro: '#f4f6fa', scuro: '#232025' }; // stile:consentito, i meta theme-color non leggono le variabili
// cinque gradini di colore in ogni riquadro, fissi, cosi' mesi e anni si confrontano; il primo e'
// sempre "raro o poco" e un valore pari alla soglia sale al gradino
const GRADINI = [1, 3, 6, 11, 21];        // calendario, commit al giorno
const GRADINI_ORA = [1, 2, 3, 5, 8];      // striscia del mese, commit nell'ora
const GRADINI_QUOTA = [1, 10, 25, 50, 75]; // griglia, % dei giorni con commit in quell'ora

const leggi = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const salva = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* archivio del browser non disponibile */ } };

let lingua = leggi(CHIAVE_LINGUA) === 'en' ? 'en' : 'it';
let tema = document.documentElement.dataset.tema || null;

const tr = (it, en) => ({ it, en });
const TESTI = {
  titolo: tr('Orari dei commit', 'Commit times'),
  intro: tr('Le ore in cui faccio commit nei miei progetti personali, dal 1° gennaio 2026, raccolte ogni notte da GitHub e Codeberg.',
    'The times I commit to my personal projects since 1 January 2026, collected every night from GitHub and Codeberg.'),
  comeLink: tr('Come leggere i dati', 'How to read the data'),
  feriali: tr('Solo giorni feriali', 'Weekdays only'),
  anni: tr('Periodo', 'Period'),
  ultimi: tr('Ultimi 12 mesi', 'Last 12 months'),
  calendario: tr('Calendario', 'Calendar'),
  vuoto: tr('nessun commit', 'no commits'),
  legGiorno: tr('Commit al giorno', 'Commits per day'),
  legSegnato: tr('Giorno libero', 'Day off'),
  legPermesso: tr('Ore libere', 'Hours off'),
  chiudi: tr('Chiudi', 'Close'),
  meseNota: tr('Commit per ora, giorno per giorno (Roma).', 'Commits per hour, day by day (Rome).'),
  festivo: tr('festivo', 'holiday'),
  libero: tr('giorno libero', 'day off'),
  liberoOre: tr('libero', 'time off'),
  griglia: tr('Giorno e ora', 'Day and hour'),
  grigliaNota: tr('Percentuale dei giorni con almeno un commit, per giorno della settimana e ora (Roma)',
    'Percentage of days with at least one commit, by weekday and hour (Rome)'),
  in: tr('in', 'on'),
  su: tr('su', 'out of'),
  legQuota: tr('Giorni con commit nell\'ora', 'Days with a commit in the hour'),
  legRaro: tr('meno del 10% o un giorno solo', 'under 10% or a single day'),
  mesi: tr('Mesi', 'Months'),
  tuttiMesi: tr('Tutti i mesi', 'All months'),
  legOra: tr('Commit nell\'ora', 'Commits in the hour'),
  come: tr('Come leggere', 'How to read'),
  p1: tr('Ogni commit compare nel giorno e nell\'ora in cui l\'ho salvato, presi dall\'orologio del computer su cui lavoro.',
    'Each commit appears on the day and at the hour I saved it, taken from the clock of the computer I work on.'),
  p2: tr('Un commit può raccogliere il lavoro di più giorni, quindi i numeri descrivono un\'abitudine e non hanno valore di prova.',
    'One commit can gather several days of work, so the numbers describe a habit and carry no weight as evidence.'),
  p3: tr('Nella griglia ogni numero è una percentuale di giorni. Un 20 la domenica alle 15 vuol dire che una domenica su cinque, nei mesi scelti, ha almeno un commit fra le 15 e le 16. Più commit nella stessa ora contano una volta sola. Se il giorno con commit è uno solo, il colore resta il primo della legenda, perché in un mese un lunedì su quattro fa già 25%. Nel calendario e nel mese il numero è quello dei commit.',
    'Each number in the grid is a percentage of days. A 20 on Sunday at 15 means that one Sunday in five, in the chosen months, has at least one commit between 15:00 and 16:00. Several commits in the same hour count once. If only one day has commits, the colour stays the first in the legend, because in a single month one Monday in four already makes 25%. In the calendar and the month view the number is the count of commits.'),
  p4: tr('Entrano tutti i miei repository su GitHub e Codeberg, fork esclusi, e di ogni commit compaiono solo le ore, senza il progetto. Un commit raccolto resta qui anche se sparisce dal repository.',
    'It covers all my repositories on GitHub and Codeberg, forks excluded, and each commit shows only its times, without the project. A collected commit stays here even if it disappears from the repository.'),
  p5: tr('Ore di Roma. Un punto segna i festivi e i giorni liberi che cadono dal lunedì al venerdì. "Solo giorni feriali" toglie da numeri e griglia i weekend, i festivi e i giorni liberi interi.',
    'Times are Rome time. A dot marks holidays and days off falling Monday to Friday. "Weekdays only" removes weekends, holidays and whole days off from the numbers and the grid.'),
  piede: tr('Codice su <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, licenza AGPL-3.0.',
    'Code on <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, AGPL-3.0 licence.'),
  errore: tr('<b>Dati non disponibili:</b> riprova più tardi.', '<b>Data unavailable:</b> try again later.'),
};
const t = chiave => TESTI[chiave][lingua];
const maiuscola = s => s[0].toUpperCase() + s.slice(1);
const due = n => String(n).padStart(2, '0');
const locale = () => (lingua === 'it' ? 'it-IT' : 'en-GB');
const nCommit = n => (lingua === 'en' && n !== 1 ? `${n} commits` : `${n} commit`);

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

let assenze = new Map();   // giorno -> fascia ("09:30-11:00") o null per il giorno intero
let perGiorno = new Map(); // giorno -> commit in ognuna delle sue 24 ore
let aggiornato = null;     // giorno e ora di Roma dell'ultima raccolta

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

function tipo(k) {
  // il weekend prima di tutto: un festivo o un giorno libero di sabato o domenica non toglie niente al lavoro
  if (giornoSettimana(k) >= 5) return 'weekend';
  if (festivi(Number(k.slice(0, 4))).has(k)) return 'festivo';
  if (assenze.has(k)) return assenze.get(k) ? 'parziale' : 'libero';
  return 'feriale';
}
const commitDel = k => (perGiorno.get(k) || []).reduce((s, n) => s + n, 0);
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
let anno = null; // null = ultimi 12 mesi, cosi' a gennaio la pagina non riparte vuota
let soloFeriali = false;
let scelto = null;
let mesi = new Set(); // mesi scelti per la griglia, "AAAA-MM"; vuoto = tutti quelli del periodo

// ---- Disegno

function testiFissi() {
  document.documentElement.lang = lingua;
  document.title = t('titolo');
  document.querySelectorAll('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t); });
  $('#anni').setAttribute('aria-label', t('anni'));
  const altra = lingua === 'it' ? 'EN' : 'IT';
  $('#lingua').innerHTML = BANDIERE[altra] + `<span class="et">${altra}</span>`;
  $('#lingua').setAttribute('aria-label', altra === 'EN' ? 'Read in English' : 'Leggi in italiano');
  if (aggiornato) {
    const g = daChiave(aggiornato.giorno).getUTCDate();
    const data = dataLunga(aggiornato.giorno).replace(/^\S+ /, ''); // senza il giorno della settimana
    const articolo = g === 8 || g === 11 ? 'all\'' : 'al ';
    const testo = lingua === 'it'
      ? `Dati aggiornati ${articolo}${data}, ${aggiornato.hhmm} (Roma)`
      : `Data updated ${data}, ${aggiornato.hhmm} (Rome)`;
    $('#aggiornato').textContent = testo;
    $('#aggiornato-piede').textContent = testo;
  }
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
const nelPeriodo = k => mesiPeriodo(PRIMO, oggi).includes(k.slice(0, 7));
// con un anno solo i 12 mesi sono quell'anno: niente pulsanti, e il suo nome sta davanti ai numeri
const unAnno = oggi.startsWith(`${INIZIO}-`);
const davanti = unAnno ? `${INIZIO}: ` : '';
// nome del mese i dell'elenco; con mesi di due anni diversi l'anno sta sul primo e su ogni gennaio
function nomeMese(elenco, i, forma) {
  const conAnno = elenco[0].slice(0, 4) !== elenco[elenco.length - 1].slice(0, 4) && (!i || elenco[i].endsWith('-01'));
  return new Intl.DateTimeFormat(locale(), { month: forma, ...(conAnno && { year: 'numeric' }), timeZone: 'UTC' })
    .format(daChiave(`${elenco[i]}-01`));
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
  const giorni = [...perGiorno.keys()].filter(k => nelPeriodo(k) && (!soloFeriali || feriale(k)));
  const n = giorni.reduce((s, k) => s + commitDel(k), 0);
  const g = giorni.length;
  const b = x => `<b>${new Intl.NumberFormat(locale()).format(x)}</b>`;
  $('#sintesi').innerHTML = lingua === 'it'
    ? `${davanti}${b(n)} commit in ${b(g)} ${g === 1 ? 'giorno' : 'giorni'}`
    : `${davanti}${b(n)} ${n === 1 ? 'commit' : 'commits'} on ${b(g)} ${g === 1 ? 'day' : 'days'}`;
}

const livello = (n, gradini) => gradini.filter(s => n >= s).length;
// testi della legenda: [1, 3, 6, 11, 21] -> 1-2, 3-5, 6-10, 11-20, 21+
const intervalli = gradini => gradini.map((s, j) =>
  (j < gradini.length - 1 ? (gradini[j + 1] - 1 > s ? `${s}-${gradini[j + 1] - 1}` : `${s}`) : `${s}+`));
function legenda(dove, titolo, testi, altro = '') {
  $(dove).innerHTML = `<span>${titolo}</span>`
    + testi.map((s, j) => `<span><i class="campione l${j + 1}"></i>${s}</span>`).join('') + altro;
}

// Griglia, calendario e striscia del mese si disegnano da una funzione che per ogni cella da'
// il numero scritto, il gradino di colore e il testo completo: { numero, gradino, testo }

// giorni del mese di k fino a oggi
function giorniMese(k) {
  const elenco = [];
  for (let g = k.slice(0, 8) + '01'; g.slice(0, 7) === k.slice(0, 7) && g <= oggi; g = spostaGiorni(g, 1)) elenco.push(g);
  return elenco;
}

// il periodo a mesi, come un calendario da muro. I mesi futuri o prima dei dati non ci sono; quelli
// senza attivita' stanno in una riga, perche' un salto da marzo a settembre passerebbe inosservato
function disegnaCalendario(primo, cella, vuoto) {
  const iniziali = Array.from({ length: 7 }, (_, i) => `<span class="gs">${nomeGiorno(i, 'narrow')}</span>`).join('');
  const parti = [];
  let fermi = [];
  const scriviFermi = () => {
    if (!fermi.length) return;
    const estremi = fermi.length > 1 ? `${fermi[0]} - ${fermi[fermi.length - 1]}` : fermi[0];
    parti.push(`<p class="tenue fermi">${estremi}: ${vuoto}</p>`);
    fermi = [];
  };
  mesiPeriodo(primo, oggi).forEach((mese, i, elenco) => {
    const giorni = giorniMese(`${mese}-01`).filter(k => k >= primo);
    const nome = maiuscola(nomeMese(elenco, i, 'long'));
    const celle = giorni.map(cella);
    if (celle.every(c => !c.gradino)) { fermi.push(nome); return; }
    scriviFermi();
    parti.push(`<div class="mese" role="group" aria-label="${nome}"><span class="nome">${nome}</span>${iniziali}`
      + giorni.map((k, j) => {
        const c = celle[j];
        return `<button type="button" class="giorno l${c.gradino}${segnato(k) ? ' segnato' : ''}" data-g="${k}" `
          + `style="grid-column: ${giornoSettimana(k) + 1}" title="${c.testo}" aria-label="${c.testo}" `
          + `aria-pressed="${k === scelto}" tabindex="-1">${c.numero || ''}</button>`;
      }).join('') + '</div>');
  });
  scriviFermi();
  const cal = $('#cal');
  cal.innerHTML = parti.join('');
  const primoFuoco = cal.querySelector('[aria-pressed="true"]') || cal.querySelector('.giorno');
  if (primoFuoco) primoFuoco.tabIndex = 0;
}

const legSegnato = () => `<span><i class="punto"></i>${t('legSegnato')}</span>`;

function calendario() {
  disegnaCalendario(PRIMO, k => {
    const n = commitDel(k);
    return { numero: n, gradino: livello(n, GRADINI), testo: [dataLunga(k), tipoTesto(k), nCommit(n)].filter(Boolean).join(', ') };
  }, t('vuoto'));
  legenda('#legenda-cal', t('legGiorno'), intervalli(GRADINI), legSegnato());
}

// il mese del giorno scelto, una riga di 24 ore per giorno; le ore sopra e sotto, perche' le righe sono tante
function disegnaMese(cella) {
  const parti = [etichetteOre(1, ' alto')];
  let riga = 2;
  giorniMese(scelto).forEach(k => {
    // un po' di spazio prima di ogni lunedi': le settimane si staccano
    if (riga > 2 && giornoSettimana(k) === 0) parti.push(`<span class="pausa" style="grid-row: ${riga++}"></span>`);
    if (k === scelto) parti.push(`<span class="scelta" style="grid-area: ${riga} / 1 / auto / -1"></span>`);
    parti.push(nomiRiga(riga, nomeRigaMese(k), k === scelto ? 'scelto' : '') + celleGiorno(k, riga, cella));
    riga++;
  });
  const box = $('#striscia');
  box.innerHTML = parti.join('') + etichetteOre(riga);
  box.dataset.righe = riga;
}

function oraCommit(k, h) {
  const n = perGiorno.get(k)?.[h] || 0;
  return { numero: n, gradino: livello(n, GRADINI_ORA),
    testo: [dataBreve(k), tipoTesto(k), fasciaOra(h), nCommit(n)].filter(Boolean).join(', ') };
}

function dettaglio() {
  // il dettaglio compare solo dopo il clic su un giorno
  $('#giorno').hidden = !scelto;
  if (!scelto) return;
  $('#giorno-titolo').textContent = maiuscola(new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(daChiave(scelto)));
  disegnaMese(oraCommit);
  const conPermessi = giorniMese(scelto).some(k => tipo(k) === 'parziale');
  legenda('#legenda-giorno', t('legOra'), intervalli(GRADINI_ORA), legSegnato()
    + (conPermessi ? `<span><i class="campione permesso"></i>${t('legPermesso')}</span>` : ''));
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
const celleGiorno = (k, riga, cella) => Array.from({ length: 24 }, (_, h) =>
  cellaOra(riga, h, cella(k, h), inPermesso(k, h) ? ' permesso' : '')).join('');

// solo i mesi con dati; quelli senza attivita' restano ma spenti, perche' la griglia sarebbe vuota
function pulsantiMesi(attivita = perGiorno, primo = PRIMO, ultimo = aggiornato.giorno) {
  const elenco = mesiPeriodo(primo, ultimo);
  const attivi = new Set([...attivita.keys()].map(k => k.slice(0, 7)));
  mesi = new Set([...mesi].filter(m => elenco.includes(m) && attivi.has(m)));
  const box = $('#mesi');
  box.hidden = elenco.length < 2;
  box.setAttribute('aria-label', t('mesi'));
  box.innerHTML = `<button type="button" class="btn" data-mese="tutti" aria-pressed="${!mesi.size}">${t('tuttiMesi')}</button>`
    + elenco.map((m, i) => `<button type="button" class="btn" data-mese="${m}" aria-pressed="${mesi.has(m)}"`
      + `${attivi.has(m) ? '' : ' disabled'}>${nomeMese(elenco, i, 'short')}</button>`).join('');
}

// giorni del periodo e dei mesi scelti, dal primo all'ultimo per cui ci sono dati
function giorniPeriodo(primo, ultimo) {
  return mesiPeriodo(primo, ultimo).filter(m => !mesi.size || mesi.has(m))
    .flatMap(m => giorniMese(`${m}-01`)).filter(k => k >= primo && k <= ultimo);
}
function suSettimane(giorni) {
  const n = giorni && Math.max(1, Math.round(giorni / 7));
  return lingua === 'it' ? `su ${n} ${n === 1 ? 'settimana' : 'settimane'}` : `over ${n} ${n === 1 ? 'week' : 'weeks'}`;
}

// per ogni giorno della settimana e ora: su quanti giorni si conta, e i valori di quelli con attivita'.
// attivita: giorno -> 24 numeri; periodo: i giorni da contare; fine: giorno e ora dell'ultima raccolta
function calcolaGriglia(attivita, periodo, fine) {
  const celle = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ giorni: 0, valori: [] })));
  periodo.filter(k => !soloFeriali || feriale(k)).forEach(k => {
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
// il colore segue il numero scritto, gia' arrotondato; una cella con un giorno solo resta al primo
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
// "commit in 3 domeniche su 50 (6%)"; con i soli feriali un weekend non ha giorni da contare
function testoQuota(g, c) {
  const n = c.valori.length;
  if (!c.giorni) return nomeGiorno(g, 'long');
  if (!n) return `${t('vuoto')} ${t('in')} ${nGiorni(g, c.giorni)}`;
  return `commit${lingua === 'en' ? 's' : ''} ${t('in')} ${nGiorni(g, n)} ${t('su')} ${c.giorni} (${quota(c)}%)`;
}

function disegnaGriglia(cella) {
  const parti = [];
  for (let g = 0; g < 7; g++) {
    parti.push(nomiRiga(g + 1, nomeGiorno(g, 'short')));
    for (let h = 0; h < 24; h++) parti.push(cellaOra(g + 1, h, cella(g, h)));
  }
  $('#ore').innerHTML = parti.join('') + etichetteOre(8);
}

function griglia() {
  const periodo = giorniPeriodo(PRIMO, aggiornato.giorno);
  const celle = calcolaGriglia(perGiorno, periodo, aggiornato);
  $('#griglia-nota').textContent = `${t('grigliaNota')}, ${suSettimane(periodo.length)}.`;
  disegnaGriglia((g, h) => {
    const c = celle[g][h];
    return { numero: quota(c), gradino: livelloQuota(c), testo: `${fasciaOra(h)}, ${testoQuota(g, c)}` };
  });
  const [, ...soglie] = GRADINI_QUOTA;
  legenda('#legenda-ore', t('legQuota'),
    [t('legRaro'), ...soglie.map((s, j) => (j < soglie.length - 1 ? `${s}-${soglie[j + 1] - 1}%` : `${s}%+`))]);
}

function tutto() {
  testiFissi();
  aspettoTema();
  if (!aggiornato) return;
  anni();
  numeri();
  calendario();
  dettaglio();
  pulsantiMesi();
  griglia();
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
$('#feriali').onchange = e => { soloFeriali = e.target.checked; numeri(); griglia(); };
// al passaggio del mouse riga e colonna della cella si evidenziano dietro le celle, fino ai nomi dei
// giorni e all'ora: guidano l'occhio lungo righe lunghe; nella finestra stretta la griglia e' girata e corta
const stretta = matchMedia('(max-width: 760px)');
function croce(box) {
  const el = $(box);
  const togli = () => el.querySelectorAll('.croce').forEach(x => x.remove());
  el.addEventListener('mouseover', e => {
    togli();
    const c = e.target.closest('.ora, .gs');
    if (!c || stretta.matches) return;
    const colonna = c.style.getPropertyValue('--h');
    let parti = `<span class="croce" style="grid-area: ${c.style.getPropertyValue('--g')} / 1 / auto / -1"></span>`;
    if (colonna) parti += `<span class="croce" style="grid-area: 1 / ${colonna} / span ${el.dataset.righe}"></span>`;
    el.insertAdjacentHTML('afterbegin', parti);
  });
  el.addEventListener('mouseleave', togli);
}
croce('#ore');
croce('#striscia');

// sul telefono il title non compare: al tocco il testo della cella va in un fumetto sopra di essa,
// che resta finche' non si tocca altrove; un secondo tocco sulla cella lo chiude
const senzaMouse = matchMedia('(hover: none)');
function chiudiFumetto() {
  document.querySelector('.fumetto')?.remove();
  document.querySelector('.toccata')?.classList.remove('toccata');
}
document.addEventListener('click', e => {
  if (!senzaMouse.matches) return;
  const cella = e.target.closest('#ore .ora, #striscia .ora');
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
Promise.all([scarica('dati/commit.json'), scarica('config/assenze.txt', true)]).then(([dati, testoAssenze]) => {
  assenze = leggiAssenze(testoAssenze);
  aggiornato = roma(new Date(dati.aggiornato));
  dati.commit.forEach(c => {
    const { giorno, ora } = roma(new Date(c.autore));
    if (!perGiorno.has(giorno)) perGiorno.set(giorno, new Array(24).fill(0));
    perGiorno.get(giorno)[ora]++;
  });
  tutto();
}).catch(err => {
  console.error(err);
  const box = $('#errore');
  box.innerHTML = t('errore');
  box.hidden = false;
});
