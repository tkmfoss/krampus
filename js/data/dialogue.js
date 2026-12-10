/* Story content. Script steps (run by UIScene.runSteps):
 *   {who,text,p}            dialogue line (p = portrait key: hero|sib|grandma|merchant|... ; omit for narration)
 *   {set:'flag'} {unset}    {give:'item',n} {take:'item'} {coins:n} {quest:'id'} {note:'journalId'}
 *   {if:'flag',then:[],else:[]}  {ifItem:'id',then,else}  {choice:[{t,do:[]}]}
 *   {run:(G)=>steps}        compute steps dynamically   {ev:'name',args}  engine event (World.events)
 *   {wait:ms} {sfx:'bell'} {toast:'text'} {shake:ms} {fade:'out'|'in'}
 * Text may use {hero} {sib} {he} {him} {his}. */
const N = t => ({ who: '', text: t });
const HR = t => ({ who: '{hero}', text: t, p: 'hero' });
const SB = t => ({ who: '{sib}', text: t, p: 'sib' });
const GM = t => ({ who: 'Grandma Agda', text: t, p: 'grandma' });
const IVO = t => ({ who: 'Ivo', text: t, p: 'merchant' });
const GUARD = t => ({ who: 'Boris', text: t, p: 'guard' });
const PAVEL = t => ({ who: 'Old Pavel', text: t, p: 'villager_a' });
const MARTA = t => ({ who: 'Marta', text: t, p: 'villager_b' });
const LARS = t => ({ who: 'Lars', text: t, p: 'postman' });
const KRAM = t => ({ who: '???', text: t, p: 'krampus' });
const PRIEST = t => ({ who: 'Father Ansel', text: t, p: 'priest' });
const MAREK = t => ({ who: 'Marek', text: t, p: 'baker' });
const FLODUR = t => ({ who: 'Flodur', text: t, p: 'flodur' });
const ELFM = t => ({ who: 'The Elf Manager', text: t, p: 'elf_manager' });
const KR2 = t => ({ who: 'Krampus', text: t, p: 'krampus' });
const MOM = t => ({ who: 'Mom', text: t, p: 'mother' });
const DAN = t => ({ who: 'Dan', text: t, p: 'stepfather' });
const KING = t => ({ who: 'The Gingerbread King', text: t, p: 'gingerbread_king' });

/* ---- side-quest + readiness helpers (SIDE is in items.js) ---- */
const sqOffer = (id, lines) => lines.concat([{ choice: [{ t: 'I\'ll do it', do: [{ set: 'sq_' + id }, { sfx: 'select' }, { toast: 'Side quest started: ' + SIDE[id].name }] }, { t: 'Not now', do: [] }] }]);
const sqDone = (id, lines, reward, xp) => lines.concat(reward, [{ ev: 'xp', args: { n: xp } }, { set: 'sq_' + id + '_done' }, { sfx: 'win' }, { toast: 'Side quest complete: ' + SIDE[id].name }]);
const optionalTodo = G => {
  const t = []; if (!G.flag('flodur_defeated')) t.push('Flodur on the frozen lake'); if (!G.flag('elf_defeated')) t.push('the Elf Manager in the toy workshop'); if (!G.S.journal.includes('ledger')) t.push('the crypt under the church');
  const sq = Object.keys(SIDE).filter(id => !G.flag('sq_' + id + '_done')).length; if (sq) t.push(`${sq} side quest${sq > 1 ? 's' : ''}`); return t;
};
/** shown right before a boss: lists what you have not done yet and lets you walk away */
const readiness = (G, rec) => {
  const todo = optionalTodo(G); if (!todo.length && G.S.level >= rec) return [];
  return [N((todo.length ? 'Still undone: ' + todo.join('; ') + '. ' : 'Every optional area is done. ') + `You are level ${G.S.level}; level ${rec}+ is recommended.`),
    { choice: [{ t: 'Fight now', do: [] }, { t: 'Prepare first', do: [{ ev: 'goto', args: { map: 'forest', spawn: 'bakery_door' } }] }] }];
};

const SCRIPTS = {



  attic_envelope: [
    { if: 'letter_sealed', then: [N('Nothing else in the trunk but dust and a faint smell of cold iron.')], else: [
      { ifItem: 'letter', then: [
        N('Under a heap of yellowed Christmas cards you find a bundle of old envelopes, tied with red string.'),
        N('One is already stamped. The front is covered in smudged, faded ink the colour of old blood. You don\'t stop to read it — you are in a hurry.'),
        N('You slide the letter inside, press the seal shut, and the wax is warm. Warm?'),
        { take: 'letter' }, { give: 'sealed_letter' }, { set: 'letter_sealed' }, { note: 'envelope' }, { quest: 'post' },
        N('Somewhere below, the house holds its breath.'),
      ], else: [N('A trunk of old things. You should write your letter first.')] },
    ] },
  ],
  attic_photo: [N('A faded photograph. A boy at a desk beside a candle: "Anton, age 9." Your grandfather.'), N('He looks like he is trying very hard not to look at the window.')],
  attic_diary: [N('A leather diary, brittle with age. One page is folded down.'), N('"Dec 24. The mark was never meant for me. It waits for the next name written in anger."'), { note: 'diary' }],
  attic_window: [N('Snow streaks across the glass. For a moment the frost seems to form a pair of horns. Then it is just frost.')],

  postbox: [
    { ifItem: 'sealed_letter', then: [
      N('You slide the envelope through the slot.'), { sfx: 'bell' },
      N('It drops. And drops. The sound it makes is far too deep for a little red box.'),
      { take: 'sealed_letter' }, { set: 'letter_posted' }, { sfx: 'gust' }, { shake: 400 }, { quest: 'bed' },
      HR('That was... weird. Let\'s just go back.'),
    ], else: [{ if: 'letter_posted', then: [N('The postbox is quiet. Too quiet.')], else: [N('A red postbox, crusted with ice. Nothing to post yet.')] }] },
  ],

  bed: [{ run: G => {
    if (G.flag('letter_posted') && !G.flag('night')) return [
      N('You lie down. The ceiling creaks as the wind tightens around the house.'),
      SB('(from the other bed) ...Night.'),
      HR('Night, {sib}.'), { run: () => SCRIPTS.night_abduction },
    ];
    if (G.flag('night')) return [N('{sib}\'s blanket lies torn across the floor. You can\'t sleep here now.')];
    return [N('You\'re not tired yet. There is still something to do.')];
  } }],
  bed_sib: [{ run: G => G.flag('night') ? [N('Empty. The sheets are damp with melted snow, and one of them has been torn by claws.')] : [N('{sib}\'s bed. A hoodie, a tangle of earphones, and a crumpled photograph of Dad.')] }],

  wake: [
    N('You wake gasping. The room is freezing. The window is wide open and snow drifts across the floorboards.'),
    N('{sib}\'s bed is empty. On the boards, wet hoofprints lead to the door.'),
    HR('...{sib}?'), HR('{sib}!!'),
    { set: 'woke' }, { quest: 'wake' },
  ],

  grandma_talk: [{ run: G => {
    const q = G.S.quest;
    if (q === 'wake') return [
      GM('I felt the cold at the door. I\'m sorry, child. I should have burned that envelope years ago.'),
      HR('Grandma — what took {sib}?'),
      GM('Krampus. Your grandfather mailed him a letter once, by mistake. He spent his whole life making sure no child\'s anger ever reached that box again.'),
      GM('The hoofprints lead north, past the guard\'s gate and into the taiga. Take your grandfather\'s lantern. The dark out there has teeth.'),
      { give: 'old_lantern' }, { toast: 'Equipped Grandfather\'s Lantern' }, { ev: 'equipLantern' }, { coins: 30 },
      { give: 'honey_cookie', n: 2 },
      GM('Ivo at the shop can sell you supplies. And child... {sib} is stubborn. That may keep {him} alive.'),
      { set: 'grandma_help' }, { quest: 'north' }, { note: 'rhyme' },
      GM('One more thing. Your grandfather used to hum an old rhyme in the woods. "Two to the north, one to the west, one to the east, two to the south." Perhaps it helps. Perhaps not.'),
    ];
    const lines = {
      letter: [GM('The desk by the window, dear. Paper, ink, a good pen.')],
      envelope: [GM('An envelope? Try the attic — up the ladder. The old trunk. Mind the boxes.')],
      post: [GM('Hurry now. The postbox is by the square. The postman clears it at dusk.')],
      bed: [GM('Get some rest, love. The house sounds strange tonight. Old houses are like that.')],
      north: [GM('Go carefully. Don\'t answer if the trees call your name.')], forest: [GM('Go carefully. Don\'t answer if the trees call your name.')],
      bakery: [GM('Baker Marek hasn\'t been seen since the first snow... Be careful.')], done: [GM('Come home safe, {hero}.')],
    }[q] || [GM('Hello, dear.')];
    if (['north', 'forest', 'bakery', 'done'].includes(q)) return lines.concat([GM('Sit by the fire a moment?'), { choice: [{ t: 'Rest by the fire', do: [{ ev: 'restore' }, N('Warmth seeps into your bones. HP and MP restored.')] }, { t: 'Not now', do: [] }] }]);
    return lines;
  } }],

  hearth: [
    N('The fire crackles in the hearth. This is a safe place.'),
    { choice: [{ t: 'Rest and save', do: [{ ev: 'restore' }, { ev: 'openSave' }] }, { t: 'Rest only', do: [{ ev: 'restore' }, N('HP and MP restored.')] }, { t: 'Leave', do: [] }] },
  ],

  guard_talk: [{ run: G => {
    if (G.flag('guard_open')) {
      const base = [GUARD('Light your lantern. And if the trees call your name, don\'t answer.')];
      if (G.flag('sq_cookies_done')) {
        if (G.flag('sq_soldiers_done')) return base.concat([GUARD('The treeline is quieter than it has been in years. Keep your lantern lit.')]);
        if (G.flag('sq_soldiers')) return G.sideReady('soldiers') ? sqDone('soldiers', [GUARD('Wood and snow, three of each. I can sleep on watch tonight. Almost.'), GUARD('Take this from the watch stores.')], [{ coins: 50 }, { give: 'honey_cookie', n: 2 }], 20) : base.concat([GUARD('Three nutcrackers and three hollow snowmen. They stand too still in the trees. I do not like it.')]);
        return sqOffer('soldiers', base.concat([GUARD('Since you handle yourselves so well... the wooden soldiers and the hollow snowmen are the worst. Three of each, and I will pay properly.')]));
      }
      if (G.flag('sq_cookies')) return G.sideReady('cookies') ? sqDone('cookies', [GUARD('I heard the commotion from the treeline. Five of them? Well done.'), GUARD('Hot cocoa from my own flask, and a few coins from the watch fund.')], [{ coins: 40 }, { give: 'hot_cocoa' }], 15) : base.concat([GUARD('Still counting? Five gingerbread men, then come tell me.')]);
      return sqOffer('cookies', base.concat([GUARD('One favour, if you are headed out anyway. Those sugar things keep pacing the treeline. Thin them out, five of them, and the watch will make it worth your while.')]));
    }
    if (!G.flag('grandma_help')) return [GUARD('Gate\'s closed, kids. Nothing out there but wolves and worse.'), GUARD('Nobody goes into the taiga after dark.')];
    return [
      GUARD('You\'re Anton\'s grandchild. ...Hoofprints? Aye, I saw them come down the road. I wasn\'t brave enough to follow.'),
      GUARD('Your grandfather asked me to open this gate once, too. Go. The key is rust, the gate is old — it will open.'),
      { ev: 'openGate' }, { set: 'guard_open' }, { quest: 'forest' },
    ];
  } }],

  villager_a: [{ run: G => {
    if (!G.flag('night')) return [PAVEL('Anton\'s grandchildren! Bah, you have his stubborn chin.'), PAVEL('The children sing an old rhyme here: "Two to the north, one to the west, one to the east, two to the south." Nobody remembers why.'), { note: 'rhyme' }];
    if (G.flag('sq_parcels_done')) return [PAVEL('My parcels, safe and sound. Anton\'s grandchildren: stubborn chins, honest hands.')];
    if (G.flag('sq_parcels')) return G.sideReady('parcels') ? sqDone('parcels', [PAVEL('All three! Even the one from the lake? Bah, I thought the ice had it.')], [{ coins: 30 }, { give: 'wreath_hat' }], 15) : [PAVEL('Three parcels, lad. One off my sled in the square, one on the taiga trail, one out by the lake.')];
    return sqOffer('parcels', [PAVEL('Gingerbread folk have been crawling out of the taiga since the bakery closed. Marek the baker vanished in the first snow.'), PAVEL('Burnt sugar on the wind. That\'s never good.'), PAVEL('And since you are standing there: my delivery sled spilled three parcels the night the bells rang. One in the square, one on the taiga trail, one by the frozen lake. Bring them back and I will give you something nice.')]);
  } }],
  villager_b: [MARTA('Bundle up, dear. The cold comes early this year, and it does not like to leave.'), MARTA('If you hear bells after dark, stay indoors. That is not the sleigh.')],

  postman: [LARS('Got a letter for Santa? Drop it in the postbox. I clear it at dusk.'), LARS('Seal it well. Once it goes in my bag, there is no getting it back.')],
  merchant_talk: [
    IVO('Welcome, welcome! Everything in here has survived worse winters than you.'),
    { choice: [
      { t: 'Browse wares', do: [{ ev: 'openShop' }] },
      { t: 'Heard anything strange?', do: [{ run: G => G.flag('night') ? [IVO('Lights in the north. Bells too, though we haven\'t got a church bell that rings that way.'), IVO('If you go out there, take oil. Buy a better lantern if you can — the old one won\'t light the far corners.')] : [IVO('Strange? It\'s Wintervale. Strange is the weather forecast.')] }] },
      { t: 'Any work for me?', do: [{ run: G => {
        if (!G.flag('night')) return [IVO('Work? In this weather? Come back when something worth doing turns up.')];
        if (G.flag('sq_shards_done')) return [IVO('Best sugar I have ever failed to sell. Thank you again.')];
        if (G.flag('sq_shards')) return G.sideReady('shards') ? sqDone('shards', [IVO('Three! Look at the colour on those. Pure, pink, entirely unnatural. Wonderful.')], [{ take: 'sugar_shard' }, { take: 'sugar_shard' }, { take: 'sugar_shard' }, { coins: 45 }, { give: 'frost_cap' }], 15) : [IVO('Three Sugar Shards, friend. Gingerbread folk and corrupted elves carry them around like pocket change.')];
        return sqOffer('shards', [IVO('Funny you ask. Collectors in the city pay silly money for the pink sugar crystals those creatures drop. Bring me three and I will split the take.')]);
      } }] },
      { t: 'Leave', do: [] },
    ] },
  ],

  priest_talk: [{ run: G => {
    if (G.flag('crypt_key_given')) {
      const base = [PRIEST('The records are yours to read. Mind the damp, and mind what they say about your family.')];
      if (G.flag('sq_candles_done')) return [PRIEST('The candles still burn. The old place has not felt so awake in fifty years.')];
      if (G.flag('sq_candles')) return G.sideReady('candles') ? sqDone('candles', [PRIEST('All four burning? Then the dead will rest easier tonight. Thank you, child.')], [{ coins: 25 }, { give: 'lamp_oil' }, { give: 'hot_cocoa' }], 15) : [PRIEST('Four candles, down in the crypt. They are unlit, and they do not like the dark.')];
      return sqOffer('candles', base.concat([PRIEST('A small kindness, if you are going down anyway. Four iron stands in the crypt hold candles I could not bring myself to light. Would you?')]));
    }
    if (G.flag('night')) return [
      PRIEST('I heard bells last night. We have not rung our own since autumn.'),
      PRIEST('Every name this village ever wrote in anger is kept in the crypt below. I keep it shut. For everyone\'s sake.'),
      PRIEST('Take this. Someone should read them who is not afraid of what they say.'), { give: 'crypt_key' }, { set: 'crypt_key_given' }, { toast: 'Father Ansel gave you the Crypt Key' }, { note: 'crypt' },
    ];
    return [PRIEST('Anton\'s grandchildren. He sat in the back pew every Christmas Eve and never once sang.'), PRIEST('Be kind to each other this winter. Names have a way of being remembered.')];
  } }],

  marek_talk: [{ run: G => {
    if (!G.flag('marek_gift')) return [
      MAREK('S-stay back! ...Oh. You\'re children. Thank the stars.'),
      MAREK('I baked for this village for thirty years. Then something sweet came up through the cellar floor and wore my face for a week.'),
      MAREK('The King sits where my oven used to be. Chill him with snow. Please — take these. I can\'t eat a thing anymore.'),
      { give: 'honey_cookie', n: 3 }, { set: 'marek_gift' }, { toast: 'Marek gave you 3 Honey Cookies' },
    ];
    const hints = [MAREK('Cold slows the King. Snow and a steady heart, that\'s the recipe. The cookies are for you, not for him.'), MAREK('If you want to be stronger first: a reindeer walks the frozen lake east of the trail. The old cabin there has a lock shaped for his key.')];
    if (G.flag('sq_crumbs_done')) return hints;
    if (G.flag('sq_crumbs')) return G.sideReady('crumbs') ? sqDone('crumbs', [MAREK('Four. Oh... that smell. That is only ginger. Plain, honest ginger. Thank you.')], [{ take: 'crumbs' }, { take: 'crumbs' }, { take: 'crumbs' }, { take: 'crumbs' }, { give: 'beanie' }, { coins: 25 }], 15) : [MAREK('Four Ginger Crumbs, off the gingerbread men. I need to know the sugar is only sugar.')];
    return sqOffer('crumbs', hints.concat([MAREK('One more thing. Bring me four Ginger Crumbs from those creatures. I want to taste what they are made of. If it is only ginger, then maybe I can bake again.')]));
  } }],

  lake_sign: [N('"FROZEN LAKE. ICE UNSAFE. FISHING SUSPENDED SINCE THE FIRST SNOW — BY ORDER OF THE COUNCIL."'), N('Below it, hoofprints, each as wide as a dinner plate, lead out across the ice.')],
  fishing_hut: [N('A fisherman\'s hut. The door is frozen shut from the inside.'), N('Scratched into the wood: "HE ONLY EATS WHAT RUNS."')],

  flodur_intro: [
    N('Out on the ice, something large is standing very still. Antlers as wide as a doorway. One eye is clouded white. The other glows red.'),
    FLODUR('...Little ones. You smell of the house on the hill. Of the old man.'),
    HR('Flodur? Grandpa\'s stories — you pulled his sleigh.'),
    FLODUR('I pulled it. He promised to set me free. He never came back, the bells kept ringing, and now there is only cold in my head.'),
    FLODUR('Run, if you have any sense. I cannot stop what the cold does with my legs.'),
    { ev: 'battle', args: { id: 'flodur', enemies: ['flodur'], bg: 'lake', boss: true, winFlag: 'flodur_defeated' } },
  ],
  flodur_after: [
    N('The red light drains from Flodur\'s eye. He sinks onto the ice, breathing slowly, and for a moment he looks like the reindeer in the old drawings.'),
    FLODUR('...Thank you. Your grandfather would have been proud. Or cross. Usually both.'),
    FLODUR('A brass key hangs from my harness. Take it. It opens the cabin on the trail, where the elves have worked without rest since the first snow.'),
    { give: 'workshop_key' }, { toast: 'Received the Workshop Key' }, { note: 'flodur' },
  ],

  workshop_unlock: [N('The brass key turns. Somewhere inside, a hundred small hammers stop at once.'), { take: 'workshop_key' }, { set: 'workshop_open' }],

  elf_worker_a: [N('The elf does not look up. His hands keep stitching the same teddy bear. Every bear on the bench has the same blank face.')],
  elf_worker_b: [N('"Quota," the elf whispers, without moving his lips. "Quota. Quota. Quota."')],
  elf_worker_c: [N('She is sorting broken toys into two bins: NICE and NAUGHTY. The NAUGHTY bin is overflowing, and none of the toys look broken.')],

  elf_intro: [
    N('Rows of workbenches. Rows of elves standing at them, unmoving, eyes glassy. A tall figure in a green waistcoat taps a clipboard.'),
    ELFM('You are not on the schedule. Name?'),
    HR('We\'re looking for {sib}.'),
    ELFM('Ah. The new intake. Processed this morning — all very efficient. You may collect {him} after you have completed your own induction.'),
    ELFM('Induction consists of losing. Workers! Positions!'),
    { ev: 'battle', args: { id: 'elf', enemies: ['elf_manager'], bg: 'workshop', boss: true, winFlag: 'elf_defeated' } },
  ],
  elf_after: [
    N('The clipboard clatters to the floor. Across the room the elves blink, look at their hands, and begin — quietly, in tears — to put the hammers down.'),
    ELFM('...Quota... not met.'), ELFM('Take what is on the shelf. It was always meant for someone who would use it.'),
    N('{sib} is not here. But there is a child-sized coat on a hook, and a small scorched hoofprint beside it. The trail leads on — back to the bakery.'),
    { note: 'elfs' },
  ],


  crypt_records: [
    N('Ledgers, one for every Christmas Eve. Each lists a name and a reason, in the same rust-brown ink.'),
    N('"1969. Anton Volkov. Wrote his brother\'s name in anger. The brother was taken. Anton rang the bell five times and bargained for the sixth."'),
    N('"Flodur, reindeer of the sleigh, bound in the bargain. Term: until a Volkov child sets him free."'), { note: 'ledger' },
  ],
  crypt_names: [
    N('The newest page is nearly blank. Two lines, still damp: "{hero}" and "{sib}".'),
    N('Beside {sib}\'s name, in a child\'s handwriting: "I wrote it in anger. I didn\'t mean it." The ink has not dried.'), { note: 'ledger' },
  ],
  crypt_slab: [N('A stone slab carved with a bell and a date. Someone left a child\'s mitten on it, long ago. It has not been moved in fifty-odd years.')],

  krampus_intro: [
    { run: G => G.flag('krampus_seen') ? [KR2('Back, little one? Good. The cold was getting dull.')] : [
      N('The ovens go cold, all at once. The windows frost over from the inside. Five bells ring in the distance, and then a sixth, that nobody has rung.'),
      KR2('Two names, underlined. One written in anger, one in love. I only collect what is posted, little ones.'),
      HR('That letter was a mistake. Give {sib} back.'),
      KR2('A mistake. Yes. Those are my favourite kind.'),
      KR2('The old rule: a name may be struck from the list, by the one who wrote it or the one who was written. Show me you will not stop.'),
      { set: 'krampus_seen' },
    ] },
    { run: G => readiness(G, 6) },
    { ev: 'battle', args: { id: 'krampus', enemies: ['krampus'], bg: 'bakery', boss: true, winFlag: 'krampus_defeated' } },
  ],
  krampus_after: [
    N('Krampus sinks to one knee. His horns no longer scrape the ceiling. The bakery wall folds open like a door, and {sib} stumbles out, rubbing {his} eyes, in a coat three sizes too big.'),
    SB('...Did I miss anything?'), HR('You absolute idiot.'),
    KR2('Two names, two strikes. I did not expect either. Go home. Tell your grandmother the sixth bell was for me, and that I am tired.'),
    N('Your phone buzzes once, with one bar, from very far away.'),
    MOM('Where ARE you two? I got on the first bus I could. I\'m at the village gate. Please, please say you\'re OK.'),
    HR('We\'re OK, Mom. We\'re coming.'),
    { set: 'reunion_pending' }, { unset: 'night' }, { quest: 'done' }, { ev: 'goto', args: { map: 'village', spawn: 'south' } },
  ],

  sign_gate: [N('"NO TRAVEL BEYOND THIS POINT AFTER DARK. — By order of the Village Council."'), N('Someone has scratched underneath: "...or ever."')],
  sign_square: [N('"WINTERVALE — Population 212." Someone has crossed out the number and written 211.')],
  sign_rhyme: [N('A child\'s chalk drawing on the signpost: a stick figure with horns, and a rhyme.'), N('"Two to the north, one to the west, one to the east, two to the south — the hollow tree keeps the rest."'), { note: 'rhyme' }],
  well: [N('You peer down the well. Far below, very faintly, someone is singing a lullaby.'), N('You decide not to peer any longer.')],
  church_locked: [N('The church door is chained. A card reads: "Records kept in the crypt. The crypt is kept shut."')],
  crypt_unlock: [N('The black key grinds in the chain. The door opens, not into the church, but onto a stair that goes down beneath it.'), { take: 'crypt_key' }, { set: 'crypt_open' }],
  postoffice_locked: [N('"CLOSED FOR THE SEASON." The windows are dark, but you feel watched.')],
  cabin_locked: [N('Locked. Through the frosted window, a table is set for four. Nobody has eaten.')],
  forest_cabin_locked: [N('The cabin is shut tight behind a brass padlock. The keyhole is shaped like an antler tine.'), N('A frozen lake lies to the east along the trail. Something big has been walking on it.')],
  forest_sign: [N('A splintered signpost: "BAKERY — 2 KM." The 2 has been scratched out, and a smaller number written: "1".')],
  mitten: [{ if: 'mitten_found', then: [N('Nothing more here.')], else: [
    N('A small blue mitten, frozen stiff, half-buried in the drift at the trail\'s edge.'),
    HR('This is {sib}\'s...'), { give: 'mitten' }, { set: 'mitten_found' }, { note: 'mitten' },
    N('Hoofprints continue north. So does the sound of distant bells.'),
  ] }],
  bakery_locked: [N('A heavy door of gingerbread and iron. Warm light flickers inside and the air smells of ginger, and under it, rot.'), N('It is locked.')],
  bakery_unlock: [N('The key turns with a sticky click. The door swings inward on its own.'), { take: 'bakery_key' }, { set: 'bakery_open' }, { quest: 'bakery' }],
  bell: [{ run: G => {
    const n = (G.S.flags.bell_count || 0) + 1; G.S.flags.bell_count = n;
    if (n < 5) return [{ sfx: 'bell' }, N(`You ring the bell. (${n}/5) The sound seems to travel a long, long way.`)];
    if (n === 5) return [{ sfx: 'bell' }, N('Five rings. The sound dies away... and somewhere to the north, something answers. Three slow chimes.'), { note: 'bell' }, { coins: 25 }, { toast: 'Secret! +25 coins found in the bell post' }, { set: 'secret_bell' }];
    return [{ sfx: 'bell' }, N('The bell rings, and nothing answers. Not this time.')];
  } }],
  hollow_reward: [
    N('The ground trembles. In the roots of the old tree, a hollow opens, and a pale blue cap sits inside, perfectly dry.'),
    { give: 'frost_cap' }, { set: 'secret_hat' }, { toast: 'Secret! Found the Frost Cap (cosmetic — equip in the menu)' }, { sfx: 'win' },
  ],

  krampus_glimpse: [
    { fade: 'out' }, { wait: 300 }, { ev: 'krampusAppear' },
    KRAM('...Not yet, little one.'),
    HR('Where is {sib}?! What did you do?!'),
    KRAM('The page chooses. I only carry.'),
    { ev: 'krampusVanish' }, { note: 'glimpse' }, { set: 'glimpse' },
    N('The bells fade. Something small and sweet is rustling in the dark.'),
  ],

  king_intro: [
    KING('Welcome, welcome, little thief. You smell of butter... and of grief. Delicious.'),
    HR('Where is {sib}?'),
    KING('Gone north, past my ovens. But you shall not follow. I have waited ever so long for fresh sugar.'),
    { run: G => readiness(G, 4) },
    N('Candy-cane guards stir in the shadows.'), { ev: 'battle', args: { id: 'king', enemies: ['gingerbread_king'], bg: 'bakery', boss: true, winFlag: 'king_defeated' } },
  ],
  king_after: [
    N('The crown rolls across the sugar-tiled floor and stops at your feet. The Gingerbread King crumbles quietly into dust, whispering a recipe nobody will ever bake again.'),
    N('Among the crumbs lies a scarf — {sib}\'s — and, folded under it, a page of rust-brown paper.'),
    { give: 'scarf' }, { note: 'list' },
    N('"THE NAUGHTY LIST," it reads, in handwriting that is not a child\'s. "Two names are underlined. The oven is warm this time of year. Bring the lantern. — K."'),
    HR('...That\'s my name.'), HR('{sib}\'s is right above it.'),
    { set: 'king_after_done' }, { quest: 'krampus' },
    N('Far behind the ovens, something enormous breathes in the dark. It is waiting. Whatever else you want to do in Wintervale, you can do it first.'),
    { ev: 'goto', args: { map: 'bakery', spawn: 'door' } },
  ],

  grandma_found_you: [GM('There you are! The guard found you in the snow, half-frozen. Don\'t you dare do that again.'), GM('Sit. Warm up. The lost can wait until you can walk.')],
  empty: [N('Nothing here.')],
};

/* ---------- Phone ---------- */
const PHONE = {
  messages: [
    { from: 'Mom', when: () => true, text: 'Did you two get there ok? Dan says not to make a mess at Grandma\'s. Text me later. x' },
    { from: 'Mom', when: G => G.flag('grandma_greet'), text: 'Be nice to each other, ok? I know it\'s been hard. Love you both.' },
    { from: 'Unknown number', when: G => G.flag('letter_posted'), text: 'thank you for the letter' },
    { from: '{sib}', when: G => G.flag('glimpse'), text: 'i can hear bells. dont come. no wait. come.' },
    { from: 'Dan', when: G => G.flag('night'), text: 'Your mother is worried. Answer your phone.' },
    { from: 'Mom', when: G => G.flag('night'), text: 'The roads are closed?? Please call me when you see this. I should have come with you.' },
    { from: 'Mom', when: G => G.flag('flodur_defeated'), text: 'I dreamt about the sleigh again. Your father used to say it was a good sign. I\'m on my way. Please be careful.' },
    { from: 'Boris (Gate Watch)', when: G => G.flag('sq_cookies_done'), text: 'Thinned out the sugar pests. I owe you a hot flask. Do not tell the Council.' },
    { from: 'Pavel', when: G => G.flag('sq_parcels_done'), text: 'Parcels delivered, all three. The sled wishes to thank you. (The sled has not said anything.)' },
    { from: 'Father Ansel', when: G => G.flag('sq_candles_done'), text: 'The crypt is warm again. Thank you, child. The dead are very quiet tonight.' },
    { from: '{sib}', when: G => G.flag('king_defeated'), text: 'its warm here. theres a lot of toys. the elves wont look at me' },
  ],
  searches: [
    { keys: ['foss', 'free software', 'open source', 'free and open source', 'floss'], title: 'FOSS — Free and Open Source Software',
      body: 'Software anyone can use, study, share and improve. Built by people who give things away because they can. Good things grow when people share them.\n\nA contributor has left something for you inside this page...',
      reward: { give: 'glop_hat', toast: 'Unlocked the Glop Hat! (cosmetic — equip in the menu)' }, flag: 'foss' },
    { keys: ['krampus'], title: 'Krampus — Alpine folklore', body: 'A horned figure who accompanies St. Nicholas and punishes the naughty, traditionally on the night of 5 December. In some tellings, he carries a bundle of birch twigs. In others, a sack.' },
    { keys: ['wintervale'], title: 'Wintervale (village)', body: 'Pop. 212. Founded around the old bakery. Known for gingerbread, bells and an unusually high number of lost mittens. (1 bar. Page partially loaded.)' },
    { keys: ['santa', 'santa claus'], title: 'Santa Claus', body: 'Delivers presents to well-behaved children. Letters to the North Pole are collected by post... (Error: this page references a second address. Load failed.)' },
    { keys: ['anton'], title: 'Anton Volkov (1941–2019)', body: 'Beloved Wintervale postmaster. Ran the village post office for fifty years. Never missed a Christmas Eve. Never sent a letter after dark.' },
    { keys: ['cat', 'cats', 'kitten', 'kittens'], title: 'Cats — a short history', body: 'Small, warm, and entirely certain that the house belongs to them. Said to ward off bad spirits, and to ignore good advice.\n\nA kind stranger has tucked something fluffy into this page...',
      reward: { give: 'cat_ears', toast: 'Unlocked Cat Ears! (cosmetic — equip in the menu)' }, flag: 'cat_secret' },
    { keys: ['bell', 'bells'], title: 'Church bells', body: 'In some villages a bell is rung once for every year of a person\'s life, and once more for whoever is not there. Wintervale\'s bell stopped ringing in autumn. Most people agree on this. Some do not.' },
    { keys: ['marek', 'baker', 'bakery'], title: 'Wintervale Bakery (closed)', body: 'Open since 1921. Famous for honey gingerbread. Proprietor: M. Dvorak. "Closed for the season." Reviews: 4.9 stars. Latest review: "the smell of burnt sugar is coming up through the floor?"' },
    { keys: ['gingerbread'], title: 'Gingerbread', body: 'A spiced cake or biscuit, often shaped like a little person. Traditional in winter. It is not traditionally meant to walk. (Page flagged: 14 reports this week.)' },
    { keys: ['grandma', 'agda', 'grandmother'], title: 'Agda Volkov', body: 'Wintervale resident. Knitter. Keeper of the hearth. Reported to be able to hear a lie through three walls. No further information found; she would not approve.' },
    { keys: ['flodur', 'reindeer'], title: 'Reindeer of the north', body: 'Hardy animals, able to find lichen under deep snow. Some folk tales speak of a reindeer who refused to pull a sleigh after something went wrong at the end of the road.' },
    { keys: ['crypt', 'ansel', 'church'], title: 'St. Nikolai Church, Wintervale', body: 'Built 1868. The crypt contains parish records and, according to a pamphlet, "the village\'s long memory." Visitors are kindly asked not to read the family ledgers aloud.' },
    { keys: ['boris', 'guard', 'gate', 'watch'], title: 'Wintervale Gate Watch', body: 'One guard, one gate, one flask. Staffing has not changed since 1987. Duties: stand there. Please do not ask Boris about the north road after dark. (Page last edited by Boris.)' },
    { keys: ['pavel', 'postman', 'post office', 'post'], title: 'Wintervale Post', body: 'Deliveries every weekday, weather permitting. The sled has been described as \"mostly a sled\". If a parcel is missing, check under the snow, then check under the other snow.' },
    { keys: ['ivo', 'shop', 'shopkeeper'], title: 'Ivo\'s General Goods', body: 'Lamp oil, honey cookies, hats of no great merit. Cash only. Ivo will buy almost anything pink and crystalline, no questions asked, several questions asked.' },
    { keys: ['lantern', 'lamp', 'light'], title: 'Lanterns — practical guide', body: 'A brighter lantern lets you see further in the taiga, and see what sees you. Keep spare oil. Do not look directly at anything that blinks back.' },
    { keys: ['sugar shard', 'shard', 'shards', 'sugar'], title: 'Sugar, crystallised', body: 'Pure sugar crystals. Naturally clear. The pink kind is not natural, not edible, and sells very well. (Collectors: please stop writing to the village.)' },
    { keys: ['nutcracker', 'nutcrackers'], title: 'Nutcrackers', body: 'Carved soldiers that crack nuts. Traditionally ornamental. They are not traditionally meant to march, drum, or look at you like that.' },
    { keys: ['snowman', 'snowmen'], title: 'Snowman (disambiguation)', body: 'A figure of packed snow. 1. A children\'s craft. 2. A mild hazard. 3. See \"hollow\": a snowman with nothing inside. Do not hug.' },
    { keys: ['elf', 'elves', 'workshop', 'toy workshop'], title: 'Elves — labour conditions', body: 'Seasonal staff, long hours, pointy hats. Complaints can be filed with the Elf Manager, who has never responded to one. The workshop has gone quiet this year. That is not a good sign.' },
    { keys: ['lake', 'frozen lake', 'ice'], title: 'The frozen lake', body: 'Thick near the shore, thinner in the middle, and the whole lake sings a little at night. Locals say if the ice calls your name, answer politely and leave.' },
    { keys: ['cocoa', 'hot chocolate'], title: 'Hot cocoa', body: 'Cocoa, milk, sugar, patience. Restores morale, and in some cases HP. Do not accept cocoa from anything with horns.' },
    { keys: ['mom', 'mother', 'mum'], title: 'Searching...', body: 'No results. You open Messages instead, and then close it again.' },
    { keys: ['dan', 'stepfather', 'stepdad'], title: 'Searching...', body: 'Nothing useful found. It is probably fine. He is probably fine. You are probably fine.' },
    { keys: ['christmas', 'xmas', 'yule'], title: 'Yule', body: 'A midwinter festival long before it was a shopping season. Candles against the dark. Bells to keep the quiet away. Old customs have a way of being practical.' },
    { keys: ['dad', 'father'], title: 'Searching...', body: 'Nothing useful found. You hold the phone a bit longer than you need to.' },
  ],
  fallback: 'One bar of signal. Searching... Nothing useful found. (Try searching for things you care about.)',
};

/* ---- save points (campfires / stoves), crypt candles, lost parcels ---- */
const camp = txt => [N(txt), { choice: [{ t: 'Rest and save', do: [{ ev: 'restore' }, { ev: 'openSave' }] }, { t: 'Rest only', do: [{ ev: 'restore' }, N('HP and MP restored.')] }, { t: 'Leave', do: [] }] }];
Object.assign(SCRIPTS, {
  camp_village: camp('The village bonfire is kept burning all winter by whoever passes. It is a safe place.'),
  camp_taiga: camp('A small fire, tended with care. Warm, and out of the wind. A safe place.'),
  camp_taiga_s: camp('Embers glow in a ring of stones. Someone has camped here many times.'),
  camp_lake: camp('A driftwood fire on the shore. The ice creaks far out, but the shore is quiet.'),
  camp_workshop: camp('The stove is still warm, which is more than the elves ever were.'),
  camp_bakery: camp('A last warm stove by the door. Beyond it, the smell of something sweet and rotting. Rest while you can.'),
});
for (let i = 0; i < 4; i++) SCRIPTS['crypt_candle_' + i] = [{ run: G => G.flag('candle_' + i) ? [N('The candle burns steadily. Its flame leans toward the stairs, as if listening for footsteps.')] : G.flag('sq_candles') ? [N('You light the candle. For a heartbeat the shadows on the walls lean in close, then settle.'), { set: 'candle_' + i }, { ev: 'glow', args: { id: 'candle_' + i } }, { sfx: 'select' }] : [N('A cold, unlit candle in an iron stand. Someone has been meaning to light it for a long time.')] }];
['village', 'forest', 'lake'].forEach(k => SCRIPTS['parcel_' + k] = [{ run: G => G.flag('sq_parcels') ? [N('A brown-paper parcel, the string frozen stiff. The label reads "O. Pavel, Wintervale". One found.'), { set: 'parcel_' + k }, { ev: 'takeProp', args: { id: 'parcel_' + k } }, { sfx: 'coin' }] : [N('A frozen parcel addressed to "O. Pavel, Wintervale". Not yours to take, but someone in the village might be missing it.')] }]);
