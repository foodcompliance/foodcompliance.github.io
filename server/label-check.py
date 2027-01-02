#!/usr/bin/env python3
"""Keeps the AI key of the photo check on the server.

The website sends label photos and a question here, with the login of the visitor. This program checks the login, counts the
questions of the day and passes the question on to OpenRouter with the key. The key never leaves the server, and neither
photos nor questions nor answers are written down. Only Python's own library is used. install.sh puts it in place.

  GET  /label-check/left   how many checks the visitor and the whole site have left today
  POST /label-check/ask    {"check": "id of this check", "prompt": "...", "images": ["data:image/jpeg;base64,..."]}
                           answers with lines  data: {"t": "a piece of text"}  and at the end  data: {"end": "stop"} or {"error": "busy"}
                           data: {"full": true}  says that the free model is full and the question waits for a place
"""
import base64, hashlib, hmac, http.client, json, os, re, ssl, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

env = os.environ.get
PORT = int(env('PORT', '8790'))
PROJECT = env('PROJECT', 'foodcompliance')                              # the Firebase project whose logins count
ORIGINS = env('ORIGINS', 'https://foodcompliance.github.io').split()
MODELS = env('MODELS', 'google/gemma-4-31b-it:free google/gemma-4-26b-a4b-it:free').split()   # the next one answers when the one before is busy
DAY_SITE = int(env('DAY_SITE', '30'))                                   # questions a day for the whole site. The rest of OpenRouter's 50 is for Ghee
DAY_USER = int(env('DAY_USER', '3'))                                    # checks a day for one visitor
PER_CHECK = int(env('PER_CHECK', '6'))                                  # questions one check may ask. Many photos need more than one
WAITS = [int(x) for x in env('WAITS', '6 10 15 20 30 30 40 40 40').split()]   # seconds before the next try when the free model is full. Google shares it among everybody
MAX_BODY, MAX_PICS, MAX_TEXT = 14_000_000, 16, 80_000
UPSTREAM = env('UPSTREAM', 'https://openrouter.ai/api/v1/chat/completions')
CERTS = env('CERTS', 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
STATE = os.path.join(env('STATE_DIRECTORY', '.'), 'today.json')
with open(os.path.join(env('CREDENTIALS_DIRECTORY', '.'), 'key')) as f: KEY = f.read().strip()
if env('PAID') != 'yes' and not all(m.endswith(':free') for m in MODELS): sys.exit('Only free models may be used here unless the settings say PAID=yes, because every visitor can ask.')


class No(Exception):
    def __init__(self, status, code): self.status, self.code = status, code


# ---------- the login: a signed note from Firebase ----------
certs, certs_until, certs_lock = {}, 0, threading.Lock()
SHA256 = bytes.fromhex('3031300d060960864801650304020105000420')


def raw(s): return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def cert(kid):
    global certs, certs_until
    with certs_lock:
        if time.time() > certs_until or (kid not in certs and time.time() > certs_until - 3000):
            with urllib.request.urlopen(CERTS, timeout=10) as r: keys = json.load(r)['keys']
            certs = {k['kid']: (int.from_bytes(raw(k['n'])), int.from_bytes(raw(k['e']))) for k in keys}; certs_until = time.time() + 3600
        return certs.get(kid)


def visitor(header):
    """The id of the visitor, or No."""
    try:
        token = re.fullmatch(r'Bearer ([\w-]+\.[\w-]+\.[\w-]+)', header or '').group(1); head, body, sig = token.split('.')
        h = json.loads(raw(head)); sig = raw(sig)
        if h.get('alg') != 'RS256': raise ValueError
    except Exception: raise No(401, 'login')
    try: k = cert(str(h.get('kid')))
    except Exception: raise No(503, 'down')
    if not k: raise No(401, 'login')
    n, e = k; size = (n.bit_length() + 7) // 8; end = SHA256 + hashlib.sha256((head + '.' + body).encode()).digest()
    want = b'\0\1' + b'\xff' * (size - 3 - len(end)) + b'\0' + end; num = int.from_bytes(sig)
    if len(sig) != size or num >= n or not hmac.compare_digest(pow(num, e, n).to_bytes(size), want): raise No(401, 'login')
    try: c = json.loads(raw(body)); now = time.time(); fine = c['aud'] == PROJECT and c['iss'] == 'https://securetoken.google.com/' + PROJECT and c['exp'] > now and c['iat'] < now + 300 and c.get('email_verified') is True and isinstance(c['sub'], str) and 0 < len(c['sub']) <= 128
    except Exception: fine = False
    if not fine: raise No(401, 'login')
    return c['sub']


# ---------- counting, by the day in UTC because OpenRouter starts its day then ----------
count_lock = threading.Lock()
try:
    with open(STATE) as f: today = json.load(f)
except Exception: today = {}


def fresh():
    d = time.strftime('%Y-%m-%d', time.gmtime())
    if today.get('day') != d: today.clear(); today.update(day=d, asked=0, users={})


def keep():
    with open(STATE + '.new', 'w') as f: json.dump(today, f)
    os.replace(STATE + '.new', STATE)


def left(who):
    with count_lock: fresh(); return {'you': max(0, DAY_USER - len(today['users'].get(who, {}))), 'site': max(0, DAY_SITE - today['asked'])}


def begin(who, check):
    with count_lock:
        fresh(); mine = today['users'].get(who, {})
        if today['asked'] >= DAY_SITE: raise No(429, 'site')
        if check not in mine and len(mine) >= DAY_USER: raise No(429, 'you')
        if mine.get(check, 0) >= PER_CHECK: raise No(429, 'check')
        mine[check] = mine.get(check, 0) + 1; today['users'][who] = mine; keep()


def one_more(n=1):
    """A question for the count of the site. A question the model did not take is given back with -1: OpenRouter does not count it either."""
    with count_lock:
        fresh()
        if n > 0 and today['asked'] >= DAY_SITE: return False
        today['asked'] = max(0, today['asked'] + n); keep(); return True


def give_back(who, check):
    """A check that brought no answer does not count against the visitor."""
    with count_lock:
        fresh(); mine = today['users'].get(who, {})
        if check in mine:
            mine[check] -= 1
            if mine[check] <= 0: del mine[check]
            keep()


# ---------- asking the model ----------
room = threading.BoundedSemaphore(3)                                    # photos take memory, and Ghee needs most of it
IMAGE = re.compile(r'data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}')


def ask(prompt, images):
    """Yields pieces of text, None when there is only a sign of life, and last ('end', why, model). Raises No when the question was not taken: full, day, down."""
    u = urllib.parse.urlsplit(UPSTREAM); secure = u.scheme == 'https'
    c = http.client.HTTPSConnection(u.hostname, u.port, timeout=150, context=ssl.create_default_context()) if secure else http.client.HTTPConnection(u.hostname, u.port, timeout=150)
    try:
        body = json.dumps({'models': MODELS, 'stream': True, 'max_tokens': 32000, 'temperature': 0.2, 'reasoning': {'enabled': env('THINK', '1') == '1'}, 'provider': {'data_collection': 'deny'},
                           'messages': [{'role': 'user', 'content': [*({'type': 'image_url', 'image_url': {'url': i}} for i in images), {'type': 'text', 'text': prompt}]}]})
        try:
            c.request('POST', u.path, body, {'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json', 'X-Title': 'Ghee'}); r = c.getresponse()
        except OSError: raise No(502, 'down')
        del body
        if r.status != 200:
            t = re.sub(r'[\w-]{40,}', '...', r.read(2000).decode('utf-8', 'replace')).replace('\n', ' ')
            if r.status == 429 and re.search('per.day', t): raise No(429, 'day')
            if r.status in (408, 429) or r.status >= 500: raise No(502, 'full')
            say(f'OpenRouter answered {r.status}', t[:300]); raise No(502, 'down')
        some, model = False, '-'
        while True:
            try: line = r.readline(1_000_000)
            except OSError: line = b''
            if not line:                                                # broke off
                yield ('end', 'cut' if some else 'busy', model); return
            if not line.startswith(b'data:'):
                if line.startswith(b':'): yield None
                continue
            line = line[5:].strip()
            if line == b'[DONE]': yield ('end', 'stop' if some else 'busy', model); return
            try: d = json.loads(line)
            except ValueError: continue
            model = d.get('model') or model
            if d.get('error'):
                say(f'{model} broke off:', str(d['error'].get('code')), str(d['error'].get('message'))[:200]); yield ('end', 'cut' if some else 'busy', model); return
            for ch in d.get('choices') or []:
                t = (ch.get('delta') or {}).get('content')
                if t: some = True; yield t
                else: yield None
                if ch.get('finish_reason') == 'length': yield ('end', 'length', model); return
                if ch.get('finish_reason') == 'content_filter': yield ('end', 'refused', model); return
    finally: c.close()


def say(*a): print(*a, flush=True)


class Handler(BaseHTTPRequestHandler):
    timeout = 90; server_version = 'label-check'; sys_version = ''

    def log_message(self, *a): pass

    def head(self, status, kind):
        o = self.headers.get('Origin', ''); self.send_response(status); self.send_header('Content-Type', kind); self.send_header('Cache-Control', 'no-store'); self.send_header('Vary', 'Origin')
        if o in ORIGINS:
            self.send_header('Access-Control-Allow-Origin', o); self.send_header('Access-Control-Allow-Headers', 'authorization, content-type'); self.send_header('Access-Control-Max-Age', '7200')
        self.send_header('Connection', 'close'); self.close_connection = True

    def answer(self, status, o):
        b = json.dumps(o).encode(); self.head(status, 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_OPTIONS(self): self.head(204, 'text/plain'); self.end_headers()

    def do_GET(self):
        try:
            if self.path != '/label-check/left': raise No(404, 'path')
            self.answer(200, left(visitor(self.headers.get('Authorization'))))
        except No as e: self.answer(e.status, {'error': e.code})

    def do_POST(self):
        size = self.headers.get('Content-Length', ''); size = int(size) if re.fullmatch(r'\d{1,9}', size) else -1; rest = max(0, size); got = False
        try:
            if self.path != '/label-check/ask': raise No(404, 'path')
            if self.headers.get('Origin') not in ORIGINS: raise No(403, 'origin')
            if size < 0 or size > MAX_BODY: raise No(413, 'large')
            who = visitor(self.headers.get('Authorization')); got = room.acquire(timeout=20)
            if not got: raise No(503, 'busy')
            data = self.rfile.read(size); rest = 0
            try:
                d = json.loads(data); check, prompt, images = d['check'], d['prompt'], d['images']
                if not (re.fullmatch(r'[\w-]{8,40}', check) and 0 < len(prompt) <= MAX_TEXT and 0 < len(images) <= MAX_PICS and all(IMAGE.fullmatch(i) for i in images)): raise ValueError
            except Exception: raise No(400, 'form')
            del data, d; begin(who, check); self.stream(who, check, prompt, images)
        except No as e:
            try:
                while rest > 0 and rest < 60_000_000:                   # the rest is read and dropped, or the browser would see a broken connection instead of the answer
                    b = self.rfile.read(min(65536, rest))
                    if not b: break
                    rest -= len(b)
                self.answer(e.status, {'error': e.code})
            except OSError: pass
        except OSError: pass
        finally:
            if got: room.release()

    def stream(self, who, check, prompt, images):
        t0, text, why, used, taken = time.time(), 0, 'busy', '-', False; self.head(200, 'text/event-stream'); self.end_headers()
        def line(o): self.wfile.write(b'data: ' + json.dumps(o).encode() + b'\n\n'); self.wfile.flush()
        def alive(): self.wfile.write(b': wait\n\n'); self.wfile.flush()   # also finds out that the visitor has left
        try:
            for pause in [0, *WAITS]:
                if pause: line({'full': True})
                for _ in range(pause): time.sleep(1); alive()
                if not one_more(): why = 'site'; break
                try:
                    for piece in ask(prompt, images):
                        taken = True
                        if piece is None: alive()
                        elif isinstance(piece, tuple): _, why, used = piece; break
                        else: text += len(piece); line({'t': piece})
                    break
                except No as e:
                    one_more(-1); why = {'full': 'busy', 'day': 'site'}.get(e.code, e.code)
                    if e.code != 'full': break
            if text: line({'end': why, 'left': left(who)})
            else: give_back(who, check); line({'error': why, 'left': left(who)})
        except OSError:                                                 # closing the page or pressing Stop ends the question too
            why = 'the visitor left'
            if not taken: give_back(who, check)
        finally: say(f'{len(images)} pictures, {used}, {text} letters, {why}, {time.time() - t0:.0f} s, {today.get("asked")} of {DAY_SITE} today')


if __name__ == '__main__':
    ThreadingHTTPServer.daemon_threads = True; say('ready on port', PORT); ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
