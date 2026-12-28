'use strict';
/* Fișa de tranzacționare — frontend. Talks to the Tauri backend (src-tauri/src/main.rs);
   in a plain browser it falls back to a localStorage demo so the UI can be tried and tested. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === '' || v == null) ? NaN : parseFloat(String(v).replace(',', '.'));
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const MONTHS = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'];
const MSHORT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthLabel = m => /^\d{4}-\d{2}$/.test(m) ? `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}` : 'Fără dată';
const dayLabel = d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? `${+d.slice(8, 10)} ${MSHORT[+d.slice(5, 7) - 1]}` : '—';
const fmtR = r => isFinite(r) ? `${r > 0 ? '+' : ''}${r.toFixed(2)}R` : '—';

/* ---------------- backend ---------------- */
const safe = s => String(s || '').replace(/[^A-Za-z0-9\-_.]/g, '').replace(/^\.+|\.+$/g, '');
const dirFor = s => {
  const p = safe(String(s.pair || '').toUpperCase()) || 'FARA-PERECHE';
  let m = safe(String(s.date || '').slice(0, 7)); if (m.length !== 7) m = 'fara-data';
  return `${p}/${m}/${safe(s.id)}`;
};
const mock = {
  load() { try { return JSON.parse(localStorage.getItem('fisa-mock')) || { sheets: {}, imgs: {} }; } catch (e) { return { sheets: {}, imgs: {} }; } },
  store(d) { localStorage.setItem('fisa-mock', JSON.stringify(d)); },
  async data_root() { return 'C:\\Users\\Tu\\Documents\\Fișa de tranzacționare (demo în browser)'; },
  async list_sheets() { return Object.values(this.load().sheets); },
  async save_sheet({ sheet }) {
    const d = this.load(); const s = JSON.parse(JSON.stringify(sheet)); const old = s._dir; s._dir = dirFor(s);
    if (old && old !== s._dir) for (const k of Object.keys(d.imgs)) if (k.startsWith(old + '/')) { d.imgs[s._dir + k.slice(old.length)] = d.imgs[k]; delete d.imgs[k]; }
    d.sheets[s.id] = s; this.store(d); return { _dir: s._dir };
  },
  async save_image({ dir, name, ext, data }) {
    const d = this.load(); const f = `${safe(name)}-${Date.now()}.${ext}`;
    d.imgs[dir + '/' + f] = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${data}`; this.store(d); return f;
  },
  async read_image({ dir, file }) { const v = this.load().imgs[dir + '/' + file]; if (!v) throw new Error('poza lipsește'); return v; },
  async delete_image({ dir, file }) { const d = this.load(); delete d.imgs[dir + '/' + file]; this.store(d); },
  async trash_sheet({ dir }) { const d = this.load(); for (const [k, s] of Object.entries(d.sheets)) if (s._dir === dir) delete d.sheets[k]; this.store(d); return '_Cos/' + dir; },
  async open_folder() { toast('În demo-ul din browser nu pot deschide folderul. În aplicație se deschide Explorer.'); },
  async print_page() { window.print(); }
};
const TAURI = window.__TAURI__ && window.__TAURI__.core;
const call = (cmd, args = {}) => TAURI ? window.__TAURI__.core.invoke(cmd, args) : mock[cmd](args);

/* ---------------- model ---------------- */
const TFS = ['D', '4H', '1H'];
const KINDS = [['sw', 'Swing'], ['in', 'Internal'], ['fr', 'Fractal']];
const CHECKS = [
  ['liqMine', 'Lichiditate luată pe partea mea'],
  ['noOpp', 'Nicio lichiditate opusă luată recent'],
  ['inZone', 'În zonă supply / demand'],
  ['pvd', 'Intrare din PvD-ul structurii'],
  ['ltf', 'Trigger LTF confirmat'],
];
const EMOTIONS = ['Calm', 'Încrezător', 'Grăbit', 'Frică', 'FOMO', 'Răzbunare', 'Plictiseală', 'Lăcomie', 'Ezitare'];
const MISTAKES = ['Intrare înainte de confirmare', 'SL mutat', 'Ieșire prea devreme', 'Fără lichiditate luată', 'Contra trendului fără motiv', 'Risc prea mare', 'Overtrading', 'Nu am respectat planul', 'Am intrat în afara zonei'];
const MODES = [['pro', 'Pro-trend'], ['corr', 'Corecție'], ['counter', 'Counter Daily']];
const DECISIONS = [['wait', 'Aștept'], ['enter', 'Intru'], ['no', 'Nu intru']];
const CLASSES = ['A+', 'A', 'B'];

function blankStruct() { const s = {}; for (const t of TFS) s[t] = { sw: '', swz: '', in: '', inz: '', fr: '', frz: '' }; return s; }
function newAnalysis(id, pair) {
  return {
    id, type: 'analysis', pair, date: today(), time: nowHM(), session: '', fundamental: '',
    mode: '', struct: blankStruct(), liq: [], zones: [],
    plan: { dir: '', zone: '', entry: '', confirm: '', sl: '', tp1: '', tp2: '', invalid: '' },
    check: { liqMine: false, noOpp: false, inZone: false, pvd: false, ltf: false },
    decision: '', cls: '', notes: '', trade: '', imgs: { htf: '', ltf: '' },
    created: new Date().toISOString(), updated: new Date().toISOString(), v: 1
  };
}
function newTrade(id, pair) {
  return {
    id, type: 'trade', pair, date: today(), time: nowHM(), linked: '', dir: '', status: 'open',
    entry: '', sl: '', tp: '', exit: '', lots: '', riskPct: '', riskAmt: '', pnl: '',
    closeDate: '', closeTime: '', resultR: '', manage: '', imgs: { entry: '', exit: '' },
    review: { plan: '', exec: 0, emotions: [], cls: '', mistakes: [], good: '', diff: '', lesson: '' },
    created: new Date().toISOString(), updated: new Date().toISOString(), v: 1
  };
}
/* Older or hand-edited files may miss fields: fill them without touching what exists. */
function normalize(s) {
  const base = s.type === 'trade' ? newTrade(s.id, s.pair) : newAnalysis(s.id, s.pair);
  const deep = (b, v) => {
    if (Array.isArray(b)) return Array.isArray(v) ? v : b;
    if (b && typeof b === 'object') { const o = { ...b }; if (v && typeof v === 'object' && !Array.isArray(v)) for (const k of Object.keys(v)) o[k] = k in b ? deep(b[k], v[k]) : v[k]; return o; }
    return v === undefined ? b : v;
  };
  return deep(base, s);
}

function getP(o, path) { return path.split('.').reduce((a, k) => a == null ? a : a[k], o); }
function setP(o, path, v) { const ks = path.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }

function tradeR(t) {
  const manual = num(t.resultR); if (isFinite(manual)) return manual;
  const e = num(t.entry), sl = num(t.sl), x = num(t.exit);
  if (!isFinite(e) || !isFinite(sl) || !isFinite(x) || e === sl || !t.dir) return NaN;
  const sign = t.dir === 'long' ? 1 : -1;
  return (x - e) * sign / Math.abs(e - sl);
}
function plannedR(entry, sl, tp) {
  const e = num(entry), s = num(sl), p = num(tp);
  if (!isFinite(e) || !isFinite(s) || !isFinite(p) || e === s) return NaN;
  return Math.abs(p - e) / Math.abs(e - s);
}

/* Mode suggestion from the user's own rules (bullish shown; bearish mirrors). */
function suggest(a) {
  const st = a.struct, X = st.D.in, out = [];
  if (!X) return out;
  const up = X === 'up', opp = up ? 'down' : 'up';
  const three = [st['4H'].sw, st['1H'].sw, st['4H'].in];
  if (st.D.sw && st.D.sw === opp)
    out.push({ mode: 'counter', text: `Daily swing ${up ? 'bearish' : 'bullish'}, Daily internal ${up ? 'bullish' : 'bearish'}: poate începe corecția swing-ului. Counter-trend pe Daily, target PvD (50%) al swing-ului.` });
  if (three.every(v => v === X))
    out.push({ mode: 'pro', text: `Pro-trend ${up ? 'long' : 'short'}: intrare din ${up ? 'discount' : 'premium'}-ul 4H internal, 4H swing sau 1H swing. Target: următorul swing ${up ? 'high' : 'low'} pe 4H/1H sau ${up ? 'high' : 'low'}-ul 4H internal.` });
  else if (three.some(v => v === opp))
    out.push({ mode: 'corr', text: `Corecție / shift: cel puțin una dintre 4H swing, 1H swing, 4H internal e ${up ? 'bearish' : 'bullish'}. ${up ? 'Short' : 'Long'} din ${up ? 'premium' : 'discount'}-ul structurii noi, target 50% din mișcarea mare.` });
  return out;
}

/* ---------------- state ---------------- */
const S = { sheets: [], root: '', sel: null, pair: null, month: null, q: '', filter: 'all', tab: 'exec', slot: null, status: 'saved', err: '' };
const imgCache = {};
const byId = id => S.sheets.find(s => s.id === id);
const cur = () => byId(S.sel);
const monthOf = s => /^\d{4}-\d{2}/.test(s.date || '') ? s.date.slice(0, 7) : 'fara-data';

function nextId(type) {
  const pre = type === 'trade' ? 'T' : 'A';
  let max = 0;
  for (const s of S.sheets) { const m = new RegExp(`^${pre}-(\\d+)$`).exec(s.id || ''); if (m) max = Math.max(max, +m[1]); }
  return `${pre}-${String(max + 1).padStart(3, '0')}`;
}

/* ---------------- saving ---------------- */
const timers = {};
let chain = Promise.resolve();
function touch(s) {
  s.updated = new Date().toISOString();
  setStatus('saving');
  clearTimeout(timers[s.id]);
  timers[s.id] = setTimeout(() => persist(s), 400);
}
function persist(s) {
  clearTimeout(timers[s.id]); delete timers[s.id];
  chain = chain.then(async () => {
    try { const r = await call('save_sheet', { sheet: s }); s._dir = r._dir; setStatus('saved'); }
    catch (e) { setStatus('error', String(e)); toast('Nu am putut salva: ' + e); }
  });
  return chain;
}
function flushAll() { for (const id of Object.keys(timers)) { const s = byId(id); if (s) persist(s); } return chain; }
function setStatus(st, err) {
  S.status = st; S.err = err || '';
  const el = $('#status'); if (!el) return;
  const s = cur();
  const path = s && s._dir ? `${S.root}\\${s._dir.replace(/\//g, '\\')}` : S.root;
  el.innerHTML = st === 'saving' ? '<span class="dot saving"></span>Se salvează…'
    : st === 'error' ? `<span class="dot error"></span>Eroare la salvare: ${esc(S.err)}`
      : `<span class="dot"></span>Salvat local · ${esc(path)}`;
}

/* ---------------- render: sidebar ---------------- */
function renderSide() {
  const pairs = {};
  for (const s of S.sheets) { const p = s.pair || 'FARA-PERECHE'; (pairs[p] = pairs[p] || {})[monthOf(s)] = ((pairs[p] || {})[monthOf(s)] || 0) + 1; }
  const names = Object.keys(pairs).sort();
  let h = `<div class="side-h">Dosare</div><button class="fold ${!S.pair ? 'on' : ''}" data-pair="">Toate fișele <span>${S.sheets.length}</span></button>`;
  for (const p of names) {
    const months = pairs[p]; const total = Object.values(months).reduce((a, b) => a + b, 0);
    h += `<button class="fold ${S.pair === p && !S.month ? 'on' : ''}" data-pair="${esc(p)}">${esc(p)} <span>${total}</span></button>`;
    if (S.pair === p) for (const m of Object.keys(months).sort().reverse())
      h += `<button class="sub ${S.month === m ? 'on' : ''}" data-pair="${esc(p)}" data-month="${esc(m)}">${esc(monthLabel(m))} <span>${months[m]}</span></button>`;
  }
  h += `<div class="side-foot"><div class="muted" style="font-size:12px;font-weight:600">Datele tale</div><div class="path">${esc(S.root)}</div><button class="btn sm" data-act="open-root">Deschide folderul</button></div>`;
  $('#side').innerHTML = h;
}

/* ---------------- render: list ---------------- */
function inScope(s) { return (!S.pair || (s.pair || 'FARA-PERECHE') === S.pair) && (!S.month || monthOf(s) === S.month); }
function matches(s) {
  if (S.filter === 'analysis' && s.type !== 'analysis') return false;
  if (S.filter === 'trade' && s.type !== 'trade') return false;
  if (S.filter === 'open' && !(s.type === 'trade' && s.status === 'open')) return false;
  if (S.filter === 'noreview' && !(s.type === 'trade' && s.status === 'closed' && !s.review.plan && !s.review.lesson)) return false;
  if (!S.q) return true;
  const q = S.q.toLowerCase();
  return JSON.stringify([s.id, s.pair, s.notes, s.fundamental, s.plan, s.manage, s.review]).toLowerCase().includes(q);
}
function stats(list) {
  const tr = list.filter(s => s.type === 'trade');
  const closed = tr.filter(s => s.status === 'closed' && isFinite(tradeR(s)));
  const rs = closed.map(tradeR);
  const wins = rs.filter(r => r > 0).length;
  const tot = rs.reduce((a, b) => a + b, 0);
  const mist = {};
  for (const t of tr) for (const m of t.review.mistakes || []) mist[m] = (mist[m] || 0) + 1;
  const top = Object.entries(mist).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { n: tr.length, closed: closed.length, open: tr.filter(s => s.status === 'open').length, wins, tot, avg: closed.length ? tot / closed.length : NaN, wr: closed.length ? wins / closed.length : NaN, an: list.length - tr.length, top };
}
function cardHtml(s) {
  const on = s.id === S.sel ? 'on' : '';
  let mid;
  if (s.type === 'trade') {
    const r = tradeR(s);
    const d = s.dir === 'long' ? '<span class="pos">▲ Long</span>' : s.dir === 'short' ? '<span class="neg">▼ Short</span>' : 'Fără direcție';
    mid = `${d} · ${s.status === 'open' ? 'deschis' : 'închis'}${s.linked ? ' · ' + esc(s.linked) : ''}<b class="${r > 0 ? 'pos' : r < 0 ? 'neg' : ''}">${s.status === 'closed' ? fmtR(r) : ''}</b>`;
  } else {
    const n = CHECKS.filter(([k]) => s.check[k]).length;
    const mode = (MODES.find(m => m[0] === s.mode) || [, 'Mod nesetat'])[1];
    const dec = (DECISIONS.find(d => d[0] === s.decision) || [, ''])[1];
    mid = `${esc(mode)}${dec ? ' · ' + esc(dec) : ''}${s.trade ? ' · ' + esc(s.trade) : ''}<b>${n}/5</b>`;
  }
  return `<button class="card ${on}" data-id="${esc(s.id)}"><div class="card-top"><span class="badge ${s.type === 'trade' ? 't' : 'a'}">${esc(s.id)}</span><b>${esc(s.pair || '—')}</b><span class="date">${dayLabel(s.date)}${s.time ? ' · ' + esc(s.time) : ''}</span></div><div class="card-mid">${mid}</div></button>`;
}
function renderList() {
  const scope = S.sheets.filter(inScope);
  const st = stats(scope);
  const title = S.pair ? `${S.pair}${S.month ? ' · ' + monthLabel(S.month) : ''}` : 'Toate dosarele';
  let h = `<div class="stats"><div class="stats-h"><b>${esc(title)}</b><span class="muted" style="font-size:12px">${st.an} analize · ${st.n} trade-uri</span></div>
    <div class="stats-grid">
      <div class="stat"><b class="${st.tot > 0 ? 'pos' : st.tot < 0 ? 'neg' : ''}">${st.closed ? fmtR(st.tot) : '—'}</b><span>Total R</span></div>
      <div class="stat"><b>${isFinite(st.wr) ? Math.round(st.wr * 100) + '%' : '—'}</b><span>Win rate (${st.wins}/${st.closed})</span></div>
      <div class="stat"><b>${fmtR(st.avg)}</b><span>Medie / trade</span></div>
    </div>
    ${st.open ? `<div class="mist">${st.open} trade-uri încă deschise</div>` : ''}
    ${st.top.length ? `<div class="mist">Greșeli repetate: ${st.top.map(([m, c]) => `${esc(m)} (${c})`).join(', ')}</div>` : ''}
  </div>`;
  h += `<div class="chips">${[['all', 'Toate'], ['analysis', 'Analize'], ['trade', 'Trade-uri'], ['open', 'Deschise'], ['noreview', 'Fără review']].map(([k, l]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>`;
  const list = scope.filter(matches).sort((a, b) => `${b.date} ${b.time} ${b.id}`.localeCompare(`${a.date} ${a.time} ${a.id}`));
  h += list.length ? list.map(cardHtml).join('') : `<div class="empty-list">${S.sheets.length ? 'Nicio fișă pentru filtrul ales.' : 'Încă nu ai fișe. Începe cu ＋ Fișă de analiză.'}</div>`;
  $('#list').innerHTML = h;
}
function refreshCard(s) {
  const el = $(`.card[data-id="${CSS.escape(s.id)}"]`);
  if (el) el.outerHTML = cardHtml(s);
}

/* ---------------- render: editor pieces ---------------- */
const fld = (label, k, v, attrs = '') => `<label class="f">${label}<input data-k="${k}" value="${esc(v)}" ${attrs}></label>`;
const area = (label, k, v, rows = 3) => `<label class="f">${label}<textarea data-k="${k}" rows="${rows}">${esc(v)}</textarea></label>`;
const seg = (k, val, opts, cls = '') => `<div class="seg ${cls}">${opts.map(([v, l]) => `<button data-set="${k}" data-v="${v}" class="${val === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const dirBtns = (k, val, big) => `<button class="dir up ${val === 'up' ? 'on' : ''} ${big ? 'big-dir' : ''}" data-set="${k}" data-v="up" title="Bullish">▲</button><button class="dir down ${val === 'down' ? 'on' : ''} ${big ? 'big-dir' : ''}" data-set="${k}" data-v="down" title="Bearish">▼</button>`;
const sel = (k, val, opts, cls = 'inp') => `<select class="${cls}" data-k="${k}">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;

function slotHtml(s, slot, label) {
  const f = s.imgs[slot];
  const active = S.slot === slot ? 'active' : '';
  return `<div class="slot ${f ? 'has' : ''} ${active}" data-slot="${slot}" tabindex="0">
    ${f ? `<img data-img="${esc(f)}" alt="${esc(label)}"><span class="slot-label">${esc(label)}</span>
      <div class="slot-tools"><button data-act="zoom" data-slot="${slot}" title="Mărește">⤢</button><button data-act="del-img" data-slot="${slot}" title="Scoate poza">×</button></div>`
    : `<div class="slot-empty"><b>${esc(label)}</b><span>Click aici, apoi Ctrl+V</span><span>sau trage o poză / click pentru fișier</span></div>`}
  </div>`;
}
async function loadImgs(s) {
  for (const img of $$('img[data-img]', $('#editor'))) {
    const f = img.dataset.img, key = s.id + '/' + f;
    try { if (!imgCache[key]) imgCache[key] = await call('read_image', { dir: s._dir, file: f }); img.src = imgCache[key]; }
    catch (e) { img.alt = 'Poza nu a fost găsită în folder'; }
  }
}

function headHtml(s) {
  const isT = s.type === 'trade';
  let extra = '';
  if (!isT) extra = s.trade && byId(s.trade) ? `<button class="btn" data-act="goto" data-id="${esc(s.trade)}">Deschide ${esc(s.trade)}</button>` : `<button class="btn blue" data-act="make-trade">Am intrat → creează fișa de trade</button>`;
  return `<div class="ed-head">
    <span class="badge ${isT ? 't' : 'a'}" style="font-size:13px">${esc(s.id)}</span>
    <h2 id="ed-title">${isT ? 'Trade' : 'Analiză'} · ${esc(s.pair || '—')}</h2>
    <div class="spacer"></div>
    ${extra}
    <button class="btn" data-act="open-dir">Deschide folderul</button>
    <button class="btn" data-act="pdf">Export PDF</button>
    <button class="btn ghost danger" data-act="trash">Mută în coș</button>
  </div>
  <div class="ed-meta">
    ${fld('Pereche', 'pair', s.pair, 'data-upper list="pairs-dl" style="text-transform:uppercase"')}
    ${fld('Data', 'date', s.date, 'type="date"')}
    ${fld('Ora', 'time', s.time, 'type="time"')}
    ${isT ? '' : `<label class="f">Sesiune${sel('session', s.session, [['', '—'], 'Asia', 'Londra', 'New York', 'Overlap Londra–NY'])}</label>`}
    ${isT ? `<label class="f">Stare<div>${seg('status', s.status, [['open', 'Deschis'], ['closed', 'Închis']])}</div></label>` : ''}
  </div>
  <datalist id="pairs-dl">${[...new Set(S.sheets.map(x => x.pair).filter(Boolean).concat(['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'GBPAUD', 'AUDUSD', 'USDCAD', 'NZDUSD', 'EURGBP', 'GBPJPY', 'BTCUSD']))].map(p => `<option value="${esc(p)}">`).join('')}</datalist>`;
}

function analysisHtml(a) {
  const st = a.struct;
  let grid = `<div></div>${KINDS.map(([, l]) => `<div class="h">${l}</div>`).join('')}`;
  for (const t of TFS) {
    grid += `<b>${t}</b>`;
    for (const [k] of KINDS) grid += `<div class="cell">${dirBtns(`struct.${t}.${k}`, st[t][k])}${seg(`struct.${t}.${k}z`, st[t][k + 'z'], [['P', 'P'], ['EQ', 'EQ'], ['D', 'D']], 'sm')}</div>`;
  }
  const sug = suggest(a);
  const opp = a.liq.some(l => l.side === 'opp');
  const sugHtml = (sug.length ? sug.map(x => `<div class="hint"><b>Sugestie (regulile tale):</b> ${esc(x.text)}${a.mode !== x.mode ? ` <button class="btn sm" data-set="mode" data-v="${x.mode}" style="margin-left:6px">Folosește</button>` : ''}</div>`).join('') : `<div class="hint">Completează Daily internal (și 4H/1H) ca să primești sugestia de mod.</div>`)
    + (opp ? `<div class="hint warn"><b>⚠ Lichiditate opusă luată:</b> reacție probabilă împotriva direcției tale. Fii atent înainte să cauți intrarea.</div>` : '');

  const liq = a.liq.map((l, i) => `<div class="lrow">
      ${sel(`liq.${i}.tf`, l.tf, ['D', '4H', '1H'])}
      ${sel(`liq.${i}.lvl`, l.lvl, [['high', 'High'], ['low', 'Low']])}
      <input class="inp" data-k="liq.${i}.price" value="${esc(l.price)}" placeholder="Nivel" inputmode="decimal">
      <input class="inp" data-k="liq.${i}.when" value="${esc(l.when)}" placeholder="Când (ex. azi 08:00)">
      ${sel(`liq.${i}.side`, l.side, [['mine', 'Partea mea'], ['opp', 'Opusă']])}
      <button class="x" data-act="del-row" data-list="liq" data-i="${i}" title="Șterge rândul">×</button></div>`).join('');
  const zones = a.zones.map((z, i) => `<div class="zrow">
      ${sel(`zones.${i}.tf`, z.tf, ['D', '4H', '1H', '15m'])}
      ${sel(`zones.${i}.kind`, z.kind, [['supply', 'Supply'], ['demand', 'Demand']])}
      <input class="inp" data-k="zones.${i}.lo" value="${esc(z.lo)}" placeholder="De la" inputmode="decimal">
      <input class="inp" data-k="zones.${i}.hi" value="${esc(z.hi)}" placeholder="Până la" inputmode="decimal">
      ${sel(`zones.${i}.status`, z.status, [['fresh', 'Netestată'], ['touched', 'Atinsă'], ['broken', 'Ruptă']])}
      <button class="x" data-act="del-row" data-list="zones" data-i="${i}" title="Șterge rândul">×</button></div>`).join('');

  const p = a.plan;
  const n = CHECKS.filter(([k]) => a.check[k]).length;
  return `
  <div class="grid">
    <div class="left">
      <div class="box">
        <div class="box-h"><h3>Structură</h3>${seg('mode', a.mode, MODES)}</div>
        <div class="struct">${grid}</div>
        <div id="sug" style="display:flex;flex-direction:column;gap:8px">${sugHtml}</div>
        ${area('Context fundamental (opțional)', 'fundamental', a.fundamental, 2)}
      </div>
      <div class="box">
        <div class="box-h"><h3>Lichiditate luată</h3><span class="muted" style="font-size:12px">D / 4H / 1H</span></div>
        ${liq}
        <button class="add" data-act="add-liq">＋ Adaugă nivel</button>
      </div>
      <div class="box">
        <div class="box-h"><h3>Zone supply / demand</h3></div>
        ${zones}
        <button class="add" data-act="add-zone">＋ Adaugă zonă</button>
      </div>
      <div class="slots">${slotHtml(a, 'htf', 'Chart HTF')}${slotHtml(a, 'ltf', 'Chart LTF')}</div>
    </div>
    <div class="right">
      <div class="box strong">
        <div class="box-h"><h3>Planul</h3><div class="row">
          <button class="dir up big-dir ${p.dir === 'long' ? 'on' : ''}" data-set="plan.dir" data-v="long">▲ Long</button>
          <button class="dir down big-dir ${p.dir === 'short' ? 'on' : ''}" data-set="plan.dir" data-v="short">▼ Short</button></div></div>
        ${fld('Zona de intrare', 'plan.zone', p.zone, 'placeholder="ex. supply 1H netestat"')}
        <div class="fields">${fld('Intrare', 'plan.entry', p.entry, 'inputmode="decimal"')}${fld('SL', 'plan.sl', p.sl, 'inputmode="decimal"')}${fld('TP1', 'plan.tp1', p.tp1, 'inputmode="decimal"')}${fld('TP2', 'plan.tp2', p.tp2, 'inputmode="decimal"')}</div>
        <div class="rbox"><span>R calculat</span><b id="plan-r"></b></div>
        ${fld('Confirmare', 'plan.confirm', p.confirm, 'placeholder="ex. sweep + CHoCH pe 1m"')}
        ${fld('Invalidare', 'plan.invalid', p.invalid, 'placeholder="ex. închidere 1H peste nivel"')}
      </div>
      <div class="box">
        <div class="box-h"><h3>Checklist</h3><span class="pill" id="check-n">${n} din 5</span></div>
        <div>${CHECKS.map(([k, l]) => `<label class="check"><input type="checkbox" data-k="check.${k}" ${a.check[k] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
        <div class="row"><span class="muted" style="font-size:12px">Clasa</span>${seg('cls', a.cls, CLASSES.map(c => [c, c]))}</div>
        <div class="row">${seg('decision', a.decision, DECISIONS)}</div>
      </div>
      <div class="box">${area('Notițe', 'notes', a.notes, 5)}</div>
    </div>
  </div>`;
}

function tradeExecHtml(t) {
  return `
  <div class="grid">
    <div class="left">
      <div class="box">
        <div class="box-h"><h3>Execuție</h3><div class="row">
          <button class="dir up big-dir ${t.dir === 'long' ? 'on' : ''}" data-set="dir" data-v="long">▲ Long</button>
          <button class="dir down big-dir ${t.dir === 'short' ? 'on' : ''}" data-set="dir" data-v="short">▼ Short</button></div></div>
        <div class="fields">
          ${fld('Intrare', 'entry', t.entry, 'inputmode="decimal"')}${fld('Stop loss', 'sl', t.sl, 'inputmode="decimal"')}
          ${fld('Take profit', 'tp', t.tp, 'inputmode="decimal"')}${fld('Ieșire', 'exit', t.exit, 'inputmode="decimal"')}
          ${fld('Loturi', 'lots', t.lots, 'inputmode="decimal"')}${fld('Risc %', 'riskPct', t.riskPct, 'inputmode="decimal"')}
          ${fld('Risc (sumă)', 'riskAmt', t.riskAmt, 'inputmode="decimal"')}${fld('Profit / pierdere', 'pnl', t.pnl, 'inputmode="decimal"')}
          ${fld('Închis la (data)', 'closeDate', t.closeDate, 'type="date"')}${fld('Ora închiderii', 'closeTime', t.closeTime, 'type="time"')}
        </div>
        ${area('Management (BE, parțiale, mutări de SL)', 'manage', t.manage, 3)}
      </div>
      <div class="slots">${slotHtml(t, 'entry', 'Chart la intrare')}${slotHtml(t, 'exit', 'Chart la ieșire')}</div>
    </div>
    <div class="right">
      <div class="box strong">
        <h3>Rezultat</h3>
        <div class="result"><b id="res-r"></b><span class="muted" id="res-plan"></span></div>
        ${fld('R manual (dacă vrei să suprascrii calculul)', 'resultR', t.resultR, 'inputmode="decimal" placeholder="gol = calculat din intrare, SL, ieșire"')}
      </div>
    </div>
  </div>`;
}
function tradeReviewHtml(t) {
  const r = t.review;
  return `
  <div class="grid">
    <div class="left">
      <div class="box">
        <div class="row"><span style="min-width:130px">Am respectat planul?</span>${seg('review.plan', r.plan, [['yes', 'Da'], ['partial', 'Parțial'], ['no', 'Nu']])}</div>
        <div class="row"><span style="min-width:130px">Execuție (1–5)</span>${seg('review.exec', String(r.exec || ''), [1, 2, 3, 4, 5].map(x => [String(x), String(x)]))}</div>
        <div class="row"><span style="min-width:130px">Clasa setup-ului</span>${seg('review.cls', r.cls, CLASSES.map(c => [c, c]))}</div>
        <div><div class="muted" style="font-size:12px;margin-bottom:6px">Emoții</div><div class="chips">${EMOTIONS.map(e => `<button class="chip ${r.emotions.includes(e) ? 'on' : ''}" data-toggle="review.emotions" data-v="${esc(e)}">${esc(e)}</button>`).join('')}</div></div>
        <div><div class="muted" style="font-size:12px;margin-bottom:6px">Greșeli</div><div class="chips">${MISTAKES.map(e => `<button class="chip ${r.mistakes.includes(e) ? 'on' : ''}" data-toggle="review.mistakes" data-v="${esc(e)}">${esc(e)}</button>`).join('')}</div></div>
      </div>
    </div>
    <div class="right">
      <div class="box">${area('Ce a mers bine', 'review.good', r.good, 3)}${area('Ce aș face diferit', 'review.diff', r.diff, 3)}${area('Lecția', 'review.lesson', r.lesson, 3)}</div>
    </div>
  </div>`;
}
function tradeLinkHtml(t) {
  const an = S.sheets.filter(s => s.type === 'analysis').sort((a, b) => (b.pair === t.pair) - (a.pair === t.pair) || `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const a = byId(t.linked);
  let body = '<div class="muted">Nicio analiză legată.</div>';
  if (a) {
    const n = CHECKS.filter(([k]) => a.check[k]).length;
    const mode = (MODES.find(m => m[0] === a.mode) || [, '—'])[1];
    body = `<div class="rbox"><span>${esc(a.id)} · ${esc(a.pair)} · ${dayLabel(a.date)} ${esc(a.time)}</span><button class="btn sm" data-act="goto" data-id="${esc(a.id)}">Deschide analiza</button></div>
      <div class="fields" style="font-size:13px">
        <div><div class="muted">Mod</div><b>${esc(mode)}</b></div>
        <div><div class="muted">Direcție plan</div><b>${esc(a.plan.dir || '—')}</b></div>
        <div><div class="muted">Checklist</div><b>${n} din 5</b></div>
        <div><div class="muted">Clasa</div><b>${esc(a.cls || '—')}</b></div>
        <div><div class="muted">Intrare / SL</div><b>${esc(a.plan.entry || '—')} / ${esc(a.plan.sl || '—')}</b></div>
        <div><div class="muted">TP1 / TP2</div><b>${esc(a.plan.tp1 || '—')} / ${esc(a.plan.tp2 || '—')}</b></div>
      </div>
      ${a.plan.zone ? `<div><span class="muted">Zona:</span> ${esc(a.plan.zone)}</div>` : ''}
      ${a.plan.confirm ? `<div><span class="muted">Confirmare:</span> ${esc(a.plan.confirm)}</div>` : ''}
      ${a.plan.invalid ? `<div><span class="muted">Invalidare:</span> ${esc(a.plan.invalid)}</div>` : ''}`;
  }
  return `<div class="box" style="max-width:820px"><label class="f">Analiza legată${sel('linked', t.linked, [['', '— niciuna —'], ...an.map(x => [x.id, `${x.id} · ${x.pair} · ${dayLabel(x.date)} ${x.time}`])])}</label>${body}</div>`;
}

function renderEditor(keepScroll = true) {
  const ed = $('#editor'); const top = keepScroll ? ed.scrollTop : 0;
  const s = cur();
  if (!s) {
    ed.innerHTML = `<div class="welcome"><h2>Începe o fișă</h2><div class="muted">Fiecare fișă se salvează automat ca folder în Documente\\Fișa de tranzacționare\\PERECHE\\LUNĂ, cu pozele lângă ea.</div><div class="row" style="justify-content:center"><button class="btn" data-act="new-analysis">＋ Fișă de analiză</button><button class="btn dark" data-act="new-trade">＋ Fișă de trade</button></div></div>`;
    return;
  }
  let h = headHtml(s);
  if (s.type === 'trade') {
    h += `<div class="tabs">${[['exec', 'Execuție'], ['review', 'Review'], ['link', 'Analiza legată' + (s.linked ? ' · ' + esc(s.linked) : '')]].map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
    h += S.tab === 'review' ? tradeReviewHtml(s) : S.tab === 'link' ? tradeLinkHtml(s) : tradeExecHtml(s);
  } else h += analysisHtml(s);
  h += `<div class="status" id="status"></div>`;
  ed.innerHTML = h;
  ed.scrollTop = top;
  derived(s);
  setStatus(S.status, S.err);
  loadImgs(s);
}
function derived(s) {
  if (s.type === 'analysis') {
    const p = s.plan, r1 = plannedR(p.entry, p.sl, p.tp1), r2 = plannedR(p.entry, p.sl, p.tp2);
    const el = $('#plan-r'); if (el) el.textContent = isFinite(r1) || isFinite(r2) ? [isFinite(r1) ? `TP1 ${r1.toFixed(2)}R` : '', isFinite(r2) ? `TP2 ${r2.toFixed(2)}R` : ''].filter(Boolean).join(' · ') : 'completează intrare, SL și TP';
    const c = $('#check-n'); if (c) c.textContent = `${CHECKS.filter(([k]) => s.check[k]).length} din 5`;
  } else {
    const r = tradeR(s), pr = plannedR(s.entry, s.sl, s.tp);
    const el = $('#res-r'); if (el) { el.textContent = fmtR(r); el.className = r > 0 ? 'pos' : r < 0 ? 'neg' : ''; }
    const pl = $('#res-plan'); if (pl) pl.textContent = isFinite(pr) ? `Plan: ${pr.toFixed(2)}R până la TP` : 'Completează intrare, SL, ieșire';
  }
  const t = $('#ed-title'); if (t) t.textContent = `${s.type === 'trade' ? 'Trade' : 'Analiză'} · ${s.pair || '—'}`;
}
function renderAll() { renderSide(); renderList(); renderEditor(); }

/* ---------------- actions ---------------- */
async function select(id) {
  await flushAll();
  S.sel = id; S.slot = null; S.tab = 'exec';
  renderList(); renderEditor(false);
}
async function create(type, extra = {}) {
  await flushAll();
  const id = nextId(type);
  const pair = extra.pair || S.pair || (cur() && cur().pair) || 'EURUSD';
  const s = Object.assign(type === 'trade' ? newTrade(id, pair) : newAnalysis(id, pair), extra);
  S.sheets.push(s);
  await persist(s);
  S.sel = id; S.slot = null; S.tab = 'exec';
  if (S.pair && S.pair !== s.pair) S.pair = null;
  S.month = null;
  renderAll();
  return s;
}
async function makeTradeFromAnalysis(a) {
  const p = a.plan;
  const t = await create('trade', { pair: a.pair, linked: a.id, dir: p.dir, entry: p.entry, sl: p.sl, tp: p.tp1 || p.tp2 });
  a.trade = t.id; a.decision = 'enter'; touch(a);
  toast(`Am creat ${t.id}, legat de ${a.id}.`);
}
function modal(html) {
  const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = html;
  o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) o.remove(); });
  document.body.appendChild(o); return o;
}
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}
function confirmTrash(s) {
  const o = modal(`<div class="modal"><h3>Muți ${esc(s.id)} în coș?</h3><div class="muted">Folderul fișei se mută în „Fișa de tranzacționare\\_Cos”. Nu se șterge nimic definitiv: îl poți recupera de acolo mutându-l înapoi.</div><div class="row"><button class="btn" data-close>Renunță</button><button class="btn dark" id="do-trash">Mută în coș</button></div></div>`);
  $('#do-trash', o).onclick = async () => {
    o.remove(); await flushAll();
    try {
      if (s._dir) await call('trash_sheet', { dir: s._dir });
      S.sheets = S.sheets.filter(x => x.id !== s.id);
      for (const x of S.sheets) { if (x.trade === s.id) { x.trade = ''; touch(x); } if (x.linked === s.id) { x.linked = ''; touch(x); } }
      S.sel = null; renderAll(); toast(`${s.id} a fost mutată în coș.`);
    } catch (e) { toast('Nu am putut muta fișa: ' + e); }
  };
}
function blobB64(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
}
async function saveImageTo(s, slot, blob) {
  if (!blob || !/^image\//.test(blob.type)) { toast('Asta nu e o poză.'); return; }
  setStatus('saving');
  await persist(s);
  try {
    const data = await blobB64(blob);
    const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    const old = s.imgs[slot];
    const file = await call('save_image', { dir: s._dir, name: slot, ext, data });
    imgCache[s.id + '/' + file] = `data:${blob.type};base64,${data}`;
    s.imgs[slot] = file;
    if (old) call('delete_image', { dir: s._dir, file: old }).catch(() => { });
    S.slot = slot;
    touch(s); renderEditor();
  } catch (e) { setStatus('error', String(e)); toast('Nu am putut salva poza: ' + e); }
}
function slotsOf(s) { return s.type === 'trade' ? ['entry', 'exit'] : ['htf', 'ltf']; }
async function exportPdf(s) {
  await flushAll();
  const imgs = {};
  for (const k of slotsOf(s)) if (s.imgs[k]) { try { imgs[k] = imgCache[s.id + '/' + s.imgs[k]] || await call('read_image', { dir: s._dir, file: s.imgs[k] }); } catch (e) { } }
  $('#print').innerHTML = printHtml(s, imgs);
  await new Promise(r => setTimeout(r, 60));
  try { await call('print_page'); } catch (e) { window.print(); }
}
function printHtml(s, imgs) {
  const kv = rows => `<table>${rows.filter(r => r[1] !== '' && r[1] != null).map(([k, v]) => `<tr><th style="width:32%">${esc(k)}</th><td class="pnote">${esc(v)}</td></tr>`).join('')}</table>`;
  const im = (k, l) => imgs[k] ? `<h4>${esc(l)}</h4><img class="pimg" src="${imgs[k]}">` : '';
  const arrow = v => v === 'up' ? '▲' : v === 'down' ? '▼' : '—';
  let h = `<h1>${s.type === 'trade' ? 'Fișă de trade' : 'Fișă de analiză'} · ${esc(s.id)} · ${esc(s.pair)}</h1><div class="pm">${esc(s.date)} ${esc(s.time)}${s.session ? ' · ' + esc(s.session) : ''}</div>`;
  if (s.type === 'analysis') {
    h += `<h4>Structură</h4><table><tr><th></th>${KINDS.map(([, l]) => `<th>${l}</th>`).join('')}</tr>${TFS.map(t => `<tr><th>${t}</th>${KINDS.map(([k]) => `<td>${arrow(s.struct[t][k])} ${esc(s.struct[t][k + 'z'])}</td>`).join('')}</tr>`).join('')}</table>`;
    h += kv([['Mod', (MODES.find(m => m[0] === s.mode) || [, ''])[1]], ['Fundamental', s.fundamental]]);
    if (s.liq.length) h += `<h4>Lichiditate luată</h4><table><tr><th>TF</th><th>Nivel</th><th>Preț</th><th>Când</th><th>Partea</th></tr>${s.liq.map(l => `<tr><td>${esc(l.tf)}</td><td>${esc(l.lvl)}</td><td>${esc(l.price)}</td><td>${esc(l.when)}</td><td>${l.side === 'opp' ? 'Opusă' : 'Partea mea'}</td></tr>`).join('')}</table>`;
    if (s.zones.length) h += `<h4>Zone</h4><table><tr><th>TF</th><th>Tip</th><th>De la</th><th>Până la</th><th>Stare</th></tr>${s.zones.map(z => `<tr><td>${esc(z.tf)}</td><td>${esc(z.kind)}</td><td>${esc(z.lo)}</td><td>${esc(z.hi)}</td><td>${{ fresh: 'Netestată', touched: 'Atinsă', broken: 'Ruptă' }[z.status] || ''}</td></tr>`).join('')}</table>`;
    const p = s.plan, r1 = plannedR(p.entry, p.sl, p.tp1), r2 = plannedR(p.entry, p.sl, p.tp2);
    h += `<h4>Planul</h4>` + kv([['Direcție', p.dir], ['Zona de intrare', p.zone], ['Intrare', p.entry], ['SL', p.sl], ['TP1', p.tp1 + (isFinite(r1) ? ` (${r1.toFixed(2)}R)` : '')], ['TP2', p.tp2 + (isFinite(r2) ? ` (${r2.toFixed(2)}R)` : '')], ['Confirmare', p.confirm], ['Invalidare', p.invalid]]);
    h += `<h4>Checklist</h4><table>${CHECKS.map(([k, l]) => `<tr><td style="width:8%">${s.check[k] ? '✔' : '✘'}</td><td>${esc(l)}</td></tr>`).join('')}</table>`;
    h += kv([['Clasa', s.cls], ['Decizie', (DECISIONS.find(d => d[0] === s.decision) || [, ''])[1]], ['Trade legat', s.trade], ['Notițe', s.notes]]);
    h += im('htf', 'Chart HTF') + im('ltf', 'Chart LTF');
  } else {
    const r = tradeR(s), pr = plannedR(s.entry, s.sl, s.tp), rv = s.review;
    h += `<h4>Execuție</h4>` + kv([['Direcție', s.dir], ['Stare', s.status === 'open' ? 'Deschis' : 'Închis'], ['Analiza legată', s.linked], ['Intrare', s.entry], ['Stop loss', s.sl], ['Take profit', s.tp + (isFinite(pr) ? ` (${pr.toFixed(2)}R plan)` : '')], ['Ieșire', s.exit], ['Loturi', s.lots], ['Risc %', s.riskPct], ['Risc (sumă)', s.riskAmt], ['Profit / pierdere', s.pnl], ['Închis la', `${s.closeDate} ${s.closeTime}`.trim()], ['Rezultat', isFinite(r) ? fmtR(r) : ''], ['Management', s.manage]]);
    h += `<h4>Review</h4>` + kv([['Planul respectat', { yes: 'Da', partial: 'Parțial', no: 'Nu' }[rv.plan] || ''], ['Execuție (1–5)', rv.exec || ''], ['Clasa', rv.cls], ['Emoții', rv.emotions.join(', ')], ['Greșeli', rv.mistakes.join(', ')], ['Ce a mers bine', rv.good], ['Ce aș face diferit', rv.diff], ['Lecția', rv.lesson]]);
    h += im('entry', 'Chart la intrare') + im('exit', 'Chart la ieșire');
  }
  return h;
}

/* ---------------- events ---------------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('button, [data-slot]');
  if (!b) return;
  const s = cur();
  if (b.dataset.pair !== undefined && b.classList.contains('fold') || b.classList.contains('sub')) {
    S.pair = b.dataset.pair || null; S.month = b.dataset.month || null; renderSide(); renderList(); return;
  }
  if (b.dataset.filter) { S.filter = b.dataset.filter; renderList(); return; }
  if (b.classList.contains('card')) { select(b.dataset.id); return; }
  if (b.dataset.tab) { S.tab = b.dataset.tab; renderEditor(false); return; }
  if (b.dataset.set && s) {
    const cur_ = String(getP(s, b.dataset.set) ?? '');
    let v = cur_ === b.dataset.v ? '' : b.dataset.v;
    if (b.dataset.set === 'review.exec') v = v ? +v : 0;
    if (b.dataset.set === 'status' && !v) v = cur_;
    setP(s, b.dataset.set, v); touch(s); renderEditor(); refreshCard(s);
    if (b.dataset.set === 'status') renderList();
    return;
  }
  if (b.dataset.toggle && s) {
    const arr = getP(s, b.dataset.toggle); const i = arr.indexOf(b.dataset.v);
    if (i >= 0) arr.splice(i, 1); else arr.push(b.dataset.v);
    touch(s); renderEditor(); if (b.dataset.toggle === 'review.mistakes') renderList(); return;
  }
  const act = b.dataset.act;
  if (act === 'new-analysis') return create('analysis');
  if (act === 'new-trade') return create('trade');
  if (act === 'open-root') return call('open_folder', { dir: null }).catch(err => toast(String(err)));
  if (!s) return;
  if (act === 'open-dir') { await persist(s); return call('open_folder', { dir: s._dir }).catch(err => toast(String(err))); }
  if (act === 'pdf') return exportPdf(s);
  if (act === 'trash') return confirmTrash(s);
  if (act === 'make-trade') return makeTradeFromAnalysis(s);
  if (act === 'goto') return select(b.dataset.id);
  if (act === 'add-liq') { s.liq.push({ tf: '1H', lvl: s.plan.dir === 'short' ? 'high' : 'low', price: '', when: '', side: 'mine' }); touch(s); return renderEditor(); }
  if (act === 'add-zone') { s.zones.push({ tf: '1H', kind: s.plan.dir === 'short' ? 'supply' : 'demand', lo: '', hi: '', status: 'fresh' }); touch(s); return renderEditor(); }
  if (act === 'del-row') { s[b.dataset.list].splice(+b.dataset.i, 1); touch(s); return renderEditor(); }
  if (act === 'del-img') {
    e.stopPropagation(); const f = s.imgs[b.dataset.slot];
    if (f) { s.imgs[b.dataset.slot] = ''; touch(s); call('delete_image', { dir: s._dir, file: f }).catch(() => { }); }
    return renderEditor();
  }
  if (act === 'zoom') {
    e.stopPropagation(); const src = imgCache[s.id + '/' + s.imgs[b.dataset.slot]];
    if (src) modal(`<div class="zoom" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center" data-close><img src="${src}"></div>`);
    return;
  }
  if (b.dataset.slot && !act) {
    const slot = b.dataset.slot;
    if (S.slot !== slot) { S.slot = slot; $$('.slot').forEach(x => x.classList.toggle('active', x.dataset.slot === slot)); }
    if (!s.imgs[slot]) { const fi = $('#file'); fi.value = ''; fi.dataset.slot = slot; fi.click(); }
  }
});
$('#file').addEventListener('change', e => { const s = cur(); const f = e.target.files[0]; if (s && f) saveImageTo(s, e.target.dataset.slot, f); });

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { S.q = el.value.trim(); renderList(); return; }
  const k = el.dataset.k; const s = cur(); if (!k || !s) return;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.hasAttribute('data-upper')) v = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  setP(s, k, v); touch(s); derived(s);
  if (el.type === 'checkbox' || el.tagName === 'SELECT') { refreshCard(s); if (k.startsWith('liq.') || k === 'linked') renderEditor(); }
});
document.addEventListener('change', e => {
  const el = e.target; const s = cur(); const k = el.dataset && el.dataset.k;
  if (!s || !k) return;
  persist(s);
  if (k === 'pair' || k === 'date' || k === 'time') { renderSide(); renderList(); }
  else refreshCard(s);
});
document.addEventListener('paste', e => {
  const s = cur(); if (!s) return;
  const item = [...(e.clipboardData?.items || [])].find(i => i.kind === 'file' && /^image\//.test(i.type));
  if (!item) return;
  e.preventDefault();
  const slots = slotsOf(s);
  const slot = slots.includes(S.slot) ? S.slot : (slots.find(k => !s.imgs[k]) || slots[0]);
  saveImageTo(s, slot, item.getAsFile());
});
document.addEventListener('dragover', e => { const sl = e.target.closest('.slot'); if (sl) { e.preventDefault(); sl.classList.add('drag'); } });
document.addEventListener('dragleave', e => { const sl = e.target.closest('.slot'); if (sl) sl.classList.remove('drag'); });
document.addEventListener('drop', e => {
  const sl = e.target.closest('.slot'); const s = cur();
  e.preventDefault();
  if (!sl || !s) return;
  sl.classList.remove('drag');
  const f = [...e.dataTransfer.files].find(x => /^image\//.test(x.type));
  if (f) saveImageTo(s, sl.dataset.slot, f);
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flushAll().then(() => toast('Salvat.')); }
  if (e.key === 'Escape') $$('.overlay').forEach(o => o.remove());
});
document.addEventListener('focusout', e => { const s = cur(); if (s && e.target.dataset && e.target.dataset.k && timers[s.id]) persist(s); });
window.addEventListener('beforeunload', () => { flushAll(); });

/* Save everything before the window closes. */
if (TAURI && window.__TAURI__.window) {
  try {
    window.__TAURI__.window.getCurrentWindow().onCloseRequested(async () => { await flushAll(); });
  } catch (e) { }
}

/* ---------------- start ---------------- */
(async function init() {
  try {
    S.root = await call('data_root');
    S.sheets = (await call('list_sheets')).filter(s => s && s.id && (s.type === 'trade' || s.type === 'analysis')).map(normalize);
  } catch (e) { toast('Nu pot citi folderul de date: ' + e); }
  renderAll();
})();
