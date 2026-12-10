'use strict';

const $ = s => document.querySelector(s);
// tutte le date e le ore sono quelle di Roma, per chiunque apra la pagina
const FUSO = 'Europe/Rome';
const INIZIO = 2026;
const CHIAVE_LINGUA = 'orari-commit/lang';
const CHIAVE_TEMA = 'orari-commit/tema';
const COLORE_BARRA = { chiaro: '#f4f6fa', scuro: '#232025' }; // stile:consentito, i meta theme-color non leggono le variabili
// gradini del calendario, commit al giorno: fissi, cosi' gli anni si confrontano; raddoppiano,
// perche' i giorni con pochi commit sono molti piu' di quelli con tanti
const GRADINI = [1, 3, 8, 16];
// gradini della giornata, commit in un'ora: 1, 2-3, 4-6, 7+, fissi come quelli del calendario
const GRADINI_ORA = [1, 2, 4, 7];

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
  anni: tr('Anno', 'Year'),
  calendario: tr('Calendario', 'Calendar'),
  legVuoto: tr('Nessun commit', 'No commits'),
  legGiorno: tr('Commit al giorno', 'Commits per day'),
  legSegnato: tr('Giorno libero', 'Day off'),
  chiudi: tr('Chiudi', 'Close'),
  meseNota: tr('Commit per ora, giorno per giorno (Roma).', 'Commits per hour, day by day (Rome).'),
  nonRegistrato: tr('non registrato', 'not recorded'),
  festivo: tr('festivo', 'holiday'),
  libero: tr('giorno libero', 'day off'),
  liberoOre: tr('libero', 'time off'),
  griglia: tr('Giorno e ora', 'Day and hour'),
  grigliaNota: tr('Commit sommati per giorno della settimana e ora (Roma), su tutte le settimane dei mesi scelti.',
    'Commits added up by weekday and hour (Rome), over every week of the chosen months.'),
  mesi: tr('Mesi', 'Months'),
  tuttoAnno: tr('Tutto l\'anno', 'Whole year'),
  legOra: tr('Commit nell\'ora', 'Commits in the hour'),
  come: tr('Come leggere', 'How to read'),
  p1: tr('Ogni commit ha due ore. La prima è quella in cui salvo il commit, presa dall\'orologio del computer su cui lavoro, e decide il giorno e l\'ora in cui compare nella pagina. La seconda è quella del push, quando il commit arriva su GitHub o Codeberg, che la registrano senza che io possa cambiarla. Si vede passando sopra un\'ora nel mese che si apre al clic su un giorno.',
    'Every commit has two times. The first is when I save the commit, taken from the clock of the computer I am working on, and it sets the day and hour where the commit appears on the page. The second is the push, when the commit reaches GitHub or Codeberg, which record it without my being able to change it. It shows when you hover over an hour in the month that opens when you click a day.'),
  p2: tr('Un commit può raccogliere il lavoro di più giorni, quindi i numeri descrivono un\'abitudine e non hanno valore di prova.',
    'One commit can gather several days of work, so the numbers describe a habit and carry no weight as evidence.'),
  p3: tr('Entrano tutti i miei repository su GitHub e Codeberg, fork esclusi, e di ogni commit compaiono solo le ore, senza il progetto. Un commit raccolto resta qui anche se sparisce dal repository.',
    'It covers all my repositories on GitHub and Codeberg, forks excluded, and each commit shows only its times, without the project. A collected commit stays here even if it disappears from the repository.'),
  p4: tr('Ore di Roma. Un punto segna i festivi e i giorni liberi che cadono dal lunedì al venerdì. "Solo giorni feriali" toglie da numeri e griglia i weekend, i festivi e i giorni liberi interi.',
    'Times are Rome time. A dot marks holidays and days off falling Monday to Friday. "Weekdays only" removes weekends, holidays and whole days off from the numbers and the grid.'),
  piede: tr('Codice su <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, licenza AGPL-3.0.',
    'Code on <a href="https://github.com/AlbGri/orari-commit">GitHub</a>, AGPL-3.0 licence.'),
  errore: tr('<b>Dati non disponibili:</b> riprova più tardi.', '<b>Data unavailable:</b> try again later.'),
};
const t = chiave => TESTI[chiave][lingua];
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
  return `${sett[0].toUpperCase() + sett.slice(1)} ${g === 1 ? '1°' : g} ${nome({ month: 'long' })} ${d.getUTCFullYear()}`;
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
let commit = [];           // ogni commit con le ore di Roma gia' calcolate
let perGiorno = new Map(); // giorno -> commit di quel giorno
let aggiornato = null;

function leggiAssenze(testo) {
  const m = new Map();
  for (const riga of testo.split(/\r?\n/)) {
    const r = riga.trim();
    if (!r || r.startsWith('#')) continue;
    const [data, fascia] = r.split(/\s+/);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { console.warn('Riga di assenze.txt non valida:', r); continue; }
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
let anno = Number(oggi.slice(0, 4));
let soloFeriali = false;
let scelto = null;
let mesi = new Set(); // mesi scelti per la griglia, 0 = gennaio; vuoto = tutto l'anno

function ultimoGiornoConCommit(a) {
  const giorni = [...perGiorno.keys()].filter(k => k.startsWith(a + '-')).sort();
  return giorni.length ? giorni[giorni.length - 1] : null;
}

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
    const a = roma(new Date(aggiornato));
    const g = daChiave(a.giorno).getUTCDate();
    const data = dataLunga(a.giorno).replace(/^\S+ /, ''); // senza il giorno della settimana
    const articolo = g === 8 || g === 11 ? 'all\'' : 'al ';
    const testo = lingua === 'it'
      ? `Dati aggiornati ${articolo}${data}, ${a.hhmm} (Roma)`
      : `Data updated ${data}, ${a.hhmm} (Rome)`;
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

function anni() {
  const fine = Math.max(Number(oggi.slice(0, 4)), INIZIO);
  const elenco = [];
  for (let a = INIZIO; a <= fine; a++) elenco.push(a);
  const box = $('#anni');
  box.hidden = elenco.length < 2;
  box.innerHTML = elenco.map(a => `<button type="button" class="btn" data-anno="${a}" aria-pressed="${a === anno}">${a}</button>`).join('');
}

function numeri() {
  const scelti = commit.filter(c => c.a.giorno.startsWith(anno + '-') && (!soloFeriali || feriale(c.a.giorno)));
  const n = scelti.length;
  const g = new Set(scelti.map(c => c.a.giorno)).size;
  const b = x => `<b>${new Intl.NumberFormat(locale()).format(x)}</b>`;
  $('#sintesi').innerHTML = lingua === 'it'
    ? `${anno}: ${b(n)} commit in ${b(g)} ${g === 1 ? 'giorno' : 'giorni'}`
    : `${anno}: ${b(n)} ${n === 1 ? 'commit' : 'commits'} on ${b(g)} ${g === 1 ? 'day' : 'days'}`;
}

const gradino = n => GRADINI.filter(s => n >= s).length;
const livelloOra = n => GRADINI_ORA.filter(s => n >= s).length;
// testi della legenda per gradini fissi: [1, 3, 8, 16] -> 1-2, 3-7, 8-15, 16+
const intervalli = gradini => gradini.map((s, j) =>
  (j < gradini.length - 1 ? (gradini[j + 1] - 1 > s ? `${s}-${gradini[j + 1] - 1}` : `${s}`) : `${s}+`));

function etichettaGiorno(k) {
  const n = (perGiorno.get(k) || []).length;
  return [dataLunga(k), tipoTesto(k), nCommit(n)].filter(Boolean).join(', ');
}

function calendario() {
  const primo = `${anno}-01-01`;
  const scarto = giornoSettimana(primo);
  const giorni = (Date.UTC(anno + 1, 0, 1) - Date.UTC(anno, 0, 1)) / 864e5;
  const settimane = Math.floor((giorni - 1 + scarto) / 7) + 1;
  const parti = [];
  const nomeMese = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
  for (let m = 0; m < 12; m++) {
    const k = chiave(new Date(Date.UTC(anno, m, 1, 12)));
    const i = (Date.UTC(anno, m, 1) - Date.UTC(anno, 0, 1)) / 864e5;
    parti.push(`<span class="mese" style="grid-column: ${Math.floor((i + scarto) / 7) + 2} / span 4">${nomeMese.format(daChiave(k))}</span>`);
  }
  for (let i = 0; i < 7; i++) parti.push(nomiRiga(i + 2, nomeGiorno(i, 'short'), settimane + 2));
  for (let i = 0; i < giorni; i++) {
    const k = spostaGiorni(primo, i);
    const n = (perGiorno.get(k) || []).length;
    const classi = ['giorno', 'l' + gradino(n)];
    if (segnato(k)) classi.push('segnato');
    if (k > oggi) classi.push('futuro');
    const etichetta = etichettaGiorno(k);
    parti.push(`<button type="button" class="${classi.join(' ')}" data-g="${k}" style="grid-area: ${(i + scarto) % 7 + 2} / ${Math.floor((i + scarto) / 7) + 2}"`
      + ` title="${etichetta}" aria-label="${etichetta}" aria-pressed="${k === scelto}" tabindex="${k === scelto ? 0 : -1}"></button>`);
  }
  const cal = $('#cal');
  cal.style.gridTemplateColumns = `2.6em repeat(${settimane}, minmax(var(--cella), 1fr)) 2.6em`;
  cal.innerHTML = parti.join('');
  if (!scelto) cal.querySelector('.giorno:not(.futuro)').tabIndex = 0;

  $('#legenda-cal').innerHTML = `<span><i class="campione l0"></i>${t('legVuoto')}</span>`
    + `<span>${t('legGiorno')}</span>` + intervalli(GRADINI).map((s, j) => `<span><i class="campione l${j + 1}"></i>${s}</span>`).join('')
    + `<span><i class="campione l0 segnato"></i>${t('legSegnato')}</span>`;
}

function scorriCalendario() {
  // sul telefono il calendario scorre di lato: si apre sull'ultimo giorno con commit
  const scorre = $('#scorre');
  const k = ultimoGiornoConCommit(anno);
  const b = k && $(`.giorno[data-g="${k}"]`);
  if (b && scorre.scrollWidth > scorre.clientWidth) scorre.scrollLeft = b.offsetLeft - scorre.clientWidth / 2;
}

// giorni del mese di k fino a oggi
function giorniMese(k) {
  const elenco = [];
  for (let g = k.slice(0, 8) + '01'; g.slice(0, 7) === k.slice(0, 7) && g <= oggi; g = spostaGiorni(g, 1)) elenco.push(g);
  return elenco;
}

function dettaglio() {
  // il dettaglio compare solo dopo il clic su un giorno: tutto il suo mese, una riga di 24 ore per giorno
  $('#giorno').hidden = !scelto;
  if (!scelto) return;
  const mese = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(daChiave(scelto));
  $('#giorno-titolo').textContent = mese[0].toUpperCase() + mese.slice(1);
  const parti = [];
  let riga = 1;
  giorniMese(scelto).forEach(k => {
    // un po' di spazio prima di ogni lunedi': le settimane si staccano
    if (riga > 1 && giornoSettimana(k) === 0) parti.push(`<span class="pausa" style="grid-row: ${riga++}"></span>`);
    if (k === scelto) parti.push(`<span class="scelta" style="grid-area: ${riga} / 1 / auto / -1"></span>`);
    parti.push(nomiRiga(riga, nomeRigaMese(k), 26, k === scelto ? 'scelto' : '') + celleGiorno(k, riga));
    riga++;
  });
  const box = $('#striscia');
  box.innerHTML = parti.join('') + etichetteOre(riga);
  box.dataset.righe = riga;
  $('#legenda-giorno').innerHTML = `<span>${t('legOra')}</span>`
    + intervalli(GRADINI_ORA).map((s, j) => `<span><i class="campione l${j + 1}"></i>${s}</span>`).join('')
    + `<span><i class="punto"></i>${t('legSegnato')}</span>`;
}

// ---- Righe di ore: la griglia e la striscia del mese usano le stesse celle

const fasciaOra = h => `${String(h).padStart(2, '0')}-${String(h + 1).padStart(2, '0')}`;
const cellaOra = (riga, h, n, liv, testo) => `<span class="ora l${liv}" style="grid-area: ${riga} / ${h + 2}" `
  + `title="${testo}" role="img" aria-label="${testo}">${n || ''}</span>`;
const etichetteOre = riga => Array.from({ length: 24 }, (_, h) =>
  `<span class="h${h % 3 ? ' fitta' : ''}" style="grid-area: ${riga} / ${h + 2}">${h}</span>`).join('');
// il nome del giorno ai due capi della riga, cosi' una cella lontana dal primo resta vicina al secondo
const nomiRiga = (riga, nome, ultima, classe = '') => `<span class="gs${classe && ' ' + classe}" style="grid-area: ${riga} / 1">${nome}</span>`
  + `<span class="gs destra${classe && ' ' + classe}" style="grid-area: ${riga} / ${ultima}">${nome}</span>`;
const unisci = v => (v.length > 1 ? `${v.slice(0, -1).join(', ')} ${lingua === 'it' ? 'e' : 'and'} ${v[v.length - 1]}` : v[0]);
const nomeRigaMese = k => `${nomeGiorno(giornoSettimana(k), 'short')} ${daChiave(k).getUTCDate()}`
  + (segnato(k) ? '<i class="punto"></i>' : '');

// le 24 ore di un giorno; al passaggio del mouse anche le ore del push, il riscontro registrato dal server
function celleGiorno(k, riga) {
  const perOra = Array.from({ length: 24 }, () => []);
  (perGiorno.get(k) || []).forEach(c => perOra[c.a.ora].push(c));
  return perOra.map((lista, h) => {
    const testo = [dataBreve(k), tipoTesto(k), fasciaOra(h), nCommit(lista.length)].filter(Boolean).join(', ');
    // ordine per istante: le ore salvate hanno fusi diversi ("Z", "+01:00"), il testo non si confronta
    const push = lista.slice().sort((x, y) => new Date(x.push || 0) - new Date(y.push || 0))
      .map(c => (!c.p ? t('nonRegistrato') : c.p.giorno === k ? c.p.hhmm : `${dataBreve(c.p.giorno)} ${c.p.hhmm}`));
    return cellaOra(riga, h, lista.length, livelloOra(lista.length), lista.length ? `${testo}; push ${unisci([...new Set(push)])}` : testo);
  }).join('');
}

function pulsantiMesi() {
  const nome = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
  const ultimo = anno < Number(oggi.slice(0, 4)) ? 11 : Number(oggi.slice(5, 7)) - 1;
  const box = $('#mesi');
  box.setAttribute('aria-label', t('mesi'));
  box.innerHTML = `<button type="button" class="btn" data-mese="tutti" aria-pressed="${!mesi.size}">${t('tuttoAnno')}</button>`
    + Array.from({ length: 12 }, (_, m) => `<button type="button" class="btn" data-mese="${m}" aria-pressed="${mesi.has(m)}"`
      + `${m > ultimo ? ' disabled' : ''}>${nome.format(new Date(Date.UTC(anno, m, 1, 12)))}</button>`).join('');
}

function griglia() {
  const conta = Array.from({ length: 7 }, () => new Array(24).fill(0));
  commit.forEach(c => {
    if (!c.a.giorno.startsWith(anno + '-') || (soloFeriali && !feriale(c.a.giorno))) return;
    if (mesi.size && !mesi.has(Number(c.a.giorno.slice(5, 7)) - 1)) return;
    conta[giornoSettimana(c.a.giorno)][c.a.ora]++;
  });
  // gradini dai quartili delle celle non vuote: ognuno prende circa un quarto delle celle
  const piene = conta.flat().filter(Boolean).sort((a, b) => a - b);
  const quantile = q => piene[Math.max(0, Math.ceil(q * piene.length) - 1)] || 1;
  const confini = [0.25, 0.5, 0.75, 1].map(quantile);
  const livello = n => (n ? confini.findIndex(c => n <= c) + 1 : 0);
  const parti = [];
  for (let g = 0; g < 7; g++) {
    parti.push(nomiRiga(g + 1, nomeGiorno(g, 'short'), 26));
    for (let h = 0; h < 24; h++) {
      const n = conta[g][h];
      parti.push(cellaOra(g + 1, h, n, livello(n), `${nomeGiorno(g, 'long')}, ${fasciaOra(h)}, ${nCommit(n)}`));
    }
  }
  $('#ore').innerHTML = parti.join('') + etichetteOre(8);

  const intervalli = [];
  let da = 1;
  confini.forEach((c, j) => {
    if (c >= da) intervalli.push([j + 1, c > da ? `${da}-${c}` : `${da}`]);
    da = c + 1;
  });
  $('#legenda-ore').innerHTML = `<span>${t('legOra')}</span>`
    + intervalli.map(([j, s]) => `<span><i class="campione l${j}"></i>${s}</span>`).join('');
}

function tutto() {
  testiFissi();
  aspettoTema();
  if (!commit.length && !aggiornato) return;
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
// clic su un mese: lo aggiunge o lo toglie; "Tutto l'anno" azzera la scelta
$('#mesi').onclick = e => {
  const b = e.target.closest('[data-mese]');
  if (!b) return;
  const m = b.dataset.mese;
  if (m === 'tutti') mesi.clear();
  else if (!mesi.delete(Number(m))) mesi.add(Number(m));
  $('#mesi').querySelectorAll('[data-mese]').forEach(x => x.setAttribute('aria-pressed',
    x.dataset.mese === 'tutti' ? !mesi.size : mesi.has(Number(x.dataset.mese))));
  griglia();
};
$('#feriali').onchange = e => { soloFeriali = e.target.checked; numeri(); griglia(); };
// al passaggio del mouse riga e colonna della cella si evidenziano dietro le celle, fino ai nomi dei
// giorni e al mese o all'ora: guidano l'occhio lungo righe lunghe
function croce(box) {
  const el = $(box);
  const togli = () => el.querySelectorAll('.croce').forEach(x => x.remove());
  el.addEventListener('mouseover', e => {
    togli();
    const c = e.target.closest('.giorno:not(.futuro), .ora, .gs');
    if (!c) return;
    let parti = `<span class="croce" style="grid-area: ${c.style.gridRowStart} / 1 / auto / -1"></span>`;
    if (!c.classList.contains('gs')) {
      parti += `<span class="croce" style="grid-area: 1 / ${c.style.gridColumnStart} / span ${el.dataset.righe}"></span>`;
    }
    el.insertAdjacentHTML('afterbegin', parti);
  });
  el.addEventListener('mouseleave', togli);
}
croce('#cal');
croce('#ore');
croce('#striscia');
$('#anni').onclick = e => {
  const b = e.target.closest('[data-anno]');
  if (!b) return;
  anno = Number(b.dataset.anno);
  scelto = null;
  mesi.clear();
  tutto();
  scorriCalendario();
};

function scegli(k, fuoco) {
  const nuovo = $(`.giorno[data-g="${k}"]`);
  if (!nuovo || nuovo.classList.contains('futuro')) return;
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
  else scegli(b.dataset.g, false);
};
// frecce come in un calendario: destra e sinistra una settimana, su e giu' un giorno
const PASSI = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
$('#cal').onkeydown = e => {
  const b = e.target.closest('.giorno');
  if (!b || !(e.key in PASSI)) return;
  e.preventDefault();
  scegli(spostaGiorni(b.dataset.g, PASSI[e.key]), true);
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
  aggiornato = dati.aggiornato;
  commit = dati.commit.map(c => ({ ...c, a: roma(new Date(c.autore)), p: c.push ? roma(new Date(c.push)) : null }));
  perGiorno = new Map();
  commit.forEach(c => {
    if (!perGiorno.has(c.a.giorno)) perGiorno.set(c.a.giorno, []);
    perGiorno.get(c.a.giorno).push(c);
  });
  tutto();
  scorriCalendario();
}).catch(err => {
  console.error(err);
  const box = $('#errore');
  box.innerHTML = t('errore');
  box.hidden = false;
});
