"""Run with Playwright Chromium. Uses disposable copies, profiles and local servers."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import sys
import tempfile
from threading import Event, Thread

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from offline_files import ROOT, generate


class GameServer(SimpleHTTPRequestHandler):
    def do_GET(self):
        self.server.requests.append(self.path)
        if self.path.endswith('/assets/audio/music_lake.ogg'):
            self.server.release_track.wait(timeout=20)
        # Drop the connection halfway through fetching a new release.
        if self.server.interrupt and self.path.endswith('/css/style.css'):
            self.server.disconnected = True
        if not self.server.disconnected:
            super().do_GET()

    def log_message(self, *args):
        pass


def exercise(browser, root, url, server):
    ctx = browser.new_context()
    errors = []
    ctx.on('weberror', lambda e: errors.append(str(e.error)))

    def title(suffix=''):
        page = ctx.new_page()
        page.goto(url + suffix)
        page.locator('#offline').wait_for()
        return page

    def see(page, text):
        try:
            page.locator('#offline').get_by_text(text).first.wait_for(timeout=15000)
        except Exception:
            print(page.locator('#offline').inner_text(), errors)
            raise

    def capture_timeout(page):
        # Advance only the current offline watchdog, leaving Phaser's timers alone.
        page.evaluate("""() => {
          const timer = window.setTimeout;
          window.setTimeout = (fn, ms, ...args) => {
            if (ms === 30000) window.expire = () => { window.setTimeout = timer; fn(); };
            return timer(fn, ms, ...args);
          };
        }""")

    def stall_once(page, method):
        capture_timeout(page)
        page.evaluate("""method => {
          const target = method === 'register' ? navigator.serviceWorker : ServiceWorkerRegistration.prototype;
          const original = target[method];
          target[method] = () => new Promise(resolve => {
            target[method] = original;
            window.release = resolve;
          });
        }""", method)

    p = title()
    see(p, 'Make available offline')
    assert not p.evaluate('navigator.serviceWorker.controller')
    p.evaluate("""async () => {
      await caches.open('unrelated');
      Game.newGame('sister');
      for (let i = 1; i <= 3; i++) { Game.S.coins = i; Game.save(i); }
      Settings.setVol('music', 0.4);
    }""")
    saves = p.evaluate('({...localStorage})')
    assert len(saves) == 4
    # A delayed registration must not overwrite the next attempt.
    stall_once(p, 'register')
    p.get_by_text('Make available offline').click()
    p.wait_for_function('!!window.release')
    p.evaluate('expire()')
    see(p, 'Download timed out')
    # Insufficient storage must not lock players out of online play.
    cdp = ctx.new_cdp_session(p)
    origin = p.evaluate('location.origin')
    cdp.send('Storage.overrideQuotaForOrigin', {'origin': origin, 'quotaSize': 1024 * 1024})
    p.get_by_text('Make available offline').click()
    see(p, 'Download failed')
    assert p.evaluate("__game.scene.isActive('Title')")
    p.evaluate('release(null); delete window.release')
    see(p, 'Download failed')
    assert p.evaluate('caches.keys()') == ['unrelated']
    cdp.send('Storage.overrideQuotaForOrigin', {'origin': origin})
    # Even HTTP 200 is a failure when the file doesn't match the release.
    track = root / 'assets/audio/music_lake.ogg'
    original = track.read_bytes()
    track.write_bytes(b'truncated')
    p.get_by_text('Make available offline').click()
    see(p, 'Download failed')
    assert p.evaluate("__game.scene.isActive('Title')")
    track.write_bytes(original)
    # Hold one track until another tab has joined the same installation.
    server.release_track.clear()
    capture_timeout(p)
    p.get_by_text('Make available offline').click()
    see(p, 'Downloading ·')
    late = title('index.html')
    see(late, re.compile(r'Downloading · [1-9][0-9]?%'))
    p.evaluate('expire()')
    see(p, 'Download timed out')
    p.get_by_text('Make available offline').click()
    see(p, 'Downloading ·')
    server.release_track.set()
    see(late, 'Ready offline')
    late.close()
    see(p, 'Ready offline')
    assert p.evaluate("!document.activeElement.closest('#offline')")
    # Finish activation just before the panel attaches its listener. No further
    # statechange is coming, so the panel has to re-read the state immediately.
    p.evaluate("""async () => {
      const worker = (await navigator.serviceWorker.getRegistration()).active;
      Object.defineProperty(worker, 'state', { configurable: true, value: 'activating' });
      worker.addEventListener = function (type, ...args) {
        if (type === 'statechange') {
          delete this.state;
          delete this.addEventListener;
          window.activatedEarly = true;
        }
        return EventTarget.prototype.addEventListener.call(this, type, ...args);
      };
      window.dispatchEvent(new Event('focus'));
    }""")
    p.wait_for_function('window.activatedEarly')
    see(p, 'Ready offline')
    stall_once(p, 'update')
    p.get_by_text('Check for updates').click()
    p.wait_for_function('!!window.release')
    p.evaluate('expire()')
    see(p, 'Offline check timed out')
    p.get_by_text('Retry').click()
    see(p, 'Up to date')
    p.evaluate('release(); delete window.release')
    see(p, 'Up to date')
    assert p.evaluate("!document.activeElement.closest('#offline')")
    # Keep the pointer clear of the labels while Phaser updates their hit areas.
    p.mouse.move(1, 1)
    p.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    selected = p.evaluate("__game.scene.getScene('Title').sel")
    p.keyboard.press('ArrowDown', delay=100)
    p.wait_for_function("start => __game.scene.getScene('Title').sel !== start", arg=selected)
    p.keyboard.press('w', delay=100)
    p.wait_for_function("start => __game.scene.getScene('Title').sel === start", arg=selected)
    p.keyboard.press('Escape')
    p.locator('#menu').wait_for()
    p.keyboard.press('Tab')
    assert not p.locator('#offline').is_visible()
    assert p.evaluate("!document.activeElement.closest('#offline')")
    p.keyboard.press('Escape')
    see(p, 'Ready offline')
    v1 = p.evaluate('KRAMPUS_FILES.version')
    cdp.send('Network.clearBrowserCache')
    p.close()
    ctx.set_offline(True)
    failed = []
    ctx.on('requestfailed', lambda req: failed.append(req.url))
    battle = title('?dev=1')
    see(battle, 'Ready offline')
    battle.evaluate('Sfx.init(); Menu.askLoad(2)')
    battle.wait_for_function("__game.scene.isActive('World') && Game.S.coins === 2")
    battle.evaluate("__game.scene.getScene('World').scene.restart({map:'lake', spawn:'west'})")
    battle.wait_for_function("Game.S.map === 'lake' && !!Sfx.mbuf.lake")
    battle.evaluate("""__game.scene.getScene('World').startBattle({
      id:'offline', enemies:['gingerbread'], bg:'forest'
    })""")
    battle.wait_for_function("__game.scene.isActive('Battle') && !!Sfx.mbuf.battle")
    assert battle.evaluate("__game.textures.exists('battle_bg_forest') && !!Sfx.buf.hit")
    assert battle.evaluate("fetch('assets/audio/music_lake.m4a').then(r => r.ok)")
    assert not failed, failed
    print(url, 'offline save, lake and battle OK', flush=True)

    ctx.set_offline(False)
    p = title('index.html')
    see(p, 'Ready offline')
    # The worker must leave unrelated URLs, even on the same host, alone.
    (root / 'other.txt').write_text('network')
    with p.expect_response(url + 'other.txt') as response:
        assert p.evaluate("fetch('other.txt').then(r => r.text())") == 'network'
    assert not response.value.from_service_worker
    # Removal must leave the battle tab able to fetch a previously unused track.
    p.once('dialog', lambda dialog: dialog.accept())
    p.get_by_text('Remove download').click()
    see(p, 'Close other game tabs')
    ctx.set_offline(True)
    assert battle.evaluate("fetch('assets/audio/music_crypt.ogg').then(r => r.ok)")
    assert battle.evaluate("__game.scene.isActive('Battle')")
    ctx.set_offline(False)

    # A damaged response has the right URL and status. Checking keys alone misses it.
    cache = "caches.open('krampus:' + new URL('./', location.href).href + ':' + KRAMPUS_FILES.version)"
    corrupt = f"async () => (await {cache}).put('assets/audio/music_lake.ogg', new Response('bad'))"
    p.evaluate(corrupt)
    p.reload()
    see(p, 'Repair download')
    # Drop one repair request and expire only the reply timeout.
    capture_timeout(p)
    p.evaluate("""() => {
      const send = ServiceWorker.prototype.postMessage;
      ServiceWorker.prototype.postMessage = function (task, ...args) {
        if (task !== 'repair') return send.call(this, task, ...args);
        ServiceWorker.prototype.postMessage = send;
        window.dropped = true;
      };
    }""")
    p.get_by_text('Repair download').click()
    p.wait_for_function('window.dropped')
    p.evaluate('expire()')
    see(p, 'Repair timed out')
    assert p.evaluate(f"async () => (await {cache}).delete('assets/audio/music_lake.m4a')")
    other = title()
    see(other, 'Repair download')
    server.requests.clear()
    server.release_track.clear()
    p.get_by_text('Repair download').click()
    other.get_by_text('Repair download').click()
    see(p, 'Downloading ·')
    see(other, re.compile('Checking files|Downloading'))
    # A third tab checking during the held repair should join it, not report
    # the damaged bytes or start another download.
    checking = title()
    see(checking, re.compile('Checking files|Downloading'))
    server.release_track.set()
    see(p, 'Ready offline')
    see(other, 'Ready offline')
    see(checking, 'Ready offline')
    checking.close()
    other.close()
    for ext in ('ogg', 'm4a'):
        assert sum(path.endswith('/music_lake.' + ext) for path in server.requests) == 1, server.requests
    assert p.evaluate(f"""async () => (await (await {cache}).match('assets/audio/music_lake.ogg'))
        .arrayBuffer().then(data => data.byteLength)""") == len(original)
    # Reverse the order. Start both requests in the same turn so the repair
    # must wait for the failed check, then actually restore the file.
    p.evaluate(corrupt)
    server.requests.clear()
    worker = next(w for w in ctx.service_workers if w.url == url + 'sw.js')
    assert worker.evaluate("() => Promise.all([manage('check'), manage('repair')])") == [False, True]
    assert sum(path.endswith('/music_lake.ogg') for path in server.requests) == 1
    assert worker.evaluate("() => manage('check')")
    print(url, 'blocked removal, timeout, overlapping checks and repairs OK', flush=True)

    # Stage a new release, then cut the connection during the download.
    index = root / 'index.html'
    index.write_text(index.read_text().replace('</title>', ' release two</title>'))
    with (root / 'css/style.css').open('a') as style:
        style.write('/* release two */')
    (root / 'offline-files.js').write_text(generate(root))
    server.interrupt = True
    p.get_by_text('Check for updates').click()
    see(p, 'Download failed')
    assert server.disconnected
    assert p.evaluate('KRAMPUS_FILES.version') == v1
    ctx.set_offline(True)
    p.close()
    p = title()
    see(p, 'Ready offline')
    assert p.evaluate('Game.load(2) && Game.S.coins === 2')
    assert p.evaluate('({...localStorage})') == saves
    # Only changed files and a damaged old asset should need network access.
    server.interrupt = server.disconnected = False
    ctx.set_offline(False)
    p.wait_for_function('navigator.onLine')
    p.evaluate(corrupt)
    server.requests.clear()
    # Simulate the browser updating while a cached file needs repair.
    p.evaluate('async () => { await (await navigator.serviceWorker.getRegistration()).update(); }')
    see(p, 'Update ready')
    paths = [path.removeprefix(url.removeprefix(origin)) for path in server.requests]
    inventory = set(p.evaluate('Object.keys(KRAMPUS_FILES.files)'))
    assets = [name for name in paths if name in inventory]
    assert sorted(assets) == ['assets/audio/music_lake.ogg', 'css/style.css', 'index.html'], paths
    p.close()
    assert battle.evaluate("__game.scene.isActive('Battle')")
    assert battle.evaluate("(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)()")
    assert 'release two' not in battle.evaluate("fetch('index.html').then(r => r.text())")
    ctx.set_offline(True)
    battle.close()
    p = title()
    see(p, 'Ready offline')
    assert p.evaluate('KRAMPUS_FILES.version') != v1
    assert 'release two' in p.title()
    assert len(p.evaluate('caches.keys()')) == 2
    p.once('dialog', lambda dialog: dialog.accept())
    p.get_by_text('Remove download').click()
    see(p, 'Make available offline')
    assert p.evaluate('caches.keys()') == ['unrelated']
    assert p.evaluate('({...localStorage})') == saves
    assert not errors, errors
    ctx.close()
    print(url, 'repair, failed update, deferred activation and removal OK', flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for subdir in ('', 'krampus/'):
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp) / subdir
                for name in ['assets', 'css', 'js', 'vendor']:
                    shutil.copytree(ROOT / name, root / name)
                for name in ['manifest.webmanifest', 'index.html', 'sw.js', 'offline-files.js']:
                    shutil.copy(ROOT / name, root / name)
                handler = partial(GameServer, directory=tmp)
                with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
                    server.requests = []
                    server.release_track = Event()
                    server.release_track.set()
                    server.interrupt = server.disconnected = False
                    Thread(target=server.serve_forever, daemon=True).start()
                    try:
                        exercise(browser, root, f'http://127.0.0.1:{server.server_port}/{subdir}', server)
                    finally:
                        server.shutdown()
        browser.close()
