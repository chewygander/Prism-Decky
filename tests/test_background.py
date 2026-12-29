import sys, tempfile, json, socketserver, threading, unittest, os
from pathlib import Path
from unittest.mock import patch, Mock
import subprocess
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
        elif req["action"]=="volume":
            out={"ready":True,"volume":req["value"]}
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
    def test_volume_single_request(self):
        Handler.actions.clear()
        self.assertEqual(self.client.control("volume", 55)["player"]["volume"],55)
        self.assertEqual(Handler.actions,["volume"])
        for invalid in (-1,101,None,True,5.5):
            with self.assertRaises(RemoteError):self.client.control("volume",invalid)
        self.assertEqual(Handler.actions,["volume"])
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

class LaunchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.client = Background(Path(self.tmp.name)/"endpoint")
        self.env = {"DISPLAY":":9", "HOME":"/home/test", "XDG_RUNTIME_DIR":"/run/user/1000",
                    "DBUS_SESSION_BUS_ADDRESS":"unix:path=/run/user/1000/bus"}
    def tearDown(self):
        self.tmp.cleanup()
    def test_only_graphics_fields_from_steam(self):
        proc = Path(self.tmp.name)/"proc"
        steam = proc/"123"
        steam.mkdir(parents=True)
        (steam/"comm").write_text("steam\n")
        (steam/"environ").write_bytes(b"DISPLAY=:1\0XAUTHORITY=/tmp/active-auth\0TOKEN=not-for-decky\0")
        self.assertEqual(self.client.steam_graphics(proc), {"DISPLAY":":1","XAUTHORITY":"/tmp/active-auth"})
    def test_live_steam_over_stale_desktop(self):
        with patch.object(self.client,"steam_graphics",return_value={"DISPLAY":":1"}), \
             patch.object(self.client,"live_display",side_effect=lambda v:v==":1"), \
             patch("main.subprocess.check_output",return_value="DISPLAY=:9\nXAUTHORITY=/tmp/stale"):
            self.assertEqual(self.client.launch_graphics(self.env),{"DISPLAY":":1"})
    def test_launch_passes_current_display_and_background_flag(self):
        location = Path(self.tmp.name)/"installed"
        marker = location/"files/share/prism-decky-background"
        marker.parent.mkdir(parents=True)
        marker.write_text("1")
        with patch.object(self.client,"state",return_value={"status":"idle"}), \
             patch.object(self.client,"_env",return_value=self.env), \
             patch.object(self.client,"unit_state",return_value="inactive"), \
             patch.object(self.client,"launch_graphics",return_value={"DISPLAY":":1"}), \
             patch.object(self.client,"_wait",return_value={"status":"connected"}) as wait, \
             patch("main.subprocess.check_output",side_effect=[str(location),""]), \
             patch("main.subprocess.run",return_value=Mock(returncode=0)) as run:
            self.client.launch()
            command=run.call_args.args[0]
            self.assertIn("--setenv=DISPLAY=:1",command)
            self.assertTrue(any(x.startswith("--property=UnsetEnvironment=") and "XAUTHORITY" in x for x in command))
            self.assertEqual(command[-4:], ["/usr/bin/flatpak","run","io.github.chewygander.Prism","--decky-background"])
            wait.assert_called_once_with(self.env,started=True)
    def test_diagnostic_exposes_category_not_log(self):
        with patch("main.subprocess.check_output",return_value="java.awt.HeadlessException private-path"):
            msg=self.client.launch_failure(self.env)
            self.assertIn("Gaming Mode display",msg)
            self.assertNotIn("private-path",msg)

if __name__=="__main__":unittest.main()
