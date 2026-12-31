/* Nutrition maths and label artwork.
   Everything here is a plain function of a recipe, so it can be tested without the page.

   recipe = { name, items:[{name, q, v, add, nf, nat, ...}], loss, final, form:'g'|'ml', dens, serve, house, packs }
   item.v = nutrients per 100 g of the ingredient; null means "the source has no value"
   carb is always carbohydrate WITHOUT fibre; fibre is separate. */
(() => {
'use strict';

const KEYS = ['prot', 'fat', 'sat', 'trans', 'mufa', 'pufa', 'chol', 'carb', 'fibre', 'sug', 'na', 'ca', 'fe', 'k', 'vitD', 'water', 'alc'];

const NAMES = {
  energy: 'Energy', prot: 'Protein', fat: 'Total fat', sat: 'Saturated fat', trans: 'Trans fat', mufa: 'Monounsaturated fat',
  pufa: 'Polyunsaturated fat', chol: 'Cholesterol', carb: 'Carbohydrate, without fibre', fibre: 'Dietary fibre', sug: 'Total sugars',
  add: 'Added sugars', na: 'Sodium', ca: 'Calcium', fe: 'Iron', k: 'Potassium', vitD: 'Vitamin D', water: 'Moisture', alc: 'Alcohol'
};
const UNITS = { chol: 'mg', na: 'mg', ca: 'mg', fe: 'mg', k: 'mg', vitD: 'µg' };

/* Reference values printed in each regulation */
const REF = {
  in: { kcal: 2000, fat: 67, sat: 22, trans: 2, add: 50, na: 2000 },
  eu: { kj: 8400, kcal: 2000, fat: 70, sat: 20, carb: 260, sug: 90, prot: 50, salt: 6 },
  us: { fat: 78, sat: 20, chol: 300, na: 2300, carbT: 275, fibre: 28, add: 50, vitD: 20, ca: 1300, fe: 18, k: 4700 },
  au: { kj: 8700, prot: 50, fat: 70, sat: 24, carb: 310, sug: 90, na: 2300, fibre: 30 },
  gulf: { kcal: 2000, prot: 50, fat: 70, sat: 20, chol: 300, carbT: 260, fibre: 28, add: 50, na: 2400 }
};

/* ---------- rounding ---------- */
const rd = (x, d = 0) => { const p = 10 ** d; return Math.round(+(x * p).toPrecision(12)) / p; };
const near = (x, step) => rd(Math.round(+(x / step).toPrecision(12)) * step, 4);
/* three significant figures, rounded once from the full value */
const s3 = (x, d) => (x >= 100 ? +(+x.toPrecision(12)).toPrecision(3) : rd(x, d));

/* 21 CFR 101.9(c): returns {n: number used for %DV, s: printed text} */
const US = {
  kcal: x => (x < 5 ? 0 : x <= 50 ? near(x, 5) : near(x, 10)),
  fat: x => { const n = x < 0.5 ? 0 : x < 5 ? near(x, 0.5) : rd(x); return { n, s: n + 'g' }; },
  chol: x => (x < 2 ? { n: 0, s: '0mg' } : x <= 5 ? { n: x, s: 'less than 5mg' } : { n: near(x, 5), s: near(x, 5) + 'mg' }),
  na: x => { const n = x < 5 ? 0 : x <= 140 ? near(x, 5) : near(x, 10); return { n, s: n + 'mg' }; },
  g: x => (x < 0.5 ? { n: 0, s: '0g' } : x < 1 ? { n: x, s: 'less than 1g' } : { n: rd(x), s: rd(x) + 'g' }),
  dv: (n, ref) => rd(100 * n / ref) + '%',
  vit: p => (p < 2 ? 0 : p <= 10 ? near(p, 2) : p <= 50 ? near(p, 5) : near(p, 10)) + '%'
};

/* EU Commission rounding guidance (Dec 2012); SFDA.FD 2233 Table 5 prints the same steps */
const EU = {
  g: x => (x >= 9.95 ? '' + rd(x) : x > 0.5 ? rd(x, 1).toFixed(1) : x > 0 ? '<0.5' : '0'),
  fa: x => (x >= 9.95 ? '' + rd(x) : x > 0.1 ? rd(x, 1).toFixed(1) : x > 0 ? '<0.1' : '0'),
  salt: x => (x >= 0.995 ? rd(x, 1).toFixed(1) : x > 0.0125 ? rd(x, 2).toFixed(2) : x > 0 ? '<0.01' : '0'),
  naMg: x => (x >= 995 ? '' + near(x, 100) : x > 5 ? '' + near(x, 10) : x > 0 ? '<5' : '0')
};

/* FSANZ 1.2.8: not more than three significant figures */
const AU = {
  kj: x => '' + s3(x, 0),
  g: x => { const n = s3(x, 1); return x > 0 && n === 0 ? 'less than 1 g' : (n >= 100 ? '' + n : n.toFixed(1)) + ' g'; },
  na: x => { const n = s3(x, 0); return x > 0 && n === 0 ? 'less than 5 mg' : n + ' mg'; }
};

/* FSSAI prints no rounding rule: one decimal for grams and %, whole kcal and mg */
const one = x => (rd(x, 1) === 0 ? '0' : rd(x, 1).toFixed(1));
const IN = { g: one, w: x => '' + rd(x), pct: x => one(x) + '%' };

/* ---------- energy ---------- */
const kcalOf = (reg, x) => reg === 'us' || reg === 'gulf'
  ? 4 * x.prot + 4 * (x.carb + x.fibre) + 9 * x.fat + 7 * x.alc            // general 4-4-9 on total carbohydrate
  : 4 * x.prot + 4 * x.carb + 9 * x.fat + 2 * x.fibre + 7 * x.alc;         // fibre counted at 2 kcal
const kjOf = x => 17 * x.prot + 17 * x.carb + 37 * x.fat + 8 * x.fibre + 29 * x.alc;

/* ---------- recipe -> nutrients ---------- */
const PARENT = { sat: 'fat', trans: 'fat', mufa: 'fat', pufa: 'fat', sug: 'carb', add: 'carb', fibre: 'carb' };
const FLOOR = { sat: 0.1, trans: 0.1, mufa: 0.5, pufa: 0.5, sug: 0.5, add: 0.5, fibre: 0.5 };

function calc(r, reg) {
  const all = [...KEYS, 'add'], total = {}, top = {}, gaps = {};
  all.forEach(k => { total[k] = 0; top[k] = null; });
  let input = 0, solids = 0, animal = false;
  for (const it of r.items) {
    const q = +it.q || 0; if (q <= 0) continue;
    input += q;
    const v = { ...it.v, add: it.add == null ? null : Math.min(it.add, it.v.sug ?? Infinity) };   // null: marked as added sugar, amount unknown
    solids += q * (100 - (v.water ?? 100)) / 100;
    if (v.fat > 0 && (v.chol == null || v.chol > 0)) animal = true;
    if (reg === 'in' && it.nat) v.trans = 0;                                // FSSAI: "other than naturally occurring trans fat"
    if ((reg === 'eu' || reg === 'gulf') && it.nf && it.nf !== 6.25 && v.prot != null) {
      const p = v.prot * 6.25 / it.nf;                                      // both define protein as nitrogen x 6.25
      if (v.carb != null) v.carb = Math.max(0, v.carb - (p - v.prot));      // carbohydrate by difference moves the other way
      v.prot = p;
    }
    for (const k of all) {
      if (v[k] == null) { (gaps[k] ??= []).push(it); continue; }
      const g = v[k] * q / 100; total[k] += g;
      if (g > 0 && (!top[k] || g > top[k].g)) top[k] = { it, g };
    }
  }
  const weight = r.final > 0 ? r.final : input * (1 - (r.loss || 0) / 100);
  const f = weight > 0 ? 100 / weight * (r.form === 'ml' ? r.dens || 1 : 1) : 0;
  total.water = Math.max(0, total.water - input + weight);                    // what is lost in cooking is water
  const mul = m => { const o = {}; all.forEach(k => { o[k] = total[k] * m; }); return finish(o, reg); };
  const per100 = mul(f), serve = mul(f * (r.serve || 0) / 100), batch = mul(1);
  /* a gap only matters if the missing part could show on the label */
  const missing = {};
  for (const k in gaps) {
    const list = gaps[k].filter(it => {
      const share = it.q * f / 100;
      if (PARENT[k]) return (it.v[PARENT[k]] ?? 100) * share >= FLOOR[k];
      if (k === 'chol') return (it.v.fat ?? 100) > 0.1;
      return k !== 'water' && k !== 'alc' && it.q / input >= 0.002;
    });
    if (list.length) missing[k] = list;
  }
  return { input, weight, solids, animal, batch, per100, serve, top, total, missing };
}
function finish(o, reg) {
  o.carbT = o.carb + o.fibre; o.salt = o.na * 2.5 / 1000;
  o.kcal = kcalOf(reg, o); o.kj = kjOf(o);
  return o;
}

/* ---------- drawing ---------- */
const FF = "'Helvetica Neue',Helvetica,Arial,sans-serif";
let ctx = null;
function mw(s, z, b = 400) {
  if (!ctx && typeof document !== 'undefined') ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return s.length * z * 0.54;
  ctx.font = `${b} ${z * 10}px ${FF}`; return ctx.measureText(s).width / 10;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n2 = x => +x.toFixed(2);

class Art {
  constructor(w) { this.w = w; this.o = []; }
  text(x, y, s, { z = 8, b = 400, a = 'start', ar = false, it = false } = {}) {
    if (s === '' || s == null) return;
    this.o.push(`<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(z)}"${b !== 400 ? ` font-weight="${b}"` : ''}${a !== 'start' ? ` text-anchor="${a}"` : ''}${ar ? ' direction="rtl"' : ''}${it ? ' font-style="italic"' : ''}>${s && s.svg ? s.svg : esc(s)}</text>`);
  }
  bar(x, y, w, h) { this.o.push(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"/>`); }
  end(h, label, border = 0.75) {
    const m = 4, W = this.w + 2 * m, H = h + 2 * m;                         // white margin so the box never touches a cut edge
    return {
      w: W, h: H,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n2(W)}pt" height="${n2(H)}pt" viewBox="${-m} ${-m} ${n2(W)} ${n2(H)}" font-family="${FF}" fill="#000" role="img" aria-label="${esc(label)}"><rect x="${-m}" y="${-m}" width="${n2(W)}" height="${n2(H)}" fill="#fff"/><rect x="${border / 2}" y="${border / 2}" width="${n2(this.w - border)}" height="${n2(h - border)}" fill="none" stroke="#000" stroke-width="${border}"/>${this.o.join('')}</svg>`
    };
  }
}
function wrap(s, z, max, b = 400) {
  const out = []; let line = '';
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (line && mw(t, z, b) > max) { out.push(line); line = w; } else line = t;
  }
  return line ? [...out, line] : out;
}
/* biggest size at which s fits in max */
const fit = (s, max, b, cap) => Math.min(cap, max / mw(s, 1, b));

/* Ruled table used by India, EU, Australia/NZ and the Gulf.
   rows: {n: name, l: indent level, b: bold, c: [cells], ar: Arabic name, r: rule above (default true)} */
function table({ title, titleAr, pre = [], corner = '', cornerAr = '', head, rows, foot = [], grid = false, heavy = false, min = 205 }) {
  const Z = 8, PX = 5, IND = 9, LH = 9.6, PAD = 3.2, HZ = 7.4, FZ = 6.8;      // 6.8 pt keeps small letters above the EU's 1.2 mm x-height
  const lines = s => String(s ?? '').split('\n');
  const wide = (list, z, b) => Math.max(0, ...list.flatMap(lines).map(s => mw(s, z, b)));
  const nameW = Math.max(wide([corner], HZ, 700), ...rows.map(r => mw(r.n, Z, r.b ? 700 : 400) + (r.l || 0) * IND)) + 2 * PX;
  const colW = head.map((h, i) => Math.max(wide([h], HZ, 700), wide(rows.map(r => r.c[i]), Z, 700)) + 2 * PX);
  const arW = titleAr ? Math.max(wide([cornerAr], HZ, 700), ...rows.map(r => mw(r.ar || '', Z, r.b ? 700 : 400) + (r.l || 0) * IND)) + 2 * PX : 0;
  let W = nameW + colW.reduce((a, b) => a + b, 0) + arW;
  const need = Math.max(min, ...pre.map(p => Array.isArray(p) ? mw(p[0], Z, 700) + mw(p[1], Z, 700) + 24 : mw(p, Z, 400) + 2 * PX));
  const extra = Math.max(0, need - W); W += extra;
  const nW = nameW + (arW ? extra / 2 : extra), aW = arW + (arW ? extra / 2 : 0);
  const a = new Art(W); let y = 0;

  if (titleAr) {
    const z = Math.min(fit(title, W * 0.56, 900, 24), fit(titleAr, W * 0.36, 900, 24));
    y += z * 0.98 + 2; a.text(PX, y, title, { z, b: 900 }); a.text(W - PX, y, titleAr, { z, b: 900, ar: true }); y += z * 0.34;
  } else {
    const z = fit(title, W - 2 * PX, 800, grid ? 10.5 : 12.5);
    y += z + 3; grid || heavy ? a.text(W / 2, y, title, { z, b: 800, a: 'middle' }) : a.text(PX, y, title, { z, b: 800 }); y += 4;
  }
  for (const p of pre) {
    y += Z + 1.6;
    if (Array.isArray(p)) { a.text(PX, y, p[0], { b: p[2] || 400 }); a.text(W - PX, y, p[1], { b: p[2] || 400, ar: titleAr ? true : false, a: titleAr ? 'start' : 'end' }); }
    else a.text(PX, y, p);
  }
  if (pre.length) y += 4;
  const top = y; a.bar(0, y, W, titleAr ? 5 : 0.75); y += titleAr ? 5 : 0.75;

  /* header */
  const hl = Math.max(...[corner, cornerAr, ...head].map(h => lines(h).length)), hh = hl * (HZ + 1.4) + 2 * PAD;
  const put = (x, s, o, yy, hgt, z, lead) => { const L = lines(s), y0 = yy + (hgt - L.length * lead) / 2 + z * 0.86 + (lead - z) / 2; L.forEach((t, i) => a.text(x, y0 + i * lead, t, /[\u0600-\u06ff]/.test(t) ? { ...o, ar: true, a: 'start' } : o)); };      // Arabic starts at its right edge
  put(PX, corner, { z: HZ, b: 700 }, y, hh, HZ, HZ + 1.4);
  const cx = []; let x = nW; colW.forEach(w => { cx.push(x); x += w; });
  head.forEach((h, i) => put(cx[i] + colW[i] - PX, h, { z: HZ, b: 700, a: 'end' }, y, hh, HZ, HZ + 1.4));
  if (aW) put(W - PX, cornerAr, { z: HZ, b: 700, ar: true }, y, hh, HZ, HZ + 1.4);
  y += hh; a.bar(0, y, W, titleAr ? 2 : 0.75); y += titleAr ? 2 : 0.75;

  rows.forEach((r, i) => {
    if (i && (grid || r.r !== false)) a.bar(0, y, W, 0.3);
    const h = Math.max(...r.c.map(c => lines(c).length)) * LH + 2 * PAD - (r.r === false && !grid ? 1.6 : 0);
    put(PX + (r.l || 0) * IND, r.n, { b: r.b ? 700 : 400 }, y, h, Z, LH);
    r.c.forEach((c, j) => put(cx[j] + colW[j] - PX, c, { b: r.b && !grid ? 700 : 400, a: 'end' }, y, h, Z, LH));
    if (aW) put(W - PX - (r.l || 0) * IND, r.ar, { b: r.b ? 700 : 400, ar: true }, y, h, Z, LH);
    y += h;
  });
  if (grid) cx.forEach(q => a.bar(q - 0.15, top, 0.3, y - top));
  if (foot.length) {
    a.bar(0, y, W, titleAr ? 5 : 0.75); y += titleAr ? 7 : 2.5;
    for (const f of foot) for (const l of wrap(f.s, FZ, W - 2 * PX)) { y += FZ * 1.24; a.text(f.ar ? W - PX : PX, y, l, { z: FZ, ar: !!f.ar }); }
    y += 4.5;
  }
  const plain = [title, ...pre.map(p => Array.isArray(p) ? p[0] : p), [corner || '', ...head.map(h => h.replace(/\n/g, ' '))].join('\t'),
    ...rows.map(r => ['  '.repeat(r.l || 0) + r.n, ...r.c.map(c => String(c ?? '').replace(/\n/g, ' '))].join('\t')), ...foot.filter(f => !f.ar).map(f => f.s)];
  return { ...a.end(y, plain.join('; ').replace(/\t/g, ' ')), text: plain.join('\n') };
}

/* ---------- the five labels ---------- */
const num = x => +(+x).toFixed(2);
const DASH = '–', count = r => (r.packs > 0 ? '' + num(r.packs) : DASH);        // nothing entered yet: a dash, never a made-up 0
const size = (r, sp = ' ') => (r.serve > 0 ? `${num(r.serve)}${sp}${r.form}` : DASH);
const per = (r, t) => (r.serve > 0 ? `${t}\n(${size(r)})` : t);
const serving = (r, sp) => (r.house && r.serve > 0 ? `${size(r, sp)} (${r.house})` : size(r, sp));
const N625 = (r, where) => (r.items.some(i => i.q > 0 && i.nf && i.nf !== 6.25) ? [`Protein is restated as nitrogen × 6.25, the definition in ${where}, so it can differ from the ingredient table.`] : []);
const pct = (x, ref) => rd(100 * x / ref) + '%';

const DRAW = {
  in(r, c, o) {
    const p = c.per100, s = c.serve, on = r.serve > 0, R = REF.in, fatty = p.fat > 0.5, rows = [];
    const add = (n, k, f, l = 0, b = false) => rows.push({ n, l, b, c: [f(p[k]), ...(o.serve ? [on ? f(s[k]) : DASH] : []), on && R[k] ? IN.pct(100 * s[k] / R[k]) : DASH] });
    add('Energy (kcal)', 'kcal', IN.w, 0, true);
    add('Protein (g)', 'prot', IN.g, 0, true);
    add('Carbohydrate (g)', 'carb', IN.g, 0, true);
    add('Total sugars (g)', 'sug', IN.g, 1);
    add('Added sugars (g)', 'add', IN.g, 1);
    if (o.fibre) add('Dietary fibre (g)', 'fibre', IN.g, 1);
    add('Total fat (g)', 'fat', IN.g, 0, true);
    if (fatty) { add('Saturated fat (g)', 'sat', IN.g, 1); add('Trans fat (g)', 'trans', IN.g, 1); }
    if (o.fats) { add('Monounsaturated fat (g)', 'mufa', IN.g, 1); add('Polyunsaturated fat (g)', 'pufa', IN.g, 1); }
    if (fatty && c.animal) add('Cholesterol (mg)', 'chol', IN.w, 0, true);
    add('Sodium (mg)', 'na', IN.w, 0, true);
    const L = table({
      title: 'NUTRITIONAL INFORMATION', grid: true, corner: 'Nutrients (approx.)',
      pre: [`Serving size: ${serving(r)}`, `Number of servings per pack: ${count(r)}`],
      head: [`Per 100 ${r.form}`, ...(o.serve ? [per(r, 'Per serve')] : []), '% RDA*\nper serve'], rows,
      foot: [{ s: '* % contribution to Recommended Dietary Allowance per serve, based on 2000 kcal energy, 67 g total fat, 22 g saturated fat, 2 g trans fat, 50 g added sugar and 2000 mg sodium (5 g salt) for an average adult per day.' }]
    });
    L.notes = [];
    if (!fatty) L.notes.push('Saturated and trans fat are left out: total fat is not above 0.5%, so regulation 5(3)(b) does not ask for them.');
    else if (!c.animal) L.notes.push('Cholesterol is left out: the recipe has no fat of animal origin, so regulation 5(3)(b) does not ask for it.');
    L.notes.push('FSSAI letter height: at least 1 mm on a front panel up to 200 cm², 2 mm up to 500 cm², 3 mm up to 2,500 cm² and 6 mm above that.');
    if (fatty) L.notes.push('Trans fat excludes the natural trans fat of milk, ghee and meat, as the regulation says.');
    return L;
  },

  eu(r, c, o) {
    const p = c.per100, s = c.serve, on = r.serve > 0, R = REF.eu, rows = [];
    const add = (n, k, f, l = 0, u = ' g') => rows.push({ n, l, b: !l, r: !l, c: [f(p[k]) + u, ...(o.serve ? [on ? f(s[k]) + u : DASH] : []), ...(o.ref ? [!R[k] ? '' : on ? pct(s[k], R[k]) : DASH] : [])] });
    const en = x => `${rd(x.kj)} kJ\n${rd(x.kcal)} kcal`;
    rows.push({ n: 'Energy', b: true, c: [en(p), ...(o.serve ? [on ? en(s) : DASH] : []), ...(o.ref ? [on ? pct(s.kj, R.kj) : DASH] : [])] });
    add('Fat', 'fat', EU.g); add('of which saturates', 'sat', EU.fa, 1);
    if (o.fats) { add('mono-unsaturates', 'mufa', EU.fa, 2); add('polyunsaturates', 'pufa', EU.fa, 2); }
    add('Carbohydrate', 'carb', EU.g); add('of which sugars', 'sug', EU.g, 1);
    if (o.fibre) add('Fibre', 'fibre', EU.g);
    add('Protein', 'prot', EU.g); add('Salt', 'salt', EU.salt);
    const L = table({
      title: 'Nutrition declaration', corner: 'Average values', pre: [],
      head: [`per 100 ${r.form}`, ...(o.serve ? [per(r, 'per portion')] : []), ...(o.ref ? ['% RI* per\nportion'] : [])], rows,
      foot: [...(o.ref ? [{ s: '* Reference intake of an average adult (8 400 kJ / 2 000 kcal).' }] : []),
        ...(o.serve || o.ref ? [{ s: `Portion: ${serving(r)}. This pack contains ${count(r)} portion${+r.packs === 1 ? '' : 's'}.` }] : [])]
    });
    L.notes = N625(r, 'Regulation 1169/2011');
    return L;
  },

  us(r, c, o) {
    const s = c.serve, on = r.serve > 0, R = REF.us, W = 192, P = 5, I = W - 2 * P, a = new Art(W), txt = []; let y = 0;
    const tz = fit('Nutrition Facts', I, 900, 40);
    y += tz * 0.86 + 1; a.text(P, y, 'Nutrition Facts', { z: tz, b: 900 }); y += tz * 0.2;
    a.bar(P, y, I, 0.3); y += 11;
    const packs = `${count(r)} serving${+r.packs === 1 ? '' : 's'} per container`;
    a.text(P, y, packs, { z: 10 }); y += 12;
    const sv = r.house && on ? `${r.house} (${size(r, r.form === 'ml' ? ' ' : '')})`.replace(' ml', 'mL') : size(r, '').replace('ml', 'mL');
    const sz = Math.max(8, fit(sv, I - mw('Serving size', 10, 800) - 8, 800, 10));
    a.text(P, y, 'Serving size', { z: 10, b: 800 }); a.text(W - P, y, sv, { z: sz, b: 800, a: 'end' }); y += 4;
    a.bar(P, y, I, 7); y += 16;
    a.text(P, y, 'Amount per serving', { z: 8, b: 800 }); y += 18;
    const kc = on ? US.kcal(s.kcal) : DASH;
    a.text(P, y, 'Calories', { z: 18, b: 900 }); a.text(W - P, y, '' + kc, { z: 25, b: 900, a: 'end' }); y += 4.5;
    a.bar(P, y, I, 3.5); y += 11;
    a.text(W - P, y, '% Daily Value*', { z: 7, b: 800, a: 'end' }); y += 3;
    txt.push('Nutrition Facts', packs, `Serving size\t${sv}`, `Calories\t${kc}`);
    const row = (name, val, dv, l = 0, b = false, it = false) => {
      if (!on) { val = val && DASH; dv = dv && DASH; }
      const x = P + (l === 2 ? 20 : l * 9);
      a.bar(l === 2 ? x : P, y, l === 2 ? W - P - x : I, 0.3); y += 9.4;
      const label = b ? { svg: `<tspan font-weight="900">${esc(name)}</tspan> ${esc(val)}` } : it ? { svg: `<tspan font-style="italic">Trans</tspan> Fat ${esc(val)}` } : `${name} ${val}`.trim();
      a.text(x, y, label); if (dv) a.text(W - P, y, dv, { b: 900, a: 'end' }); y += 3.1;
      txt.push(`${'  '.repeat(l)}${name} ${val}\t${dv || ''}`);
    };
    const F = US.fat, G = US.g, f = F(s.fat), sa = F(s.sat), ch = US.chol(s.chol), na = US.na(s.na), cb = G(s.carbT), fi = G(s.fibre), ad = G(s.add);
    row('Total Fat', f.s, US.dv(f.n, R.fat), 0, true);
    row('Saturated Fat', sa.s, US.dv(sa.n, R.sat), 1);
    row('Trans Fat', F(s.trans).s, '', 1, false, true);
    if (o.fats) { row('Polyunsaturated Fat', F(s.pufa).s, '', 1); row('Monounsaturated Fat', F(s.mufa).s, '', 1); }
    row('Cholesterol', ch.s, US.dv(ch.n, R.chol), 0, true);
    row('Sodium', na.s, US.dv(na.n, R.na), 0, true);
    row('Total Carbohydrate', cb.s, US.dv(cb.n, R.carbT), 0, true);
    row('Dietary Fiber', fi.s, US.dv(fi.n, R.fibre), 1);
    row('Total Sugars', G(s.sug).s, '', 1);
    row(`Includes ${on ? ad.s : DASH} Added Sugars`, '', US.dv(ad.n, R.add), 2);
    row('Protein', G(s.prot).s, '', 0, true);
    a.bar(P, y, I, 7); y += 7;
    const vit = (name, v, u, d, k, first) => {
      if (!first) a.bar(P, y, I, 0.3);
      y += 9.6; const t = on ? `${name} ${d < 0 ? near(v, 10) : rd(v, d)}${u}` : `${name} ${DASH}`, q = on ? US.vit(100 * v / R[k]) : DASH;
      a.text(P, y, t); a.text(W - P, y, q, { a: 'end' }); y += 3.1; txt.push(`${t}\t${q}`);
    };
    vit('Vitamin D', s.vitD, 'mcg', 1, 'vitD', true); vit('Calcium', s.ca, 'mg', -1, 'ca'); vit('Iron', s.fe, 'mg', 1, 'fe'); vit('Potassium', s.k, 'mg', -1, 'k');
    a.bar(P, y, I, 3.5); y += 4;
    const note = 'The % Daily Value (DV) tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.';
    wrap(note, 6.4, I - 6).forEach((l, i) => { y += 7.6; if (!i) a.text(P, y, '*', { z: 6.4 }); a.text(P + 5, y, l, { z: 6.4 }); });
    y += 5; txt.push('* ' + note);
    return { ...a.end(y, txt.join('; ').replace(/\t/g, ' ')), text: txt.join('\n'), notes: ['Meat and poultry products are labelled under USDA FSIS rules, not this FDA format. Check those before printing.'] };
  },

  au(r, c, o) {
    const p = c.per100, s = c.serve, on = r.serve > 0, R = REF.au, rows = [];
    const add = (n, k, f, l = 0) => rows.push({ n, l, b: false, r: !l, c: [on ? f(s[k]) : DASH, ...(o.ref ? [on ? pct(s[k], R[k]) : DASH] : []), f(p[k])] });
    add('Energy', 'kj', x => AU.kj(x) + ' kJ'); add('Protein', 'prot', AU.g);
    add('Fat, total', 'fat', AU.g); add('– saturated', 'sat', AU.g, 1);
    add('Carbohydrate', 'carb', AU.g); add('– sugars', 'sug', AU.g, 1);
    if (o.fibre) add('Dietary fibre', 'fibre', AU.g);
    add('Sodium', 'na', AU.na);
    const u = r.form === 'ml' ? 'mL' : 'g';
    const L = table({
      title: 'NUTRITION INFORMATION', heavy: true, corner: '',
      pre: [`Servings per package: ${count(r)}`, `Serving size: ${serving(r).replace(' ml', ' mL')}`],
      head: ['Quantity\nper serving', ...(o.ref ? ['% Daily intake*\n(per serving)'] : []), `Quantity\nper 100 ${u}`], rows,
      foot: o.ref ? [{ s: '* Percentage daily intakes are based on an average adult diet of 8700 kJ.' }] : []
    });
    L.notes = o.fibre ? [] : ['Dietary fibre is needed only when the pack makes a claim about it. Tick it above if yours does.'];
    return L;
  },

  gulf(r, c, o) {
    const p = c.per100, s = c.serve, on = r.serve > 0, R = REF.gulf, rows = [], ml = r.form === 'ml';
    const add = (n, ar, k, f, u, l = 0, b = false) => rows.push({ n, ar, l, b, c: [...(o.per100 ? [f(p[k]) + u] : []), on ? f(s[k]) + u : DASH, !R[k] ? '' : on ? pct(s[k], R[k]) : DASH] });
    const kcal = x => '' + rd(x), mg = x => '' + rd(x);
    add('Energy', 'الطاقة', 'kcal', kcal, ' kcal', 0, true);
    add('Total Fat', 'إجمالي الدهون', 'fat', EU.g, ' g', 0, true);
    add('Saturated Fat', 'الدهون المشبعة', 'sat', EU.fa, ' g', 1);
    add('Trans Fat', 'الدهون المتحولة', 'trans', EU.fa, ' g', 1);
    if (o.fats) { add('Monounsaturated Fat', 'الدهون الأحادية غير المشبعة', 'mufa', EU.fa, ' g', 1); add('Polyunsaturated Fat', 'الدهون المتعددة غير المشبعة', 'pufa', EU.fa, ' g', 1); }
    add('Cholesterol', 'الكوليسترول', 'chol', mg, ' mg', 0, true);
    add('Sodium', 'الصوديوم', 'na', EU.naMg, ' mg', 0, true);
    add('Total Carbohydrate', 'إجمالي الكربوهيدرات', 'carbT', EU.g, ' g', 0, true);
    add('Dietary Fibre', 'الألياف الغذائية', 'fibre', EU.g, ' g', 1);
    add('Total Sugars', 'إجمالي السكريات', 'sug', EU.g, ' g', 1);
    add('Includes Added Sugars', 'يشمل السكر المضاف', 'add', EU.g, ' g', 2);
    add('Protein', 'البروتين', 'prot', EU.g, ' g', 0, true);
    const L = table({
      title: 'Nutrition Facts', titleAr: 'الحقائق التغذوية', min: 262,
      pre: [[`Servings per container: ${count(r)}`, `عدد الحصص في العبوة: ${count(r)}`],
        [`Serving size: ${serving(r)}`, `حجم الحصة: ${on ? `${num(r.serve)} ${ml ? 'مل' : 'جم'}` : DASH}`, 700]],
      corner: 'Amount', cornerAr: 'الكمية',
      head: [...(o.per100 ? [`Per 100 ${r.form}\n${ml ? 'لكل 100 مل' : 'لكل 100 جم'}`] : []), 'Per serving\nلكل حصة', '% Daily Value*\n% الاحتياج اليومي*'], rows,
      foot: [{ s: '* Percent daily values are based on a 2,000 calorie diet.' }, { s: '* نسبة الاحتياج اليومي مبنية على نظام غذائي يحتوي على 2000 سعرة حرارية.', ar: true }]
    });
    L.notes = ['Follows SFDA.FD 2233/2018. A newer edition, GSO 2233:2025, exists and its text was not available to check. Confirm which one your importer needs.',
      'Have an Arabic-speaking regulatory reviewer read the Arabic text before printing.',
      'Sodium % uses 2,400 mg, the sodium in the 6 g of salt that the standard lists.', ...N625(r, 'the standard')];
    return L;
  }
};

/* nutrients each label prints or uses for energy: these are the ones whose gaps matter */
const SHOWN = {
  in: o => ['prot', 'carb', 'fibre', 'sug', 'add', 'fat', 'sat', 'trans', 'chol', 'na', ...(o.fats ? ['mufa', 'pufa'] : [])],
  eu: o => ['prot', 'carb', 'fibre', 'sug', 'fat', 'sat', 'na', ...(o.fats ? ['mufa', 'pufa'] : [])],
  us: o => ['prot', 'carb', 'fibre', 'sug', 'add', 'fat', 'sat', 'trans', 'chol', 'na', 'vitD', 'ca', 'fe', 'k', ...(o.fats ? ['mufa', 'pufa'] : [])],
  au: () => ['prot', 'carb', 'fibre', 'sug', 'fat', 'sat', 'na'],
  gulf: o => ['prot', 'carb', 'fibre', 'sug', 'add', 'fat', 'sat', 'trans', 'chol', 'na', ...(o.fats ? ['mufa', 'pufa'] : [])]
};

function label(r, reg, opts = {}) {
  const c = calc(r, reg), art = DRAW[reg](r, c, opts);
  const gaps = SHOWN[reg](opts).filter(k => c.missing[k]).map(k => ({ k, items: c.missing[k] }));
  return { ...art, calc: c, gaps };
}

globalThis.NFT = { KEYS, NAMES, UNITS, REF, calc, label, rd, esc, round: { US, EU, AU, IN } };
})();
