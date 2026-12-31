/* The password screen. It is a light gate: it keeps casual visitors out, but someone who can open the page and
   read its code could get past it. Only a salted fingerprint of the password is kept here, never the word itself. */
(() => {
'use strict';
const SALT = 'U2uvdlkq_m5D', ROUNDS = 12000, PRINT = '7e3679a7ec2fdcb408b1ee54835285b8b99b3a721daebd07188b60fc8f2ccac5', KEY = 'nutrition-label-maker-open';
const $ = id => document.getElementById(id);

/* SHA-256 in plain JavaScript, so it also works when the page is opened from a folder */
const K = [], H0 = [];
for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { const f = x => (x - Math.floor(x)) * 4294967296 | 0; if (H0.length < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); } }
function sha(bytes) {
  const n = bytes.length, m = new Uint8Array(((n + 72) >> 6) << 6), v = new DataView(m.buffer), w = new Int32Array(64), s = H0.slice(), r = (x, k) => (x >>> k) | (x << (32 - k));
  m.set(bytes); m[n] = 128; v.setUint32(m.length - 4, n * 8);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) w[i] = (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10)) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 16];
    let [a, b, c, d, e, f, g, h] = s;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { s[i] = (s[i] + x) | 0; });
  }
  const out = new Uint8Array(32), q = new DataView(out.buffer); s.forEach((x, i) => q.setInt32(i * 4, x)); return out;
}
function print(word) {
  const t = new TextEncoder(), salt = t.encode(SALT); let b = sha(t.encode(SALT + word));
  for (let i = 0; i < ROUNDS; i++) { const m = new Uint8Array(32 + salt.length); m.set(b); m.set(salt, 32); b = sha(m); }
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
}

let open = false; const fns = [];
const keep = on => { try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch { /* this view keeps nothing: ask again next time */ } };
/* the page itself decides when it is ready to be shown, see app.js */
function enter() { if (open) return; open = true; keep(true); $('pw').value = ''; $('gate').classList.add('pass'); fns.forEach(f => f()); }
function lock() { open = false; keep(false); $('gate').classList.remove('pass'); $('gate').hidden = false; $('site').hidden = true; $('pw-e').textContent = ''; $('pw').focus(); }
function tryIt() {
  const w = $('pw').value.trim(); if (!w) { $('pw-e').textContent = 'Type the password first.'; return $('pw').focus(); }
  if (print(w) === PRINT) { $('pw-e').textContent = ''; return enter(); }
  $('pw-e').textContent = 'That is not the password. Check capital letters and try again.'; $('pw').setAttribute('aria-invalid', 'true'); $('pw').select();
}
$('pw-go').addEventListener('click', tryIt);
$('pw').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); tryIt(); } else if (e.getModifierState?.('CapsLock')) $('pw-e').textContent = 'Caps Lock is on.'; });
$('pw').addEventListener('input', e => { $('pw').removeAttribute('aria-invalid'); if ($('pw-e').textContent !== 'Caps Lock is on.') $('pw-e').textContent = ''; });
$('pw').addEventListener('keyup', e => { if (!e.getModifierState?.('CapsLock') && $('pw-e').textContent === 'Caps Lock is on.') $('pw-e').textContent = ''; });
$('pw-see').addEventListener('click', () => { const on = $('pw').type === 'password'; $('pw').type = on ? 'text' : 'password'; $('pw-see').textContent = on ? 'Hide' : 'Show'; $('pw-see').setAttribute('aria-pressed', String(on)); $('pw').focus(); });

document.querySelectorAll('.year').forEach(e => { e.textContent = new Date().getFullYear(); });
window.GATE = { enter, lock, get open() { return open; }, whenOpen(f) { fns.push(f); if (open) f(); } };
let kept = false; try { kept = sessionStorage.getItem(KEY) === '1'; } catch { /* no storage in this view */ }
if (kept) enter(); else $('pw').focus();
})();
