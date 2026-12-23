/* Game state: one plain JSON-serialisable object (Game.S) + helpers. Manual saves only. */
const SAVE_PREFIX = 'krampus_naughty_list_slot_';
const SAVE_VERSION = 1;

const Game = {
  S: null,
  uiOpen: false,      // a DOM menu is open (world input pauses)
  canSave: false,     // true only while standing at a save point

  newGame(heroKey) {
    const h = HEROES[heroKey];
    this.S = {
      v: SAVE_VERSION, hero: heroKey, map: 'village', x: 24 * TS + 16, y: 33 * TS + 30, dir: 'left',
      level: 1, xp: 0, hp: 1, mp: 1, coins: 0,
      inv: { shovel: 1, honey_cookie: 1 },
      equip: { weapon: 'shovel', lamp: null, hat: null },
      owned: { hats: [] },
      flags: {}, defeated: {}, journal: [], quest: 'arrive', playtime: 0, exploration: {},
    };
    const st = this.stats(); this.S.hp = st.maxHp; this.S.mp = st.maxMp;
    return this.S;
  },

  hero() { return HEROES[this.S.hero]; },
  sib() { return SIBLINGS[this.hero().sibKey]; },

  /** Derived stats from level, gear. */
  stats() {
    const S = this.S, b = this.hero().base, l = S.level - 1;
    const w = ITEMS[S.equip.weapon], lamp = ITEMS[S.equip.lamp];
    return {
      maxHp: b.hp + l * 6, maxMp: b.mp + l * 2 + (lamp ? lamp.mp : 0),
      atk: b.atk + l + (w ? w.atk : 0), def: b.def + Math.floor(l / 2), spd: b.spd + Math.floor(l / 2),
      lightRadius: lamp ? lamp.radius : 70,
    };
  },
  xpNeeded() { return 20 * this.S.level; },
  /** Adds xp; returns array of level-up messages. */
  addXp(n) {
    const S = this.S, msgs = []; S.xp += n;
    while (S.xp >= this.xpNeeded()) {
      S.xp -= this.xpNeeded(); S.level++;
      const st = this.stats(); S.hp = Math.min(st.maxHp, S.hp + 8); S.mp = Math.min(st.maxMp, S.mp + 3);
      msgs.push(`${this.hero().name} reached level ${S.level}!`);
    }
    return msgs;
  },

  flag(n) { return !!this.S.flags[n]; },
  setFlag(n, v = true) { this.S.flags[n] = v; },

  // ---- inventory (key items & hats do not use backpack slots)
  isSlotItem(id) { const t = ITEMS[id].type; return t !== 'key' && t !== 'hat'; },
  slotsUsed() { return Object.keys(this.S.inv).filter(id => this.isSlotItem(id) && this.S.inv[id] > 0).length; },
  count(id) { return this.S.inv[id] || 0; },
  has(id) { return this.count(id) > 0; },
  canAdd(id) { return !this.isSlotItem(id) || this.has(id) || this.slotsUsed() < BACKPACK_SLOTS; },
  add(id, n = 1) {
    const it = ITEMS[id]; if (!it) return false;
    if (it.type === 'hat') { if (!this.S.owned.hats.includes(id)) this.S.owned.hats.push(id); return true; }
    if (!this.canAdd(id)) return false;
    this.S.inv[id] = Math.min(9, this.count(id) + n); return true;
  },
  remove(id, n = 1) {
    this.S.inv[id] = Math.max(0, this.count(id) - n); if (!this.S.inv[id]) delete this.S.inv[id];
    for (const k of ['weapon', 'lamp']) if (this.S.equip[k] === id && !this.has(id)) this.S.equip[k] = null;
  },
  ownedHats() { return this.S.owned.hats; },
  equip(id) {
    const it = ITEMS[id]; if (!it) return;
    if (it.type === 'weapon') this.S.equip.weapon = id;
    else if (it.type === 'lamp') { this.S.equip.lamp = id; const m = this.stats().maxMp; this.S.mp = Math.min(this.S.mp, m); }
    else if (it.type === 'hat') this.S.equip.hat = id;
  },
  unequip(slot) { this.S.equip[slot] = null; const st = this.stats(); this.S.mp = Math.min(this.S.mp, st.maxMp); },
  addCoins(n) { this.S.coins = Math.max(0, this.S.coins + n); },
  addNote(id) { if (!this.S.journal.includes(id)) { this.S.journal.push(id); return true; } return false; },

  /** Use a consumable outside of battle. Returns message or null. */
  useItem(id) {
    const it = ITEMS[id], st = this.stats(), S = this.S;
    if (!it || it.type !== 'consumable' || !this.has(id)) return null;
    const needHp = it.heal && S.hp < st.maxHp, needMp = it.mp && S.mp < st.maxMp;
    if (!needHp && !needMp) return 'No need right now.';
    if (it.heal) S.hp = Math.min(st.maxHp, S.hp + it.heal);
    if (it.mp) S.mp = Math.min(st.maxMp, S.mp + it.mp);
    this.remove(id); return `Used ${it.name}.`;
  },

  // ---- text templating
  fmt(t) {
    const s = this.S ? this.sib() : { name: 'Theo', he: 'he', him: 'him', his: 'his' };
    const h = this.S ? this.hero().name : 'Nora';
    const cap = w => w[0].toUpperCase() + w.slice(1);
    return t.replace(/\{hero\}/g, h).replace(/\{sib\}/g, s.name).replace(/\{he\}/g, s.he).replace(/\{He\}/g, cap(s.he))
      .replace(/\{him\}/g, s.him).replace(/\{his\}/g, s.his).replace(/\{His\}/g, cap(s.his));
  },
  kills(id) { return ((this.S.kills || {})[id]) || 0; },
  sideActive(id) { return this.flag('sq_' + id) && !this.flag('sq_' + id + '_done'); },
  sideReady(id) { return SIDE[id].ready(this); },
  /** HUD / journal objective text: line 1 = what to do here (an optional area's goal, or the main quest), then the main quest, then side quests (those relevant to this map first). */
  objective() {
    const S = this.S, main = QUESTS[S.quest] ? this.fmt(QUESTS[S.quest]) : '';
    const optFn = ({ lake: () => !this.flag('flodur_defeated') && 'Flodur stalks the ice. Face him, or turn back. (optional)', workshop: () => !this.flag('elf_defeated') && 'Defeat the Elf Manager. (optional)', crypt: () => !S.journal.includes('ledger') && 'Read the ledgers on the shelves. (optional)' })[S.map];
    const opt = optFn && optFn(), lines = [];
    if (opt) { lines.push(opt); if (main) lines.push('Main: ' + main); } else if (main) lines.push(main);
    const act = Object.keys(SIDE).filter(id => this.sideActive(id)).sort((a, b) => (SIDE[b].maps.includes(S.map) ? 1 : 0) - (SIDE[a].maps.includes(S.map) ? 1 : 0));
    act.slice(0, opt ? 1 : 2).forEach(id => lines.push((this.sideReady(id) ? '✔ ' : '') + SIDE[id].name + ': ' + SIDE[id].text(this)));
    return lines.join('\n◇ ');
  },

  // ---- saving (manual, 3 slots)
  slotInfo(i) {
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + i); if (!raw) return null;
      const d = JSON.parse(raw); return { hero: HEROES[d.hero].name, level: d.level, map: (typeof MAP_NAMES !== 'undefined' && MAP_NAMES[d.map]) || d.map, coins: d.coins, playtime: d.playtime, savedAt: d.savedAt };
    } catch (e) { return null; }
  },
  anySave() { return [1, 2, 3].some(i => this.slotInfo(i)); },
  save(i) {
    try { localStorage.setItem(SAVE_PREFIX + i, JSON.stringify(Object.assign({}, this.S, { savedAt: Date.now() }))); return true; }
    catch (e) { console.error('save failed', e); return false; }
  },
  load(i) {
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + i); if (!raw) return false;
      const d = JSON.parse(raw); if (!d || !HEROES[d.hero]) return false;
      if (!d.exploration || typeof d.exploration !== 'object' || Array.isArray(d.exploration)) {
        d.exploration = {};
      }
      this.S = d; return true;
    } catch (e) { return false; }
  },
};
