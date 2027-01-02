class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    fitUi(this); Ctl.touchUi(false);
    Game.canSave = false; Game.uiOpen = false; Game.S = null;
    const ui = this.scene.get('UI'); if (ui && ui.setHud) ui.setHud(false);

    // Pixel-art village plate. Nearest filtering is intentional: no painterly scaling.
    this.add.image(W / 2, H / 2, 'title_village_pixel').setDisplaySize(W, H).setDepth(0);
    this.add.rectangle(0, 0, W, H, 0x050712, 0.18).setOrigin(0).setDepth(1);

    // A stepped, blocky frame on the dark right-hand side keeps the title screen in-game.
    const g = this.add.graphics().setDepth(2);
    g.fillStyle(0x090b18, 0.78).fillRect(472, 34, 458, 470);
    g.fillStyle(0x080914, 0.95).fillRect(480, 42, 442, 454);
    g.fillStyle(0x9b2938, 1);
    g.fillRect(472, 34, 458, 5); g.fillRect(472, 34, 5, 470);
    g.fillRect(925, 34, 5, 470); g.fillRect(472, 499, 458, 5);
    // Pixel corner notches / small red rivets.
    [[472,34],[914,34],[472,487],[914,487]].forEach(([x,y]) => {
      g.fillRect(x, y, 13, 13); g.fillStyle(0x3d1725, 1).fillRect(x+5, y+5, 4, 4); g.fillStyle(0x9b2938, 1);
    });
    g.fillStyle(0x5c202d, 1).fillRect(500, 220, 400, 3);

    this.add.text(700, 91, 'KRAMPUS', {
      fontFamily: 'Courier New, monospace', fontSize: '56px', fontStyle: 'bold',
      color: '#d34b50', stroke: '#170a13', strokeThickness: 8,
      shadow: { offsetX: 4, offsetY: 4, color: '#05040a', blur: 0, fill: true }
    }).setOrigin(0.5).setDepth(3).setLetterSpacing(2);
    this.add.text(700, 145, 'THE NAUGHTY LIST', {
      fontFamily: 'Courier New, monospace', fontSize: '19px', fontStyle: 'bold',
      color: '#e4bd82', stroke: '#170a13', strokeThickness: 4
    }).setOrigin(0.5).setDepth(3).setLetterSpacing(3);
    this.add.text(700, 190, 'A WINTER TALE OF MISCHIEF & DREAD', {
      fontFamily: 'Courier New, monospace', fontSize: '11px', color: '#b9a7a0'
    }).setOrigin(0.5).setDepth(3);

    // Square snow particles, no soft glows or glossy UI effects.
    const flake = this.make.graphics({ add: false });
    flake.fillStyle(0xe2e9f4, 1).fillRect(0, 0, 2, 2); flake.generateTexture('title_snow_pixel', 2, 2); flake.destroy();
    this.add.particles(0, 0, 'title_snow_pixel', {
      x: { min: 0, max: W }, y: -4, lifespan: 7000,
      speedY: { min: 14, max: 32 }, speedX: { min: -8, max: 5 },
      scale: { min: 1, max: 1.5 }, alpha: { min: 0.3, max: 0.75 }, frequency: 110
    }).setDepth(4);

    this.items = [{ k: 'new', t: 'NEW GAME' }, { k: 'cont', t: 'CONTINUE', off: !Game.anySave() }, { k: 'settings', t: 'SETTINGS' }, { k: 'credits', t: 'CREDITS' }];
    this.sel = 0; this.labels = [];
    this.items.forEach((it, i) => {
      const y = 265 + i * 54;
      const bg = this.add.graphics().setDepth(3);
      const draw = active => {
        bg.clear(); bg.fillStyle(active ? 0x702432 : 0x201624, 1).fillRect(555, y-19, 290, 39);
        bg.fillStyle(active ? 0xe2b36e : 0x69303a, 1);
        bg.fillRect(555, y-19, 290, 3); bg.fillRect(555, y+17, 290, 3);
        bg.fillRect(555, y-19, 3, 39); bg.fillRect(842, y-19, 3, 39);
        bg.fillStyle(0x2a101d, 1).fillRect(562, y-12, 2, 25);
      };
      draw(false);
      const l = this.add.text(590, y, it.t, {
        fontFamily: 'Courier New, monospace', fontSize: '20px', fontStyle: 'bold',
        color: it.off ? '#665c66' : '#e8d8bd'
      }).setOrigin(0, 0.5).setDepth(4).setInteractive({ useHandCursor: true });
      l.on('pointerover', () => { if (!it.off) { this.sel = i; this.refresh(); } });
      l.on('pointerdown', () => { this.sel = i; this.choose(); });
      this.labels.push({ text: l, draw });
    });
    this.add.text(700, 472, 'WASD / ARROWS  •  ENTER SELECT  •  ESC MENU', {
      fontFamily: 'Courier New, monospace', fontSize: '10px', color: '#8e8796'
    }).setOrigin(0.5).setDepth(4);
    if (/[?&]dev=1/.test(location.search)) this.add.text(700, 520, 'F8  DEV TOOLS', {
      fontFamily: 'Courier New, monospace', fontSize: '10px', color: '#a33b49'
    }).setOrigin(0.5).setDepth(4);

    if (typeof Offline !== 'undefined') Offline.show(this);
    this.refresh();
    const kb = this.input.keyboard;
    kb.on('keydown-UP', () => this.move(-1)); kb.on('keydown-W', () => this.move(-1));
    kb.on('keydown-DOWN', () => this.move(1)); kb.on('keydown-S', () => this.move(1));
    kb.on('keydown-ENTER', () => this.choose()); kb.on('keydown-SPACE', () => this.choose());
    kb.on('keydown-ESC', () => {
  	if (!Menu.isOpen) {Menu.open('save');}
    });
    this.onLoaded = () => { this.cameras.main.fadeOut(400); this.time.delayedCall(420, () => this.scene.start('World', { map: Game.S.map, resume: true })); };
    document.addEventListener('krampus-loaded', this.onLoaded);
    this.events.once('shutdown', () => document.removeEventListener('krampus-loaded', this.onLoaded));
    Music.play('title'); this.cameras.main.fadeIn(450);
  }
  move(d) { if (Menu.isOpen) return; do { this.sel = (this.sel + d + this.items.length) % this.items.length; } while (this.items[this.sel].off); Sfx.blip(); this.refresh(); }
  refresh() {
    this.labels.forEach((o, i) => {
      const active = i === this.sel && !this.items[i].off;
      o.draw(active);
      o.text.setText((active ? '▶ ' : '  ') + this.items[i].t)
        .setColor(this.items[i].off ? '#665c66' : (active ? '#fff0d2' : '#d4c4ad'));
    });
  }
  choose() {
    if (Menu.isOpen) return; const k = this.items[this.sel]; if (k.off) return; Sfx.init(); Sfx.select();
    if (k.k === 'new') { this.cameras.main.fadeOut(350); this.time.delayedCall(370, () => this.scene.start('Cutscene', { id: 'prologue' })); }
    if (k.k === 'cont') Menu.open('save');
    if (k.k === 'settings') Menu.open('settings');
    if (k.k === 'credits') this.scene.start('Credits', { fromTitle: true });
  }
}
