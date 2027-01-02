/* The label photo check: adding photos, asking the AI to read them, and the list of findings. On claude.ai that is Claude, on the website the model behind our own server.
   The rules, the question and the sums are in rules.js. */
(() => {
'use strict';
const $ = id => document.getElementById(id), on = (id, ev, fn) => $(id).addEventListener(ev, fn), { h, icon, number, toast, give, copyText, glide, hosted } = PAGE;
const KEEP = 'nutrition-label-maker-check', MAX = 8;

/* ---------- about the pack ---------- */
const PICK = { kind: 'k-kind', shape: 'k-shape', life: 'k-life', lang: 'k-lang' }, SIZE = { h: 'k-h', w: 'k-w', d: 'k-d', s: 'k-s' };
$('k-kind').append(...Object.entries(LAW.KIND).map(([v, t]) => h('option', { value: v }, t)));
$('k-flags').append(...Object.entries(LAW.FLAG).map(([v, t]) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'k-' + v }), t)));
function pack() {
  const p = {}; for (const k in PICK) p[k] = $(PICK[k]).value; for (const k in SIZE) p[k] = number($(SIZE[k]).value) || 0; for (const k in LAW.FLAG) p[k] = $('k-' + k).checked;
  return p;
}
function fillPack(p) {
  for (const k in PICK) if ([...$(PICK[k]).options].some(o => o.value === p[k])) $(PICK[k]).value = p[k];
  for (const k in SIZE) $(SIZE[k]).value = p[k] > 0 ? String(p[k]) : ''; for (const k in LAW.FLAG) $('k-' + k).checked = !!p[k]; need();
}
function need() {
  const p = pack(), c = LAW.context(p), b = x => h('b', null, x + ' mm'), marked = LAW.forPack(c).some(r => r.id === 'size'), out = [];
  $('k-dims').hidden = !p.shape; $('k-h-w').hidden = $('k-w-w').hidden = p.shape === 'other'; $('k-d-w').hidden = p.shape !== 'flat'; $('k-s-w').hidden = p.shape !== 'other';
  $('k-w-t').textContent = p.shape === 'round' ? 'Diameter' : 'Width';
  if (!c.letter) out.push(p.shape ? 'Give the size in cm to see how large the letters' + (marked ? ' and the veg mark' : '') + ' must be.' : 'Choose the pack shape to see how large the letters' + (marked ? ' and the veg mark' : '') + ' must be.');
  else {
    out.push('Letters at least ', b(c.letter), ' high. Net quantity, MRP, dates and consumer care at least ', b(c.price), '.');
    if (marked) out.push(' Veg mark: circle ', b(c.mark[0]), ' across in a square of ', b(c.mark[2]), ', or for non-veg a triangle of ', b(c.mark[1]), '.');
    if (c.small) out.push(` The surface is only ${LAW.area(c.surface)}, so the ingredient list, nutrition table, batch number, licence number and directions${c.tiny ? ', and the dates,' : ''} may be left to the multi-pack.`);
  }
  $('need').replaceChildren(...out);
}

/* ---------- photos ---------- */
let shots = [], made = 0;
const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; return [c, g]; };
async function open(file) {
  let img; const svg = /svg/.test(file.type), url = URL.createObjectURL(file);
  try {
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
    const w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, long = Math.max(w, hh); if (!w || !hh) throw 0;
    const k = Math.min(svg ? 3200 / long : 1, 4200 / long, Math.sqrt(15e6 / (w * hh))), [c, g] = canvas(w * k, hh * k); g.drawImage(img, 0, 0, c.width, c.height); return c;      // 15 megapixels is what phones can hold in one canvas
  } finally { img?.close?.(); URL.revokeObjectURL(url); }
}
async function add(files) {
  const no = new Set(); $('photo-e').textContent = '';
  for (const f of files) {
    if (shots.length >= MAX) { no.add(`One check takes up to ${MAX} photos.`); break; }
    try { const c = await open(f); if (shots.length < MAX) shots.push({ id: ++made, c, side: '' }); drawShots(); }
    catch { no.add(/pdf/i.test(f.type + f.name) ? 'A PDF cannot be opened here. Save its page as JPG or PNG and add that.' : /hei[cf]/i.test(f.type + f.name) ? 'This browser cannot open HEIC photos. Save the photo as JPG and add it again.' : `“${f.name}” is not a picture this browser can open.`); }
  }
  $('photo-e').textContent = [...no].join(' ');
}
const SIDE = { '': 'Side not given', front: 'Front', back: 'Back', side: 'Side', 'top or bottom': 'Top or bottom', 'dates and price': 'Dates and price', 'whole label laid flat': 'Whole label, flat' };
function thumb(s) { const k = Math.min(1, 520 / Math.max(s.c.width, s.c.height)), [c, g] = canvas(s.c.width * k, s.c.height * k); g.drawImage(s.c, 0, 0, c.width, c.height); return c; }
function drawShots() {
  $('shots').replaceChildren(...shots.map((s, i) => {
    const pic = h('div', { class: 'pic', role: 'img', 'aria-label': `Photo ${i + 1}` }, thumb(s));
    return h('li', null, pic,
      h('select', { 'aria-label': `Side of the pack in photo ${i + 1}`, onchange: e => { s.side = e.target.value; } }, Object.entries(SIDE).map(([v, t]) => h('option', { value: v, selected: v === s.side }, t))),
      Math.max(s.c.width, s.c.height) < 1000 && h('span', { class: 's' }, 'Small picture. Fine print may be hard to read.'),
      h('div', { class: 'acts' }, h('button', { class: 't', type: 'button', 'aria-label': `Rotate photo ${i + 1}`, onclick: () => { turn(s); pic.replaceChildren(thumb(s)); } }, 'Rotate'),
        h('button', { class: 't', type: 'button', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { shots = shots.filter(x => x !== s); drawShots(); ($('shots').children[Math.min(i, shots.length - 1)]?.querySelector('.acts button:last-child') || $('photo-b')).focus(); } }, 'Remove')));
  }));
  state();
}
function turn(s) { const [c, g] = canvas(s.c.height, s.c.width); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(s.c, 0, 0); s.c = c; s.id = ++made; }

/* The AI takes a limited number of pictures in one question, four on claude.ai, and sees each at about 1.2 megapixels. So a photo goes once whole
   and again in enlarged, overlapping parts. When they do not all fit, the small print is copied first, a photo at a time, and the
   check then works with this copy and the whole photos. */
const fit = (w, hh) => Math.min(1, Math.sqrt(1.15e6 / (w * hh)), 1568 / Math.max(w, hh)), LAP = 0.06;
const GRID = [[1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [1, 4], [4, 1], [2, 3], [3, 2], [3, 3]], ACROSS = [[''], ['left', 'right'], ['left', 'middle', 'right'], ['far left', 'left middle', 'right middle', 'far right']], DOWN = [[''], ['top', 'bottom'], ['top', 'middle', 'bottom'], ['top', 'upper middle', 'lower middle', 'bottom']];
const sharp = (s, [x, y]) => fit(s.c.width / x * (x > 1 ? 1 + 2 * LAP : 1), s.c.height / y * (y > 1 ? 1 + 2 * LAP : 1));
function plan(room) {
  const g = shots.map(() => [1, 1]), size = t => (t[0] * t[1] > 1 ? t[0] * t[1] : 0); let left = room - shots.length;
  for (;;) {
    let best = null;
    shots.forEach((s, i) => { const now = sharp(s, g[i]); for (const t of GRID) { const cost = size(t) - size(g[i]), gain = sharp(s, t) / now; if (cost > 0 && cost <= left && gain > 1.2) { const v = Math.log(gain) / cost / now; if (!best || v > best.v) best = { v, i, t, cost }; } } });      // the most blurred photo first
    if (!best) return g; g[best.i] = best.t; left -= best.cost;
  }
}
/* the best view of one photo in up to so many parts. Strips over the full width come first, because they do not cut the rows of a table */
const best = (s, room) => GRID.reduce((a, t) => (t[0] * t[1] <= room && sharp(s, t) * (t[0] > 1 ? 0.95 : 1) > sharp(s, a) * 1.12 ? t : a), [1, 1]);
const called = i => `Photo ${i + 1}${shots[i].side ? ` (${shots[i].side})` : ''}`;
async function shoot(i, c, what) { const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92)); if (!blob) throw { code: 'image_rejected' }; return { i, id: shots[i].id, what, blob }; }
function cut(i, sx, sy, w, hh, part) { const k = fit(w, hh), [c, q] = canvas(w * k, hh * k); q.drawImage(shots[i].c, sx, sy, w, hh, 0, 0, c.width, c.height); return shoot(i, c, `${called(i)}, ${part}`); }
const whole = i => cut(i, 0, 0, shots[i].c.width, shots[i].c.height, 'whole');
async function parts(i, [x, y]) {
  const W = shots[i].c.width, H = shots[i].c.height, out = []; if (x * y === 1) return out;
  for (let r = 0; r < y; r++) for (let c = 0; c < x; c++) {
    const a = Math.max(0, (c - LAP) * W / x), b = Math.max(0, (r - LAP) * H / y);
    out.push(await cut(i, a, b, Math.min(W, (c + 1 + LAP) * W / x) - a, Math.min(H, (r + 1 + LAP) * H / y) - b, [DOWN[y - 1][r], ACROSS[x - 1][c]].filter(Boolean).join(' ').replace('middle middle', 'centre') + ' part, enlarged'));
  }
  return out;
}
/* two photos in one picture, beside or below each other */
function pair(i) {
  const [a, b] = [shots[i].c, shots[i + 1].c], row = a.width / a.height + b.width / b.height <= a.height / a.width + b.height / b.width, long = c => (row ? c.width / c.height : c.height / c.width), sum = long(a) + long(b), gap = 24;
  const side = Math.min(Math.sqrt(1.15e6 / sum), (1568 - gap) / sum, row ? Math.max(a.height, b.height) : Math.max(a.width, b.width)), [c, q] = row ? canvas(side * sum + gap, side) : canvas(side, side * sum + gap), at = side * long(a) + gap;
  if (row) { q.drawImage(a, 0, 0, side * long(a), side); q.drawImage(b, at, 0, side * long(b), side); } else { q.drawImage(a, 0, 0, side, side * long(a)); q.drawImage(b, 0, at, side, side * long(b)); }
  return shoot(i, c, `${called(i)} ${row ? 'on the left' : 'at the top'} and ${called(i + 1)} ${row ? 'on the right' : 'below it'}, both whole`);
}
/* pics: the pictures for the check. jobs: the questions that copy small print first, for photos the check does not show sharply enough */
async function pieces(max) {
  const n = shots.length, g = plan(max), alone = n > max ? 2 * max - n : n, room = n > max ? Math.max(1, max >> 1) : Math.min(max, 4), pics = [], jobs = [];
  for (let i = 0; i < n; i++) if (i < alone) pics.push(await whole(i), ...await parts(i, g[i])); else pics.push(await pair(i++));
  for (let i = 0; i < n; i++) {
    const s = shots[i], t = best(s, room), now = i < alone ? sharp(s, g[i]) : Math.min(1, Math.sqrt(0.57e6 / (s.c.width * s.c.height))); if (now >= 0.8 * sharp(s, t)) continue;
    const p = t[0] * t[1] > 1 ? await parts(i, t) : [await whole(i)], j = jobs.find(j => j.length + p.length <= max); if (j) j.push(...p); else jobs.push(p);
  }
  return { pics, jobs };
}

/* ---------- asking the AI ---------- */
const reader = window.READER || null;                                                                        // reader.js: away from claude.ai, through our own server
const AI = reader ? 'The AI' : 'Claude';
let sample = reader?.sample || null, caps = reader?.limits || null, off = hosted || reader ? '' : 'folder', busy = null, last = '';
const link = !hosted ? Promise.resolve() : window.claude.use('sample').catch(() => null).then(async s => { sample = s; caps = s && await s.limits().catch(() => null); if (!s || (caps && !caps.images)) off = 'claude'; state(); });
const free = () => { const l = reader.left; return !l ? '' : !l.site ? 'All free checks of this website are used up for today. New ones are free from 5:30 in the morning, Indian time. ' : !l.you ? 'You have used your free checks for today. New ones are free from 5:30 in the morning, Indian time. ' : `You have ${l.you === 1 ? 'one free check' : l.you + ' free checks'} left today. `; };
function state() {
  $('run').textContent = off ? 'Open the checklist' : 'Check the label'; $('run').disabled = $('hand').disabled = !!busy; $('hand').hidden = !reader; $('stop').hidden = $('wait').hidden = !busy;
  $('go-t').textContent = off === 'folder' ? 'Photos cannot be read here. You can go through the checklist and type in what the label says. The figures are then checked.'
    : off ? 'Claude cannot be reached in this view, so photos cannot be read. You can go through the checklist and type in what the label says. The figures are then checked.'
      : reader ? free() + 'Your photos go through our server to Google, whose AI Gemma reads them.'
      : 'Your photos are sent to Claude and count towards your Claude usage. The first time, claude.ai asks for your permission.';
  $('r-more').hidden = !(res?.by === 'claude' && !off && !busy && shots.length && rest().length);
}
/* Copies the small print, two questions at a time. The second waits until the first is answered, because claude.ai may have to ask for
   permission first. What was copied is kept while the page is open, so the rest of a check does not need it again. */
const copies = new Map();
async function copyPrint(jobs, me, again, tell, onFull) {
  const out = [], seen = new Set(); let next = 0, go; const allowed = new Promise(ok => { go = ok; }); if (again) copies.clear();
  const one = async i => {
    const key = jobs[i].map(p => p.id + p.what).join('|');
    if (!copies.has(key)) { const r = await sample(LAW.reading(jobs[i]), { images: jobs[i].map(p => p.blob), signal: me.signal, ...(again ? { cache: false } : {}), onText: go, onFull }); copies.set(key, r.text.trim() + (r.truncated ? '\n(The copy stops here.)' : '')); }
    out[i] = copies.get(key); jobs[i].forEach(p => seen.add(p.i)); tell(seen.size);
  };
  const line = async () => { while (next < jobs.length) await one(next++); go(); };
  await Promise.all([line(), allowed.then(line)]); return out;
}
const rest = () => LAW.forPack(ctx()).filter(r => !r.by && !res.seen[r.id] && !res.hand[r.id]).map(r => r.id);
const WHY = {
  not_granted: 'Claude was not allowed to read the photos. Press “Check the label” again and allow it.', session_expired: 'You are signed out of claude.ai. Reload the page and sign in.',
  image_rejected: 'One of the photos could not be used. Save it as JPG, add it again and repeat the check.', refused: AI + ' gave no answer for these photos. Try other photos of the label.', prompt_too_large: 'The photos are too large together. Remove some and try again.'
};
function trouble(t) { $('go-e').replaceChildren(...[t].flat()); if (t) { state(); $('run').focus(); } }           // a text, or pieces of text and links
async function run(ids) {
  if (busy) return; trouble('');
  if (off) return byHand();
  if (!shots.length) { $('photo-e').textContent = 'Add at least one photo of the label first.'; return $('photo-b').focus(); }
  if (!ids) reader?.start();
  const me = busy = new AbortController(), show = t => { if (busy === me && $('wait-t').textContent !== t) $('wait-t').textContent = t; }; let part = '', c, slow;
  const full = () => say('The free AI is full at the moment. Waiting for a free place, which can take a few minutes.');
  const say = t => { clearTimeout(slow); slow = setTimeout(show, 75000, AI + ' is still at it. A label with a lot of small print takes a few minutes.'); show(t); };
  state(); say('Preparing the photos.');
  try {
    await link; if (busy !== me) return; if (off) { busy = null; state(); return byHand(); }
    c = LAW.context(pack()); const max = reader ? caps.images.maxCount : Math.min(caps?.images?.maxCount || 4, 12); if (shots.length > 2 * max) throw { code: 'many', max: 2 * max };
    const { pics, jobs } = await pieces(max), n = LAW.forPack(c).filter(r => !r.by && (!ids || ids.includes(r.id))).length, key = LAW.question(c, pics, ids) + shots.map(s => s.id), again = key === last; if (busy !== me) return;
    let copy = []; const small = [...new Set(jobs.flat().map(p => p.i))], of = small.map(called);
    if (jobs.length) {
      say(AI + ' is copying the small print first.');
      copy = await copyPrint(jobs, me, again, k => { if (k < small.length) say(`Small print copied from ${k} of ${small.length} photos.`); }, full); if (busy !== me) return;
    }
    say(`${AI} is ${jobs.length ? 'checking the label' : 'reading the photos'}. This can take a few minutes.`);
    const r = await sample(LAW.question(c, pics, ids, copy, of), { images: pics.map(p => p.blob), signal: me.signal, modelTier: 'complex', ...(again ? { cache: false } : {}), onFull: full, onText: ({ text }) => {
      if (busy !== me) return; part = text; const at = text.indexOf('"findings"'), d = at < 0 ? 0 : (text.slice(at).match(/"id"\s*:/g) || []).length; say(d < 5 ? AI + ' is reading the text on the label.' : `${Math.min(n, d - d % 5)} of ${n} points checked.`);
    } });
    if (busy !== me) return; last = key; busy = null; if (!take(r.text, c, ids)) trouble('The answer could not be used. Try again.');
  } catch (e) {
    if (busy !== me) return; busy = null; const k = e?.code;
    if (k === 'cancelled') return;
    if (['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'images_unavailable'].includes(k)) { off = 'claude'; state(); return trouble(AI + ' cannot read photos in this view.'); }
    if (k !== 'refused' && c && take(part && e?.text || part, c, ids, 5)) return;                                    // what arrived before the break is still useful
    trouble(e?.say || (k === 'many' ? `${AI} takes up to ${e.max} photos here. Remove ${shots.length - e.max} and try again.` : k === 'rate_limited' ? (e.reason === 'usage_limit' ? 'Your Claude usage limit is reached. Try again after it resets.' : 'Claude is busy at the moment. Try again in a minute.') : WHY[k] || 'The check did not finish. Try again.'));
  } finally { clearTimeout(slow); me.abort(); if (busy === me) busy = null; state(); }
}
function stop() { const b = busy; busy = null; b?.abort(); state(); $('run').focus(); }

/* ---------- the result ----------
   res: what the AI found (seen, facts), what was changed by hand (hand, changed), and when. Photos are not part of it. */
let res = null, shown = '', listed = null, timer = 0;
const ctx = () => LAW.context({ ...pack(), ...(res ? { lang: res.lang } : {}) }), empty = v => (Array.isArray(v) ? !v.length : v && typeof v === 'object' ? !Object.keys(v).length : !v);
function take(text, c, ids, least = 1) {
  const a = LAW.answer(text); if (Object.keys(a.seen).length < least) return false;
  if (ids && res) { Object.assign(res.seen, a.seen); for (const k in a.facts || {}) if (empty(res.facts[k])) res.facts[k] = a.facts[k]; present(); }
  else put({ by: 'claude', t: Date.now(), n: shots.length, lang: c.lang, seen: a.seen, facts: a.facts || LAW.cleanFacts({}), hand: {}, changed: [] });
  return true;
}
function byHand() { put(res?.by === 'you' ? res : { by: 'you', t: Date.now(), n: 0, lang: $('k-lang').value, seen: {}, facts: LAW.cleanFacts({}), hand: {}, changed: [] }); }
/* a check from photos and a list filled in by hand take each other's place, so that can be undone */
function put(next) {
  const was = res; res = next; present(); if (!was || was.by === next.by || (was.by === 'you' && !was.changed.length && !Object.keys(was.hand).length)) return;
  toast(was.by === 'you' ? 'The checklist you filled in was replaced.' : 'The result from the photos was replaced.', () => put(was));
}
function present() { shown = ''; listed = null; draw(); drawFacts(); keep(); state(); glide($('h-result')); $('h-result').focus({ preventScroll: true }); }

const ST = { bad: ['Wrong', 'x', 'bad'], miss: ['Missing', 'warn', 'bad'], look: ['Check yourself', 'look', 'look'], '': ['Not checked', 'look', 'off'], ok: ['In order', 'ok', 'ok'], na: ['Does not apply', 'none', 'off'] };
const SET = [['fix', 'To fix', s => s === 'bad' || s === 'miss', 'x', 'bad'], ['look', 'Check yourself', s => s === 'look' || s === '', 'look', 'look'], ['ok', 'In order', s => s === 'ok', 'ok', 'ok'], ['na', 'Does not apply', s => s === 'na', 'none', 'off'], ['all', 'All', () => true]];
const all = () => LAW.judge(ctx(), res.seen, res.facts, res.hand, new Set(res.changed));
const law = r => r.ref.flatMap(([d, n], i) => [i ? ' and ' : '', h('a', { href: LAW.DOC[d][2], target: '_blank', rel: 'noopener' }, LAW.DOC[d][0] + (n ? ', ' + n : ''))]);
const day = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
function rows(x, c) {
  const wide = !['ok', 'na'].includes(x.s), out = [], mine = res.by === 'you' && x.r.by && x.s === 'look';        // in the list by hand nothing was read yet
  if (mine) out.push(['To do', x.fix.join(' '), 'fix']);
  else if (x.seen.length) out.push([res.by === 'you' || x.s === 'na' ? 'Result' : 'On the label', x.seen.join(' ')]);
  if (x.fix.length && !mine) out.push(['Correction', x.fix.join(' '), 'fix']);
  if (x.print) out.push(['Print', h('span', { class: 'print' }, x.print)]);
  out.push(['Rule', [wide && LAW.text(x.r.need, c) + ' ', law(x.r), wide && x.r.make && x.s !== 'look' && ['. ', h('a', { href: '#label-maker' }, 'Make the table in the label maker')]]]);
  if (wide && x.r.say) out.push(['Statements', h('details', null, h('summary', null, 'Exact words for each case'), x.r.say.map(([a, b]) => h('p', null, a + ':', h('br'), h('span', { class: 'print' }, b))))]);
  return out;
}
function item(x, c) {
  const dot = s => icon(ST[s][1], 'i dot ' + ST[s][2]), li = h('li', null, dot(x.s), h('div', null, h('h3', null, x.r.t), h('span', { class: 'grp' }, LAW.GROUP[x.r.g]),
    h('dl', null, rows(x, c).map(([a, b, k]) => [h('dt', null, a), h('dd', { class: k }, b)]))),
  h('select', { class: 'set', 'aria-label': 'Status: ' + x.r.t, onchange: e => {
    const s = e.target.value; if (s === x.was) delete res.hand[x.id]; else res.hand[x.id] = s;
    li.firstChild.replaceWith(dot(s)); score(all()); keep(); state();                  // the entry stays where it is until another list is chosen
  } }, Object.entries(ST).filter(([s]) => s || !x.was).map(([s, [t]]) => h('option', { value: s, selected: s === x.s }, t))));
  return li;
}
function score(a) {
  const has = Object.fromEntries(SET.map(([k, , f]) => [k, a.filter(x => f(x.s)).length])); if (!shown) shown = has.fix ? 'fix' : has.look ? 'look' : 'all';
  const old = [...$('score').children]; if (old.length) return old.forEach(b => { b.querySelector('b').textContent = has[b.value]; b.setAttribute('aria-pressed', String(b.value === shown)); });
  $('score').append(...SET.map(([k, t, , ic, cls]) => h('button', { type: 'button', value: k, 'aria-pressed': String(k === shown), onclick: () => { shown = k; listed = null; draw(); } }, ic && icon(ic, 'i dot ' + cls), t, h('b', null, String(has[k])))));
}
function draw() {
  const a = all(), c = ctx(), me = res.by === 'you', at = document.activeElement, y = $('read-s').contains(at) ? at.getBoundingClientRect().top : null, root = document.documentElement;
  $('result').hidden = false; $('h-result').textContent = me ? 'Checklist for this label' : 'What the check found'; $('h-read').textContent = me ? 'What the label says' : 'What was read from the photos';
  $('read-t').textContent = me ? 'Type in what is printed. The licence number, nutrition figures, dates, price and claims are checked as you type.' : 'Correct anything that was misread. The licence number, nutrition figures, dates, price and claims are checked again as you type.';
  $('r-note').textContent = me ? 'Compare each point with your label and set its status. This list is an aid, not an FSSAI approval.'
    : `${AI} read ${res.n === 1 ? 'one photo' : res.n + ' photos'} on ${day(res.t)}. It can misread small or blurred print, so compare each point with the pack. This is an aid, not an FSSAI approval.`;
  score(a); const f = SET.find(s => s[0] === shown)[2], fresh = !listed; if (fresh) listed = new Set();
  const now = a.filter(x => f(x.s) || listed.has(x.id)), left = me ? 0 : rest().length; now.forEach(x => listed.add(x.id)); if (!me) now.sort((p, q) => LAW.RANK[q.s] - LAW.RANK[p.s]);
  if (left) $('r-note').append(` ${left === 1 ? 'One point was' : left + ' points were'} not checked.`);
  root.style.overflowAnchor = 'none';                                                                          // keep the field being typed in where it is while the list above it changes
  $('found-list').replaceChildren(...now.map(x => item(x, c)), ...(now.length ? [] : [h('li', { class: 'none' }, shown === 'fix' ? 'Nothing to fix.' : 'Nothing in this list.')]));
  if (y !== null) scrollBy(0, at.getBoundingClientRect().top - y); requestAnimationFrame(() => { root.style.overflowAnchor = ''; });
}
const later = () => { clearTimeout(timer); timer = setTimeout(() => { if (!res) return; draw(); keep(); state(); }, 300); };

/* ---------- what was read ---------- */
const MARKS = { '': 'Not clear', veg: 'Veg, green circle', nonveg: 'Non-veg, brown triangle', vegan: 'Vegan logo', none: 'No mark' }, BASIS = { '': 'Not clear', '100 g': '100 g', '100 ml': '100 ml', serving: 'One serving', pack: 'The whole pack' };
const FIELD = [['product', 'Name of the food'], ['brand', 'Brand'], ['mark', 'Veg or non-veg mark', MARKS], ['licence', 'FSSAI licence number'], ['net', 'Net quantity'], ['mrp', 'MRP'], ['usp', 'Unit sale price'], ['batch', 'Batch number'], ['made', 'Date of manufacture or packing'], ['expiry', 'Expiry or use by'], ['best', 'Best before'], ['origin', 'Country of origin', null, 'imported'],
  ['ingredients', 'Ingredients', 'wide-f'], ['allergens', '“Contains” line', 'area'], ['claims', 'Claims, one on each line', 'area'], ['warnings', 'Statements and warnings, one on each line', 'area'], ['maker', 'Company and address', 'area'], ['importer', 'Importer', 'area', 'imported'], ['care', 'Consumer care', 'area'], ['storage', 'Storage and use', 'area'],
  ['size', 'Serving size'], ['servings', 'Servings per pack'], ['basis', 'First column of the nutrition table', BASIS]];
const gap = s => String(s).replace(/\bBLANK\b/g, '____'), ungap = s => s.replace(/_{2,}/g, 'BLANK');           // a space left for stamping
function drawFacts() {
  const F = res.facts, c = ctx(), edit = (k, v) => { F[k] = v; if (!res.changed.includes(k)) res.changed.push(k); later(); };
  $('readout').replaceChildren(...FIELD.filter(f => !f[3] || c[f[3]] || !empty(F[f[0]])).map(([k, t, kind]) => {
    const many = Array.isArray(F[k]), v = gap(many ? F[k].join(k === 'licence' ? ', ' : '\n') : F[k] || ''), read = e => { const s = ungap(e.target.value.trim()); edit(k, many ? s.split(k === 'licence' ? /[,;\n]+/ : /\n+/).map(x => x.trim()).filter(Boolean) : s); };
    return h('label', { class: 'f' + (kind === 'wide-f' ? ' wide-f' : '') }, h('span', null, t), typeof kind === 'string' ? h('textarea', { rows: 3, value: v, oninput: read })
      : kind ? h('select', { onchange: e => { edit(k, e.target.value); if (k === 'basis') drawTable(); } }, Object.entries(kind).map(([o, n]) => h('option', { value: o, selected: o === (F[k] || '') }, n))) : h('input', { value: v, autocomplete: 'off', oninput: read }));
  }));
  $('read-b').hidden = !/____/.test([...$('readout').querySelectorAll('input,textarea')].map(e => e.value).join());
  drawTable();
}
function drawTable() {
  const N = res.facts.nutrition, oil = $('k-kind').value === 'oil', head = ['Nutrient', 'Per ' + (BASIS[res.facts.basis] && res.facts.basis ? BASIS[res.facts.basis].toLowerCase() : '100 g'), 'Per serving', '% RDA per serving', 'Unit'];
  $('nf').replaceChildren(h('thead', null, h('tr', null, head.map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, Object.entries(LAW.NUT).filter(([k], i) => i < 11 || oil || N[k]).map(([k, [t, u]]) => h('tr', null, h('th', { scope: 'row' }, t),
    [0, 1, 2].map(i => h('td', null, i === 2 && !LAW.DAY[k] && N[k]?.[2] == null ? null : h('input', { inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${t}, ${head[i + 1].toLowerCase()}`, value: N[k]?.[i] == null ? '' : String(N[k][i]), oninput: e => {
      const r = N[k] ||= [null, null, null, '']; r[i] = e.target.value.trim() || null; if (r.slice(0, 3).every(x => x === null)) delete N[k]; if (!res.changed.includes('nutrition')) res.changed.push('nutrition'); later();
    } }))), h('td', null, N[k]?.[3] || u)))));
}

/* ---------- the report ---------- */
function report() {
  const c = ctx(), a = all().sort((p, q) => LAW.RANK[q.s] - LAW.RANK[p.s]), F = res.facts, name = [F.brand, F.product].filter(Boolean).join(' ') || 'Food label';
  return { c, name, a, part: k => a.filter(x => SET.find(s => s[0] === k)[2](x.s)), ref: x => x.r.ref.map(([d, n]) => LAW.DOC[d][0] + (n ? ', ' + n : '')).join('; '), head: `${LAW.KIND[c.kind].split(':')[0]}. Checked on ${day(res.t)}${res.by === 'you' ? ', by hand' : `, ${res.n === 1 ? 'one photo' : res.n + ' photos'} read by ${reader ? 'an AI' : 'Claude'}`}.`, tail: 'This is an aid, not an FSSAI approval. Compare every point with the pack before you print.' };
}
function asText() {
  const { c, name, part, ref, head, tail } = report(), out = [`Label check: ${name}`, head, ''];
  for (const [k, t] of [['fix', 'To fix'], ['look', 'Check yourself']]) {
    const a = part(k); if (!a.length) continue; out.push(`${t} (${a.length})`, '');
    a.forEach((x, i) => { out.push(`${i + 1}. ${x.r.t}: ${ST[x.s][0].toLowerCase()}`); if (x.seen.length) out.push('   On the label: ' + x.seen.join(' ')); if (x.fix.length) out.push('   Correction: ' + x.fix.join(' ')); if (x.print) out.push('   Print: ' + x.print.replace(/\n/g, ' / ')); out.push('   Rule: ' + LAW.text(x.r.need, c), '   Source: ' + ref(x), ''); });
  }
  for (const [k, t] of [['ok', 'In order'], ['na', 'Does not apply']]) { const a = part(k); if (a.length) out.push(`${t}: ${a.map(x => x.r.t).join('; ')}`, ''); }
  return out.concat(tail).join('\n');
}
function asPage() {
  const { c, name, part, ref, head, tail } = report(), body = [h('h1', null, 'Label check: ' + name), h('p', null, head)];
  for (const [k, t] of [['fix', 'To fix'], ['look', 'Check yourself']]) {
    const a = part(k); if (!a.length) continue;
    body.push(h('h2', null, `${t} (${a.length})`), h('table', null, h('thead', null, h('tr', null, ['Point', 'On the label', 'Correction', 'Rule'].map(x => h('th', null, x)))), h('tbody', null, a.map(x => h('tr', null, h('td', null, h('b', null, x.r.t), h('br'), ST[x.s][0]), h('td', null, x.seen.join(' ')), h('td', null, x.fix.join(' '), x.print && h('pre', null, x.print)), h('td', null, LAW.text(x.r.need, c), h('br'), h('i', null, ref(x))))))));
  }
  for (const [k, t] of [['ok', 'In order'], ['na', 'Does not apply']]) { const a = part(k); if (a.length) body.push(h('h2', null, `${t} (${a.length})`), h('ul', null, a.map(x => h('li', null, x.r.t + (x.seen.length ? ': ' + x.seen.join(' ') : ''))))); }
  const css = 'body{font:15px/1.45 "Segoe UI","Nirmala UI",system-ui,sans-serif;color:#06163a;max-width:1100px;margin:32px auto;padding:0 20px}h1{font-size:27px}h2{font-size:19px;margin-top:28px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #9db2dc;padding:8px 10px;text-align:left;vertical-align:top}th{background:#e9f0ff}td:first-child{width:19%}pre{font:inherit;font-weight:600;white-space:pre-wrap;border:1.5px solid #06163a;padding:4px 8px;margin:6px 0 0}i{color:#48587d}tr{break-inside:avoid}@media print{body{margin:0}}';
  const page = h('html', { lang: 'en' }, h('head', null, h('meta', { charset: 'utf-8' }), h('meta', { name: 'viewport', content: 'width=device-width' }), h('title', null, 'Label check: ' + name), h('style', null, css)), h('body', null, body, h('p', null, tail)));
  return '<!doctype html>\n' + page.outerHTML;
}

/* ---------- keeping the last result, without photos ---------- */
const store = { get() { try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return null; } }, set(v) { try { if (v) localStorage.setItem(KEEP, JSON.stringify(v)); else localStorage.removeItem(KEEP); } catch { /* this view keeps nothing */ } } };
const keep = () => store.set({ pack: pack(), res });
function bring(o) {
  const r = o?.res, ok = (x, f) => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([k, v]) => LAW.BY[k] && f(v))); if (o?.pack) fillPack(o.pack);
  if (!r?.facts || !(r.t > 0)) return; res = { by: r.by === 'you' ? 'you' : 'claude', t: r.t, n: r.n || 1, lang: r.lang, seen: ok(r.seen, v => v?.s in LAW.RANK), facts: LAW.cleanFacts(r.facts), hand: ok(r.hand, v => v in LAW.RANK), changed: Array.isArray(r.changed) ? r.changed.map(String) : [] };
  shown = ''; listed = null; draw(); drawFacts(); state();
}

/* ---------- wiring ---------- */
on('photo-b', 'click', () => $('photos').click()); on('photos', 'change', e => { const f = [...e.target.files]; e.target.value = ''; add(f); });
const files = e => [...(e.dataTransfer?.types || [])].includes('Files');
on('v-check', 'dragover', e => { if (files(e)) { e.preventDefault(); $('drop').classList.add('over'); } });
on('v-check', 'dragleave', e => { if (!$('v-check').contains(e.relatedTarget)) $('drop').classList.remove('over'); });
on('v-check', 'drop', e => { if (files(e)) { e.preventDefault(); $('drop').classList.remove('over'); add([...e.dataTransfer.files]); } });
document.addEventListener('paste', e => { if ($('site').hidden || $('v-check').hidden) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); add(f); } });
for (const id of [...Object.values(PICK), ...Object.values(SIZE), ...Object.keys(LAW.FLAG).map(k => 'k-' + k)]) on(id, 'input', () => { need(); if (!res) return keep(); if (id === 'k-kind' || id === 'k-imported') drawFacts(); later(); });
on('run', 'click', () => run()); on('hand', 'click', () => { trouble(''); byHand(); }); on('stop', 'click', stop); on('r-more', 'click', () => run(rest()));
on('r-copy', 'click', () => copyText(asText())); on('r-save', 'click', () => give(`label-check-${(res.facts.product || 'food').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'food'}.html`, asPage(), 'text/html'));
on('r-clear', 'click', () => { const was = res; res = null; clearTimeout(timer); $('result').hidden = true; keep(); state(); $('run').focus(); toast('The result was cleared.', () => { res = was; shown = ''; listed = null; draw(); drawFacts(); keep(); state(); }); });
$('regs').append(...Object.values(LAW.DOC).map(([t, v, url, use]) => h('li', null, h('a', { href: url, target: '_blank', rel: 'noopener' }, t), `, ${v}. `, h('span', { class: 's' }, use.charAt(0).toUpperCase() + use.slice(1) + '.'))));
if (reader) reader.changed = state;
need(); state(); GATE.whenOpen(() => { if (!res) bring(store.get()); });
})();
