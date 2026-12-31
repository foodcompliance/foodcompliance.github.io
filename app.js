/* The label maker: recipe editing, label preview, files and saving.
   Maths and label drawing are in labels.js, raw material search is in foods.js, the label photo check is in check.js. */
(() => {
'use strict';
const $ = id => document.getElementById(id), { rd, KEYS, NAMES, UNITS } = NFT, PT = 25.4 / 72;

const REG = {
  in: { tab: 'India', name: 'India (FSSAI)', rule: 'FSSAI Labelling and Display Regulations, 2020, regulation 5(3)', url: 'https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf',
    kcal: 'Protein 4, carbohydrate 4, fat 9, fibre 2, alcohol 7 kcal', day: '2,000 kcal, fat 67 g, saturated fat 22 g, trans fat 2 g, added sugar 50 g, sodium 2,000 mg',
    opts: { serve: ['Per serve column', true], fibre: ['Dietary fibre', false], fats: ['Mono and polyunsaturated fat', false] } },
  eu: { tab: 'EU', name: 'EU', rule: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32011R1169',
    kcal: 'Protein 4, carbohydrate 4, fat 9, fibre 2, alcohol 7 kcal (17, 17, 37, 8, 29 kJ)', day: '8,400 kJ or 2,000 kcal, fat 70 g, saturates 20 g, carbohydrate 260 g, sugars 90 g, protein 50 g, salt 6 g',
    opts: { serve: ['Per portion column', true], ref: ['% reference intake', true], fibre: ['Fibre', true], fats: ['Mono-unsaturates and polyunsaturates', false] } },
  us: { tab: 'USA', name: 'USA (FDA)', rule: 'FDA Nutrition Facts, 21 CFR 101.9', url: 'https://www.law.cornell.edu/cfr/text/21/101.9',
    kcal: 'Protein 4, carbohydrate with fibre 4, fat 9, alcohol 7 kcal', day: 'Fat 78 g, saturated fat 20 g, cholesterol 300 mg, sodium 2,300 mg, carbohydrate 275 g, fibre 28 g, added sugar 50 g, vitamin D 20 mcg, calcium 1,300 mg, iron 18 mg, potassium 4,700 mg',
    opts: { fats: ['Poly and monounsaturated fat', false] } },
  au: { tab: 'Australia / NZ', name: 'Australia and New Zealand', rule: 'Food Standards Code, Standard 1.2.8', url: 'https://www.legislation.gov.au/F2015L00395/latest/text',
    kcal: 'Protein 17, carbohydrate 17, fat 37, fibre 8, alcohol 29 kJ', day: '8,700 kJ, protein 50 g, fat 70 g, saturated fat 24 g, carbohydrate 310 g, sugars 90 g, sodium 2,300 mg, fibre 30 g',
    opts: { ref: ['% daily intake', true], fibre: ['Dietary fibre', false] } },
  gulf: { tab: 'Middle East', name: 'Middle East (Gulf)', rule: 'Saudi standard SFDA.FD 2233/2018 (Gulf standard GSO 2233)', url: 'https://www.gov.br/agricultura/pt-br/assuntos/inspecao/produtos-vegetal/exportacao-dipov/qualidade-vegetal/exportadores/arquivo-arabia-saudita/sfda_fd_2233_2018_labelling.pdf',
    kcal: 'Protein 4, carbohydrate with fibre 4, fat 9, alcohol 7 kcal', day: '2,000 kcal, fat 70 g, saturated fat 20 g, cholesterol 300 mg, sodium 2,400 mg, carbohydrate 260 g, fibre 28 g, added sugar 50 g, protein 50 g',
    opts: { per100: ['Per 100 column', true], fats: ['Mono and polyunsaturated fat', false] } }
};

/* ---------- helpers ---------- */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) {
    const v = props[k]; if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'indeterminate') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
const fmt = (x, d = 1) => rd(x, d).toLocaleString('en-IN', { maximumFractionDigits: d });
const show = x => (x ? String(rd(x, 3)) : x === 0 ? '0' : '');
/* "1,200", "1,00,000" and "12.5" are numbers; "12,5" is read as 12.5 */
function number(s) {
  s = s.trim(); if (!/^[\d.,]+$/.test(s)) return NaN;
  s = /^\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
}
function grams(s) {
  const m = /^\s*([\d.,]+)\s*(kgs?|g|gms?|grams?|mg)?\s*$/i.exec(s); if (!m) return NaN;
  const u = (m[2] || 'g').toLowerCase(); return number(m[1]) * (u[0] === 'k' ? 1000 : u === 'mg' ? 0.001 : 1);
}
const list = (a, max = 3) => a.length > max ? a.slice(0, max - 1).join(', ') + ` and ${a.length - max + 1} more` : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const ICON = { more: 'm9 5 7 7-7 7', x: 'M6 6l12 12M18 6 6 18', warn: 'M12 4 2.7 20h18.600zM12 10v4.600M12 17.300v.200', ok: 'M5 12.500l4.5 4.500L19 7.5', turn: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.500M19.5 3.500v4h-4', look: 'M9.2 9.300a2.9 2.9 0 1 1 4.2 2.600c-.900.5-1.4 1-1.4 2.100M12 17.300v.200', none: 'M7 12h10' };
function icon(name, cls = 'i') {
  const make = (t, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const s = make('svg', { viewBox: '0 0 24 24', class: cls, 'aria-hidden': 'true' }); s.append(make('path', { d: ICON[name] })); return s;
}
const unit = (input, u) => h('span', { class: 'unit' }, input, h('i', null, u));
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const glide = (e, block = 'start') => e.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block });

/* ---------- data ---------- */
const nn = x => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : null), str = (x, n) => (x == null ? '' : String(x).slice(0, n));
function cleanItem(i) {
  const v = {}; KEYS.forEach(k => { v[k] = nn(i?.v?.[k]); });
  const o = { f: str(i?.f, 40), name: str(i?.name, 120) || 'Raw material', src: str(i?.src, 120), q: nn(i?.q) ?? 0, v, add: i?.add === null ? null : nn(i?.add) ?? 0, nf: nn(i?.nf) || 6.25, nat: !!i?.nat, fl: nn(i?.fl) || 0 };
  if (i?.as) o.as = str(i.as, 60); if (i?.ed) o.ed = true; if (i?.okAdd) o.okAdd = true; return o;
}
const cleanRecipe = r => ({ id: /^[\w-]{1,60}$/.test(r?.id) ? r.id : uid('r'), t: nn(r?.t) || 0, name: str(r?.name, 120), items: (Array.isArray(r?.items) ? r.items : []).slice(0, 200).map(cleanItem), loss: Math.min(nn(r?.loss) ?? 0, 99), final: nn(r?.final) || null, batch: nn(r?.batch) || null,
  form: r?.form === 'ml' ? 'ml' : 'g', dens: nn(r?.dens) || 1, serve: nn(r?.serve) ?? 0, house: str(r?.house, 40), packs: nn(r?.packs) ?? 0, ...(r?.sample ? { sample: true } : {}) });
const cleanMine = m => ({ ...cleanItem(m), f: /^C[\w-]{1,60}$/.test(m?.f) ? m.f : uid('C'), t: nn(m?.t) || 0 });

const KEY = 'nutrition-label-maker';
let recipes = [], mine = [], cur = null, want = '';         // want: the recipe to open once the account has answered
const ui = { reg: 'in', opt: {}, mm: {}, col: 'pc' };         // col: the column the amounts are typed in, % or weight
for (const r in REG) ui.opt[r] = Object.fromEntries(Object.entries(REG[r].opts).map(([k, o]) => [k, o[1]]));
const docId = o => o.id || o.f;                               // recipes have an id, your own ingredients an f
/* adds a recipe or ingredient, or replaces an older copy of it */
function take(o) {
  const pool = o.id ? recipes : mine, i = pool.findIndex(x => docId(x) === docId(o));
  if (i < 0) pool.push(o); else if (o.t > pool[i].t) pool[i] = o; else return false;
  return true;
}
const sampleRecipes = () => FOODS.SAMPLES.map((s, i) => cleanRecipe({ ...s, id: 'sample-' + (i + 1), sample: true, items: s.items.map(([f, q, alt]) => FOODS.item(f, q) || FOODS.item(alt, q)).filter(Boolean) }));
/* samples give way to real recipes; then pick the recipe to show */
function settle(id) {
  if (recipes.some(r => !r.sample)) recipes = recipes.filter(r => !r.sample);
  if (!recipes.length) recipes = sampleRecipes();
  cur = recipes.find(r => r.id === id) || recipes.reduce((a, r) => (r.t > a.t ? r : a)); FOODS.setMine(mine);
}

/* ---------- saving ----------
   With a login (account.js) the recipes go to the user's account. On claude.ai they go to the viewer's own
   private store, and without either of them they stay in this browser. An account and a store hold one document for each
   recipe and each own raw material. Nothing is written there before it has been read once. */
const hosted = !!window.claude?.use, account = hosted ? null : window.ACCOUNT || null, online = hosted || !!account, LEFT = KEY + '-unsaved';
let key = online ? '' : KEY, moving = false, left = false, localOk = true, files = true, timer = 0;      // key: where this browser keeps the recipes, '' = not here
const dirty = new Map();                                      // changes still to save: id -> object, or null when deleted
const cloud = { col: null, read: false, note: '', busy: new Set(), known: new Set(), gone: new Set(), held: null };      // known: seen in the store before
const parse = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const stored = k => { try { return parse(localStorage.getItem(k)); } catch { localOk = false; return {}; } };
/* what this browser holds, in the same form as the documents of the account */
const here = () => {
  const s = key ? stored(key) : {}, of = (a, kind, id) => (Array.isArray(a) ? a : []).map(o => ({ id: o?.[id], data: () => ({ ...o, kind }) }));
  if (!s.recipes) cloud.known.clear();                        // nothing stored, or wiped: that does not mean the recipes on screen were deleted
  return [...of(s.recipes, 'recipe', 'id'), ...of(s.mine, 'ingredient', 'f')];
};
/* a stored document back to a recipe or ingredient */
const revive = d => { const o = d.data(), own = o?.kind === 'ingredient'; return !o || !(own ? /^C[\w-]{1,60}$/ : /^[\w-]{1,60}$/).test(d.id) ? null : own ? cleanMine({ ...o, f: d.id }) : cleanRecipe({ ...o, id: d.id }); };

/* what the account has not confirmed yet is noted in this browser too, so that closing the page loses nothing */
function note() {
  if (!account) return; const ids = new Set(left ? [] : [...dirty.keys(), ...cloud.busy]);
  if (ids.size) write(LEFT, { user: account.id, docs: [...ids].map(id => [...recipes, ...mine].find(o => docId(o) === id && !o.sample) || { gone: id }) });
  else try { localStorage.removeItem(LEFT); } catch { /* nothing was noted either */ }
}
function load(kept) {
  kept ||= {};
  const rest = account ? stored(LEFT) : {}; if (rest.user && rest.user === account.id && Array.isArray(rest.docs)) { kept.unsaved = rest.docs.filter(o => o && !o.gone); rest.docs.forEach(o => { if (o?.gone) dirty.set(String(o.gone), null); }); }
  const view = stored(KEY + '-view'), u = kept.ui || view.ui;
  for (const d of here()) { const o = revive(d); if (o) { take(o); cloud.known.add(d.id); } }
  for (const o of Array.isArray(kept.unsaved) ? kept.unsaved : []) { const c = o?.id ? cleanRecipe(o) : cleanMine(o); if (take(c)) dirty.set(docId(c), c); }
  if (REG[u?.reg]) ui.reg = u.reg; if (u?.col === 'qt') ui.col = 'qt';
  for (const r in REG) { for (const k in ui.opt[r]) if (typeof u?.opt?.[r]?.[k] === 'boolean') ui.opt[r][k] = u.opt[r][k]; if (nn(u?.mm?.[r])) ui.mm[r] = u.mm[r]; }
  if (!recipes.length) recipes = sampleRecipes();
  want = kept.cur || view.cur; cur = recipes.find(r => r.id === (cur && dirty.has(cur.id) ? cur.id : want)) || recipes[0]; FOODS.setMine(mine);
}
const write = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch { return false; } };
const saveView = () => write(KEY + '-view', { cur: cur.id, ui });
/* other tabs of this browser write the same list, so take over their changes first */
function saveHere() {
  merge(here()); const r = recipes.filter(x => x.t || x.sample); localOk = write(key, { recipes: r, mine });
  if (localOk) { cloud.known = new Set([...r, ...mine].map(docId)); dirty.clear(); }
}
function status() {
  const file = files ? ' Keep a backup file.' : '', bad = key ? !localOk : !!cloud.note;
  const t = key ? (localOk ? 'Recipes are saved in this browser.' : 'This browser blocks saving.' + file)
    : cloud.note ? cloud.note + file : !cloud.read ? 'Opening your saved recipes…' : !cloud.busy.size && !dirty.size ? 'All changes are saved in your account.' : navigator.onLine === false ? 'No internet. Changes are saved when it is back.' : 'Saving…';
  for (const id of ['where', 'save-t']) { $(id).textContent = t; $(id).classList.toggle('bad', bad); }
}
const soon = ms => { clearTimeout(timer); timer = setTimeout(flush, ms); };
function touch(o = cur) {
  o.t = Math.max(Date.now(), o.t + 1);
  if (o.sample) { if (key) dirty.set(o.id, null); delete o.sample; o.id = uid('r'); drawBook(); }      // an edited sample is a recipe of its own, on every device
  dirty.set(docId(o), o); soon(600); status();
}
function drop(o) { if (o.sample ? !key : !o.t) return; dirty.set(docId(o), null); soon(600); }                  // nothing to do for one that was never saved
function flush() {
  clearTimeout(timer); timer = 0; saveView();
  if (key) saveHere(); else if (cloud.read) for (const [id, o] of dirty) { if (cloud.busy.size > 3) break; if (!cloud.busy.has(id)) { dirty.delete(id); put(id, o); } }
  note(); status();
}
/* one write at a time per document, a few documents at once; later changes wait in "dirty" */
async function put(id, o) {
  cloud.busy.add(id); let again = false;
  try {
    if (o) { cloud.gone.delete(id); const { sample, ...d } = structuredClone(o); await cloud.col.doc(id).set({ ...d, kind: o.id ? 'recipe' : 'ingredient' }); }
    else { cloud.gone.add(id); await cloud.col.doc(id).delete(); cloud.known.delete(id); }
    cloud.note = '';
  } catch (e) {
    again = e?.code === 'unavailable' || e?.code === 'resource_exhausted';      // only these can succeed later
    const note = again ? 'Not saved yet. Trying again.' : e?.code === 'quota_exceeded' ? 'Not saved: your storage is full.' : account ? 'The database refused the last change, so it is not saved. Log out and in again.' : 'This view cannot save to your account.';
    if (!again && note !== cloud.note) toast(note); cloud.note = note;
  }
  cloud.busy.delete(id); if (again && !dirty.has(id)) dirty.set(id, o);
  if (dirty.size && !timer) soon(again ? 12000 + Math.random() * 6000 : 0);
  if (moving && !dirty.size && !cloud.busy.size && !cloud.note) { moving = false; try { localStorage.removeItem(KEY); } catch { /* it stays, and is simply found again */ } }
  note(); status();
}
/* true once everything is saved, false when that takes too long or cannot work */
const settled = async (ms = 8000) => {
  for (const end = Date.now() + ms; ; await new Promise(ok => setTimeout(ok, 60))) { if (key ? !timer : cloud.read && !timer && !dirty.size && !cloud.busy.size) return key ? localOk : !cloud.note; if (Date.now() > end) return false; }
};
/* recipes made in this browser before there was a login move to the account of the first user who logs in here */
function adopt() {
  const old = stored(KEY); let n = 0; if (!Array.isArray(old.recipes) && !Array.isArray(old.mine)) return;
  const add = o => { o.t ||= 1; if (!take(o)) return 0; dirty.set(docId(o), o); return 1; };
  for (const o of Array.isArray(old.mine) ? old.mine : []) add(cleanMine(o));
  for (const o of Array.isArray(old.recipes) ? old.recipes : []) { const r = cleanRecipe(o); if (!r.sample && (r.name || r.items.length)) n += add(r); }
  moving = true; if (!dirty.size) { moving = false; try { localStorage.removeItem(KEY); } catch { /* found again next time */ } }
  if (n) { settle(cur.sample ? '' : cur.id); draw(); toast(`${n} ${n === 1 ? 'recipe' : 'recipes'} from this browser ${n === 1 ? 'is' : 'are'} now in your account.`); } else FOODS.setMine(mine);
}
/* bring in what the store holds; anything still to be saved here wins */
function merge(docs, first) {
  const seen = new Set(), was = cur, own = id => dirty.has(id) || cloud.busy.has(id) || (id === was.id && $('dlg').open); let changed = false;
  for (const d of docs) {
    if (first && dirty.get(d.id)?.t < d.data()?.t) dirty.delete(d.id);      // changed on another device since
    if (cloud.gone.has(d.id)) continue;
    seen.add(d.id); if (!d.metadata?.hasPendingWrites) cloud.known.add(d.id);
    const o = own(d.id) ? null : revive(d); if (o && take(o)) changed = true;
  }
  /* known to the store before and gone now: deleted on another device or in another tab */
  const keep = o => { const id = docId(o); return seen.has(id) || own(id) || !cloud.known.has(id); };
  if (!recipes.every(keep) || !mine.every(keep)) { recipes = recipes.filter(keep); mine = mine.filter(keep); changed = true; }
  if (!changed && !first) return;
  if (first) settle(dirty.has(was.id) ? was.id : want);
  else { if (!recipes.length) recipes = sampleRecipes(); cur = recipes.find(r => r.id === was.id) || recipes[0]; FOODS.setMine(mine); }
  if (cur === was) drawBook(); else draw(cur.id !== was.id);
  shelf();
}
/* while an ingredient is being edited, hold the news back until the window closes */
function arrive(docs) {
  if ($('dlg').open) { cloud.held = docs; return; }
  const first = !cloud.read; cloud.held = null; cloud.read = true; if (first) cloud.note = '';
  merge(docs, first); if (first) { if (account) adopt(); flush(); }
}
async function connect() {
  if (!online) return;
  const browser = () => {                                     // no account in this view: use the browser
    const was = cur; clearTimeout(late); cloud.note = ''; key = KEY; recipes = recipes.filter(r => !r.sample); load(); draw(cur.id !== was.id); flush();
  };
  const late = setTimeout(() => { cloud.note = 'Your saved recipes cannot be reached yet.'; status(); }, 10000);
  try {
    if (account) cloud.col = account.store();
    else {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id();
      if (!id) return browser();
      cloud.col = db.collection('data/users/' + id);
    }
    cloud.col.onSnapshot(s => { if (!s.metadata.fromCache) { clearTimeout(late); arrive(s.docs); } },      // a cached answer is not confirmed by the store yet
      () => { clearTimeout(late); cloud.read = false; cloud.note = 'Your account cannot be reached, so changes are not saved.'; status(); });
  } catch { if (!account) return browser(); clearTimeout(late); cloud.note = 'Your account cannot be reached, so changes are not saved.'; status(); }
}

/* ---------- files ---------- */
const saver = hosted ? window.claude.use('downloads').catch(() => null) : null;
if (saver) saver.then(d => { if (d) return; files = false; document.querySelectorAll('.file').forEach(b => { b.hidden = true; }); status(); });
async function give(name, data, type) {
  if (saver) {
    const d = await saver; if (!d) return toast('Files cannot be saved in this view.');
    try { await d.save({ filename: name, data }); } catch (e) { if (e?.code !== 'declined') toast(e?.code === 'rate_limited' ? 'Another save window is open. Finish it first.' : e?.code === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser.' : 'The file was not saved. Try again.'); }
    return;
  }
  const a = h('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const file = ext => `${(cur.name || 'product').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'product'}-${ui.reg === 'gulf' ? 'middle-east' : ui.reg === 'au' ? 'au-nz' : ui.reg}.${ext}`;

function art() {                                              // the label at the chosen print width, in mm
  const L = last.L, w = ui.mm[ui.reg] || L.w * PT, k = w / (L.w * PT), hh = L.h * PT * k;
  return { w, h: hh, k, svg: L.svg.replace(/width="[\d.]+pt" height="[\d.]+pt"/, `width="${rd(w, 2)}mm" height="${rd(hh, 2)}mm"`) };
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
async function png(a, dpi = 600) {
  const img = new Image(), W = Math.round(a.w / 25.4 * dpi), H = Math.round(a.h / 25.4 * dpi);
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg); });
  const c = h('canvas', { width: W, height: H }); c.getContext('2d').drawImage(img, 0, 0, W, H);
  const b = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer());
  /* write the print resolution after the header, so design programs open it at the right size */
  const p = new Uint8Array(21), d = new DataView(p.buffer), m = Math.round(dpi / 0.0254);
  d.setUint32(0, 9); p.set([112, 72, 89, 115], 4); d.setUint32(8, m); d.setUint32(12, m); p[16] = 1; d.setUint32(17, crc(p.subarray(4, 17)));
  const out = new Uint8Array(b.length + 21); out.set(b.subarray(0, 33)); out.set(p, 33); out.set(b.subarray(33), 54); return out;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); } catch {
    const a = h('textarea', { class: 'vh', value: t }); document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) return toast('Copying is blocked here.');
  }
  toast('Copied');
}

/* ---------- messages ---------- */
let toastTimer = 0;
function toast(t, undo, say = 'Undo') {
  $('toast-t').textContent = t; $('toast-b').textContent = say; $('toast-b').hidden = !undo; $('toast-b').onclick = undo ? () => { $('toast').hidden = true; undo(); } : null;
  $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 9000 : 3500);
}

/* ---------- recipe list ---------- */
let book = '';
function drawBook() {
  const all = recipes.map(r => [r.id, (r.name || 'No name yet') + (r.sample ? ' (sample)' : '')]), now = JSON.stringify(all);
  if (now !== book) { book = now; $('recipe').replaceChildren(...all.map(([value, t]) => h('option', { value }, t))); } $('recipe').value = cur.id;
  $('sample').hidden = !cur.sample; shelf();
}
function open(r) { cur = r; opened.clear(); auto = null; draw(); saveView(); }
/* ---------- my recipes ---------- */
const shelf = () => { if (view === 'my-recipes') drawShelf(); };
const day = t => { const d = new Date(t), n = new Date(), near = d.toDateString() === n.toDateString(); return near ? 'Today, ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
function drawShelf() {
  const own = recipes.filter(r => r.t && !r.sample).sort((a, b) => b.t - a.t), all = own.length ? own : recipes.filter(r => r.sample), q = $('shelf-q').value.trim().toLowerCase();
  const hit = all.filter(r => !q || [r.name, ...r.items.flatMap(i => [i.name, i.as])].some(x => x?.toLowerCase().includes(q)));
  $('shelf-w').hidden = !own.length; $('shelf-0').hidden = own.length > 0 || (online && !cloud.read);
  $('shelf-n').textContent = online && !cloud.read ? 'Opening your saved recipes…' : !own.length ? 'Samples to look at' : q ? `${hit.length} of ${own.length} recipes` : `${own.length} ${own.length === 1 ? 'recipe' : 'recipes'}`;
  $('shelf').hidden = !hit.length || (online && !cloud.read);
  $('shelf').replaceChildren(...hit.map(r => {
    const s = r.items.reduce((a, i) => a + i.q, 0), c = s ? NFT.calc(r, ui.reg) : null, name = r.name || 'No name yet', at = r.batch ? 100 * s / r.batch : s ? 100 : 0;
    const what = !r.items.length ? 'No raw materials yet' : list(r.items.toSorted((a, b) => b.q - a.q).map(i => i.as || i.name), 4), off = Math.abs(at - 100) >= 0.05;
    return h('li', { class: r === cur ? 'now' : null },
      h('div', { class: 'what' }, h('button', { class: 'go-to', type: 'button', onclick: () => choose(r) }, name), h('p', { class: 's' }, what)),
      h('dl', null, h('div', null, h('dt', null, 'Energy'), h('dd', null, c && c.weight ? `${fmt(c.per100.kcal, 0)} kcal` : 'Not known', c && c.weight ? h('small', null, ` in 100 ${r.form}`) : '')),
        h('div', { class: off ? 'bad' : null }, h('dt', null, 'Total'), h('dd', null, `${fmt(at, 2)}%`)), h('div', null, h('dt', null, 'Changed'), h('dd', null, r.t ? day(r.t) : 'Sample'))),
      h('div', { class: 'acts' }, h('button', { class: 'b', type: 'button', 'aria-label': `Open ${name}`, onclick: () => choose(r) }, 'Open'),
        h('button', { class: 't', type: 'button', 'aria-label': `Make a copy of ${name}`, onclick: () => { twin(r); choose(cur); } }, 'Copy'), r.sample ? '' : h('button', { class: 't', type: 'button', 'aria-label': `Delete ${name}`, onclick: () => discard(r) }, 'Delete')));
  }));
}
/* opens a recipe in the label maker, at its first step */
let landing = '';
function choose(r) { if (r !== cur) open(r); landing = 'h-book'; if (view === 'label-maker') route(); else location.hash = '#label-maker'; }
function twin(r) { const { sample, ...d } = structuredClone(r), n = { ...d, id: uid('r'), name: (r.name || 'No name') + ' copy' }; recipes.push(n); cur = n; touch(); draw(); }
function discard(r) {
  const was = cur, i = recipes.indexOf(r); recipes.splice(i, 1); drop(r);
  const filler = recipes.length ? null : blank(); if (filler) recipes.push(filler);
  if (r === was) open(recipes[Math.min(i, recipes.length - 1)]); else drawBook();
  toast(`Deleted ${r.name || 'the recipe'}`, () => { if (filler) recipes = recipes.filter(x => x !== filler || x.items.length || x.name); recipes.splice(i, 0, r); cur = r; if (!r.sample) touch(); else if (key) { dirty.set(r.id, r); soon(0); } draw(); saveView(); });
}
async function saveNow() {
  if (!cur.name.trim()) { $('name').setAttribute('aria-invalid', 'true'); $('name').scrollIntoView({ block: 'center' }); $('name').focus({ preventScroll: true }); return toast('Give the recipe a name, then save it.'); }
  const name = cur.name.trim(); if (!cur.t || cur.sample) touch(); flush();
  $('save').disabled = $('save-2').disabled = true; const ok = await settled(); $('save').disabled = $('save-2').disabled = false;
  toast(ok ? `${name} is saved.` : 'Not saved yet. The page keeps trying while it is open.', ok ? () => { location.hash = '#my-recipes'; } : null, 'See my recipes');
}
const blank = () => ({ id: uid('r'), t: 0, name: '', items: [], loss: 0, final: null, batch: null, form: 'g', dens: 1, serve: 0, house: '', packs: 0 });

/* ---------- raw material table ---------- */
const q6 = x => rd(x, 6), sum = () => cur.items.reduce((a, i) => a + i.q, 0);
/* the weight that counts as 100%: the batch size once there is one, until then whatever the raw materials weigh together */
const whole = () => cur.batch || sum(), share = it => (whole() ? 100 * it.q / whole() : 0);
const pct = p => String(rd(p, p < 0.1 ? 4 : 2)), even = () => Math.abs(100 * sum() / whole() - 100) < 0.05;
const byShare = p => { cur.batch ||= rd(sum(), 3) || 1000; return q6(cur.batch * p / 100); };             // the first % typed fixes what 100% is
const opened = new Set(), lines = new Map(); let auto = null;                                              // auto: its details opened by themselves
const VALS = [['prot', 'Protein'], ['carb', 'Carbohydrate, without fibre'], ['fibre', 'Dietary fibre'], ['sug', 'Total sugars'], ['add', 'Added sugars'], ['fat', 'Total fat'], ['sat', 'Saturated fat'], ['trans', 'Trans fat'], ['mufa', 'Monounsaturated fat'], ['pufa', 'Polyunsaturated fat'], ['chol', 'Cholesterol'], ['na', 'Sodium'], ['ca', 'Calcium'], ['fe', 'Iron'], ['k', 'Potassium'], ['vitD', 'Vitamin D'], ['water', 'Moisture'], ['alc', 'Alcohol']];
const usda = it => `https://fdc.nal.usda.gov/food-details/${it.f.slice(1)}/nutrients`;

function drawRows() {
  const e = document.activeElement, tb = e?.closest('#rm tbody.it'), i = tb ? [...$('rm').querySelectorAll('tbody.it')].indexOf(tb) : -1, of = x => [...x.querySelectorAll('input,button,a')], j = tb ? of(tb).indexOf(e) : -1;
  $('rm').querySelectorAll('tbody.it').forEach(x => x.remove()); lines.clear(); $('adder').before(...cur.items.map(row));
  const n = $('rm').querySelectorAll('tbody.it')[i]; if (n) of(n)[j]?.focus({ preventScroll: true });       // keep the place of someone using the keyboard
}
function box(it, col) {
  const pc = col === 'pc', now = () => (it.q ? (pc ? pct(share(it)) : show(it.q)) : '');
  const e = h('input', { inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': pc ? `Share of ${it.name} in %` : `Weight of ${it.name} in grams`, value: now(),
    oninput() {
      const s = e.value.trim(), x = !s ? 0 : pc ? number(s.replace(/\s*%$/, '')) : grams(s); e.removeAttribute('aria-invalid');
      if (isNaN(x)) return e.setAttribute('aria-invalid', 'true');
      it.q = pc && x ? byShare(x) : x; ui.col = col; touch(); refresh();
    },
    onblur() { e.removeAttribute('aria-invalid'); e.value = now(); },
    onkeydown(ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); $('find').focus(); roomy($('find')); }
      const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key], to = d && lines.get(cur.items[cur.items.indexOf(it) + d]); if (to) { ev.preventDefault(); to[col].focus(); to[col].select(); }
    } });
  e.now = now; return e;
}
/* everything the source says about a raw material, per 100 g */
function facts(it) {
  const db = it.f[0] === 'U', part = it.add === null || (it.add > 0 && it.add < (it.v.sug ?? 0) - 0.05), one = (t, x, u) => h('div', { class: x == null ? 'na' : null }, h('dt', null, t), h('dd', null, x == null ? 'Not known' : `${fmt(x, x < 1 ? 3 : x < 100 ? 2 : 0)} ${u}`));
  const sugar = it.v.sug === 0 && !it.add ? null : h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: it.add > 0 && !part, indeterminate: part, onchange(e) { it.add = e.target.checked ? it.v.sug : 0; it.okAdd = !e.target.checked; touch(); drawRows(); refresh(); } }), 'Count its sugar as added sugar');
  return h('div', { class: 'facts' },
    h('dl', null, one('Energy', FOODS.kcal(it.v), 'kcal'), VALS.filter(([k]) => k !== 'alc' || it.v.alc).map(([k, t]) => one(t, k === 'add' ? it.add : it.v[k], UNITS[k] || 'g'))),
    h('div', { class: 'under' }, h('span', { class: 's' }, 'Per 100 g, from ', db ? h('a', { href: usda(it), target: '_blank', rel: 'noopener' }, it.src) : it.src, it.ed ? ', edited by you' : ''), sugar, h('button', { class: 't', type: 'button', 'aria-label': 'Edit the values of ' + it.name, onclick: () => edit(it) }, 'Edit values')));
}
function row(it) {
  const on = opened.has(it), v = it.v, one = (x, d = 1) => h('td', { class: 'c-n' }, x == null ? '–' : fmt(x, d)), say = (t, x) => `${t} ${x == null ? 'not known' : fmt(x) + ' g'}`, id = uid('d');
  const e = { pc: box(it, 'pc'), qt: box(it, 'qt') }, more = h('tr', { class: 'r2', id, hidden: !on }, h('td', { colspan: 8 }, facts(it)));
  const name = h('button', { class: 'nm', type: 'button', 'aria-expanded': String(on), 'aria-controls': id, title: 'Show or hide its values', onclick() {
    const now = !opened.has(it); if (now) opened.add(it); else opened.delete(it); if (auto === it) auto = null;
    tb.classList.toggle('open', now); name.setAttribute('aria-expanded', String(now)); more.hidden = !now;
  } }, icon('more'), h('b', null, it.name, it.as ? ` (${it.as})` : ''), h('small', null, it.src + (it.ed ? ', edited' : '')));
  const tb = h('tbody', { class: 'it' + (on ? ' open' : '') }, h('tr', { class: 'r1' },
    h('td', { class: 'c-m' }, name, h('small', { class: 'line' }, `In 100 g: ${fmt(FOODS.kcal(v), 0)} kcal, ${say('protein', v.prot)}, ${say('carbs', v.carb)}, ${say('fat', v.fat)}`)),
    h('td', { class: 'c-pc' }, unit(e.pc, '%')), h('td', { class: 'c-qt' }, unit(e.qt, 'g')), one(FOODS.kcal(v), 0), one(v.prot), one(v.carb), one(v.fat),
    h('td', { class: 'c-x' }, h('button', { class: 'x', type: 'button', 'aria-label': 'Remove ' + it.name, title: 'Remove', onclick: () => remove(it) }, icon('x')))), more);
  lines.set(it, e); return tb;
}
function remove(it) {
  const r = cur, i = r.items.indexOf(it); r.items.splice(i, 1); touch(); drawRows(); refresh();
  const next = $('rm').querySelectorAll('tbody.it')[Math.min(i, r.items.length - 1)]; (next ? next.querySelector('.x') : $('find')).focus();
  toast('Removed ' + it.name, () => { r.items.splice(i, 0, it); touch(r); if (cur === r) { drawRows(); refresh(); } });
}
/* a new raw material shows all its values at once; the one opened this way before it folds up again */
function add(it, amount = {}) {
  if (auto) opened.delete(auto); auto = it; opened.add(it);
  const given = amount.q != null || amount.p != null; it.q = amount.p != null ? byShare(amount.p) : amount.q ?? 0;
  cur.items.push(it); touch(); drawRows(); refresh();
  if (given) { $('find').focus({ preventScroll: true }); roomy($('find')); } else { const e = lines.get(it)[ui.col]; e.focus({ preventScroll: true }); roomy(e); }
}
function drawTotals() {
  const s = sum(), w = whole(), n = cur.items.filter(i => i.q).length, p = w ? 100 * s / w : 0, ok = s > 0 && even(), over = !ok && p > 100;
  $('tp').textContent = (ok ? '100' : pct(p)) + '%'; $('total').textContent = fmt(s, s < 100 ? 2 : 1) + ' g';
  $('meter').className = 'meter' + (ok ? ' full' : over ? ' over' : ''); $('meter').firstElementChild.style.width = Math.min(100, p) + '%';
  $('left').className = 'left' + (over ? ' over' : ''); $('tp').className = over ? 'bad' : '';
  $('left').textContent = !cur.items.length ? 'The total builds up here as you add raw materials.' : !s ? 'Fill in the % or the weight.' : !cur.batch ? 'All raw materials together are 100%.' : ok ? 'The recipe adds up to 100%.' : `${pct(Math.abs(p - 100))}% ${over ? 'too much' : 'left'}, that is ${fmt(Math.abs(w - s), 2)} g`;
  if ($('batch') !== document.activeElement) { $('batch').value = w ? show(w) : ''; $('batch').placeholder = '1000'; $('batch').removeAttribute('aria-invalid'); }
  $('fit').hidden = !cur.batch || ok || n < 2; $('fit-a').textContent = `Scale all to make 100% (${fmt(w)} g)`; $('fit-b').textContent = `Keep the weights, ${fmt(s)} g is 100%`;
}
function scale(k) { cur.items.forEach(i => { i.q = q6(i.q * k); }); if (cur.final) cur.final = q6(cur.final * k); }
const fitAll = () => { scale(whole() / sum()); touch(); refresh(true); };

/* ---------- suggestions ----------
   One list for every box that takes the name of a raw material. It filters while you type and says where each match comes from. */
function split(s) {                                           // "besan 500 g", "besan 45%" or "500 g besan" -> name and amount
  const U = '(%|kgs?|gms?|grams?|g)', m = new RegExp(`^(.*\\D)[\\s,]+([\\d.,]+)\\s*${U}?\\s*$`, 'i').exec(s), r = m ? null : new RegExp(`^\\s*([\\d.,]+)\\s*${U}\\s+(\\D.*)$`, 'i').exec(s);
  const [name, x, u] = m ? [m[1], m[2], m[3]] : r ? [r[3], r[1], r[2]] : [s], a = !x ? NaN : u === '%' ? number(x) : grams(x + (u || ''));
  return isNaN(a) || !name.trim() ? { name: s.trim() } : { name: name.trim(), [u === '%' ? 'p' : 'q']: a };
}
const headroom = () => { const b = $('bar'), s = getComputedStyle(b); return s.position === 'sticky' ? b.offsetHeight + parseFloat(s.top) : 0; };      // what the header covers while scrolling
/* the list hangs below its box: bring the box up when there is no room for it */
function roomy(e, need = 390) {
  const H = window.visualViewport?.height || innerHeight, r = e.getBoundingClientRect(), short = Math.min(need - (H - r.bottom), r.top - headroom() - 18);
  if (short > 0) scrollBy(0, short); else if (r.top < headroom() + 8) scrollBy(0, r.top - headroom() - 18);
}
function suggest(input, host, { pick, own, first }) {
  const id = input.id + '-l', ul = h('ul', { id, role: 'listbox', 'aria-label': 'Matching raw materials' }), from = h('div', { class: 'from', role: 'group', 'aria-label': 'Look in' }), tell = h('p', { class: 'tell' }), pop = h('div', { class: 'pop', hidden: true }, from, ul, tell);
  let src = '', hits = [], act = -1, wait = 0, all = false;
  for (const [k, val] of Object.entries({ role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list' })) input.setAttribute(k, val);
  host.append(pop);
  const shut = () => { clearTimeout(wait); pop.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); act = -1; };
  const options = () => [...ul.querySelectorAll('[role=option]')];
  const mark = (i, scroll) => { const o = options(); act = o.length ? (i + o.length) % o.length : -1; o.forEach((x, j) => x.setAttribute('aria-selected', String(j === act))); if (o[act]) { input.setAttribute('aria-activedescendant', o[act].id); if (scroll) o[act].scrollIntoView({ block: 'nearest' }); } };
  function place() {
    const inDlg = !!input.closest('dialog'); if (!inDlg) roomy(input);
    const H = window.visualViewport?.height || innerHeight, r = input.getBoundingClientRect(), below = H - r.bottom - 18, above = r.top - (inDlg ? 8 : headroom()) - 12, up = below < 230 && above > below;
    pop.classList.toggle('up', up); pop.style.setProperty('--room', Math.max(190, Math.min(up ? above : below, 480)) + 'px');
  }
  function line(e, i, text) {
    const v = FOODS.values(e), g = (t, x) => `${t} ${x == null ? 'not given' : fmt(x) + ' g'}`, as = e.src === 'C' ? '' : FOODS.also(e, text);
    return h('li', { role: 'option', id: id + i, 'aria-selected': 'false', onpointerdown: ev => ev.preventDefault(), onclick: () => choose(i) }, h('b', null, e.name, as ? h('i', null, ` (${as})`) : ''), h('span', { class: 'tag ' + e.src }, SOURCES[e.src]),
      h('small', null, `${e.src === 'C' ? '' : e.group + '. '}${fmt(FOODS.kcal(v), 0)} kcal, ${g('protein', v.prot)}, ${g('carbs', v.carb)}, ${g('fat', v.fat)}`));
  }
  function find(browse) {
    clearTimeout(wait); const text = split(input.value).name; all = !text; if (all && !browse) return shut();
    const mineOnly = src === 'C' && all, r = all ? { hits: mineOnly ? mine.map(m => FOODS.get(m.f)).filter(Boolean) : FOODS.often().filter(e => !src || e.src === src) } : FOODS.search(text, src); hits = r.hits;
    from.replaceChildren(...['', 'I', 'U', ...(own && mine.length ? ['C'] : [])].filter(k => k !== 'I' || FOODS.count.I).map(k => h('button', { type: 'button', 'aria-pressed': String(k === src), onpointerdown: ev => ev.preventDefault(), onclick() { src = k; input.focus(); find(true); } }, k ? SOURCES[k] : 'All sources')));
    const out = hits.map((e, i) => line(e, i, text));
    if (own && !all) out.push(h('li', { role: 'option', id: id + hits.length, 'aria-selected': 'false', onpointerdown: ev => ev.preventDefault(), onclick: () => choose(hits.length) }, h('b', null, `Add “${text}” as your own raw material`)));
    ul.replaceChildren(...out);
    tell.textContent = all ? (mineOnly ? 'Raw materials you added.' : 'Often used. Type a name to search ' + (FOODS.count.I + FOODS.count.U).toLocaleString('en-IN') + ' foods in English or Hindi.')
      : !hits.length ? `Nothing found for “${text}”${src ? ' in ' + SOURCES[src] : ''}. Try its English name.` : r.used ? `Nothing for “${text}”, so these match “${r.used}”.` : r.total > hits.length ? `First ${hits.length} of ${r.total.toLocaleString('en-IN')} matches. Keep typing to narrow them down.` : `${r.total} ${r.total === 1 ? 'match' : 'matches'}.`;
    const was = pop.hidden; pop.hidden = false; input.setAttribute('aria-expanded', 'true'); ul.scrollTop = 0; act = -1; input.removeAttribute('aria-activedescendant'); if (first || (own && !hits.length)) mark(0); if (was) place();
  }
  function choose(i) { const a = split(input.value), e = hits[i]; shut(); if (e) pick(e, a); else own?.(a); }
  input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(find, 30); });
  input.addEventListener('click', () => { if (pop.hidden) find(true); });
  input.addEventListener('blur', e => { if (!pop.contains(e.relatedTarget)) shut(); });
  pop.addEventListener('focusout', e => { if (e.relatedTarget !== input && !pop.contains(e.relatedTarget)) shut(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (pop.hidden) { find(true); if (act < 0) mark(0, true); } else mark(act + (e.key === 'ArrowDown' ? 1 : act < 0 ? 0 : -1), true); }
    else if (e.key === 'Enter') {
      const text = split(input.value).name; if (pop.hidden && !(first && text)) return; const keep = act; if (text) find(); if (keep >= 0) mark(keep);      // whatever was typed last counts
      if (act >= 0 && options()[act]) { e.preventDefault(); e.stopPropagation(); choose(act); } else if (!pop.hidden) { e.preventDefault(); e.stopPropagation(); shut(); }
    } else if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); shut(); }
  });
  window.visualViewport?.addEventListener('resize', () => { if (!pop.hidden) place(); });
  return { shut };
}
const SOURCES = { I: 'IFCT 2017', U: 'USDA', C: 'Yours' };

/* ---------- cooking and serving fields ---------- */
const FIELD = {
  loss: [() => (cur.final && sum() ? Math.max(0, 100 * (1 - cur.final / sum())) : cur.loss), x => { cur.loss = Math.min(x, 99); cur.final = null; }, 1],
  final: [() => cur.final || sum() * (1 - cur.loss / 100), x => { cur.final = x || null; if (!x) cur.loss = 0; }, 1],
  dens: [() => cur.dens, x => { cur.dens = x || 1; }, 3], serve: [() => cur.serve, x => { cur.serve = x; }, 2], packs: [() => cur.packs, x => { cur.packs = x; }, 2]
};
function drawFields(all) {
  const free = e => all || e !== document.activeElement;                      // leave the box being typed in alone
  for (const k in FIELD) { const e = $(k); if (free(e)) { const x = FIELD[k][0](); e.value = x ? String(rd(x, FIELD[k][2])) : k === 'loss' ? '0' : ''; e.removeAttribute('aria-invalid'); } }
  for (const k of ['name', 'house']) if (free($(k))) $(k).value = cur[k];
  document.querySelectorAll('[name=form]').forEach(e => { e.checked = e.value === cur.form; });
  const ml = cur.form === 'ml', w = cur.final || sum() * (1 - cur.loss / 100);
  $('f-dens').hidden = !ml; $('serve-u').textContent = cur.form;
  $('yield-tip').textContent = ml ? `For density, weigh 100 ml of the product and divide by 100.${w ? ` This batch makes ${fmt(w / cur.dens, 0)} ml.` : ''}` : 'Weigh the finished batch if you can. For fried products, list only the oil that stays in the product.';
  $('pack-w').textContent = cur.serve && cur.packs ? `Pack of ${fmt(cur.serve * cur.packs)} ${cur.form}` : '';
}

/* ---------- label ---------- */
let last = { L: null };
function drawTabs() {
  $('tabs').replaceChildren(...Object.entries(REG).map(([k, r]) => h('button', { type: 'button', role: 'tab', id: 'tab-' + k, 'aria-controls': 'paper', 'aria-selected': String(k === ui.reg), tabindex: k === ui.reg ? 0 : -1, onclick: () => pick(k) }, r.tab)));
  for (const b of $('five').children) b.setAttribute('aria-pressed', String(b.reg === ui.reg));
}
function pick(k, focus) { ui.reg = k; drawTabs(); drawOpts(); refresh(); saveView(); if (focus) $('tab-' + k).focus(); }
function drawOpts() {
  const o = ui.opt[ui.reg]; $('paper').setAttribute('aria-labelledby', 'tab-' + ui.reg);
  $('rule').replaceChildren(h('a', { href: REG[ui.reg].url, target: '_blank', rel: 'noopener' }, REG[ui.reg].rule));
  $('opts').replaceChildren(...Object.entries(REG[ui.reg].opts).map(([k, [t]]) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o[k], onchange(e) { o[k] = e.target.checked; refresh(); saveView(); } }), t)));
}
const SMALL = 6.8 * 0.519 * PT;                               // mm: height of a small "x" in the smallest text at full size
function sizeText(a) {
  const x = SMALL * a.k;
  if (ui.reg === 'us') return [`Nutrient text is ${fmt(8 * a.k)} pt.`, a.k < 0.995 ? 'The FDA minimum is 8 pt, so print it wider.' : ''];
  return [`Smallest letters are ${fmt(x)} mm.`, ui.reg === 'in' && x < 0.995 ? 'FSSAI needs at least 1 mm, so print it wider.' : ui.reg === 'eu' && x < 1.195 ? 'The EU needs 1.2 mm, or 0.9 mm on packs under 80 cm².' : ''];
}
/* the label lies on the page as a print proof: its real size is on the dimension lines, and the width can be typed there */
function drawSize() {
  const a = art(), [t, warn] = sizeText(a); if ($('mm') !== document.activeElement) $('mm').value = String(rd(a.w, 0));
  $('mm-h').textContent = fmt(a.h, 0) + ' mm'; $('mm-t').replaceChildren(`Each square is 1 cm in print. ${t} `, warn ? h('b', null, warn) : ''); drawGrid();
}
/* the lines behind the label are one centimetre apart in print, counted from its top left corner */
function drawGrid() {
  const a = $('art'), p = $('paper'), w = a.firstElementChild?.getAttribute('width'); if (!w) return;
  for (const [k, v] of [['--cm', 10 * w / art().w], ['--gx', a.offsetLeft - p.offsetLeft], ['--gy', a.offsetTop - p.offsetTop]]) p.style.setProperty(k, rd(v, 3) + 'px');
}
function fitPaper() {
  const svg = $('art').firstElementChild, L = last.L, p = $('paper'); if (!L || !svg || !p.clientWidth) return;
  const tall = getComputedStyle($('stage')).position === 'sticky' ? Math.max(420, innerHeight - 350) / L.h : 9, k = Math.max(0.8, Math.min((p.clientWidth - 2 * parseFloat(getComputedStyle(p).paddingLeft) - 54) / L.w, 1.78, Math.max(1.18, tall)));
  svg.setAttribute('width', rd(L.w * k, 1)); svg.setAttribute('height', rd(L.h * k, 1)); drawGrid();
}
/* the same recipe on all five labels, at one scale, above the tool */
let miniTimer = 0;
const later = () => { clearTimeout(miniTimer); miniTimer = setTimeout(drawMinis, 160); };
/* letters this small are drawn a little too wide: long lines are held inside the frame of the label */
function tuck(svg) {
  const v = svg.viewBox.baseVal, end = v.width + 2 * v.x - 4;
  for (const t of svg.querySelectorAll('text')) if (t.textContent.length > 40 && !t.hasAttribute('text-anchor') && !t.hasAttribute('direction')) {
    const x = +t.getAttribute('x'); if (x + t.getComputedTextLength() > end) { t.setAttribute('textLength', rd(end - x, 1)); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
  }
}
function drawMinis() {
  const r = sum() ? cur : { ...sampleRecipes()[0] }, f = $('five');
  if (!f.children.length) f.replaceChildren(...Object.entries(REG).map(([k, x]) => { const b = h('button', { class: 'mini', type: 'button', 'aria-pressed': 'false', onclick: () => { pick(k); if ($('stage').getBoundingClientRect().top > innerHeight * 0.6) glide($('stage')); } }, h('span', null, x.tab), h('span', { class: 'art', 'aria-hidden': 'true' })); b.reg = k; return b; }));
  for (const b of f.children) {
    const L = NFT.label(r, b.reg, ui.opt[b.reg]), a = b.lastElementChild; a.innerHTML = L.svg; tuck(a.firstElementChild); b.style.setProperty('--w', rd(L.w * PT, 1)); b.setAttribute('aria-pressed', String(b.reg === ui.reg));
  }
}

/* ---------- checks ---------- */
function checks(L) {
  const c = L.calc, r = cur, out = [], per = it => it.q / (c.weight || 1);
  const go = id => () => { $(id).focus(); $(id).scrollIntoView({ block: 'center' }); };
  if (r.batch && !even()) { const p = 100 * sum() / whole(); out.push([`The recipe adds up to ${pct(p)}%, not 100%.`, p < 100 ? 'Add what is missing, or scale it.' : 'Take something out, or scale it.', [['Scale to 100%', fitAll]]]); }
  if (!r.serve) out.push(['Serving size is empty.', 'The per serving figures need it.', [['Enter it', go('serve')]]]);
  if (!r.packs) out.push(['Servings per pack is empty.', 'Every label here prints it.', [['Enter it', go('packs')]]]);
  const zero = r.items.filter(i => !i.q); if (zero.length) out.push([`No amount for ${list(zero.map(i => i.name))}.`, 'It does not count until it has a % or a weight.', [['Enter it', () => { const e = lines.get(zero[0])?.[ui.col]; if (e) { e.focus(); e.scrollIntoView({ block: 'center' }); } }]]]);
  if (c.weight < c.solids * 0.995) out.push([`The finished weight, ${fmt(c.weight, 0)} g, is too low.`, `The recipe holds ${fmt(c.solids, 0)} g without any water. Check the cooking loss.`, [['Change it', go('final')]]]);
  else if (r.final && c.weight > c.input * 1.002) out.push(['The finished weight is more than the raw materials.', 'Add the water or oil that went in during cooking.', [['Change it', go('final')]]]);
  const holes = new Map(); L.gaps.forEach(g => g.items.forEach(i => holes.set(i, [...(holes.get(i) || []), g.k])));
  for (const [it, ks] of holes) {
    const one = ks.length === 1, n = list(ks.map(k => lower(NAMES[k])), 9);
    out.push([`${it.name}: ${n} ${one ? 'is' : 'are'} not known.`, `The label counts ${one ? 'it' : 'them'} as 0. ${it.f[0] === 'I' ? 'Use the same food from USDA instead, or ask your supplier.' : `Ask your supplier or a lab for the ${one ? 'figure' : 'figures'}.`}`, [[one ? 'Enter it' : 'Enter them', () => edit(it, ks)]]]);
  }
  for (const it of r.items) {
    if (it.ed) continue;
    if (it.fl & 1 && it.v.fat * per(it) >= 0.5) out.push([`Fatty acids for ${it.name} do not add up to its fat in IFCT 2017.`, 'Saturated fat may be off. Compare it with the supplier sheet.', [['Open it', () => edit(it, 'sat')]]]);
    if (it.fl & 8 && it.v.carb * per(it) >= 0.5) out.push([`IFCT 2017 prints more sugar than carbohydrate for ${it.name}.`, `Total sugars are held at ${fmt(it.v.carb)} g, the carbohydrate figure.`, [['Open it', () => edit(it, 'sug')]]]);
    if (FOODS.mayHaveAdded(it) && (it.v.sug ?? it.v.carb ?? 0) * per(it) >= 0.5) out.push([`${it.name} may contain added sugar.`, 'Enter how much of its sugar is added.', [['Enter it', () => edit(it, 'add')], ['It has none', () => { it.okAdd = true; touch(); refresh(); }]]]);
  }
  if (ui.reg === 'in' && c.per100.fat >= 80) out.push(['This looks like an edible oil or fat.', 'In India these packs must also show mono and polyunsaturated fat, omega-3 and omega-6. Omega-3 and omega-6 are not calculated here.', []]);
  return out;
}
/* the strip of steps under the heading: what is filled in, and what is still to do */
let todo = 0;
function drawFlow(n = todo) {
  todo = n; const s = sum() > 0, full = s && (!cur.batch || even()), c = cur.items.length, name = (cur.name || '').trim();
  const say = (id, t, done) => { $(id).textContent = t; $(id).parentElement.classList.toggle('done', !!done); };
  say('flow-1', name || 'Give it a name', name);
  say('flow-2', !c ? 'Nothing added yet' : !s ? 'Fill in the % or weight' : full ? `${c} added, 100%` : `At ${pct(100 * sum() / whole())}%, not 100%`, full);
  say('flow-3', !cur.serve ? 'Serving size is empty' : !cur.packs ? 'Servings per pack is empty' : `${fmt(cur.serve, 2)} ${cur.form} per serving`, cur.serve && cur.packs);
  say('flow-4', !s ? 'Appears as you fill in' : n ? `${n} ${n === 1 ? 'thing' : 'things'} to check` : 'Ready to download', s && !n);
}
function drawChecks(L) {
  const all = L ? checks(L) : [];
  $('checks').replaceChildren(...(all.length ? all.map(([a, b, acts]) => h('li', null, icon('warn'), h('p', null, h('b', null, a), b ? ' ' + b : ''), h('span', { class: 'act' }, acts.map(([t, fn]) => h('button', { class: 'b', type: 'button', onclick: fn }, t)))))
    : [h('li', { class: 'fine-row' }, icon(L ? 'ok' : 'none'), L ? 'Nothing is missing for this label.' : 'Add a raw material first.')]));
  const gaps = L ? L.gaps.map(g => lower(NAMES[g.k])) : [];
  $('flag').hidden = !all.length; $('flag-t').textContent = gaps.length ? `Incomplete: ${list(gaps, 4)}.` : `${all.length} ${all.length === 1 ? 'thing' : 'things'} to check before you print.`; drawFlow(all.length);
}

/* ---------- calculation sheet ---------- */
const SHEET = [['kcal', 'Energy', 'kcal', 0, 0], ['kj', 'Energy', 'kJ', 0, 0], ['prot', 0, 'g', 2, 0], ['carb', 0, 'g', 2, 0], ['sug', 0, 'g', 2, 1], ['add', 0, 'g', 2, 1], ['fibre', 0, 'g', 2, 0], ['fat', 0, 'g', 2, 0], ['sat', 0, 'g', 2, 1], ['trans', 0, 'g', 2, 1], ['mufa', 0, 'g', 2, 1], ['pufa', 0, 'g', 2, 1], ['chol', 0, 'mg', 1, 0], ['na', 0, 'mg', 1, 0], ['salt', 'Salt (sodium × 2.5)', 'g', 2, 1], ['ca', 0, 'mg', 1, 0], ['fe', 0, 'mg', 2, 0], ['k', 0, 'mg', 1, 0], ['vitD', 0, 'µg', 2, 0], ['water', 0, 'g', 1, 0]];
const cover = (k, c) => { const id = k === 'salt' ? 'na' : k; if (id === 'kcal' || id === 'kj') return 100; return c.input ? 100 * cur.items.reduce((a, i) => a + ((id === 'add' ? i.add : i.v[id]) == null && !(id === 'trans' && ui.reg === 'in' && i.nat) ? 0 : i.q), 0) / c.input : 0; };
function sheetRows(c) {
  return SHEET.map(([k, name, u, d, l]) => {
    const t = c.top[k === 'salt' ? 'na' : k], sum = c.total[k === 'salt' ? 'na' : k];
    return { k, name: name || NAMES[k], u, d, l, a: c.batch[k], b: c.per100[k], s: c.serve[k], cov: cover(k, c), top: t && sum > 0 && k !== 'water' ? `${t.it.name}, ${fmt(100 * t.g / sum, 0)}%` : '' };
  });
}
function drawSheet(c) {
  const per = `Per 100 ${cur.form}`;
  $('sheet-t').textContent = c ? `Figures before rounding, worked out by the rules for ${REG[ui.reg].name}. Finished weight ${fmt(c.weight)} g${cur.form === 'ml' ? `, or ${fmt(c.weight / cur.dens)} ml` : ''}.` : 'Add a raw material first.';
  $('sheet').replaceChildren(...(!c ? [] : [h('thead', null, h('tr', null, ['Nutrient', 'Whole batch', per, 'Per serving', 'Data known', 'Largest source'].map(t => h('th', { scope: 'col' }, t)))),
    h('tbody', null, sheetRows(c).map(r => h('tr', { class: r.l ? 'l1' : 'main' }, h('td', null, r.name), h('td', null, `${fmt(r.a, r.d ? 1 : 0)} ${r.u}`), h('td', null, `${fmt(r.b, r.d)} ${r.u}`), h('td', null, `${fmt(r.s, r.d)} ${r.u}`), h('td', { class: r.cov < 99.5 ? 'low' : '' }, r.cov > 0 && r.cov < 1 ? '<1%' : (r.cov < 100 && r.cov > 99 ? '99' : fmt(r.cov, 0)) + '%'), h('td', null, r.top))))]));
}
function csv() {
  const c = last.L.calc, cell = x => { let s = typeof x === 'number' ? String(rd(x, 4)) : String(x ?? ''); if (typeof x !== 'number' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const cols = [...KEYS, 'add'], rows = [['Product', cur.name], ['Label', REG[ui.reg].name], ['Rule', REG[ui.reg].rule], ['Finished weight (g)', c.weight], ...(cur.form === 'ml' ? [['Density (g/ml)', cur.dens]] : []), ['Serving size', `${rd(cur.serve, 2)} ${cur.form}`], ['Serving measure', cur.house], ['Servings per pack', cur.packs], [],
    ['Raw material', 'Also called', 'Share (%)', 'Weight (g)', 'Source', 'Nitrogen factor', ...cols.map(k => `${NAMES[k]} per 100 g (${UNITS[k] || 'g'})`)],
    ...cur.items.map(i => [i.name, i.as || '', share(i), i.q, i.src + (i.ed ? ', edited' : ''), i.nf, ...cols.map(k => (k === 'add' ? i.add : i.v[k]) ?? 'not known')]), ['Total', '', whole() ? 100 * sum() / whole() : 0, sum()], [],
    ['Nutrient', 'Unit', 'Whole batch', `Per 100 ${cur.form}`, 'Per serving', 'Data known (% of raw material weight)', 'Largest source'], ...sheetRows(c).map(r => [r.name, r.u, r.a, r.b, r.s, r.cov, r.top]), [],
    ...checks(last.L).map(x => ['To check', (x[0] + ' ' + x[1]).trim()])];
  return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}

/* ---------- redraw ---------- */
function refresh(all) {
  const has = sum() > 0;
  for (const e of lines.values()) for (const k in e) if (all === true || e[k] !== document.activeElement) e[k].value = e[k].now();
  drawTotals(); drawFields(all === true); later(); $('after').hidden = $('proof').hidden = !has; $('blank').hidden = has;
  if (!has) { last = { L: null }; $('art').replaceChildren(); drawChecks(null); drawSheet(null); $('csv').disabled = true; return; }
  const L = NFT.label(cur, ui.reg, ui.opt[ui.reg]); last = { L }; $('csv').disabled = false;
  $('art').innerHTML = L.svg; fitPaper();
  $('notes').replaceChildren(...L.notes.map(t => h('li', null, t)));
  drawSize(); drawChecks(L); drawSheet(L.calc);
}
function draw(all = true) { drawBook(); drawRows(); drawTabs(); drawOpts(); refresh(all); }

/* ---------- edit a raw material ---------- */
let ed = null;
/* puts the values of one entry into the boxes */
function fill(v, want = []) {
  $('vals').replaceChildren(...VALS.map(([k, t]) => h('label', { class: 'f' + (want.includes(k) ? ' want' : '') }, h('span', null, t), unit(h('input', { id: 'v-' + k, inputmode: 'decimal', autocomplete: 'off', placeholder: ' ', value: v[k] == null ? '' : show(v[k]), oninput: peek }), UNITS[k] || 'g'))));
}
function edit(it, want = [], name = '', amount = {}) {
  want = [].concat(want);
  const own = !it || it.f[0] === 'C', db = it && !own ? FOODS.item(it.f, it.q) : null;
  ed = { it, own, amount, from: null };
  $('dlg-h').textContent = it ? it.name : 'Your own raw material'; $('dlg-own').hidden = !own;
  $('dlg-s').replaceChildren(own ? (it ? 'Copy the figures from the supplier sheet or a lab report. Changes apply here and wherever you add it from now on.' : 'Copy the figures from the supplier sheet or a lab report. It is kept with your raw materials for other recipes.') : it.src + '. ', !own && it.f[0] === 'U' ? h('a', { href: usda(it), target: '_blank', rel: 'noopener' }, 'See it at USDA') : '', own ? '' : `${it.f[0] === 'U' ? '. ' : ''}Changes here apply to this recipe only.`);
  $('d-name').value = it ? it.name : name; $('d-src').value = it && own ? it.src : ''; $('d-filled').hidden = true; fill(it ? { ...it.v, add: it.add } : { alc: 0 }, want);
  $('d-incl').checked = false; $('d-incl-w').hidden = !own; $('d-nat').checked = !!it?.nat; $('d-reset').hidden = !(db && it.ed); $('d-del').hidden = !(own && it && mine.some(m => m.f === it.f)); $('d-err').textContent = ''; peek();
  $('dlg').showModal(); $('dlg').scrollTop = 0; const f = want.length ? $('v-' + want[0]) : own && !it ? $('d-name') : $('v-prot'); f.focus(); f.select?.();
}
/* a match picked in the name box: start from its values */
function copyFrom(e) {
  const x = FOODS.item(e.f); ed.from = x; $('d-name').value = x.name; $('d-src').value = 'Copied from ' + x.src; fill({ ...x.v, add: x.add }); $('d-nat').checked = x.nat; $('d-incl').checked = false; peek();
  $('d-filled').hidden = false; $('d-filled').replaceChildren(icon('ok'), `Filled with ${x.name} from ${x.src}. Change every figure that differs on your supplier’s sheet.`);
}
function read() {
  const o = {}; let err = '';
  for (const [k, t] of VALS) { const s = $('v-' + k).value.trim(), x = s ? number(s) : null; if (s && isNaN(x)) { err ||= `${t} must be a number.`; o[k] = null; } else o[k] = x; }
  if ($('d-incl').checked && !$('d-incl-w').hidden && o.carb != null) { if (o.fibre == null) err ||= 'Enter dietary fibre, so it can be taken out of the carbohydrate.'; else o.carb = Math.max(0, o.carb - o.fibre); }
  return [o, err];
}
function peek() { const [o] = read(); $('d-kcal').textContent = `These values give ${fmt(FOODS.kcal(o), 0)} kcal per 100 g.`; }
function save() {
  let [o, err] = read(); const name = $('d-name').value.trim(), z = k => o[k] ?? 0, T = 0.05;
  if (ed.own && !name) err ||= 'Enter a name.';
  if (ed.own && [o.prot, o.carb, o.fat].some(x => x == null)) err ||= 'Protein, carbohydrate and total fat are needed for energy.';
  if (o.sug != null && z('sug') > z('carb') + T) err ||= 'Total sugars cannot be more than the carbohydrate.';
  if (o.add != null && o.sug != null && z('add') > z('sug') + T) err ||= 'Added sugars cannot be more than total sugars.';
  if (z('sat') + z('trans') + z('mufa') + z('pufa') > z('fat') * 1.03 + 0.3) err ||= 'The fatty acids add up to more than the total fat.';
  if (z('prot') + z('carb') + z('fibre') + z('fat') + z('water') + z('alc') > 106) err ||= 'These add up to more than 100 g. Check the figures.';
  $('d-err').textContent = err; if (err) return;
  const { add: sugarAdded, ...v } = o; let it = ed.it; const fresh = !it;
  if (fresh) it = cleanItem({ f: uid('C') });
  const same = !fresh && !ed.own && KEYS.every(k => (v[k] ?? null) === (it.v[k] == null ? null : rd(it.v[k], 3))) && sugarAdded === (it.add == null ? null : rd(it.add, 3)) && it.nat === $('d-nat').checked;
  if (!same) {
    Object.assign(it, { v: Object.fromEntries(KEYS.map(k => [k, v[k] ?? null])), add: sugarAdded, nat: $('d-nat').checked, okAdd: true });
    if (ed.own) { it.name = name; it.src = $('d-src').value.trim() || 'Your raw material'; it.nf = ed.from && o.prot === rd(ed.from.v.prot ?? -1, 3) ? ed.from.nf : fresh || !same ? 6.25 : it.nf; const m = cleanMine({ ...it, q: 0 }), i = mine.findIndex(x => x.f === it.f); if (i < 0) mine.push(m); else mine[i] = m; touch(m); FOODS.setMine(mine); } else it.ed = true;
  }
  $('dlg').close(); if (fresh) return add(it, ed.amount); touch(); drawRows(); refresh();
}

/* ---------- pages ---------- */
const VIEWS = { 'label-maker': 'v-make', 'my-recipes': 'v-mine', 'label-check': 'v-check', 'rules-and-data': 'v-rules' };
let view = '';
function route(quiet) {
  const id = location.hash.slice(1), v = VIEWS[id] ? id : 'label-maker', to = v === 'label-maker' && landing; landing = ''; if (v === view && !to) return; view = v;
  for (const k in VIEWS) $(VIEWS[k]).hidden = k !== v;
  for (const a of $('nav').children) if (a.hash === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  shelf(); fitPaper(); if (to) { $(to).scrollIntoView(); $(to).focus({ preventScroll: true }); } else if (!quiet) { scrollTo(0, 0); $(VIEWS[v]).querySelector('h1').focus({ preventScroll: true }); }
}

/* ---------- wiring ---------- */
const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
on('recipe', 'change', e => open(recipes.find(r => r.id === e.target.value)));
const fresh = () => { const r = blank(), empty = x => !x.name && !x.items.length; recipes.filter(x => x.t && empty(x)).forEach(drop); recipes = recipes.filter(x => !empty(x)); recipes.push(r); open(r); $('name').focus({ preventScroll: true }); $('name').scrollIntoView({ block: 'center' }); };
on('new', 'click', fresh); on('new-2', 'click', fresh);
on('copy', 'click', () => { twin(cur); $('name').focus(); $('name').select(); }); on('del', 'click', () => discard(cur));
on('save', 'click', saveNow); on('save-2', 'click', saveNow); on('shelf-q', 'input', drawShelf);
for (const id of ['shelf-new', 'shelf-new-2']) on(id, 'click', () => { location.hash = '#label-maker'; setTimeout(fresh, 80); });
on('name', 'input', e => { e.target.removeAttribute('aria-invalid'); cur.name = e.target.value; touch(); drawBook(); drawFlow(); });
on('house', 'input', e => { cur.house = e.target.value.trim(); touch(); refresh(); });
for (const k in FIELD) {
  on(k, 'input', e => { const s = e.target.value.trim(), x = s ? number(s) : 0; if (isNaN(x)) return e.target.setAttribute('aria-invalid', 'true'); e.target.removeAttribute('aria-invalid'); FIELD[k][1](x); touch(); refresh(); });
  on(k, 'blur', () => setTimeout(drawFields));
}
for (const k of ['name', 'house']) on(k, 'blur', () => setTimeout(drawFields));
document.querySelectorAll('[name=form]').forEach(e => e.addEventListener('change', () => { cur.form = e.value; touch(); refresh(); }));
on('batch', 'input', e => { const s = e.target.value.trim(); if (s && isNaN(grams(s))) e.target.setAttribute('aria-invalid', 'true'); else e.target.removeAttribute('aria-invalid'); });
on('batch', 'change', e => {                                  // another batch size: every weight follows, the % stay
  const s = e.target.value.trim(), x = s ? grams(s) : 0, w = whole(); if (isNaN(x)) { e.target.value = w ? show(w) : ''; return e.target.removeAttribute('aria-invalid'); }
  if (x && w && sum()) scale(x / w); cur.batch = x || null; touch(); refresh(); e.target.value = whole() ? show(whole()) : '';
});
on('batch', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
on('fit-a', 'click', () => { fitAll(); $('find').focus({ preventScroll: true }); }); on('fit-b', 'click', () => { cur.batch = null; touch(); refresh(true); $('find').focus({ preventScroll: true }); });
suggest($('find'), $('finder'), { first: true, pick: (e, a) => { $('find').value = ''; add(FOODS.item(e.f, 0, a.name), a); }, own: a => { $('find').value = ''; edit(null, [], a.name, a); } });
const names = suggest($('d-name'), $('d-finder'), { pick: copyFrom });
on('own', 'click', () => edit(null));
on('tabs', 'keydown', e => { const k = Object.keys(REG), i = k.indexOf(ui.reg), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: k.length - 1 }[e.key]; if (n == null) return; e.preventDefault(); pick(k[(n + k.length) % k.length], true); });
on('mm', 'input', e => { const s = e.target.value.trim(), x = s ? number(s) : 0; if (isNaN(x) || (s && (x < 15 || x > 600))) return e.target.setAttribute('aria-invalid', 'true'); e.target.removeAttribute('aria-invalid'); if (x) ui.mm[ui.reg] = x; else delete ui.mm[ui.reg]; drawSize(); saveView(); });
on('mm', 'blur', () => { $('mm').removeAttribute('aria-invalid'); setTimeout(drawSize); });
on('png', 'click', async () => { try { await give(file('png'), await png(art()), 'image/png'); } catch { toast('The picture could not be made. Use the SVG file.'); } });
on('svg', 'click', () => give(file('svg'), art().svg, 'image/svg+xml'));
on('txt', 'click', () => copyText(last.L.text + (last.L.gaps.length ? '\n\nNot known for some raw materials: ' + last.L.gaps.map(g => `${lower(NAMES[g.k])} (${g.items.map(i => i.name).join('; ')})`).join(', ') : '')));
on('csv', 'click', () => give(file('csv'), csv(), 'text/csv'));
on('backup', 'click', () => give('nutrition-label-recipes.json', JSON.stringify({ app: KEY, recipes: recipes.filter(r => !r.sample), mine }, null, 1), 'application/json'));
on('restore', 'click', () => $('pickfile').click());
on('pickfile', 'change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch { d = null; }
  if (d?.app !== KEY || !Array.isArray(d.recipes)) return toast('This is not a backup file from this page.');
  let n = 0; const add = o => { o.t ||= 1; if (take(o)) { dirty.set(docId(o), o); n++; } };
  d.recipes.map(cleanRecipe).forEach(add); (Array.isArray(d.mine) ? d.mine : []).map(cleanMine).forEach(add);
  settle(cur.sample ? d.recipes[0]?.id : cur.id);
  draw(); flush(); toast(n ? `Added or updated ${n} ${n === 1 ? 'entry' : 'entries'}.` : 'Everything in this file is already here.');
});
on('flag-b', 'click', () => { glide($('s-checks')); $('h-checks').focus({ preventScroll: true }); });
on('jump', 'click', () => glide($('stage')));
for (const b of $('flow').querySelectorAll('button')) b.addEventListener('click', () => { const e = $(b.dataset.to); glide(e); e.focus({ preventScroll: true }); });
on('mail-b', 'click', () => copyText($('mail').textContent));
on('d-ok', 'click', save); on('d-no', 'click', () => $('dlg').close()); on('d-incl', 'change', peek);
on('d-reset', 'click', () => { const i = cur.items.indexOf(ed.it), n = FOODS.item(ed.it.f, ed.it.q); cur.items[i] = n; $('dlg').close(); touch(); drawRows(); refresh(); });
on('d-del', 'click', () => {
  const i = mine.findIndex(m => m.f === ed.it.f), m = mine[i]; mine.splice(i, 1); drop(m);
  FOODS.setMine(mine); $('dlg').close();
  toast(`Deleted ${m.name} from your raw materials. Recipes that use it keep it.`, () => { mine.splice(i, 0, m); touch(m); FOODS.setMine(mine); });
});
on('form', 'keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])')) { e.preventDefault(); save(); } });
if ('IntersectionObserver' in window) {                      // the jump button is there while neither the label nor the footer shows
  const seen = new Set(), eye = new IntersectionObserver(l => { l.forEach(e => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); $('jump').hidden = seen.size > 0; }, { threshold: 0.12 });
  eye.observe($('stage')); eye.observe($('foot'));
}
/* the label side is often taller than the window: let it scroll until its end shows, then hold it there */
const stick = () => $('stage').style.setProperty('--stick', Math.min(headroom() + 18, innerHeight - $('stage').offsetHeight - 16) + 'px');
if ('ResizeObserver' in window) { new ResizeObserver(stick).observe($('stage')); new ResizeObserver(fitPaper).observe($('paper')); } addEventListener('resize', () => { fitPaper(); stick(); });
const hurry = () => { if (dirty.size) flush(); }, reread = () => { if (key) merge(here()); };
addEventListener('pagehide', hurry); document.addEventListener('visibilitychange', () => { if (document.hidden) hurry(); });
addEventListener('storage', e => { if (e.key === key) reread(); }); addEventListener('pageshow', e => { if (e.persisted) reread(); });
on('dlg', 'close', () => { names.shut(); if (cloud.held) arrive(cloud.held); reread(); });

$('rules').replaceChildren(...Object.values(REG).map(r => h('tr', null, h('td', null, r.tab), h('td', null, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.rule)), h('td', null, r.kcal), h('td', null, r.day))));
if (!FOODS.count.I) $('ack').hidden = $('ft-ifct').hidden = true;
$('priv-r').textContent = account ? 'Recipes and your own raw materials are saved in your account, in a database at Google Firebase in Mumbai. Other users cannot see them. Whoever runs this website could look into the database. You can delete the account and everything in it at any time: press Account at the top.' : hosted ? 'Recipes are kept in your own private store on claude.ai. Nobody else who opens this page can see them.' : 'Recipes are kept in this browser only.';
let started = false;
const start = kept => { if (started) return fitPaper(); started = true; load(kept); draw(); status(); connect(); };
/* when a new version of the page arrives, carry over what is not saved yet */
addEventListener('online', status); addEventListener('offline', status);
window.claude?.hot?.snapshot?.(() => ({ open: GATE.open, cur: cur?.id, ui, unsaved: [...recipes, ...mine].filter(o => dirty.get(docId(o)) || cloud.busy.has(docId(o))) }));
const kept = new Promise(ok => { const hot = window.claude?.hot; if (hot?.ready) { hot.ready(ok); setTimeout(ok, 3000); } else ok(hot?.data); });
kept.then(k => { if (k?.open) GATE.enter(); });
/* nothing is loaded or shown before the password was right */
GATE.whenOpen(() => kept.then(k => { if (!GATE.open) return; $('gate').hidden = true; $('site').hidden = false; route(true); start(k || {}); stick(); }));
if ($('lock')) on('lock', 'click', () => { hurry(); GATE.lock(); scrollTo(0, 0); });
addEventListener('hashchange', () => route());
document.fonts?.ready.then(() => { if (last.L) refresh(); });

globalThis.PAGE = { h, icon, unit, fmt, number, list, toast, give, copyText, glide, calm, hosted, settled, hurry, forget: () => { left = true; dirty.clear(); note(); }, specimen: () => NFT.label(sampleRecipes()[0], 'in', ui.opt.in).svg, count: () => [recipes.filter(r => r.t && !r.sample).length, mine.length] };
})();
