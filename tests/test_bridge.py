import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import Client, RemoteError, endpoint, request, COOKIE

TOKEN = "a" * 64
class MockPrism(BaseHTTPRequestHandler):
    paired = False
    actions = []
    def log_message(self,*args): pass
    def send(self, status, data, cookie=None):
        raw = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        if cookie: self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(raw)
    def authed(self):
        return MockPrism.paired and self.headers.get("Cookie") == COOKIE+"="+TOKEN
    def do_GET(self):
        if self.path == "/api/hello":
            self.send(200, {"version":1,"name":"Test Prism","paired":self.authed()})
        elif self.path == "/redirect":
            self.send_response(302); self.send_header("Location","http://192.0.2.1"); self.end_headers()
        elif self.path == "/api/state" and self.authed():
            self.send(200, {"song":{"title":"Made-up track","artist":"Test artist","art":"https://i.ytimg.com/example.jpg","s":{"private":"not forwarded"}},
                "positionMs":1500,"durationMs":180000,"playing":True,"volume":70,
                "canNext":True,"canPrevious":True,"queue":[{"index":2,"song":{"title":"Next test"},"at":"next"}]})
        else: self.send(401,{})
    def do_POST(self):
        body=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.headers.get("X-Prism") != "1":
            self.send(403,{}); return
        if self.path == "/api/pair":
            if body["code"] != "123456": self.send(403,{}); return
            MockPrism.paired = True
            self.send(200,{"ok":True},COOKIE+"="+TOKEN+"; HttpOnly; SameSite=Strict")
        elif not self.authed(): self.send(401,{})
        elif self.path == "/api/forget":
            MockPrism.paired = False; self.send(200,{"ok":True})
        elif self.path in ("/api/control","/api/queue"):
            MockPrism.actions.append(body); self.send(200,{"ok":True})
        else: self.send(404,{})

class TestBridge(unittest.TestCase):
    def setUp(self):
        MockPrism.paired=False; MockPrism.actions=[]
        self.server=ThreadingHTTPServer(("127.0.0.1",0),MockPrism)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True); self.thread.start()
        self.address=f"http://127.0.0.1:{self.server.server_port}"
        self.tmp=tempfile.TemporaryDirectory()
        self.file=Path(self.tmp.name)/"pairing.json"
        self.client=Client(self.file)
    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(); self.tmp.cleanup()
    def test_pair_control_queue_persistence_and_revoke(self):
        self.assertEqual(self.client.state()["status"],"unpaired")
        result=self.client.pair(self.address,"123 456")
        self.assertEqual(result["player"]["song"]["title"],"Made-up track")
        self.assertNotIn("private",str(result))
        self.assertNotIn(TOKEN,str(result))
        self.assertEqual(os.stat(self.file).st_mode & 0o777,0o600)
        fresh=Client(self.file)
        self.assertEqual(fresh.state()["status"],"connected")
        for action in ("play","pause","next","previous","shuffle","repeat"):
            fresh.control(action)
        fresh.control("seek",15000); fresh.control("volume",55); fresh.jump(2)
        self.assertEqual(MockPrism.actions[-3:], [{"action":"seek","value":15000},{"action":"volume","value":55},{"action":"jump","index":2}])
        self.assertEqual(fresh.forget()["status"],"unpaired")
        self.assertFalse(self.file.exists())
        self.assertEqual(self.client.state()["status"],"unpaired")
    def test_wrong_pairing_is_not_saved(self):
        with self.assertRaises(RemoteError): self.client.pair(self.address,"654321")
        self.assertFalse(self.file.exists())
    def test_reject_nonlocal_and_redirect(self):
        for address in ("https://127.0.0.1","http://192.0.2.1:47320","http://localhost","http://127.0.0.1/path","http://test@127.0.0.1"):
            with self.assertRaises(RemoteError): endpoint(address)
        with self.assertRaises(RemoteError): request(self.address,"/redirect")
    def test_invalid_actions(self):
        for action,value in [("unknown",None),("volume",101),("seek",-1),("seek",True)]:
            with self.assertRaises(RemoteError): self.client.control(action,value)
        self.assertEqual(MockPrism.actions,[])
    def test_revocation_detected(self):
        self.client.pair(self.address,"123456")
        MockPrism.paired=False
        self.assertEqual(self.client.state()["status"],"unpaired")

if __name__=="__main__": unittest.main()
