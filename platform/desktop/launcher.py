"""Loopback-only Access Rally launcher."""
import json
import mimetypes
import os
import re
import secrets
import socket
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from accessrally_ocr import OcrEngine

LIMIT = 5242880
STATUS = dict(BAD_IMAGE=400, UNSUPPORTED=400, TOO_LARGE=413, BUSY=429,
              MODEL_UNAVAILABLE=503, TIMEOUT=504, INTERNAL=500)


SETTINGS = Path(os.environ.get('LOCALAPPDATA', Path.home())) / 'TypeDrift' / 'settings.json'


def checked(data):
    flags = ('reducedMotion', 'highContrast', 'muted', 'untimed')
    if (isinstance(data, dict) and set(data) == {*flags, 'textScale'}
            and type(data['textScale']) in (float, int) and data['textScale'] in (1, 1.25, 1.5)
            and all(type(data[k]) is bool for k in flags)):
        return data
    return None


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def respond(self, status, value, mime='application/json'):
        body = value if isinstance(value, bytes) else json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Content-Security-Policy', "default-src 'self'; connect-src 'self' data:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-eval'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)
        # Half-close before discarding rejected bodies to avoid a Winsock reset.
        if status >= 400 and self.command == 'POST':
            try:
                self.connection.shutdown(socket.SHUT_WR)
                self.connection.settimeout(0.2)
                for _ in range(81):
                    if not self.connection.recv(65536):
                        break
            except OSError:
                pass

    def allowed(self, post=False):
        origins = self.headers.get_all('Origin', [])
        return (self.headers.get_all('Host') == [self.server.host]
                and (origins == ['http://' + self.server.host] or (not origins and not post))
                and self.headers.get('Sec-Fetch-Site', 'none') in ('none', 'same-origin'))

    def do_GET(self):
        if not self.allowed():
            return self.respond(403, {})
        if self.path == '/api/v1/session':
            try:
                prefs = checked(json.loads(SETTINGS.read_text('utf8')))
            except (ValueError, OSError):
                prefs = None
            return self.respond(200, dict(version=1, mode='native', token=self.server.token, settings=prefs))
        path = self.path.split('?')[0]
        file = self.server.files.get('/index.html' if path == '/' else path)
        if not file:
            return self.respond(404, {})
        mime = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
                '.png': 'image/png'}.get(file.suffix, mimetypes.guess_type(file.name)[0])
        self.respond(200, file.read_bytes(), mime or 'application/octet-stream')

    def do_POST(self):
        token = self.headers.get('X-Session-Token', '')
        if not self.allowed(True) or not secrets.compare_digest(token.encode(), self.server.token.encode()):
            return self.respond(403, {})
        if self.path == '/api/v1/quit':
            self.respond(200, {'ok': True})
            self.server.shutdown()
            return
        if self.path == '/api/v1/settings':
            length = self.headers.get('Content-Length', '')
            if not re.fullmatch('[0-9]{1,3}', length) or 'Transfer-Encoding' in self.headers:
                return self.respond(400, {})
            try:
                prefs = checked(json.loads(self.rfile.read(int(length))))
                if not prefs:
                    return self.respond(400, {})
                with self.server.lock:
                    SETTINGS.parent.mkdir(parents=True, exist_ok=True)
                    SETTINGS.write_text(json.dumps(prefs), 'utf8')
            except ValueError:
                return self.respond(400, {})
            except OSError:
                return self.respond(500, {})
            return self.respond(200, {'ok': True})
        if self.path != '/api/v1/scan':
            return self.respond(404, {})
        rid = self.headers.get('X-Request-Id', '')
        if not re.fullmatch(r'[\da-fA-F]{8}(?:-[\da-fA-F]{4}){3}-[\da-fA-F]{12}', rid, re.ASCII):
            return self.respond(400, {})

        def fail(code, message):
            self.respond(STATUS[code], dict(version=1, requestId=rid, source='openvino',
                         status='error', image=None, regions=[], text='', metrics=None,
                         error=dict(code=code, message=message)))

        sizes = self.headers.get_all('Content-Length', [])
        if 'Transfer-Encoding' in self.headers or len(sizes) != 1 or not re.fullmatch('[0-9]{1,15}', sizes[0]):
            return fail('BAD_IMAGE', 'Expected one image with a byte length.')
        size = int(sizes[0])
        if size > LIMIT:
            return fail('TOO_LARGE', 'Choose an image up to 5 MiB.')
        mime = self.headers.get('Content-Type')
        if mime not in ('image/png', 'image/jpeg'):
            return fail('UNSUPPORTED', 'Choose a PNG or JPEG.')
        data = self.rfile.read(size)
        if len(data) != size or not data.startswith(b'\x89PNG\r\n\x1a\n' if mime == 'image/png' else b'\xff\xd8'):
            return fail('BAD_IMAGE', 'Invalid image data.')
        result = self.server.engine.scan(data, rid)
        self.respond(STATUS[result['error']['code']] if result['error'] else 200, result)


def create_server(dist, engine):
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    server.host = '127.0.0.1:' + str(server.server_port)
    server.token = secrets.token_urlsafe(32)
    server.engine = engine
    server.lock = threading.Lock()
    server.files = {'/' + p.relative_to(dist).as_posix(): p for p in dist.rglob('*')
                    if p.is_file() and p.resolve().is_relative_to(dist.resolve())}
    return server


if __name__ == '__main__':
    frozen = getattr(sys, 'frozen', False)
    root = Path(sys._MEIPASS) if frozen else Path(__file__).resolve().parents[2]
    engine = OcrEngine(root / ('models' if frozen else 'ai/models/downloads'), device='CPU')
    print(engine.initialization_error or f'OpenVINO CPU ready in {engine.initialization_ms:.1f} ms')
    with create_server(root / 'dist', engine) as app:
        url = f'http://{app.host}/?native=1'
        print(url, flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        try:
            app.serve_forever(0.1)
        except KeyboardInterrupt:
            pass
