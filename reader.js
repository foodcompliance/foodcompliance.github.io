/* Reading label photos on the website. The question and the photos go to our own server, which asks the AI model with a key that never
   leaves the server: server/label-check.py. Who is asking is shown by a note from the login. Never write a key into this file. */
(() => {
'use strict';
if (PAGE.hosted) return;                                                                                       // on claude.ai the page asks Claude directly
const test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && window.READER_AT, HOME = (test || 'https://65-2-75-152.sslip.io') + '/label-check/';
const SAY = {
  login: 'Your login has run out. Reload the page, log in and try again.', you: 'You have used your checks for today. New ones are free from 5:30 in the morning, Indian time. Until then you can go through the checklist by hand.',
  site: 'All free checks of this website are used up for today. New ones are free from 5:30 in the morning, Indian time. Until then you can go through the checklist by hand.',
  check: 'These photos have been asked about too often. Start a new check.', busy: 'The free AI that reads the photos is full at the moment. This did not use up one of your checks. Try again in a few minutes.',
  down: 'The AI that reads the photos cannot be reached at the moment. Try again in a few minutes, or go through the checklist by hand.', offline: 'The server that reads the photos could not be reached. Check the internet connection and try again.'
};
let left = null, check = '', busy = false;
const no = (code, text) => ({ code, say: SAY[code], text });
const pass = async () => { try { return 'Bearer ' + await window.ACCOUNT.pass(); } catch (e) { throw no(/network/.test(e?.code) ? 'offline' : 'login'); } };
const data = blob => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => bad({ code: 'image_rejected' }); r.readAsDataURL(blob); });
function news(l) { if (l && l.you >= 0 && l.site >= 0) { left = l; READER.changed(); } }
/* how many checks are left today. Without an answer nothing is said about it, and a check can still be tried */
async function look() {
  if (busy || !window.ACCOUNT?.id) return; try { const r = await fetch(HOME + 'left', { headers: { authorization: await pass() }, cache: 'no-store' }); if (r.ok) news(await r.json()); } catch { /* the next check will tell */ }
}
/* Same form as the "sample" of claude.ai: the whole text so far goes to onText, and an error is thrown as { code, say, text }. */
async function sample(prompt, { images = [], signal, onText, onFull } = {}) {
  let text = '', end = '', lock = null; busy = true;
  try {
    check ||= crypto.randomUUID(); const body = JSON.stringify({ check, prompt, images: await Promise.all(images.map(data)) }), authorization = await pass();
    lock = await navigator.wakeLock?.request('screen').catch(() => null);                                          // a phone that goes dark would break off the check
    const r = await fetch(HOME + 'ask', { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body, signal });
    if (!r.ok) { const code = (await r.json().catch(() => ({}))).error; throw code === 'large' ? { code: 'prompt_too_large' } : no(code in SAY ? code : 'down'); }
    const from = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) {
      const { value, done } = await from.read(); if (done) break; const lines = (rest + value).split('\n'); rest = lines.pop();
      for (const l of lines) if (l.startsWith('data: ')) { const d = JSON.parse(l.slice(6)); if (d.t) { text += d.t; onText?.({ text }); } if (d.full) onFull?.(); if (d.end) end = d.end; if (d.left) news(d.left); if (d.error) throw no(d.error in SAY ? d.error : 'down'); }
    }
    if (end === 'refused') throw { code: 'refused' }; if (!end || end === 'cut') throw { code: 'dropped', say: 'The answer broke off before it was complete. Try again.' };
    return { text, truncated: end === 'length' };
  } catch (e) {
    throw signal?.aborted ? { code: 'cancelled' } : e?.code && typeof e.code === 'string' ? { ...e, text } : { ...no('offline'), text };
  } finally { busy = false; lock?.release().catch(() => {}); }
}

/* limits: 16 pictures show four phone photos sharply enough in one question, more the server does not take. start: a new check begins, and all its questions count as one.
   changed: called when the number of checks left is known */
window.READER = { sample, limits: { images: { maxCount: 16 } }, start() { check = crypto.randomUUID(); }, look, changed() {}, get left() { return left; } };
try { for (const s of [localStorage, sessionStorage]) s.removeItem('nutrition-label-maker-claude-key'); } catch { /* nothing is kept here */ }      // until January 2027 visitors entered a key of their own
GATE.whenOpen(look); document.addEventListener('visibilitychange', () => { if (!document.hidden && left) look(); });
})();
