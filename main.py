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

class Plugin:
    async def _main(self):
        # Decky sets this to the user's plugin-specific settings directory.
        self.client = Client(Path(os.environ["DECKY_PLUGIN_SETTINGS_DIR"]) / "pairing.json")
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

    async def discover(self):
        return await self._run("discover")

    async def pair(self, address, code):
        return await self._run("pair", address, code)

    async def control(self, action, value=None):
        return await self._run("control", action, value)

    async def jump(self, index):
        return await self._run("jump", index)

    async def forget(self):
        return await self._run("forget")
