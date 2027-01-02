"""Generate the offline inventory. Paths are relative to the game, including on Pages."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def generate(root):
    files = [root / 'index.html', root / 'manifest.webmanifest']
    for pattern in ('vendor/*.js', 'js/**/*.js', 'css/**/*.css', 'assets/**/*'):
        files.extend(p for p in root.glob(pattern) if p.is_file() and not p.name.startswith('.'))
    hashes = {}
    size = 0
    for path in sorted(files):
        data = path.read_bytes()
        size += len(data)
        hashes[path.relative_to(root).as_posix()] = base64.b64encode(hashlib.sha256(data).digest()).decode()
    for name in hashes:
        if name.startswith('assets/audio/'):
            for ext in ('.ogg', '.m4a'):
                if name.rsplit('.', 1)[0] + ext not in hashes:
                    raise SystemExit(f'Missing {ext} fallback for {name}')
    version = hashlib.sha256((root / 'sw.js').read_bytes() + json.dumps(hashes).encode()).hexdigest()[:20]
    return 'self.KRAMPUS_FILES = ' + json.dumps(dict(version=version, bytes=size, files=hashes), indent=2) + ';\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    target = ROOT / 'offline-files.js'
    source = generate(ROOT)
    if parser.parse_args().check:
        if not target.exists() or target.read_text() != source:
            raise SystemExit('Offline list is stale. Run python3 tools/offline_files.py')
    else:
        target.write_text(source)
