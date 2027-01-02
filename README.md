# KRAMPUS: The Naughty List

A top-down pixel RPG with turn-based combat, set in a snowy taiga village. Two siblings visit their grandmother for Christmas. One angry letter to Santa later, one of them is taken by Krampus.

**Stack:** JavaScript + [Phaser 3](https://phaser.io) (vendored in `vendor/`). No build step, no npm install. Version 0.3.0.
**Creator:** Ibraheem Mohammed Basheer, Technical Team, FOSS Club TKMCE.
**Status:** playable end to end (about 20-30 minutes). This repository is the FOSS Club TKMCE's first open-source competition project: find bugs, fix them, polish, add features.

## Run it
```
sh start.sh          # or start.bat on Windows, or: python3 -m http.server 8000
```
Open http://localhost:8000. A web server is required; double-clicking `index.html` will not load assets.
GitHub Pages: Settings -> Pages -> Deploy from branch -> `main` / root. All paths are relative and `.nojekyll` is included.
Phones: open in landscape; an on-screen pad appears automatically.

## Offline play
On HTTPS or localhost, choose **Make available offline** on the title screen. Wait for
**Ready offline**, then reopen the same game URL in the same browser. The download
includes both audio formats and areas you haven't visited. If files are missing
or damaged, reconnect and choose **Repair download**. If a step stalls for 30
seconds, retry from the title screen. Progress extends the download timer. The
browser may still be finishing the install, so retrying checks its current state
first. If the browser removed all site data, open the game online and download again.

The browser checks for updates on visits. You can also choose **Check for updates**.
Files that match the new release's hashes are copied locally. Updates still need
room for a second copy until all tabs close. A failed update leaves the current
copy in place. Once you see **Update ready**, close all game tabs and reopen.
Close other game tabs before choosing **Remove download** so an active session
keeps access to its files. Removal preserves your saves and settings.

After changing runtime files or the service worker, run `python3 tools/offline_files.py`
and commit the regenerated `offline-files.js`. CI checks the inventory. Starting the
game still requires no build step.

## Controls
| Action | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Move / run | Arrows or WASD / Shift | Stick or D-pad / X | Left stick / RUN |
| Talk / confirm | E, Space, Enter | A | A |
| Menu | Esc, I, Tab | Start / B | MENU |
| Phone | P | Y | phone button |
| Fullscreen / Mute | F / M | | on-screen buttons |

Keys are rebindable in Settings. Dev tools (2x speed, free flight): add `?dev=1` to the URL, then F6/F7/F8.

## Contributing
Read `CONTRIBUTING.md`, then check the [Issues Tab](https://github.com/tkmfoss/krampus/issues) for open bugs and tasks. Do not open duplicate issues for already-listed tasks.

## Project layout
```
index.html  start.sh  start.bat  package.json  manifest.webmanifest
vendor/    Phaser 3 and its licence
js/config.js, js/main.js
js/core/   state.js (save/load, inventory) audio.js menu.js (HTML menus) settings.js (input) devtools.js
js/data/   maps.js items.js (items, skills, enemies, quests) dialogue.js story_staging.js credits.js assets_manifest.js (generated)
js/scenes/ Preload Title Cutscene CharSelect UI World Battle Credits
assets/    art and audio    tools/ Python asset and test scripts    docs/ documentation
```
More: `docs/DESIGN.md` (as built), `docs/ASSETS.md`, `docs/TESTING.md`, `docs/LICENSING.md`, `docs/DESIGN_BIBLE.md` (original brief, historical).

## Tests
`tools/browser_tests/` holds headless-Chromium checks (needs `pip install playwright && playwright install chromium`, game served on :8000). See `tools/browser_tests/README.md`.

## Licence
Code: MIT (`LICENSE`). Art, story text and audio: CC BY 4.0 (`LICENSE-ASSETS.md`). Phaser: MIT (`vendor/PHASER_LICENSE.txt`). Everything may be edited and reused with credit. Details and provenance: `docs/LICENSING.md`.

---

## 🚀 FOSSSoC Season 1 Contribution Guidelines

This repository is an official project for **FOSSSoC Season 1 (December Phase: Dec 1 – Dec 31)** hosted by **[TKM FOSS](https://github.com/tkmfoss)**.

- 📋 **Active Issues:** Browse open challenges on the [Issues Tab](https://github.com/tkmfoss/krampus/issues) (tagged `soc-s1`).

### 1. How to Claim an Issue
1. Browse open issues tagged with `soc-s1`.
2. Comment `/claim` on an unassigned issue.
3. Our automated bot will assign you if you meet the eligibility criteria.
4. 🛡️ **Author Priority (24h):** Issue authors get 24 hours of exclusive first rights to claim their own newly reported issue (unless they comment `/pass` or it is tagged `up-for-grabs`).
5. ⚠️ **1-Issue Rule:** You can only have **ONE active claimed issue at any time** across all FOSSSoC repositories. You must have your pull request merged or closed before claiming another.
6. ⏳ **Tiered Inactivity Window:** You have **3 days (72 hours)** for Easy issues, and **5 days (120 hours)** for Medium and Hard issues to open a pull request. If no PR is opened in time, the bot automatically unassigns the issue.

### 2. How to Submit Your Solution
1. Fork this repository to your personal GitHub account.
2. Branch from `main` (`fix/short-name` or `feature/short-name`), test via `sh start.sh` in the browser (zero console errors), and verify `check` workflow checks pass (`node --check js/*.js js/*/*.js`).
3. Open a Pull Request targeting `main` of `tkmfoss/krampus`.
4. 🔗 **CRITICAL:** Include `Fixes #<issue_number>` in your pull request description so the issue closes on merge and the leaderboard tracks your score!

### 3. Scoring & Points

| Difficulty | Tag | Points | Description |
|---|---|---|---|
| 🟢 Easy | `level:easy` | **10 pts** | Small dialogue, UI, input, or map fixes (`E1–E10`) |
| 🟡 Medium | `level:medium` | **25 pts** | Inventory, battle, save migration, or UI edge cases (`M1–M12`) |
| 🔴 Hard | `level:hard` | **50 pts** | Quest markers, new content/art, offline mode, perf, tests (`H1–H10`) |

- ⚡ **Early Bird Bonus:** **+5 bonus points** on your earliest scored PR opened during Week 1 (December 1 – December 7).
- 🌟 **Quality Bonus:** **+5 bonus points** for clean, well-tested code/assets with thorough PR descriptions (awarded via `quality:excellent` label).
- 🛑 **Repository Cap:** Maximum of **5 scored PRs** per repository.
