# Prism Decky — 0.1.0 Preview 1 (unofficial)

A mini player companion for Prism Music 1.9.2 Flatpak Preview 3 by chewygander, based on Yigder's existing paired Web Remote API v1. This is a separate plugin, not a modified Prism build. Requires Decky Loader and a running Prism instance with its Web Remote feature. The plugin is not a player itself and does not guarantee background playback when Steam suspends the application.

## Install and pair on Bazzite

1. Download the **Prism-Decky-0.1.0-preview.1.zip** file onto your handheld. Do not unpack it.
2. In Gaming Mode, open Decky (plug icon), then its settings gear. Enable Decky Developer Mode under General if necessary.
3. In Developer, find Install Plugin from ZIP File, select the downloaded archive, approve installation and open Prism Decky.
4. Start the existing Prism Flatpak. In Prism Settings, find the section for speakers, TVs and browser and enable **Control from a browser**. Note its address and six-digit pairing code. This is different from the phone account sign-in code.
5. Return to Decky, open Prism Decky, choose **Find Prism on this handheld**, then enter the browser code and select Pair with Prism. If discovery fails, type the exact address shown by Prism instead.
6. Play a track in Prism. Reopen Decky and test Previous, Play/Pause, Next, seek, volume, shuffle, repeat and Up next. Test closing and reopening Decky while Prism remains running, and then reopening Prism. If Wi-Fi changes the local address, you may need to pair again.
7. Leave Prism running while using its mini player. Try switching to a game while music is playing; Steam may suspend Prism. This preview does not bypass Steam's process management.

Use Disconnect and revoke pairing to remove the saved pairing and revoke the remote key. If Prism is not reachable, remove the Prism Decky entry from Prism's paired browsers list when you can access Prism again.

## Verification / limitations

- The backend protocol was checked against the source at chewygander/Prism commit 03ce075ed2cdefa9214ec9152d00f568d67c895e.
- Unit tests exercise the backend with a local mock Prism server and synthetic track metadata, not actual Prism or Steam. A separate JS smoke test checks the frontend initialization using simulated Decky globals.
- The included no-dependency test bundle uses a compatibility adapter matching the publicly documented Decky API v2 connection contract. It has not been built with the official npm packages in this environment or installed on a real Decky device. The standard Rollup build is included for future releases.
- Controller focus, Steam keyboard, remote discovery on Bazzite, album art loading, and real-game switching still require hardware testing. Decky native components are used for focus navigation; no controller-specific glyphs are hardcoded.
- Only controls supported by Prism's Web Remote are exposed. Liking tracks and starting Prism from Decky are not supported in this preview. Music remains inside Prism.
- Prism's built-in remote uses HTTP on the home network. Enable it only on a trusted network. The plugin connects only to an IPv4 address assigned to the same handheld (or loopback), never to a remote host. It does not follow redirects or use proxies. The only saved secret is Prism's random remote-control pairing cookie (file mode 0600). No YouTube credentials are read. Disconnect revokes it when Prism is reachable.
- No root flag or system modifications are required.

## Development

Use Node 22 or newer, npm, and Python 3.9+ on a development machine.

```sh
npm install
npm run build
python3 -m unittest discover -s tests -v
node --check dist/index.js
```

The included `build-preview.py` regenerates the dependency-free test bundle, and its specific smoke test is `node tests/test_frontend.mjs`. Prefer the official Rollup build for release distribution. Package the plugin directory with `plugin.json`, `package.json`, `main.py` and `dist/index.js` at the top of the plugin folder in a ZIP.

References: [Prism](https://github.com/Yigder/Prism), [Decky plugin template](https://github.com/SteamDeckHomebrew/decky-plugin-template), [Decky loader API](https://github.com/SteamDeckHomebrew/loader-api).

## Downloads

[GitHub releases](https://github.com/chewygander/Prism-Decky/releases) contains the versioned preview ZIP once its build finishes. The [Actions tab](https://github.com/chewygander/Prism-Decky/actions) provides build/test status and artifacts. CI publishes a new pre-release only when the version in package.json is a new preview version; it does not replace an existing release.

In Gaming Mode, launch Prism through your existing Steam shortcut first. The plugin is a remote for that running process, not a separate music player. Desktop Mode playback is not guaranteed to survive switching to Gaming Mode.
