"""Decky bridge for Prism's opt-in Web Remote v1. No account credentials or root needed."""
import asyncio
import http.client
import ipaddress
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.cookies import SimpleCookie

PORT = 47320
COOKIE = "prism_remote"
LIMIT = 2 * 1024 * 1024
NAME = "Prism Decky"
ACTIONS = {"play", "pause", "toggle", "next", "previous", "shuffle", "repeat", "seek", "volume"}

class RemoteError(Exception):
    def __init__(self, message, status=0):
        super().__init__(message)
        self.status = status

def local_addresses():
    result = {"127.0.0.1"}
    try:
        output = subprocess.check_output(["ip", "-j", "-4", "addr", "show", "up"], timeout=2, stderr=subprocess.DEVNULL)
        for interface in json.loads(output):
            for address in interface.get("addr_info", []):
                if address.get("family") == "inet":
                    result.add(str(ipaddress.IPv4Address(address["local"])))
    except (OSError, ValueError, subprocess.SubprocessError, KeyError):
        pass
    return sorted(result, key=lambda v: (v != "127.0.0.1", v))

def endpoint(address):
    value = address.strip()
    parsed = urlsplit(value if "://" in value else "http://" + value)
    try:
        host = str(ipaddress.IPv4Address(parsed.hostname or ""))
        port = parsed.port or PORT
    except ValueError:
        raise RemoteError("Enter the IPv4 address shown in Prism.")
    if (parsed.scheme != "http" or parsed.username or parsed.password or parsed.path not in ("", "/")
            or parsed.query or parsed.fragment or host not in local_addresses() or not 1 <= port <= 65535):
        raise RemoteError("Only Prism on this handheld is allowed. Use its own local address.")
    return host, port

def request(address, path, body=None, token=None):
    host, port = endpoint(address)
    conn = http.client.HTTPConnection(host, port, timeout=2)
    headers = {"Accept": "application/json", "Connection": "close"}
    if token:
        if not re.fullmatch(r"[0-9a-f]{64}", token):
            raise RemoteError("Pairing is invalid. Pair again.")
        headers["Cookie"] = COOKIE + "=" + token
    if body is not None:
        headers.update({"X-Prism": "1", "Content-Type": "application/json"})
    try:
        conn.request("POST" if body is not None else "GET", path,
                     json.dumps(body).encode() if body is not None else None, headers)
        response = conn.getresponse()
        if response.status != 200:
            messages = {401: "Pair Prism Decky again.", 403: "Pairing code rejected. Check the code.",
                        409: "Prism could not perform that action.", 429: "Too many attempts. Wait before pairing again."}
            raise RemoteError(messages.get(response.status, "Prism returned an unexpected response."), response.status)
        raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise RemoteError("Prism response was too large.")
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise RemoteError("Unexpected Prism response.")
        return data, response.getheader("Set-Cookie")
    except (OSError, http.client.HTTPException, ValueError):
        raise RemoteError("Prism is not reachable. Open Prism and enable Control from a browser.")
    finally:
        conn.close()

def song_summary(song):
    if not isinstance(song, dict):
        return None
    art = song.get("art")
    if isinstance(art, str):
        url = urlsplit(art)
        host = url.hostname or ""
        if url.scheme != "https" or url.username or url.password or not any(
            host == domain or host.endswith("." + domain) for domain in ("ytimg.com", "googleusercontent.com", "ggpht.com")
        ):
            art = None
    else:
        art = None
    return {"title": str(song.get("title") or "Unknown track")[:300],
            "artist": str(song.get("artist") or "")[:300], "art": art}

def integer(value, default=0):
    return value if type(value) is int else default

def player_summary(data):
    queue = data.get("queue", [])
    if not isinstance(queue, list):
        queue = []
    return {"song": song_summary(data.get("song")), "playing": data.get("playing") is True,
            "buffering": data.get("buffering") is True, "positionMs": max(0, integer(data.get("positionMs"))),
            "durationMs": max(0, integer(data.get("durationMs"))),
            "volume": max(0, min(100, integer(data.get("volume"), 100))),
            "shuffle": data.get("shuffle") is True, "repeat": integer(data.get("repeat")),
            "canNext": data.get("canNext") is True, "canPrevious": data.get("canPrevious") is True,
            "queue": [{"index": row["index"], "song": song_summary(row.get("song"))}
                      for row in queue if isinstance(row, dict) and row.get("at") == "next"
                      and type(row.get("index")) is int and isinstance(row.get("song"), dict)][:12]}

class Client:
    def __init__(self, settings):
        self.settings = Path(settings)
        self.address = ""
        self.token = ""
        try:
            saved = json.loads(self.settings.read_text())
            if isinstance(saved, dict) and re.fullmatch(r"[0-9a-f]{64}", saved.get("token", "")):
                self.address, self.token = saved["address"], saved["token"]
        except (OSError, ValueError, KeyError, TypeError):
            pass

    def save(self):
        self.settings.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix=".prism-", dir=self.settings.parent)
        try:
            with os.fdopen(fd, "w") as f:
                json.dump({"address": self.address, "token": self.token}, f)
            os.replace(tmp, self.settings)
        finally:
            if os.path.exists(tmp):
                os.unlink(tmp)

    def discover(self):
        for ip in local_addresses():
            address = f"http://{ip}:{PORT}"
            try:
                hello, _ = request(address, "/api/hello")
                if hello.get("version") == 1 and isinstance(hello.get("name"), str):
                    return {"address": address, "name": hello["name"]}
            except RemoteError:
                continue
        raise RemoteError("No local Prism remote found. Open Prism, enable Control from a browser, and try again.")

    def pair(self, address, code):
        host, port = endpoint(address)
        address = f"http://{host}:{port}"
        if not isinstance(code, str) or not re.fullmatch(r"[0-9]{6}", code.replace(" ", "")):
            raise RemoteError("Enter the six-digit browser pairing code.")
        hello, _ = request(address, "/api/hello")
        if hello.get("version") != 1:
            raise RemoteError("Unsupported Prism remote version.")
        data, header = request(address, "/api/pair", {"code": code.replace(" ", ""), "name": NAME})
        cookie = SimpleCookie()
        cookie.load(header or "")
        token = cookie[COOKIE].value if COOKIE in cookie else ""
        if data.get("ok") is not True or not re.fullmatch(r"[0-9a-f]{64}", token):
            raise RemoteError("Prism did not return a valid pairing.")
        old = self.address, self.token
        self.address, self.token = address, token
        try:
            self.save()
        except OSError:
            self.address, self.token = old
            raise RemoteError("Could not save pairing. Check Decky settings permissions.")
        return self.state()

    def authenticated(self, path, body=None):
        if not self.token:
            raise RemoteError("Pair with Prism first.", 401)
        return request(self.address, path, body, self.token)[0]

    def state(self):
        if not self.token:
            return {"status": "unpaired", "address": self.address}
        try:
            return {"status": "connected", "address": self.address,
                    "player": player_summary(self.authenticated("/api/state"))}
        except RemoteError as e:
            return {"status": "unpaired" if e.status == 401 else "offline",
                    "address": self.address, "message": str(e)}

    def control(self, action, value=None):
        if action not in ACTIONS:
            raise RemoteError("Unsupported playback action.")
        data = {"action": action}
        if action in ("seek", "volume"):
            if type(value) is not int or not 0 <= value <= (100 if action == "volume" else 86400000):
                raise RemoteError("Invalid playback value.")
            data["value"] = value
        self.authenticated("/api/control", data)
        return self.state()

    def jump(self, index):
        if type(index) is not int or index < 0:
            raise RemoteError("Invalid queue position.")
        self.authenticated("/api/queue", {"action": "jump", "index": index})
        return self.state()

    def forget(self):
        if self.token:
            try:
                self.authenticated("/api/forget", {})
            except RemoteError as e:
                if e.status != 401:
                    raise RemoteError("Open Prism first to revoke pairing, or remove Prism Decky from Prism's paired browsers.")
        self.address = self.token = ""
        try:
            self.settings.unlink(missing_ok=True)
        except OSError:
            raise RemoteError("Could not remove stored pairing.")
        return self.state()

import json
import os
import pwd
import re
import socket
import stat
import subprocess
import time
from pathlib import Path

APP = "io.github.chewygander.Prism"
UNIT = "prism-decky-background"
LIMIT = 4 * 1024 * 1024

class Background:
    def __init__(self, path=None):
        self.uid = os.getuid()
        self.home = Path(pwd.getpwuid(self.uid).pw_dir)
        self.path = Path(path) if path else self.home / ".var/app" / APP / "data/prism/decky-endpoint.json"
        self.results = []
        self.collection = []
        self.playlists = []

    def _request(self, action, **kwargs):
        try:
            fd = os.open(self.path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
            with os.fdopen(fd, "rb") as f:
                st = os.fstat(f.fileno())
                if not stat.S_ISREG(st.st_mode) or st.st_uid != self.uid or st.st_mode & 0o077:
                    raise RemoteError("Prism's local connection file is not private.")
                endpoint = json.loads(f.read(4096))
            token, port = endpoint["token"], endpoint["port"]
            if endpoint["version"] != 1 or not re.fullmatch(r"[0-9a-f]{64}", token) or type(port) is not int or not 1 <= port <= 65535:
                raise ValueError()
            with socket.create_connection(("127.0.0.1", port), timeout=2) as sock:
                sock.settimeout(30 if action in ("search", "library", "playlist") else 3)
                sock.sendall(json.dumps({"token": token,"action":action,**kwargs}).encode() + b"\n")
                with sock.makefile("rb") as stream:
                    raw = stream.readline(LIMIT + 1)
            if len(raw) > LIMIT or not raw.endswith(b"\n"):
                raise ValueError()
            data = json.loads(raw)
            if not isinstance(data, dict):
                raise ValueError()
        except (OSError, ValueError, KeyError, TypeError):
            raise RemoteError("Prism is not running or is still starting.")
        if "error" in data:
            raise RemoteError(str(data["error"])[:300])
        return data

    def _state(self, data):
        p = player_summary(data)
        p["liked"] = data.get("liked") is True
        return {"status":"connected","player":p,"ready":data.get("ready") is True}

    def state(self):
        try:
            return self._state(self._request("state"))
        except RemoteError:
            return {"status":"idle","message":"Play or search to start Prism in the background."}

    def _env(self):
        if self.uid == 0 or os.geteuid() == 0:
            raise RemoteError("Prism Decky must run as the signed-in Linux user, not root.")
        env = os.environ.copy()
        runtime = Path("/run/user") / str(self.uid)
        if not runtime.is_dir() or runtime.stat().st_uid != self.uid:
            raise RemoteError("Your Linux user session is unavailable.")
        env.update(HOME=str(self.home), XDG_RUNTIME_DIR=str(runtime),
                   DBUS_SESSION_BUS_ADDRESS="unix:path=" + str(runtime / "bus"))
        return env

    # Decky is a service, not a child of Steam. It can have no DISPLAY, or one
    # inherited from a previous Desktop Mode session. Prefer live Steam's Xwayland.
    GRAPHICS_KEYS = ("DISPLAY", "XAUTHORITY", "WAYLAND_DISPLAY", "GAMESCOPE_WAYLAND_DISPLAY",
                     "XDG_CURRENT_DESKTOP", "XDG_SESSION_DESKTOP", "XDG_SESSION_TYPE",
                     "SteamDeck", "PULSE_SERVER", "PIPEWIRE_REMOTE")

    @classmethod
    def graphics_values(cls, raw, sep):
        allowed = set(cls.GRAPHICS_KEYS)
        result = {}
        for item in raw.split(sep):
            key, mark, value = item.partition("=")
            if mark and key in allowed and value and len(value) <= 4096 and "\n" not in value:
                result[key] = value
        return result

    @staticmethod
    def live_display(value):
        match = re.fullmatch(r":([0-9]+)(?:\.[0-9]+)?", value or "")
        return bool(match and Path("/tmp/.X11-unix", "X" + match.group(1)).exists())

    def steam_graphics(self, proc=Path("/proc")):
        candidates = []
        for entry in proc.iterdir():
            if not entry.name.isdigit():
                continue
            try:
                if entry.stat().st_uid != self.uid or (entry / "comm").read_text().strip() not in ("steam", "steamwebhelper"):
                    continue
                # Read only same-user Steam's environment, keep only the allowlisted
                # display/audio fields. Never log the environment or other values.
                data = self.graphics_values((entry / "environ").read_bytes().decode("utf-8", "replace"), "\0")
                if not data.get("DISPLAY"):
                    continue
                gaming = ("gamescope" in data.get("XDG_CURRENT_DESKTOP", "").lower()
                          or "gamescope" in data.get("XDG_SESSION_DESKTOP", "").lower()
                          or bool(data.get("GAMESCOPE_WAYLAND_DISPLAY")))
                rank = (self.live_display(data["DISPLAY"]), gaming, (entry / "comm").read_text().strip() == "steam")
                candidates.append((rank, data))
            except (OSError, ValueError):
                continue
        return max(candidates, key=lambda item: item[0])[1] if candidates else {}

    def launch_graphics(self, env):
        try:
            manager = subprocess.check_output(["systemctl", "--user", "show-environment"], env=env, timeout=5,
                                              stderr=subprocess.DEVNULL, text=True)
            manager = self.graphics_values(manager, "\n")
        except (OSError, subprocess.SubprocessError):
            manager = {}
        try:
            steam = self.steam_graphics()
        except OSError:
            steam = {}
        inherited = {k: env[k] for k in self.GRAPHICS_KEYS if env.get(k)}
        # Prefer Steam's actual local X display when present. Do not mix an
        # Xauthority from a different session with its display.
        choices = (steam, manager, inherited)
        chosen = next((g for g in choices if self.live_display(g.get("DISPLAY"))), None)
        if chosen is None:
            chosen = next((g for g in choices if g.get("DISPLAY")), None)
        if not chosen:
            raise RemoteError("No graphical session found. Prism needs the active Gaming Mode X11 display.")
        return chosen

    def unit_state(self, env):
        try:
            return subprocess.run(["systemctl", "--user", "is-active", UNIT+".service"],
                                  env=env, timeout=4, capture_output=True, text=True).stdout.strip()
        except (OSError, subprocess.SubprocessError):
            return "unknown"

    def launch_failure(self, env):
        # Do not return raw logs to frontend; they can contain paths or personal data.
        try:
            log = subprocess.check_output(["journalctl", "--user", "-u", UNIT+".service", "-b", "-n", "35",
                                           "--no-pager", "-o", "cat"], env=env, timeout=5,
                                          stderr=subprocess.DEVNULL, text=True).lower()
        except (OSError, subprocess.SubprocessError):
            log = ""
        if any(x in log for x in ("headlessexception", "can't connect to x11", "cannot open display",
                                  "no x11 display", "failed to connect to x server", "unable to open a display")):
            return "Prism could not connect to the Gaming Mode display. The background app did not start."
        if any(x in log for x in ("keyring", "org.freedesktop.secrets", "secret-tool")):
            return "Prism did not start successfully; its log mentions the Linux keyring. Check the user journal."
        state = self.unit_state(env)
        if state in ("inactive", "failed", "deactivating"):
            return "Prism's background service exited before connecting. Check its user journal."
        return "Prism started but did not become ready. Check its user journal for the startup error."

    def launch(self):
        current = self.state()
        if current["status"] == "connected":
            return self._wait()
        env = self._env()
        try:
            location = subprocess.check_output(["flatpak","info","--show-location",APP],env=env,timeout=8,stderr=subprocess.DEVNULL,text=True).strip()
            if not (Path(location) / "files/share/prism-decky-background").is_file():
                raise RemoteError("Install Prism Flatpak Background Preview 1 first. Your older Flatpak will not be launched.")
            running = subprocess.check_output(["flatpak","ps","--columns=application"],env=env,timeout=8,stderr=subprocess.DEVNULL,text=True)
            if APP in running.split() or self.unit_state(env) in ("active", "activating", "reloading"):
                return self._wait(env)
            graphics = self.launch_graphics(env)
            command = ["systemd-run","--user","--collect","--unit="+UNIT,"--property=Type=exec"]
            # Remove inherited graphical variables absent from the selected session,
            # particularly a stale XAUTHORITY. Only affect this transient unit.
            missing = [key for key in self.GRAPHICS_KEYS if key not in graphics]
            if missing:
                command.append("--property=UnsetEnvironment="+" ".join(missing))
            for key in ("HOME", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS"):
                if env.get(key):
                    command.append("--setenv="+key+"="+env[key])
            for key, value in graphics.items():
                command.append("--setenv="+key+"="+value)
            command += ["/usr/bin/flatpak","run",APP,"--decky-background"]
            result = subprocess.run(command,env=env,timeout=10,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            if result.returncode:
                raise RemoteError("Could not start the Prism user service. Check the systemd user journal.")
        except (OSError, subprocess.SubprocessError):
            raise RemoteError("Could not launch the installed background-compatible Flatpak.")
        return self._wait(env, started=True)

    def _wait(self, env=None, started=False):
        end = time.monotonic() + 35
        check_at = time.monotonic() + 5
        while time.monotonic() < end:
            result = self.state()
            if result["status"] == "connected" and result.get("ready"):
                return result
            if started and env is not None and time.monotonic() >= check_at:
                if self.unit_state(env) in ("inactive", "failed", "deactivating"):
                    raise RemoteError(self.launch_failure(env))
                check_at = time.monotonic() + 3
            time.sleep(.5)
        raise RemoteError(self.launch_failure(env) if env is not None else
                          "Prism is running but its player did not become ready.")

    def control(self, action, value=None):
        if action not in ACTIONS | {"like", "open", "hide", "quit"}:
            raise RemoteError("Unsupported playback action.")
        if action == "quit":
            self._request("quit")
            return {"status":"idle"}
        # A volume adjustment can go straight to the authenticated bridge.
        # No separate state round trip, and never starts the player.
        if action == "volume":
            if type(value) is not int or not 0 <= value <= 100:
                raise RemoteError("Invalid playback value.")
            return self._state(self._request(action, value=value))
        if action in ("hide","pause","next","previous","shuffle","repeat","seek","like"):
            if self.state()["status"] != "connected":
                raise RemoteError("Start Prism first.")
        else:
            result = self.launch()
            if action == "play" and not result["player"]["song"]:
                return {**result,"message":"No saved track. Search or choose a playlist to start music."}
        if action in ("seek","volume") and (type(value) is not int or not 0 <= value <= (100 if action == "volume" else 86400000)):
            raise RemoteError("Invalid playback value.")
        return self._state(self._request(action, value=value))

    def jump(self, index):
        if type(index) is not int or index < 0:
            raise RemoteError("Invalid queue position.")
        return self._state(self._request("jump", index=index))

    @staticmethod
    def _summaries(tracks):
        return [{"index":i, **song_summary(song)} for i,song in enumerate(tracks) if isinstance(song,dict)]

    def search(self, query):
        if not isinstance(query,str) or not query.strip() or len(query)>300:
            raise RemoteError("Enter a song or artist.")
        self.launch()
        self.results = self._request("search",query=query.strip()).get("songs",[])[:25]
        return {"status":"results","songs":self._summaries(self.results)}

    def library(self):
        self.launch()
        data = self._request("library")
        self.collection = data.get("songs",[])[:150]
        self.playlists = data.get("playlists",[])[:100]
        return {"status":"library","songs":self._summaries(self.collection),
                "playlists":[{"index":i,"title":str(p.get("title","Playlist"))[:300]} for i,p in enumerate(self.playlists)]}

    def playlist(self,index):
        if type(index) is not int or not 0 <= index < len(self.playlists):
            raise RemoteError("Choose a playlist from your library.")
        self.collection = self._request("playlist",id=self.playlists[index]["id"]).get("songs",[])[:150]
        return {"status":"collection","songs":self._summaries(self.collection)}

    def play_result(self,index,mode="now"):
        if type(index) is not int or not 0 <= index < len(self.results) or mode not in ("now","next","later"):
            raise RemoteError("Choose a valid search result.")
        self.launch()
        return self._state(self._request("playSong",song=self.results[index],mode=mode))

    def play_collection(self,index):
        if type(index) is not int or not 0 <= index < len(self.collection):
            raise RemoteError("Choose a track from the current collection.")
        return self._state(self._request("playCollection",index=index))


class Plugin:
    async def _main(self):
        # Decky sets this to the user's plugin-specific settings directory.
        self.client = Background()
        self.lock = asyncio.Lock()

    async def _run(self, method, *args):
        async with self.lock:
            try:
                return await asyncio.to_thread(getattr(self.client, method), *args)
            except RemoteError as e:
                return {"status": "error", "message": str(e)}
            except (OSError, ValueError, TypeError, KeyError):
                return {"status": "error", "message": "Prism Decky could not complete the request."}

    async def get_state(self):
        return await self._run("state")

    async def control(self, action, value=None):
        return await self._run("control", action, value)

    async def jump(self, index):
        return await self._run("jump", index)

    async def search(self, query):
        return await self._run("search", query)

    async def library(self):
        return await self._run("library")

    async def playlist(self, index):
        return await self._run("playlist", index)

    async def play_result(self, index, mode="now"):
        return await self._run("play_result", index, mode)

    async def play_collection(self, index):
        return await self._run("play_collection", index)
