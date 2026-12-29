# Prism Decky — background preview

Experimental, unofficial Decky mini-player for Yigder's Prism Music. Requires the matching **Prism Flatpak Background Preview 1** from the `decky-background-preview` branch of chewygander/Prism. It will not launch the older Flatpak.

Install the matching Flatpak bundle with `flatpak install --user --bundle PATH_TO_BUNDLE` after quitting Prism. It updates the existing Flatpak app ID; the existing data and sign-in stay in the same place. Install the accompanying ZIP via Decky's developer settings. Both builds are experimental: keep Preview 3 and the original Decky ZIP for rollback. To roll back install the old bundle again (you may need to uninstall the app first, **without** --delete-data); reinstall the previous Decky ZIP.

Open the panel in Gaming Mode. Play / resume automatically starts Prism without a visible window, as a transient systemd **user** service independent of the running game. If there is no saved queue, search or open Your playlists or Liked songs. Select a playlist and choose Play all or a track to start its queue. Stop Prism (under Playback options) quits it. For the full app, stop the background player first and open Prism normally. Closing the QAM does not stop playback.

No browser pairing or additional LAN port is needed. The bridge listens only on 127.0.0.1, uses a per-process random token in a mode-0600 file, and reuses Prism's own player and account. Normal Prism browser remote settings are unchanged. The existing keyring must be available to Prism in Gaming Mode; no credentials are copied or stored by the plugin.

Automated protocol and UI smoke tests are not Steam hardware tests. Test desktop launch, Gaming Mode launch, saved queue, search, playback through a game, library and account persistence, closing and reopening the QAM, and Stop Prism. If the app cannot start, inspect `journalctl --user -u prism-decky-background -n 100 --no-pager` (redact personal data before sharing). If the keyring is unavailable, verify sign-in using Prism's full UI as before.

## Preview 2

Automatic launch now prefers the active Steam X11 display over stale Desktop Mode variables. Startup errors identify display, keyring, or service-exit problems without exposing the raw journal. The matching Flatpak Background Preview 1 is unchanged. If launching still fails, after the attempt run `journalctl --user -u prism-decky-background.service -b -n 40 --no-pager` in Konsole. Redact personal information before sharing.

## Preview 3

A redesigned music panel with larger centered cover art, five compact playback controls, dedicated search/playlists/liked songs/queue pages, and a volume control. The Preview 2 Python backend and Flatpak are unchanged.

## Preview 4

Removed Open full Prism and Hide full Prism from the Decky panel because Gaming Mode does not reliably foreground a background-started window. Stop Prism remains in Playback options. No changes to the background launcher, bridge, or Flatpak.

## Preview 5

Volume responds immediately to controller input without disabling the slider or waiting for the bridge. Rapid adjustments coalesce into a single latest pending value; failed requests revert to the last confirmed volume. No launcher or Flatpak changes.

## Preview 6

Replaced the Steam slider with a direct controller volume stepper and progress meter. Focus either volume button, press left/right to adjust, or press select on the minus/plus button; touch buttons work too. Volume changes use one authenticated local bridge call rather than a preliminary state request. Uses Yigder’s original Prism icon from the native Linux package (resized for the plugin). The Flatpak and playback launcher are unchanged.

## Preview 7

Keep an acknowledged volume target displayed while Prism asynchronously publishes its updated player state. Old bridge replies and polls no longer briefly undo the adjustment; the normal state refresh reconciles once it matches or after a four-second grace period. Failed requests still return to the last acknowledged value. No changes to the Flatpak, playback, or background service.
