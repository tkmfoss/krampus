
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import *

RES = []

def check(name, ok, info=''):
    RES.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name +
          (f'  [{info}]' if info else ''))

async def main():
    h = H()
    await h.start()
    try:
        await h.newgame('sister', 'village')
        revealed = await h.js("""() => {
            const data = Game.S.exploration?.village || {};
            return Object.values(data).filter(Boolean).length;
        }""")
        check('new game reveals nearby map tiles', revealed > 0, revealed)
        # Test: Fog-of-war line of sight respects walls.
        r = await h.js("""() => {
            const world = window.__game.scene.getScene('World');
            const originalBlocked = world.tileBlocked;
            const originalCollision = world.staticCollision;

            try {
                world.staticCollision = null;
                world.tileBlocked = (x, y) => x === 1 && y === 0;

                return {
                    wallBlocks: world.explorationLineBlocked(16, 16, 80, 16),
                    openPathClear: !world.explorationLineBlocked(16, 48, 80, 48)
                };
            } finally {
                world.tileBlocked = originalBlocked;
                world.staticCollision = originalCollision;
            }
        }""")

        check(
            'fog of war line of sight respects walls',
            r['wallBlocks'] and r['openPathClear'],
            r
        )

        # Test 1: Save and restore exploration in slot 1.
        r = await h.js("""() => {
            Game.S.exploration = {village: {'1,2': true, '3,4': true}};
            return Game.save(1);
        }""")
        check('save slot 1 stores exploration', r is True, r)

        # Test 2: A different slot has independent exploration.
        r = await h.js("""() => {
            Game.S.exploration = {forest: {'8,9': true}};
            return Game.save(2);
        }""")
        check('save slot 2 stores its own exploration', r is True, r)

        r = await h.js("""() => {
            const loaded = Game.load(1);
            return {loaded, data: Game.S.exploration};
        }""")
        check(
            'loading slot 1 restores its exploration',
            r['loaded'] and r['data'] == {
                'village': {'1,2': True, '3,4': True}
            },
            r
        )

        r = await h.js("""() => {
            const loaded = Game.load(2);
            return {loaded, data: Game.S.exploration};
        }""")
        check(
            'loading slot 2 restores separate exploration',
            r['loaded'] and r['data'] == {
                'forest': {'8,9': True}
            },
            r
        )

        # Test 3: Old saves without exploration remain loadable.
        r = await h.js("""() => {
            const oldSave = JSON.parse(JSON.stringify(Game.S));
            delete oldSave.exploration;
            localStorage.setItem(
                'krampus_naughty_list_slot_3',
                JSON.stringify(oldSave)
            );
            const loaded = Game.load(3);
            return {
                loaded,
                exploration: Game.S && Game.S.exploration
            };
        }""")
        check(
            'old save without exploration loads safely',
            r['loaded'] and r['exploration'] == {},
            r
        )

        # Test 4: The Map tab displays discovered tiles.
        r = await h.js("""() => {
            const x = Math.floor(Game.S.x / 32);
            const y = Math.floor(Game.S.y / 32);

            Game.S.exploration = {
                village: {[`${x},${y}`]: true}
            };

            return {x, y};
        }""")

        await h.js("() => Menu.open('map')")
        await h.pg.wait_for_timeout(400)
        r = await h.js("""() => ({
            svg: !!document.querySelector('.mbody svg'),
            text: document.querySelector('.mbody')?.innerText || '',
            rects: document.querySelectorAll('.world-map-svg rect').length
        })""")
        check(
            'Map tab renders an SVG map and map heading',
            r['svg'] and 'Wintervale' in r['text']
            and '1 tiles discovered' in r['text']
            and r['rects'] >= 2,
            r
        )
        # Test 5: Discovered save points appear on the map.
        r = await h.js("""() => {
            const map = MAPS.village();
            const save = map.objects.find(
                o => o.script === 'camp_village' && o.prop
            );

            if (!save) return {found: false};

            const x = Math.floor(save.prop.x / 32);
            const y = Math.floor((save.prop.y - 1) / 32);

            Game.S.map = 'village';
            Game.S.exploration = {
                village: {[`${x},${y}`]: true}
            };

            const html = Menu.mapHTML();

            return {
                found: true,
                x,
                y,
                hasSaveMarker: html.includes('>S</text>')
            };
        }""")

        check(
            'discovered save point appears on map',
            r['found'] and r['hasSaveMarker'],
            r
        )
        # Test 6: Chest markers respect discovery and collection.
        r = await h.js("""() => {
            const map = MAPS.attic();
            const chest = map.objects.find(o => o.chest && o.prop);

            if (!chest) return {found: false};

            const p = chest.prop;
            const x = Math.floor(p.x / 32);
            const y = Math.floor((p.y - 1) / 32);
            const key = `chest:attic:${Math.round(p.x)}:${Math.round(p.y)}`;

            Game.S.map = 'attic';
            Game.S.flags = Game.S.flags || {};
            delete Game.S.flags[key];

            // An undiscovered chest must not appear.
            Game.S.exploration = {attic: {}};
            const hidden = !Menu.mapHTML().includes('>C</text>');

            // Discover its location.
            Game.S.exploration.attic[`${x},${y}`] = true;
            const discovered = Menu.mapHTML().includes('>C</text>');

            // Collect the chest.
            Game.S.flags[key] = true;
            const collected = !Menu.mapHTML().includes('>C</text>');

            return {found: true, hidden, discovered, collected};
        }""")

        check(
            'chest marker respects discovery and collection',
            r['found'] and r['hidden'] and r['discovered'] and r['collected'],
            r
        )
        # Test 7: Exit markers appear only after discovery.
        r = await h.js("""() => {
            const map = MAPS.village();
            const exit = map.exits[0];

            if (!exit) return {found: false};

            const rect = exit.r;
            const x = Math.floor(((rect[0] + rect[2]) / 2) / 32);
            const y = Math.floor(((rect[1] + rect[3]) / 2) / 32);

            Game.S.map = 'village';
            Game.S.exploration = {village: {}};

            const hidden = !Menu.mapHTML().includes('>E</text>');

            Game.S.exploration.village[`${x},${y}`] = true;
            const discovered = Menu.mapHTML().includes('>E</text>');

            return {found: true, hidden, discovered, x, y};
        }""")

        check(
            'exit marker appears after discovery',
            r['found'] and r['hidden'] and r['discovered'],
            r
        )
        # Test 8: Quest markers reflect their actual quest state.
        r = await h.js("""() => {
            const map = MAPS.village();
            const guard = map.npcs.find(npc => npc.id === 'guard');

            if (!guard) return {found: false};

            const x = guard.x;
            const y = guard.y;
            const key = `${x},${y}`;

            Game.S.map = 'village';
            Game.S.exploration = {
                village: {[key]: true}
            };
            Game.S.flags = {};
            Game.S.kills = {};
            Game.S.quest = 'arrive';

            // Available quest: !
            Game.S.flags.guard_open = true;
            const available = Menu.mapHTML().includes('>!</text>');

            // Active quest with requirements met: ?
            Game.S.flags.sq_cookies = true;
            Game.S.kills.gingerbread = 5;
            const ready = Menu.mapHTML().includes('>?</text>');

            // Complete cookies and accept the next quest.
	    // The next quest is active but not ready, so no new marker appears.
            Game.S.flags.sq_cookies_done = true;
            Game.S.flags.sq_soldiers = true;
            const completedHTML = Menu.mapHTML();
            const completed = !completedHTML.includes('>!</text>')
                && !completedHTML.includes('>?</text>');

            // Main-story conversation: ◆
            Game.S.flags = {};
            Game.S.quest = 'north';
            const story = Menu.mapHTML().includes('>◆</text>');

            return {
                found: true,
                available,
                ready,
                completed,
                story
            };
        }""")

        check(
            'quest markers update for available, ready, completed and story quests',
            r['found'] and r['available'] and r['ready']
            and r['completed'] and r['story'],
            r
        )

        print('BROWSER ERRORS:', h.errs or 'none')
        check('no browser JavaScript errors', not h.errs, h.errs)

    finally:
        await h.close()

asyncio.run(main())

if not all(RES):
    raise SystemExit(1)