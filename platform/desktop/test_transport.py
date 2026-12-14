import json
import unittest
import threading
from http.client import HTTPConnection
from pathlib import Path
from uuid import uuid4
from launcher import create_server, OcrEngine


class Transport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_server(Path('dist'), OcrEngine(Path('ai/models/downloads')))
        threading.Thread(target=cls.app.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.app.shutdown()
        cls.app.server_close()

    def request(self, status, path='/api/v1/scan', data=b'bad', **extra):
        client = HTTPConnection(self.app.host, timeout=5)
        headers = {'Origin':'http://'+self.app.host,'Content-Type':'image/png',
                   'X-Session-Token':self.app.token,'X-Request-Id':str(uuid4()), **extra}
        client.request('GET' if data is None else 'POST', path, data, headers)
        response = client.getresponse()
        body = response.read()
        self.assertEqual(status, response.status)
        self.assertIsNone(response.getheader('Access-Control-Allow-Origin'))
        client.close()
        return json.loads(body)

    def test_guards(self):
        self.request(403, Host='remote.invalid')
        self.request(403, Origin='https://remote.invalid')
        self.request(403, **{'X-Session-Token':'wrong'})
        self.request(403, '/api/v1/quit', **{'X-Session-Token':''})
        self.request(400, **{'X-Request-Id':'bad'})
        self.request(404, '/../README.md', None)
        self.request(404, '/%2e%2e/README.md', None)
        self.request(403, '/api/v1/session', None, Origin='null')
        self.assertEqual(self.request(200, '/api/v1/session', None)['token'], self.app.token)

    def test_images(self):
        self.request(413, **{'Content-Length':'5242881'})
        self.request(400, data=b'https://remote.invalid/sign.png')
        self.request(400, **{'Content-Type':'text/plain'})
        self.assertEqual(self.request(400,data=b'\x89PNG\r\n\x1a\nbad')['error']['code'],'BAD_IMAGE')
