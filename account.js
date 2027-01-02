/* Logging in, signing up and the account window. Firebase, a service of Google, keeps the accounts and the recipes:
   vendor/firebase.js is its code, firebase-config.js names the project, firestore.rules says who may read what.
   Nothing of the site is shown before somebody is logged in and has confirmed the e-mail address. app.js asks GATE and ACCOUNT, and knows nothing about Firebase. */
(() => {
'use strict';
const $ = id => document.getElementById(id), WHO = 'nutrition-label-maker-user', OLD = ['-claude-key', '-check', '-view', '-unsaved'].map(x => 'nutrition-label-maker' + x);
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* this view keeps nothing */ } };
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
let user = null, guest = null, open = false, mode = 'in', from = 'in', busy = false, leaving = false; const fns = [];
window.GATE = { get open() { return open; }, enter() {}, lock() {}, whenOpen(f) { fns.push(f); if (open) f(); } };

const SAY = {
  'invalid-credential': 'The e-mail or password is not right. If you signed up with Google, use the Google button.', 'email-already-in-use': 'There is already an account with this e-mail. Log in instead, or use the Google button.',
  'invalid-email': 'This e-mail address is not complete.', 'missing-email': 'Type your e-mail address first.', 'missing-password': 'Type a password.', 'weak-password': 'Use a password with at least 8 characters.', 'password-does-not-meet-requirements': 'Use a longer password, with letters and numbers.',
  'too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'network-request-failed': 'No connection. Check the internet and try again.', 'user-disabled': 'This account has been switched off. Write to the address below.',
  'popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this site and press the button again.', 'popup-closed-by-user': 'The Google window was closed before the login was finished.', 'cancelled-popup-request': '', 'user-cancelled': 'Google did not get your permission, so you are not logged in.',
  'user-mismatch': 'That is a different Google account. Choose the one of this account.', 'operation-not-allowed': 'This way of logging in is not switched on yet.', 'unauthorized-domain': 'Google login is not switched on for this address yet.', 'quota-exceeded': 'Too many e-mails were sent today. Try again tomorrow.',
  mail: 'Your account is made, but the mail could not be sent. Wait a minute and press “Send the mail again”.',
  'web-storage-unsupported': 'This browser blocks the storage that a login needs. Allow cookies for this site.', 'operation-not-supported-in-this-environment': 'Logging in does not work in this view. Open the site in Chrome, Edge or Safari.',
};
for (const [a, b] of [['wrong-password', 'invalid-credential'], ['user-not-found', 'invalid-credential'], ['invalid-login-credentials', 'invalid-credential']]) SAY[a] = SAY[b];
const say = e => { const c = String(e?.code || '').replace('auth/', ''); return c in SAY ? SAY[c] : 'That did not work. Try again in a moment.'; };

/* ---------- Firebase ---------- */
let fire = null;
const ready = new Promise((ok, no) => {
  try {
    if (!window.FIRE || !window.FIREBASE?.apiKey) throw { code: 'auth/operation-not-allowed' };
    const { test, ...config } = window.FIREBASE; fire = window.FIRE(config, local ? test : null); ok(fire);
  } catch (e) { no(e); }
});
window.ACCOUNT = {
  get id() { return user?.id; },
  pass: async () => { if (!user || !fire) throw { code: 'login' }; return fire.pass(); },                                       // shows our own server who is asking, see reader.js
  store() {
    const c = fire.store(user.id), told = p => p.catch(e => { throw { code: String(e?.code || '').replace('-', '_') }; });
    return { doc: k => { const d = c.doc(k); return { set: o => told(d.set(o)), delete: () => told(d.delete()) }; }, onSnapshot: (f, no) => c.onSnapshot(f, no) };
  },
};

/* ---------- the login screen ---------- */
const WORDS = {
  in: ['Log in', 'Log in', 'Log in to open your saved recipes.'], up: ['Sign up', 'Make my account', 'It is free. You can then open your recipes on any phone or computer.'],
  lost: ['New password', 'Send the link', 'Type your e-mail address. You get a link to choose a new password.'],
  mail: ['Check your e-mail', 'I have opened the link', ''],
};
function show(m, keep) {
  mode = m; const [title, button, text] = WORDS[m], mail = m === 'mail', form = m === 'in' || m === 'up';
  $('lg-h').textContent = title; $('lg-p').textContent = text; $('lg-go').textContent = button;
  $('lg-in').setAttribute('aria-pressed', String(m === 'in')); $('lg-up').setAttribute('aria-pressed', String(m === 'up')); $('lg-tabs').hidden = $('lg-google').hidden = $('lg-or').hidden = $('lg-w-f').hidden = !form; $('lg-h').classList.toggle('vh', !mail);
  $('lg-m-f').hidden = mail; $('lg-more').hidden = !mail; $('lg-web').hidden = !form || !inApp; $('lg-lost').hidden = m !== 'in'; $('lg-back').hidden = m !== 'lost'; $('lg-tip').hidden = m !== 'up'; $('lg-law').hidden = m !== 'up';
  $('lg-w').autocomplete = m === 'up' ? 'new-password' : 'current-password'; if (!keep) tell('');
}
function tell(t, good) { $('lg-e').textContent = t; $('lg-e').classList.toggle('good', !!good); for (const id of ['lg-m', 'lg-w']) $(id).removeAttribute('aria-invalid'); }
function hold(on, id) { const all = ['lg-go', 'lg-google', 'lg-in', 'lg-up', 'lg-again', 'lg-other']; busy = on; for (const b of all) $(b).disabled = on; $('lg').classList.toggle('busy', on); if (on && id) $(id).classList.add('works'); else for (const b of all) $(b).classList.remove('works'); }
/* the browsers inside other apps, which Google does not let anybody log in from */
const inApp = /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|LinkedInApp|Snapchat/i.test(navigator.userAgent);
async function go(f, id) {
  if (busy) return; tell(''); hold(true, id);
  try { await ready; await f(); } catch (e) { hold(false); tell(say(e)); return false; }
  return true;
}
$('lg-in').addEventListener('click', () => show('in')); $('lg-up').addEventListener('click', () => show('up'));
$('lg-lost').addEventListener('click', () => { show('lost'); $('lg-m').focus(); }); $('lg-back').addEventListener('click', () => show('in'));
$('lg-google').addEventListener('click', () => go(() => fire.google(), 'lg-google'));
$('lg').addEventListener('submit', async e => {
  e.preventDefault(); if (mode === 'mail') return look(true); const m = $('lg-m').value.trim(), w = $('lg-w').value, wrong = (id, t) => { tell(t); $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); };
  if (!m) return wrong('lg-m', SAY['missing-email']); if (!/^\S+@\S+\.\S+$/.test(m)) return wrong('lg-m', SAY['invalid-email']);
  if (mode === 'lost') { if (await go(() => fire.reset(m), 'lg-go')) { hold(false); show('in', true); tell(`If there is an account for ${m}, a link is on its way. Look in the spam folder too.`, true); } return; }
  if (!w) return wrong('lg-w', SAY['missing-password']); if (mode === 'up' && w.length < 8) return wrong('lg-w', SAY['weak-password']);
  await go(() => (mode === 'up' ? fire.signUp(m, w) : fire.signIn(m, w)), 'lg-go');
});
for (const [see, box] of [['lg-see', 'lg-w'], ['me-see', 'me-w']]) $(see).addEventListener('click', () => { const on = $(box).type === 'password'; $(box).type = on ? 'text' : 'password'; $(see).textContent = on ? 'Hide' : 'Show'; $(see).setAttribute('aria-pressed', String(on)); $(box).focus(); });
for (const id of ['lg-m', 'lg-w']) $(id).addEventListener('input', () => { $(id).removeAttribute('aria-invalid'); if (!$('lg-e').classList.contains('good')) $('lg-e').textContent = ''; });

/* ---------- the e-mail address has to be confirmed first ---------- */
let clock = 0, until = 0;
/* asks Firebase whether the link was opened, perhaps on another phone. On its own every few seconds, for half an hour */
async function look(asked) {
  if (!guest || (asked && busy)) return; clearTimeout(clock); const id = guest.id;
  if (asked) { tell(''); hold(true, 'lg-go'); }
  try { const u = await fire.again(); if (guest?.id !== id) return; if (u.checked) return arrive(u); if (asked) tell('The link has not been opened yet. Look for the mail in your inbox and in the spam folder.'); }
  catch (e) { if (asked && guest) tell(say(e)); }
  if (asked) hold(false); next();
}
function next() { clearTimeout(clock); if (guest && !document.hidden && Date.now() < until) clock = setTimeout(look, 4000); }
document.addEventListener('visibilitychange', () => { if (guest && !document.hidden) { until = Date.now() + 18e5; look(); } });
$('lg-again').addEventListener('click', async () => { if (await go(() => fire.verify(), 'lg-again')) { hold(false); tell('A new mail is on its way. Use the link in the newest one.', true); } });
$('lg-other').addEventListener('click', () => go(() => fire.signOut(), 'lg-other'));
function hail(u) {
  const first = !guest; guest = u; hold(false); wait(false); if (!first) return;
  from = mode; show('mail'); $('lg-p').replaceChildren('Open the link in the mail we sent to ', Object.assign(document.createElement('b'), { textContent: u.email }), '. Then this page opens by itself. The mail may be in your spam folder.');
  $('lg-h').focus({ preventScroll: true }); until = Date.now() + 18e5; next();
}

/* ---------- who is here ---------- */
function wait(on) { $('gate').classList.toggle('wait', on); }
function arrive(u) {
  if (u && open) { if (u.id !== user.id) location.reload(); else { user = u; draw(); } return; }
  if (!u) { if (open || leaving) { location.replace(location.pathname); return; } if (guest) { guest = null; clearTimeout(clock); put(WHO, null); show(from); } wait(false); hold(false); return; }
  const last = get(WHO); if (last && last !== u.id) OLD.forEach(k => put(k, null));      // somebody else used this browser before
  put(WHO, u.id); $('lg-w').value = ''; if (!u.checked) return hail(u);
  guest = null; clearTimeout(clock); user = u; open = true; hold(false); draw(); wait(false); fns.forEach(f => f());
}
if (get(WHO)) wait(true);
ready.then(f => f.onUser(arrive), e => { wait(false); tell(say(e)); });
setTimeout(() => { if (!open && $('gate').classList.contains('wait')) { wait(false); tell(SAY['network-request-failed']); } }, 12000);

/* ---------- the account window ---------- */
const byWord = () => user.ways.includes('password'), byGoogle = () => user.ways.includes('google.com');
function draw() {
  $('me-i').textContent = (user.name || user.email || '?').trim().charAt(0).toUpperCase(); $('me-mail').textContent = user.email;
  $('me-way').textContent = byGoogle() ? 'You log in with Google.' : 'You log in with this e-mail address and a password.';
  $('me-new').hidden = !byWord();
}
function part(del) { $('me-a').hidden = del; $('me-b').hidden = !del; note(''); $('me-w').value = ''; $('me-w-f').hidden = !byWord(); }
const note = (t, good) => { $('me-e').textContent = t; $('me-e').classList.toggle('good', !!good); };
async function work(id, f) { const b = $(id); b.disabled = true; note(''); try { await f(); } catch (e) { note(say(e)); } b.disabled = false; }
$('me').addEventListener('click', () => { part(false); $('me-out').textContent = 'Log out'; $('me-d').showModal(); });
$('me-x').addEventListener('click', () => $('me-d').close());
$('me-new').addEventListener('click', () => work('me-new', async () => { await fire.reset(user.email); note(`A link to choose a new password is on its way to ${user.email}.`, true); }));
let sure = false;
$('me-out').addEventListener('click', () => work('me-out', async () => {
  PAGE.hurry(); note('Saving your last changes…', true);
  if (!sure && !await PAGE.settled(6000)) { sure = true; $('me-out').textContent = 'Log out without saving'; return note('Some changes are not saved yet. Check the internet and wait a moment. If you log out now, they are lost.'); }
  leaving = true; PAGE.forget(); OLD.forEach(k => put(k, null)); put(WHO, null); await fire.signOut();
}));
$('me-d').addEventListener('close', () => { sure = false; });
$('me-del').addEventListener('click', () => {
  part(true); const [r, m] = PAGE.count(), n = (x, a) => `${x} ${a}${x === 1 ? '' : 's'}`;
  $('me-what').textContent = `This deletes your account${r || m ? ' with ' + [r && n(r, 'recipe'), m && n(m, 'raw material') + ' of your own'].filter(Boolean).join(' and ') : ''}. It cannot be undone.`; $('me-no').focus();
});
$('me-no').addEventListener('click', () => { part(false); $('me-del').focus(); }); $('me-keep').addEventListener('click', () => $('backup').click());
$('me-yes').addEventListener('click', () => work('me-yes', async () => {
  const w = $('me-w').value; if (byWord() && !w) { note('Type your password first.'); return $('me-w').focus(); }
  try { await fire.prove(byWord() ? w : null); } catch (e) { if (/invalid-credential|wrong-password/.test(e?.code)) return note('That is not the password of this account.'); throw e; }
  leaving = true; PAGE.forget();
  try { await fire.wipe(); await fire.erase(); } catch (e) { leaving = false; throw e; }
  OLD.forEach(k => put(k, null)); put(WHO, null); location.replace(location.pathname);
}));

/* a real label on the first screen, drawn by the site itself from its first sample */
document.querySelectorAll('.year').forEach(e => { e.textContent = new Date().getFullYear(); });
show('in');
})();
