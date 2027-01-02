# Headless browser tests (Playwright)
Needs: `pip install playwright && playwright install chromium`, and the game served on :8000 (`./start.sh`).
- `combat_bot.py`  - plays Krampus/Flodur/King with a simple bot (Guard on charge, heals when low); prints WON/LOST.
- `ending_flow.py` - jumps to the reunion, mashes Enter through the dialogue + ending cutscene to the credits; fails on any page error.
Note: software GL runs ~7-18 fps, and Phaser clamps frame time, so the game plays in slow motion there (timings are not representative).
- `input_checks.py` - phone landscape/portrait (pad visibility, joystick, A button, pad hiding under dialogue/menus), fake gamepad, dialogue portrait + text-layout (winter + dark theme, speech + narration), install manifest/icons, settings (text speed, reduce motion, persistence); prints PASS/FAIL, exits non-zero on failure.
  Sets story flags before World loads; phone check runs at DPR 1 because software GL at 2x is ~3 fps.

### Offline download
Run `python3 tools/browser_tests/offline.py` with Playwright and Chromium installed.
It starts its own disposable servers at the site root and under `/krampus/`.
It covers low storage, file integrity, a cold offline launch, loading a save,
lake and battle audio, missing and corrupt files, stalled registration and
update checks, late replies, retrying during installation, a dropped repair request,
activation before listener setup, overlapping checks and repairs, interrupted
updates, verified file reuse, deferred activation,
and removal with another tab playing. It checks that saves, settings and unrelated
caches survive removal.
