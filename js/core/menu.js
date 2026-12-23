/* HTML/CSS menus layered over the Phaser canvas: pause menu, backpack, gear, journal, phone, save/load, shop. */
const Menu = {
  el: null, open_: false, tab: 'items', iconNames: [], waiters: [], opts: {}, selItem: null, phoneApp: 'home', phoneOut: null, lastSearch: '',

  init() {
    const ui = document.getElementById('ui');
    ui.insertAdjacentHTML('beforeend', '<div id="menu" class="hidden"></div>');
    this.el = document.getElementById('menu');
    this.el.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.vol; if (!k) return; Settings.setVol(k, e.target.value / 100); const v = e.target.parentElement.querySelector('.vv'); if (v) v.textContent = e.target.value + '%'; });
    this.el.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.vol) Sfx.select(); });
    this.el.addEventListener('pointerdown', () => { this.padMode = false; this.el.querySelectorAll('.padf').forEach(n => n.classList.remove('padf')); });
    this.el.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) { Sfx.blip(); this.act(a.dataset.act, a.dataset.arg); } });
    this.el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'phone-q') this.act('search'); if (e.key === 'Escape') this.close(); });
    document.addEventListener('keydown', e => {
  	if (e.key === 'Escape' && this.open_) {
    		e.preventDefault();
    		e.stopPropagation();
    		this.close();
  	}
  });
  },
  get isOpen() { return this.open_; },
  icon(id) {
    const it = ITEMS[id]; return it ? `<img class="ic" src="assets/items/${it.icon}.png" alt="">` : '<i class="ic"></i>';
  },
  wait() { return new Promise(r => this.waiters.push(r)); },

  open(tab = 'items', opts = {}) {
    if (!Game.S && tab !== 'save' && tab !== 'settings') return; this.tab = tab; this.opts = opts; this.open_ = true; Game.uiOpen = true; this.selItem = null;
    this.el.classList.remove('hidden'); document.body.classList.add('menu-open'); if (window.Ctl) Ctl.releaseTouch(); this.render(); Sfx.select();
  },
  close() {
    if (!this.open_) return;

    // Release keyboard focus if an element inside the menu is currently focused.
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.el.contains(active)) {
      active.blur();
    }

    Settings.capturing = null;
    this.closedAt = performance.now();
    this.open_ = false;
    Game.uiOpen = false;

    this.el.classList.add('hidden');
    document.body.classList.remove('menu-open');
    this.el.innerHTML = '';

    document.dispatchEvent(new CustomEvent('krampus-menu-closed'));

    const w = this.waiters;
    this.waiters = [];
    w.forEach(r => r());
  },
  shop(stock) { this.open('shop', { stock, shopTab: 'buy', msg: 'Ivo: "Take your time. The cold keeps."' }); return this.wait(); },

  // ------------------------------------------------------------------ rendering
  render() {
    const S = Game.S, t = this.tab;
    if (!S) { const st = t === 'settings'; this.el.innerHTML = `<div class="mwin"><div class="tabs"><button class="tab ${st ? '' : 'on'}" data-act="tab" data-arg="save">Load game</button><button class="tab ${st ? 'on' : ''}" data-act="tab" data-arg="settings">Settings</button><button class="x" data-act="close">✕</button></div><div class="mbody">${st ? this.settingsHTML() : this.saveHTML()}</div></div>`; this.padRefocus(); return; }
    if (t === 'shop') { this.el.innerHTML = this.shopHTML(); return; }
    const tabs = [['items', 'Backpack'], ['gear', 'Gear'], ['journal', 'Journal'], ['map', 'Map'], ['phone', 'Phone'], ['save', 'Save / Load'], ['settings', 'Settings'], ['quit', 'Quit']];
    const head = `<div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === t ? 'on' : ''}" data-act="tab" data-arg="${k}">${n}</button>`).join('')}<button class="x" data-act="close">✕</button></div>`;
    const body = { items: () => this.itemsHTML(), gear: () => this.gearHTML(), journal: () => this.journalHTML(), map: () => this.mapHTML(), phone: () => this.phoneHTML(), save: () => this.saveHTML(), settings: () => this.settingsHTML(), quit: () => this.quitHTML() }[t]();
    this.el.innerHTML = `<div class="mwin">${head}<div class="mbody">${body}</div>${this.statusBar()}</div>`;
    const q = this.el.querySelector('#phone-q'); if (q) { q.value = this.lastSearch; q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    this.padRefocus();
  },
  settingsHTML() {
    const V = Settings.vol, vr = (k, n) => `<div class="vrow"><label>${n}</label><input type="range" min="0" max="100" step="5" value="${Math.round(V[k] * 100)}" data-vol="${k}"><span class="vv">${Math.round(V[k] * 100)}%</span></div>`;
    const rows = ACTIONS.map(([a, n]) => `<div class="krow"><span>${n}</span><span class="kk">${Settings.capturing === a ? '<em>press a key… (Esc cancels)</em>' : Settings.keyText(a)}</span><button data-act="rebind" data-arg="${a}">${Settings.capturing === a ? '…' : 'Change'}</button></div>`).join('');
    const tm = { auto: 'Auto', on: 'On', off: 'Off' }[Settings.touch];
    return `<div class="set"><h4>Volume</h4>${vr('master', 'Master')}${vr('music', 'Music')}${vr('sfx', 'Sound effects')}<h4>Controls (exploration)</h4>${rows}
      <h4>Other</h4><div class="krow"><span>Text speed</span><span class="kk">${Settings.textSpeed[0].toUpperCase() + Settings.textSpeed.slice(1)}</span><button data-act="textspeed">Change</button></div>
      <div class="krow"><span>Screen shake &amp; flashes</span><span class="kk">${Settings.reduceMotion ? 'Off (reduced motion)' : 'On'}</span><button data-act="reducemotion">Change</button></div>
      <div class="krow"><span>Touch controls</span><span class="kk">${tm}</span><button data-act="touchmode">Change</button></div>
      <div class="krow"><span>Default keys</span><span class="kk"></span><button class="ghost" data-act="resetkeys">Reset</button></div>
      <p class="dim">Gamepad: stick / D-pad move · A talk · B back / menu · Start menu · Y phone · X or trigger run.<br>Fixed keys: M mute · F fullscreen · Esc close / skip. Menus and battles also accept the arrow keys, Enter and Esc.</p><p class="msg">${this.opts.msg || ''}</p></div>`;
  },
  // ---- gamepad / keyboard-free navigation of the DOM menus
  padItems() { const m = this.el.querySelector('.modal'), root = m || this.el; return [...root.querySelectorAll('button:not([disabled]), input[type=range]')].filter(n => n.offsetParent !== null); },
  padNav(dx, dy) {
    const items = this.padItems(); if (!items.length) return; this.padMode = true; let i = items.indexOf(document.activeElement);
    if (i >= 0 && items[i].type === 'range' && dx) { const r = items[i]; r.value = Math.min(100, Math.max(0, +r.value + dx * 5)); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return; }
    i = i < 0 ? 0 : Math.min(items.length - 1, Math.max(0, i + (dy || dx)));
    this.padIdx = i; this.padFocus(items[i]); Sfx.blip();
  },
  padFocus(n) { this.el.querySelectorAll('.padf').forEach(x => x.classList.remove('padf')); if (n) { n.classList.add('padf'); n.focus({ preventScroll: false }); n.scrollIntoView({ block: 'nearest' }); } },
  padOk() { const items = this.padItems(); let n = items.includes(document.activeElement) ? document.activeElement : null; if (!n) { this.padMode = true; this.padIdx = 0; this.padFocus(items[0]); return; } if (n.type !== 'range') n.click(); },
  padRefocus() { if (!this.padMode) return; const items = this.padItems(); if (items.length) this.padFocus(items[Math.min(this.padIdx || 0, items.length - 1)]); },
  statusBar() {
    const S = Game.S, st = Game.stats();
    return `<div class="status"><b>${Game.hero().name}</b> Lv ${S.level} &nbsp; HP ${S.hp}/${st.maxHp} &nbsp; MP ${S.mp}/${st.maxMp} &nbsp; XP ${S.xp}/${Game.xpNeeded()} &nbsp; <span class="coin">● ${S.coins}</span></div>`;
  },
  itemRow(id, extra = '') {
    const it = ITEMS[id], n = Game.count(id);
    const eq = Game.S.equip.weapon === id || Game.S.equip.lamp === id || Game.S.equip.hat === id;
    return `<button class="slot ${this.selItem === id ? 'sel' : ''}" data-act="sel" data-arg="${id}">${this.icon(id)}<span>${it.name}${n > 1 ? ' ×' + n : ''}${eq ? ' <em>(equipped)</em>' : ''}${extra}</span></button>`;
  },
  itemsHTML() {
    const S = Game.S, ids = Object.keys(S.inv).filter(id => ITEMS[id]), slots = ids.filter(i => Game.isSlotItem(i)), keys = ids.filter(i => !Game.isSlotItem(i));
    let detail = '<p class="dim">Select an item.</p>';
    if (this.selItem && ITEMS[this.selItem] && (Game.has(this.selItem) || Game.S.owned.hats.includes(this.selItem))) {
      const it = ITEMS[this.selItem], btns = [];
      if (it.type === 'consumable') btns.push(`<button data-act="use" data-arg="${this.selItem}">Use</button>`);
      if (['weapon', 'lamp'].includes(it.type)) btns.push(`<button data-act="equip" data-arg="${this.selItem}">Equip</button>`);
      if (it.type === 'junk' || it.type === 'consumable') btns.push(`<button class="ghost" data-act="drop" data-arg="${this.selItem}">Drop</button>`);
      detail = `<div class="det">${this.icon(this.selItem)}<h3>${it.name}</h3><p>${Game.fmt(it.desc)}</p><div class="btns">${btns.join('')}</div></div>`;
    }
    return `<div class="cols"><div class="list"><h4>Backpack ${Game.slotsUsed()}/${BACKPACK_SLOTS}</h4>${slots.map(i => this.itemRow(i)).join('') || '<p class="dim">Empty.</p>'}
      <h4>Pockets (key items)</h4>${keys.map(i => this.itemRow(i)).join('') || '<p class="dim">Nothing.</p>'}<p class="dim">The phone, journal and hats never use backpack slots.</p></div>
      <div class="side">${detail}<p class="msg">${this.opts.msg || ''}</p></div></div>`;
  },
  gearHTML() {
    const S = Game.S, st = Game.stats(), w = S.equip.weapon, l = S.equip.lamp, h = S.equip.hat;
    const owned = (type) => Object.keys(S.inv).filter(i => ITEMS[i] && ITEMS[i].type === type);
    const slot = (label, id, key) => `<div class="gslot"><b>${label}</b>${id ? this.icon(id) + ITEMS[id].name : '<span class="dim">— none —</span>'}${id ? `<button class="ghost" data-act="unequip" data-arg="${key}">Remove</button>` : ''}</div>`;
    return `<div class="cols"><div class="list">${slot('Weapon', w, 'weapon')}${slot('Lantern', l, 'lamp')}${slot('Hat (cosmetic)', h, 'hat')}
      <h4>Stats</h4><p>ATK ${st.atk} &nbsp; DEF ${st.def} &nbsp; SPD ${st.spd}<br>Light radius ${st.lightRadius}px</p></div>
      <div class="side"><h4>Weapons &amp; lanterns</h4>${[...owned('weapon'), ...owned('lamp')].map(i => `<button class="slot" data-act="equip" data-arg="${i}">${this.icon(i)}<span>${ITEMS[i].name}</span></button>`).join('') || '<p class="dim">None.</p>'}
      <h4>Hats</h4>${S.owned.hats.map(i => `<button class="slot" data-act="equip" data-arg="${i}">${this.icon(i)}<span>${ITEMS[i].name}</span></button>`).join('') || '<p class="dim">No hats yet. Some are hidden...</p>'}</div></div>`;
  },
    mapHTML() {
      const S = Game.S;
      const visitedMaps = Object.keys(S.exploration || {}).filter(id =>
      MAPS[id] &&
      S.exploration[id] &&
      typeof S.exploration[id] === 'object' &&
      Object.values(S.exploration[id]).some(Boolean)
    );

    const preferredMap = visitedMaps.includes(this.mapRegion)
      ? this.mapRegion
      : S.map;

    const mapId = visitedMaps.includes(preferredMap)
      ? preferredMap
      : (visitedMaps[0] || S.map);

    const M = MAPS[mapId] ? MAPS[mapId]() : null;

    if (!M) return '<p class="dim">Map unavailable.</p>';

    const explored = S.exploration && S.exploration[mapId]
      ? S.exploration[mapId]
      : {};

    const scale = 7;
    const seen = (x, y) => !!explored[`${x},${y}`];

    const discovered = Object.keys(explored)
      .filter(key => explored[key])
      .map(key => key.split(',').map(Number))
      .filter(([x, y]) =>
       Number.isInteger(x) && Number.isInteger(y) &&
       x >= 0 && y >= 0 && x < M.w && y < M.h
    );

    const playerTileX = Math.floor(Number(S.x) / TS);
    const playerTileY = Math.floor(Number(S.y) / TS);

    if (!discovered.length) {
      discovered.push([playerTileX, playerTileY]);
    }

    const minX = Math.max(0, Math.min(...discovered.map(p => p[0])) - 2);
    const minY = Math.max(0, Math.min(...discovered.map(p => p[1])) - 2);
    const maxX = Math.min(M.w - 1, Math.max(...discovered.map(p => p[0])) + 2);
    const maxY = Math.min(M.h - 1, Math.max(...discovered.map(p => p[1])) + 2);

    const width = (maxX - minX + 1) * scale;
    const height = (maxY - minY + 1) * scale;
    const tileColor = tile => {
      if ([T.SNOW, T.SNOW2, T.SNOW3, T.SNOW4].includes(tile)) return '#c5d5df';
      if (tile === T.PATH) return '#927b67';
      if ([T.FLOOR, T.FLOOR_DARK, T.FLOOR_ATTIC, T.MAT, T.RUG].includes(tile)) return '#907866';
      if ([T.WALL, T.WALL_WIN, T.GINGER_WALL].includes(tile)) return '#514958';
      if ([T.ICE, T.ICE2, T.ICE3, T.ICE4].includes(tile)) return '#83c5d4';
      if ([T.STONE, T.STONE2, T.STONE3].includes(tile)) return '#77818d';
      return '#697987';
    };

    const tiles = Object.keys(explored).filter(key => explored[key]).map(key => {
      const [x, y] = key.split(',').map(Number);
      if (!Number.isInteger(x) || !Number.isInteger(y) ||
          x < 0 || y < 0 || x >= M.w || y >= M.h) return '';

      const tile = M.grid[y][x];
      return `<rect x="${(x - minX) * scale}" y="${(y - minY) * scale}" width="${scale}" height="${scale}" fill="${tileColor(tile)}"/>`;
    }).join('');

    const marker = (x, y, symbol, color, radius = 3) => {
      const cx = (x - minX + 0.5) * scale;
      const cy = (y - minY + 0.5) * scale;
      return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" stroke="#17212b" stroke-width="1"/>
        <text x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="5" font-weight="bold" fill="#17212b">${symbol}</text>`;
    };

    // Uncollected chests.
    const chestMarkers = (M.objects || []).filter(o => o.chest && o.prop).map(o => {
      const p = o.prop;
      const x = Math.floor(p.x / TS);
      const y = Math.floor((p.y - 1) / TS);
      const key = `chest:${mapId}:${Math.round(p.x)}:${Math.round(p.y)}`;

      if (!seen(x, y) || Game.flag(key)) return '';
      return marker(x, y, 'C', '#f0c45b');
    }).join('');

    // Known save points.
    const saveScripts = new Set([
      'camp_village', 'hearth', 'camp_taiga', 'camp_taiga_s',
      'camp_bakery', 'camp_lake', 'camp_workshop'
    ]);

    const saveMarkers = (M.objects || []).filter(o =>
      saveScripts.has(o.script) && o.prop
).map(o => {
      const p = o.prop;
      const x = Math.floor(p.x / TS);
      const y = Math.floor((p.y - 1) / TS);
      if (!seen(x, y)) return '';
      return marker(x, y, 'S', '#75d69a');
    }).join('');

    // Discovered exits. Locked exits are shown in red.
    const exitMarkers = (M.exits || []).map(e => {
      const r = e.r;
      const x = Math.floor(((r[0] + r[2]) / 2) / TS);
      const y = Math.floor(((r[1] + r[3]) / 2) / TS);
      if (!seen(x, y)) return '';

      const locked = e.lock && e.lock.flag && !Game.flag(e.lock.flag);
      return marker(x, y, 'E', locked ? '#e47c78' : '#75d69a');
    }).join('');

    // Discovered NPCs and available quest markers.
    const npcMarkers = (M.npcs || []).map(npc => {
      if (npc.hideIf && npc.hideIf(Game)) return '';

      const x = npc.x;
      const y = npc.y;
      if (!seen(x, y)) return '';

      let questMark = '';

      if (typeof SIDE !== 'undefined') {
        for (const id of Object.keys(SIDE)) {
          const q = SIDE[id];
          if (q.npc !== npc.id || (q.maps && !q.maps.includes(mapId))) continue;
          if (Game.flag('sq_' + id + '_done')) continue;

          if (Game.flag('sq_' + id)) {
            if (Game.sideReady(id)) {
              questMark = '?';
              break;
            }
          } else if (q.avail && q.avail(Game)) {
            questMark = questMark || '!';
          }
        }
      }

      if (questMark !== '?' &&
          typeof STORY_TALK !== 'undefined' &&
          STORY_TALK[npc.id] &&
          STORY_TALK[npc.id](Game)) {
        questMark = '◆';
      }

      return marker(x, y, questMark || 'N',
        questMark ? '#ffd15c' : '#83b9ef', 3);
    }).join('');

    const playerX = (Number(S.x) / TS - minX) * scale;
    const playerY = (Number(S.y) / TS - minY) * scale;
    const playerMarker = mapId === S.map
  ? `<circle cx="${playerX}" cy="${playerY}" r="4" fill="#ffffff" stroke="#2879d0" stroke-width="2"/>`
  : '';

    const mapName = typeof MAP_NAMES !== 'undefined'
      ? (MAP_NAMES[mapId] || mapId)
      : mapId;

    const exploredCount = Object.values(explored).filter(Boolean).length;

    const regionSelector = visitedMaps.length > 1
      ? `<div class="map-region-selector" aria-label="Visited regions">
        ${visitedMaps.map(id => {
          const name = typeof MAP_NAMES !== 'undefined'
            ? (MAP_NAMES[id] || id)
            : id;

          return `<button
            class="map-region-btn ${id === mapId ? 'on' : ''}"
            data-act="mapregion"
            data-arg="${id}"
            aria-pressed="${id === mapId}">
            ${name}
          </button>`;
        }).join('')}
      </div>`
    : '';

return `<div class="world-map">
  ${regionSelector}
  <h4>${mapName}</h4>
      <p class="dim">Explore the world to reveal more areas. ${exploredCount} tiles discovered.</p>
      <div class="world-map-frame">
        <svg class="world-map-svg" viewBox="0 0 ${width} ${height}"
          role="img" aria-label="Explored areas of ${mapName}">
          <rect width="${width}" height="${height}" fill="#101923"/>
          ${tiles}
          ${exitMarkers}
          ${chestMarkers}
          ${saveMarkers}
          ${npcMarkers}
          ${playerMarker}
        </svg>
      </div>
      <div class="map-legend">
        <span><i class="map-dot player"></i>Player</span>
        <span><i class="map-dot npc"></i>NPC</span>
        <span><i class="map-dot quest"></i>Quest</span>
        <span><i class="map-dot chest"></i>Chest</span>
        <span><i class="map-dot exit"></i>Exit</span>
        <span><i class="map-dot save"></i>Save point</span>
      </div>
    </div>`;
  },

  journalHTML() {
    const notes = Game.S.journal.map(id => JOURNAL[id]).filter(Boolean);
    return `<div class="journal"><h4>Current objective</h4><p class="obj">${(Game.objective() || '—').replace(/\n/g, '<br>')}</p><h4>Side quests</h4>
      ${Object.keys(SIDE).filter(id => Game.flag('sq_' + id)).map(id => { const d = Game.flag('sq_' + id + '_done'); return `<div class="note"><b>${SIDE[id].name}${d ? ' ✔' : ''}</b><p>${d ? 'Completed.' : SIDE[id].text(Game)}</p></div>`; }).join('') || '<p class="dim">None yet. Talk to people.</p>'}<h4>Notes</h4>
      ${notes.map(([t, b]) => `<div class="note"><b>${Game.fmt(t)}</b><p>${Game.fmt(b)}</p></div>`).join('') || '<p class="dim">Nothing yet.</p>'}</div>`;
  },
  phoneHTML() {
    const app = this.phoneApp, bar = `<div class="pbar"><span>${app === 'home' ? 'Phone' : app}</span><span>▂ <small>1 bar</small> &nbsp; 41%</span></div>`;
    let inner = '';
    if (app === 'home') inner = `<div class="apps"><button data-act="papp" data-arg="messages"><i>✉</i>Messages</button><button data-act="papp" data-arg="browser"><i>◎</i>Browser</button><button data-act="tab" data-arg="journal"><i>✎</i>Journal</button></div><p class="dim center">No backpack slot used. Never leaves your pocket.</p>`;
    if (app === 'messages') inner = `<div class="msgs">${PHONE.messages.filter(m => m.when(Game)).map(m => `<div class="bubble"><b>${Game.fmt(m.from)}</b>${Game.fmt(m.text)}</div>`).join('')}</div>`;
    if (app === 'browser') inner = `<div class="search"><input id="phone-q" type="text" placeholder="Search the web..." autocomplete="off" spellcheck="false"><button data-act="search">Go</button></div>
      <div class="result">${this.phoneOut ? `<h5>${this.phoneOut.title}</h5><p>${this.phoneOut.body.replace(/\n/g, '<br>')}</p>` : '<p class="dim">Type something. Maybe try the things you care about.</p>'}</div>`;
    return `<div class="phone device-phone">${bar}<div class="pscr">${inner}</div><div class="pnav">${app !== 'home' ? '<button data-act="papp" data-arg="home">◂ Home</button>' : '<span class="phone-home-indicator"></span>'}</div></div>`;
  },
  saveHTML() {
    const can = Game.canSave && !!Game.S;
    const row = i => { const s = Game.slotInfo(i); return `<div class="srow"><div><b>Slot ${i}</b><br>${s ? `${s.hero} · Lv ${s.level} · ${s.map}<br><small>${new Date(s.savedAt).toLocaleString()} · ${Math.floor(s.playtime / 60)} min</small>` : '<span class="dim">— empty —</span>'}</div>
      <div class="btns">${can ? `<button data-act="save" data-arg="${i}">Save</button>` : ''}${s ? `<button data-act="load" data-arg="${i}">Load</button>` : ''}</div></div>`; };
    return `<div class="saves">${!Game.S ? '<p class="ok">Choose a save to load.</p>' : can ? '<p class="ok">You are at a save point. Choose a slot.</p>' : '<p class="warn">You can only save at a save point — Grandma\'s hearth, a campfire or a warm stove. There is no autosave.</p>'}
      ${row(1)}${row(2)}${row(3)}<p class="msg">${this.opts.msg || ''}</p></div>`;
  },
  quitHTML() { return `<div class="center"><p>Return to the title screen? Unsaved progress will be lost.</p><button data-act="quit">Return to title</button></div>`; },
  shopHTML() {
    const S = Game.S, o = this.opts, tab = o.shopTab;
    const buy = o.stock.map(id => { const it = ITEMS[id], owned = ((it.type === 'weapon' || it.type === 'lamp') && Game.has(id)) || (it.type === 'hat' && S.owned.hats.includes(id));
      return `<button class="slot" ${owned ? 'disabled' : ''} data-act="buy" data-arg="${id}">${this.icon(id)}<span>${it.name}<br><small>${Game.fmt(it.desc)}</small></span><b class="price">${owned ? 'owned' : '● ' + it.price}</b></button>`; }).join('');
    const sell = Object.keys(S.inv).filter(id => ITEMS[id] && (ITEMS[id].sell || ITEMS[id].price) && Game.isSlotItem(id) && S.equip.weapon !== id && S.equip.lamp !== id)
      .map(id => { const it = ITEMS[id], v = it.sell || Math.floor(it.price / 2); return `<button class="slot" data-act="sell" data-arg="${id}">${this.icon(id)}<span>${it.name} ×${S.inv[id]}</span><b class="price">● ${v}</b></button>`; }).join('');
    return `<div class="mwin shop"><div class="tabs"><button class="tab ${tab === 'buy' ? 'on' : ''}" data-act="shoptab" data-arg="buy">Buy</button><button class="tab ${tab === 'sell' ? 'on' : ''}" data-act="shoptab" data-arg="sell">Sell</button><button class="x" data-act="close">✕</button></div>
      <div class="mbody"><div class="list wide">${tab === 'buy' ? buy : (sell || '<p class="dim">Nothing worth selling.</p>')}</div><p class="msg">${o.msg || ''}</p></div>${this.statusBar()}</div>`;
  },

  // ------------------------------------------------------------------ actions
  act(a, arg) {
    const S = Game.S;
    switch (a) {
      case 'close': this.close(); return;
      case 'rebind': Settings.capturing = arg; this.opts.msg = ''; break;
      case 'resetkeys': Settings.resetKeys(); this.opts.msg = 'Keys reset to defaults.'; break;
      case 'textspeed': Settings.textSpeed = { slow: 'normal', normal: 'fast', fast: 'instant', instant: 'slow' }[Settings.textSpeed]; Settings.save(); break;
      case 'reducemotion': Settings.reduceMotion = !Settings.reduceMotion; Settings.save(); break;
      case 'touchmode': Settings.touch = { auto: 'on', on: 'off', off: 'auto' }[Settings.touch]; Settings.save(); Ctl.refreshTouch(); break;
      case 'tab': this.tab = arg; this.opts = {}; this.selItem = null; break;
      case 'mapregion': this.mapRegion = arg; break;
      case 'sel': this.selItem = arg; this.opts.msg = ''; break;
      case 'use': { const m = Game.useItem(arg); this.opts.msg = m || ''; if (m && m.startsWith('Used')) Sfx.heal(); break; }
      case 'drop': if (Game.has(arg)) Game.remove(arg); this.selItem = null; break;
      case 'equip': if (ITEMS[arg]) { Game.equip(arg); this.opts.msg = `Equipped ${ITEMS[arg].name}.`; Sfx.select(); } break;
      case 'unequip': Game.unequip(arg); break;
      case 'papp': this.phoneApp = arg; this.phoneOut = null; this.lastSearch = ''; break;
      case 'search': this.doSearch(); return;
      case 'save': this.askSave(+arg); return;
      case 'load': this.askLoad(+arg); return;
      case 'quit': this.close(); Game.canSave = false; document.dispatchEvent(new CustomEvent('krampus-quit')); return;
      case 'shoptab': this.opts.shopTab = arg; this.opts.msg = ''; break;
      case 'buy': { const it = ITEMS[arg];
        if (S.coins < it.price) { this.opts.msg = 'Ivo: "Not enough coins, friend."'; Sfx.back(); }
        else if (!Game.canAdd(arg)) { this.opts.msg = 'Your backpack is full.'; Sfx.back(); }
        else { Game.addCoins(-it.price); Game.add(arg); this.opts.msg = `Bought ${it.name}.`; Sfx.coin(); if (it.type === 'lamp' && !S.equip.lamp) Game.equip(arg); } break; }
      case 'sell': { const it = ITEMS[arg], v = it.sell || Math.floor(it.price / 2); Game.remove(arg); Game.addCoins(v); this.opts.msg = `Sold ${it.name} for ${v}.`; Sfx.coin(); break; }
    }
    this.render();
  },
  doSearch() {
    const input = this.el.querySelector('#phone-q'); const q = (input ? input.value : '').trim().toLowerCase(); this.lastSearch = input ? input.value : '';
    if (!q) return;
    // whole-word match so short keys (dan, ice, elf) don't catch unrelated words
    const hit = PHONE.searches.find(s => s.keys.some(k => q === k || new RegExp('\\b' + k + '\\b').test(q)));
    if (hit) {
      this.phoneOut = { title: hit.title, body: hit.body };
      if (hit.reward && !Game.flag(hit.flag)) { Game.setFlag(hit.flag); Game.add(hit.reward.give); if (hit.flag === 'foss') Game.addNote('glop'); this.phoneOut.body += '\n\n★ ' + hit.reward.toast; Sfx.win(); }
      else if (hit.reward) this.phoneOut.body += '\n\n(You already unlocked the gift in this page.)';
    } else this.phoneOut = { title: 'No results', body: PHONE.fallback };
    this.render();
  },
  confirm(text, yes) {
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div class="box"><p>${text}</p><div class="btns"><button id="cy">Yes</button><button id="cn" class="ghost">No</button></div></div>`;
    this.el.appendChild(d); d.querySelector('#cy').onclick = () => { d.remove(); yes(); }; d.querySelector('#cn').onclick = () => d.remove();
  },
  askSave(i) {
    const go = () => { const ok = Game.save(i); this.opts.msg = ok ? `Saved to slot ${i}.` : 'Saving failed (storage blocked?).'; if (ok) Sfx.save(); this.render(); };
    Game.slotInfo(i) ? this.confirm(`Overwrite the existing save in slot ${i}?`, go) : go();
  },
  askLoad(i) {
    const go = () => { if (Game.load(i)) { this.close(); Game.canSave = false; document.dispatchEvent(new CustomEvent('krampus-loaded')); } else { this.opts.msg = 'Could not load that save.'; this.render(); } };
    Game.S ? this.confirm('Load this save? Progress since your last save will be lost.', go) : go();
  },
};
