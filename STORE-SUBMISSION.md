# Decky Plugin Store readiness

This is a preparation checklist, not a submitted or approved plugin.

- [x] Public plugin source and versioned release.
- [x] Bazzite Gaming Mode manual test of Preview 7; 1.0.0 is the same implementation.
- [x] Python bridge and frontend automated tests.
- [x] Document the companion x86_64 Flatpak and corresponding source.
- [x] Author selected GPL-3.0-or-later; LICENSE included.
- [ ] Verify all dependency notices required for the official build.
- [ ] Verify the official Decky build path and generate a reproducible pnpm v9 lockfile.
- [ ] Arrange actual SteamOS testing on the channels required by the review team. Bazzite is not SteamOS.
- [ ] Ask Decky maintainers about AI-assisted development and the companion Flatpak requirement. This plugin was developed with ChatGPT assistance, but no LLM is required or used at runtime. The store's published policy rejects LLM-based code; do not assume this plugin is eligible or conceal its development history.
- [ ] If maintainers confirm eligibility and requirements are met, open a plugin-database PR adding this repository as a submodule pinned to the reviewed release commit.

Official guidance:
- https://github.com/SteamDeckHomebrew/wiki/blob/main/plugin-dev/submitting-plugins.md
- https://github.com/SteamDeckHomebrew/wiki/blob/main/plugin-dev/review-and-testing.md
- https://github.com/SteamDeckHomebrew/decky-plugin-database
