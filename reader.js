/* Reading label photos with Claude on an ordinary website. It uses the visitor's own Claude API key, which stays in their browser and is
   sent only to api.anthropic.com. Never write a key into this file or anywhere else in the code.
   vendor/claude-sdk.js is Anthropic's own package. It is loaded the first time it is needed. */
(() => {
'use strict';
if (PAGE.hosted) return;                                                                                       // on claude.ai the page asks Claude directly
const $ = id => document.getElementById(id), { h, toast } = PAGE, NAME = 'nutrition-label-maker-claude-key';
const MODEL = 'claude-opus-5-6', PRICE = { input_tokens: 4, output_tokens: 20, cache_creation_input_tokens: 5, cache_read_input_tokens: 0.2 };   // US dollars per million tokens, December 2026
const CONSOLE = 'https://platform.claude.com/', a = (path, t) => h('a', { href: CONSOLE + path, target: '_blank', rel: 'noopener' }, t);

/* ---------- the key ---------- */
let key = '', kept = false, open = false, busy = false;
const at = (where, f) => { try { return f(window[where]); } catch { return null; } };                             // a browser can have its storage turned off
function find() { const l = at('localStorage', s => s.getItem(NAME)), t = at('sessionStorage', s => s.getItem(NAME)); key = l || t || ''; kept = !!l; }
function put(k, stay) {
  at('localStorage', s => (k && stay ? s.setItem(NAME, k) : s.removeItem(NAME))); at('sessionStorage', s => (k && !stay ? s.setItem(NAME, k) : s.removeItem(NAME)));
  key = k; kept = !!k && at('localStorage', s => s.getItem(NAME)) === k; open = false;
}
const wrong = k => !k ? 'Paste your API key first.' : /^sk-ant-admin/.test(k) ? 'This is an admin key, which cannot read photos. Make a normal API key.'
  : /^sk-ant-(oat|ort|sid)/.test(k) ? 'This is a sign-in code, not an API key. Make an API key in the Claude Console.' : !/^sk-ant-[\w-]{20,}$/.test(k) ? 'This is not a complete Claude API key. A key starts with sk-ant- and is much longer.' : '';
function fail(...t) { $('key-e').replaceChildren(...t.flat()); $('key').toggleAttribute('aria-invalid', false); if (t[0]) { $('key').setAttribute('aria-invalid', 'true'); $('key').focus(); } }
function draw() {
  $('key-s').hidden = !!key && !open; $('key-now').hidden = !$('key-s').hidden; $('key-no').hidden = !key; $('key-no').disabled = $('key-go').disabled = $('key').disabled = busy;
  $('key-go').textContent = busy ? 'Testing the key' : 'Save the key'; $('key-t').textContent = key ? `Key ending in ${key.slice(-4)}, ${kept ? 'remembered in this browser' : 'kept until you close this tab'}.` : '';
  READER.changed();
}
/* A free request shows whether Anthropic accepts the key. It does not show whether there is credit. */
async function save() {
  if (busy) return; const k = $('key').value.replace(/[\s"'`]+/g, ''), no = wrong(k); if (no) return fail(no);
  fail(''); busy = true; draw(); let e = null;
  try { const S = await load(); await new S.Models(client(S, k, { timeout: 20000, maxRetries: 1 })).retrieve(MODEL); } catch (x) { e = why(x); }
  busy = false; if (e) { draw(); return fail(e.say); }
  put(k, $('key-keep').checked); $('key').value = ''; draw(); toast('The key works and is saved.'); $('run').focus();
}
function ask(...t) { open = true; $('key-keep').checked = kept; draw(); fail(...t); $('key').focus(); $('key-s').scrollIntoView({ block: 'nearest' }); }

/* ---------- Anthropic's package ---------- */
let sdk = null;
const load = () => (sdk ||= new Promise((ok, no) => {
  const s = h('script', { src: 'vendor/claude-sdk.js?v=de7206d8', 'data-later': true, onload: () => ok(window.ClaudeSDK), onerror: () => { sdk = null; s.remove(); no({ code: 'part', say: 'A part of this page did not load. Check the internet connection and try again.' }); } });
  document.head.append(s);
}));
/* the package warns against use in a web page, because a key in the page's code can be copied by every visitor. Here it is the visitor's own key */
const client = (S, apiKey, more) => new S.BaseAnthropic({ apiKey, dangerouslyAllowBrowser: true, logLevel: 'off', ...more });

/* What went wrong, as { code, say }. The kind of an error is stable and its wording is not, so the kind decides. Only for a refused
   request (400) there is no kind: known sentences are explained, any other is shown as it came. */
function why(e) {
  const S = window.ClaudeSDK; if (e?.code || !S) return e?.code ? e : { code: 'part', say: 'The check did not finish. Try again.' };
  if (e instanceof S.APIUserAbortError) return { code: 'cancelled' };
  if (e instanceof S.APIConnectionError) return { code: 'offline', say: 'Claude could not be reached. Check the internet connection. A company firewall or an ad blocker can also be the reason.' };
  if (!(e instanceof S.APIError)) return { code: 'dropped', say: 'The connection to Claude broke off before the answer was complete. Try again.' };
  const is = (n, ...t) => e.status === n || t.includes(e.type), words = String(e.apiMessage || 'No reason given.').slice(0, 400);
  if (['enforced_spend_limit_reached', 'contract_spend_limit_reached'].includes(e.errorCode)) return { code: 'limit', say: ['This Anthropic account has reached its monthly limit. See ', a('spending/spend-limits', 'spend limits in the Claude Console'), '.'] };
  if (['image_dimensions_too_large', 'media_processing_failed'].includes(e.errorCode)) return { code: 'image_rejected' };
  if (is(401, 'authentication_error')) return { code: 'key', say: words.startsWith('CORS requests are not allowed') ? 'This Anthropic account does not allow web pages to use its keys, because of its data settings. Use a key from another account.' : 'Anthropic did not accept this key. It may be incomplete, expired, turned off or deleted.' };
  if (is(402, 'billing_error')) return { code: 'pay', say: ['There is a problem with the credit or the payment details of this Anthropic account. See ', a('spending/billing', 'billing in the Claude Console'), '.'] };
  if (is(403, 'permission_error')) return { code: 'key', say: 'This key may not be used to ask Claude. Make a new key that is linked to your own account.' };
  if (is(404, 'not_found_error')) return { code: 'model', say: `This key cannot use the Claude model that reads the photos (${MODEL}).` };
  if (is(413)) return { code: 'prompt_too_large' };
  if (is(429, 'rate_limit_error')) return { code: 'rate_limited', say: 'Too many requests with this key at the moment. Wait a minute and try again.' };
  if (e.status >= 500 || is(0, 'overloaded_error', 'api_error', 'timeout_error')) return { code: 'down', say: 'Claude is overloaded or has a fault at the moment. Try again in a few minutes.' };
  if (e.status === 400 && /^Your credit balance is too low/i.test(words)) return { code: 'pay', say: ['This Anthropic account has no credit left. Add some under ', a('spending/billing', 'billing in the Claude Console'), ' and try again.'] };
  if (e.status === 400 && /^You have reached your specified .*limit/i.test(words)) return { code: 'limit', say: ['The spending limit you set in the Claude Console is reached. Change it under ', a('spending/spend-limits', 'spend limits'), ', or wait for the next month.'] };
  if (e.status === 400 && /workspace/i.test(words)) return { code: 'key', say: `This key is not tied to one workspace. Make a new key and choose one workspace as its scope. Anthropic’s message: “${words}”` };
  return { code: 'no', say: [`Anthropic turned the request down with this message: “${words}” If it is about credit or a limit, see `, a('spending/billing', 'billing'), ' and ', a('spending/spend-limits', 'spend limits'), ' in the Claude Console.'] };
}

/* ---------- asking Claude ---------- */
const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no({ code: 'image_rejected' }); r.readAsDataURL(blob); });
const words = b => b.filter(x => x.type === 'text').map(x => x.text).join('');
/* Same form as the "sample" of claude.ai: the whole text so far goes to onText, and an error is thrown as { code, say, text }. */
async function sample(prompt, { images = [], signal, onText } = {}) {
  let text = '', lock = null;
  try {
    const S = await load(), content = [...await Promise.all(images.map(async b => ({ type: 'image', source: { type: 'base64', media_type: b.type, data: await base64(b) } }))), { type: 'text', text: prompt }];
    lock = await navigator.wakeLock?.request('screen').catch(() => null);                                          // a phone that goes dark would break off a check that costs money
    const run = new S.Messages(client(S, key)).stream({
      model: MODEL, max_tokens: 64000, output_config: { effort: 'medium' }, messages: [{ role: 'user', content }],
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'                                             // when this model declines a question, Anthropic lets another Claude model answer it
    }, { signal });
    run.on('text', d => { text += d; onText?.({ text }); });
    const m = await run.finalMessage(), cut = m.content.findLastIndex(b => b.type === 'fallback'), after = words(m.content.slice(cut + 1)); if (m.stop_reason === 'refusal') throw { code: 'refused' };
    READER.spent += m.model.startsWith(MODEL) && !(m.usage.iterations || []).some(i => i.type === 'fallback_message') ? Object.keys(PRICE).reduce((s, k) => s + (m.usage[k] || 0) * PRICE[k] / 1e6, 0) : NaN;
    return { text: cut >= 0 && /^[\s`json]*\{/.test(after) ? after : words(m.content), truncated: ['max_tokens', 'model_context_window_exceeded'].includes(m.stop_reason) };   // another model may start the answer again
  } catch (e) {
    READER.spent = NaN; throw signal?.aborted ? { code: 'cancelled' } : { ...why(e), text };
  } finally { lock?.release().catch(() => {}); }
}

/* limits: 40 pictures show eight phone photos sharply enough in one question. spent: what the questions since the last reset cost in US dollars, NaN when it is not known. changed: called when there is a key or no longer one */
window.READER = { sample, ask, limits: { images: { maxCount: 40 } }, spent: 0, changed() {}, get key() { return key; } };

/* ---------- wiring ---------- */
if (!CSS.supports('-webkit-text-security', 'disc')) $('key').type = 'password';                                    // dots instead of letters, without the browser saving the key as the password of this site
$('key-go').addEventListener('click', save); $('key').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
$('key').addEventListener('input', () => { if ($('key-e').textContent) { $('key-e').textContent = ''; $('key').removeAttribute('aria-invalid'); } });
$('key-new').addEventListener('click', () => ask('')); $('key-no').addEventListener('click', () => { open = false; $('key').value = ''; fail(''); draw(); $('key-new').focus(); });
$('key-off').addEventListener('click', () => { const k = key, stay = kept; put('', false); draw(); $('key').focus(); toast('The key was removed from this browser.', () => { put(k, stay); draw(); }); });
addEventListener('storage', e => { if (e.key === NAME || e.key === null) { find(); draw(); } });
find(); draw();
})();
