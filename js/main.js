window.addEventListener('load', () => {
  Ctl.init();
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2), ui = document.getElementById('ui');
  window.__textRes = Math.max(1, Math.ceil(Math.min(innerWidth * dpr() / W, innerHeight * dpr() / H)));
  // every Text is rendered at the real screen resolution so UI text stays sharp
  const _text = Phaser.GameObjects.GameObjectFactory.prototype.text;
  Phaser.GameObjects.GameObjectFactory.prototype.text = function (...a) { const t = _text.apply(this, a); t.setResolution(window.__textRes || 2); return t; };
  const camP = Phaser.Cameras.Scene2D.Camera.prototype, _shake = camP.shake, _flash = camP.flash;      // accessibility: Settings.reduceMotion disables shakes + flashes everywhere
  camP.shake = function (...a) { return Settings.reduceMotion ? this : _shake.apply(this, a); };
  camP.flash = function (...a) { return Settings.reduceMotion ? this : _flash.apply(this, a); };
  const game = new Phaser.Game({
    type: Phaser.AUTO, width: Math.floor(innerWidth * dpr()), height: Math.floor(innerHeight * dpr()), parent: 'game', backgroundColor: '#05060c', pixelArt: true, roundPixels: true,
    scale: { mode: Phaser.Scale.NONE },
    scene: [PreloadScene, TitleScene, CutsceneScene, CharSelectScene, WorldScene, BattleScene, CreditsScene, UIScene],
  });
  window.__game = game;
  const fit = () => {                           // canvas = real device pixels; DOM menus follow the 16:9 design area
    const d = dpr(), w = Math.floor(innerWidth * d), h = Math.floor(innerHeight * d);
    if (game.scale.width !== w || game.scale.height !== h) game.scale.resize(w, h);
    const cv = game.canvas; if (cv) {
      cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
      cv.style.left = '0'; cv.style.top = '0'; cv.style.position = 'absolute';
      cv.style.imageRendering = 'pixelated'; cv.style.setProperty('image-rendering', 'crisp-edges');
      cv.style.transform = 'translateZ(0)';
    }
    const s = Math.min(innerWidth / W, innerHeight / H); ui.style.transform = `scale(${s})`; ui.style.left = (innerWidth - W * s) / 2 + 'px'; ui.style.top = (innerHeight - H * s) / 2 + 'px';
    window.__textRes = Math.max(1, Math.ceil(Math.min(w / W, h / H)));
  };
  window.addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit); document.addEventListener('webkitfullscreenchange', fit); window.addEventListener('orientationchange', () => setTimeout(fit, 250));
  if (window.visualViewport) visualViewport.addEventListener('resize', fit);                 // mobile browser bars appearing/disappearing
  const watchDpr = () => { const m = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`); const cb = () => { fit(); watchDpr(); }; m.addEventListener ? m.addEventListener('change', cb, { once: true }) : 0; };   // browser zoom / moving the window to another monitor
  watchDpr(); setInterval(fit, 400); fit();
  const de = document.documentElement, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, canFs = !!(de.requestFullscreen || de.webkitRequestFullscreen);
  const toggleFs = () => {
    if (fsOn()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const rq = de.requestFullscreen || de.webkitRequestFullscreen; if (!rq) return;
    const p = rq.call(de); const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  };
  const mute = document.getElementById('btn-mute'), fs = document.getElementById('btn-fs');
  if (!canFs) fs.style.display = 'none';                                  // iPhone Safari has no fullscreen API (use Add to Home Screen)
  fs.onclick = () => { toggleFs(); fs.blur(); };
  mute.onclick = () => { Sfx.init(); mute.textContent = Sfx.toggleMute() ? '🔇' : '🔊'; mute.blur(); };
  const unlock = () => { Sfx.init(); Music.retry(); };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(t => window.addEventListener(t, unlock, { passive: true }));   // Android Chrome only counts pointerup/touchend as a user gesture
  // phones: first real tap -> fullscreen + landscape lock (the browser bars eat a third of a landscape screen); the button toggles it back
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  if (coarse && canFs) window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' && !fsOn() && !window.__fsTried) { window.__fsTried = true; toggleFs(); } }, { passive: true });
  // keep the screen awake while playing, and pause the audio when the tab is hidden
  let wake = null; const getWake = () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { wake = l; l.addEventListener('release', () => { if (wake === l) wake = null; }); }).catch(() => {}); } catch (e) {} };
  window.addEventListener('pointerup', () => { if (!wake) getWake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    const c = Sfx.ctx; if (document.visibilityState === 'hidden') { if (c && c.state === 'running') c.suspend().catch(() => {}); if (Ctl.releaseTouch) Ctl.releaseTouch(); }
    else { if (c && c.state !== 'running') c.resume().catch(() => {}); getWake(); }
  });
  window.addEventListener('keydown', e => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.key === 'f' || e.key === 'F' || e.key === 'F11') { e.preventDefault(); toggleFs(); }
    if (e.key === 'm' || e.key === 'M') mute.textContent = Sfx.toggleMute() ? '🔇' : '🔊';
  });
});
