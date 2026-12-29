import sys, tempfile, json, socketserver, threading, unittest, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from main import Background, RemoteError

class Handler(socketserver.StreamRequestHandler):
    actions=[]
    def handle(self):
        req=json.loads(self.rfile.readline())
        self.actions.append(req["action"])
        assert req["token"] == "b"*64
        if req["action"]=="search":
            out={"songs":[{"title":"Test","artist":"Example","s":{"id":"test"}}]}
        elif req["action"]=="library":
            out={"songs":[{"title":"Liked test"}],"playlists":[{"id":"local","title":"My tracks"}]}
        elif req["action"]=="playlist":
            out={"songs":[{"title":"Playlist test"}]}
        else:
            out={"ready":True,"song":{"title":"Test","s":{"private":"never returned to UI"}},"liked":True}
        self.wfile.write(json.dumps(out).encode()+b"\n")

class BackgroundTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"endpoint"
        self.server=socketserver.TCPServer(("127.0.0.1",0),Handler)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.path.write_text(json.dumps({"version":1,"port":self.server.server_address[1],"token":"b"*64}))
        os.chmod(self.path,0o600)
        self.client=Background(self.path)
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join();self.tmp.cleanup()
    def test_state_and_controls(self):
        result=self.client.state()
        self.assertEqual(result["status"],"connected")
        self.assertTrue(result["player"]["liked"])
        self.assertNotIn("private",str(result))
        self.assertEqual(self.client.control("play")["status"],"connected")
        self.assertEqual(self.client.control("quit")["status"],"idle")
    def test_library_and_search(self):
        self.assertEqual(self.client.search("test")["songs"][0]["title"],"Test")
        self.client.play_result(0)
        self.assertEqual(self.client.library()["playlists"][0]["title"],"My tracks")
        self.assertEqual(self.client.playlist(0)["songs"][0]["title"],"Playlist test")
        self.client.play_collection(0)
    def test_private_file_required(self):
        os.chmod(self.path,0o644)
        self.assertEqual(self.client.state()["status"],"idle")
        with self.assertRaises(RemoteError):self.client._request("state")
    def test_invalid_actions(self):
        with self.assertRaises(RemoteError):self.client.control("unknown")
        with self.assertRaises(RemoteError):self.client.play_result(-1)

if __name__=="__main__":unittest.main()
