const { genId } = require('./store');

const XP_THRESHOLDS = [
  0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000,
  64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000
];
const ASI_LEVELS = [4, 8, 12, 16, 19];

const ELEM_META = {
  fire: { label: 'Api', icon: '🔥', beats: 'ice' },
  ice: { label: 'Es', icon: '❄', beats: 'wind' },
  wind: { label: 'Angin', icon: '💨', beats: 'earth' },
  earth: { label: 'Tanah', icon: '⛰', beats: 'lightning' },
  lightning: { label: 'Petir', icon: '⚡', beats: 'water' },
  water: { label: 'Air', icon: '🌊', beats: 'fire' },
  light: { label: 'Cahaya', icon: '✨', beats: 'dark' },
  dark: { label: 'Gelap', icon: '🌑', beats: 'light' }
};

const ELEM_REACTIONS = {
  'fire+water': { name: 'Vaporize', icon: '♨', mult: 1.5 },
  'fire+ice': { name: 'Melt', icon: '🔥', mult: 1.5 },
  'dark+light': { name: 'Eclipse', icon: '🌘', mult: 1.6, mpGain: 4 },
  'ice+water': { name: 'Freeze', icon: '🧊', mult: 1.15, cond: 'Frozen' },
  'fire+lightning': { name: 'Overload', icon: '💥', mult: 1.35, cond: 'Stunned' },
  'lightning+water': { name: 'Electro-Charged', icon: '⚡', mult: 1.3, cond: 'Paralyzed' },
  'ice+lightning': { name: 'Superconduct', icon: '❄', mult: 1.25, cond: 'DEF↓' },
  'earth+fire': { name: 'Magma', icon: '🌋', mult: 1.3, cond: 'Burn' },
  'earth+ice': { name: 'Shatter', icon: '💎', mult: 1.35 },
  'earth+wind': { name: 'Sandstorm', icon: '🌪', mult: 1.2, cond: 'Blinded' },
  'fire+wind': { name: 'Swirl (Api)', icon: '🌀', mult: 1.3 },
  'ice+wind': { name: 'Swirl (Es)', icon: '🌀', mult: 1.3 },
  'water+wind': { name: 'Swirl (Air)', icon: '🌀', mult: 1.3 },
  'lightning+wind': { name: 'Swirl (Petir)', icon: '🌀', mult: 1.3 }
};

function reactionFor(a, b) {
  if (!a || !b || a === b) return null;
  const key = [a, b].sort().join('+');
  return ELEM_REACTIONS[key] || null;
}

function xpLevelOf(exp) {
  const x = parseInt(exp, 10) || 0;
  let lv = 1;
  for (let i = 2; i <= 20; i++) if (x >= XP_THRESHOLDS[i]) lv = i;
  return lv;
}

function rawAbilityMod(sheet, key) {
  const a = (sheet && sheet.ability && sheet.ability[key]) || {};
  const sc = parseInt(a.score, 10);
  if (!isNaN(sc)) return Math.floor((sc - 10) / 2);
  const md = parseInt(a.mod, 10);
  return isNaN(md) ? 0 : md;
}

function computeAbilityScaling(sheet) {
  const s = sheet || {};
  const lv = Math.max(1, parseInt(s.lv, 10) || 1);
  const str = rawAbilityMod(s, 'str');
  const dex = rawAbilityMod(s, 'dex');
  const con = rawAbilityMod(s, 'con');
  const intel = rawAbilityMod(s, 'int');
  const wis = rawAbilityMod(s, 'wis');
  const cha = rawAbilityMod(s, 'cha');
  return {
    lv,
    mods: { str, dex, con, int: intel, wis, cha },
    hp_max: con * lv,
    mp_max: intel * 5 + wis * 3,
    sp_max: str * 3,
    ac: dex,
    initiative: dex,
    atk_phys: str,
    atk_magic: intel,
    def: Math.max(0, Math.floor(con / 2)),
    heal: wis,
    sp_regen: Math.max(0, cha),
    passive_perception: 10 + wis,
    shop_discount_pct: Math.max(-10, Math.min(20, cha * 3))
  };
}

const RUNE_CATALOG = {
  ruby_fire: { id: 'ruby_fire', name: 'Ruby Bara', icon: '🔥', stat: 'atk', amount: 2, element: 'fire', desc: '+2 ATK & ubah elemen senjata jadi Api!' },
  frost_sapphire: { id: 'frost_sapphire', name: 'Sapphire Es', icon: '❄', stat: 'mp_max', amount: 6, element: 'ice', desc: '+6 Max MP & elemen Es!' },
  topaz_crit: { id: 'topaz_crit', name: 'Topaz Petir', icon: '⚡', stat: 'crit', amount: 12, element: 'lightning', desc: '+12% Peluang Crit & elemen Petir!' },
  emerald_regen: { id: 'emerald_regen', name: 'Emerald Kehidupan', icon: '💚', stat: 'regen_hp', amount: 3, element: '', desc: '+3 Regen HP otomatis di awal giliran!' },
  mana_crystal: { id: 'mana_crystal', name: 'Kristal Aether', icon: '💧', stat: 'mp_on_hit', amount: 2, element: '', desc: '+2 MP otomatis setiap serangan mengenai musuh!' },
  onyx_vamp: { id: 'onyx_vamp', name: 'Onyx Darah', icon: '🩸', stat: 'lifesteal', amount: 12, element: 'dark', desc: '+12% Lifesteal pada setiap serangan!' },
  diamond_def: { id: 'diamond_def', name: 'Berlian Benteng', icon: '🛡', stat: 'def', amount: 2, ac: 1, element: '', desc: '+2 DEF & +1 AC permanen!' }
};

const TALENT_TREE = [
  // Penyerang
  { id: 'tl_atk1', branch: '⚔ Penyerang', tier: 1, name: 'Tajam Bilah', stat: 'atk', val: 2, desc: '+2 Bonus ATK permanen.' },
  { id: 'tl_atk2', branch: '⚔ Penyerang', tier: 2, name: 'Mata Elang', stat: 'crit', val: 10, desc: '+10% Peluang Critical.' },
  { id: 'tl_atk3', branch: '⚔ Penyerang', tier: 3, name: 'Hantaman Titan', stat: 'dmg_pct', val: 12, desc: '+12% semua damage serangan!' },
  // Pelindung
  { id: 'tl_def1', branch: '🛡 Pelindung', tier: 1, name: 'Tubuh Baja', stat: 'hp_max', val: 12, desc: '+12 Max HP permanen.' },
  { id: 'tl_def2', branch: '🛡 Pelindung', tier: 2, name: 'Perisai Hidup', stat: 'ac', val: 1, def: 1, desc: '+1 AC & +1 DEF.' },
  { id: 'tl_def3', branch: '🛡 Pelindung', tier: 3, name: 'Darah Ksatria', stat: 'regen_hp', val: 3, desc: '+3 HP Regen tiap awal giliran.' },
  // Penyihir
  { id: 'tl_mag1', branch: '🔮 Penyihir', tier: 1, name: 'Sumber Mana', stat: 'mp_max', val: 10, desc: '+10 Max MP permanen.' },
  { id: 'tl_mag2', branch: '🔮 Penyihir', tier: 2, name: 'Sentuhan Suci', stat: 'heal', val: 3, desc: '+3 Bonus Heal & Shield.' },
  { id: 'tl_mag3', branch: '🔮 Penyihir', tier: 3, name: 'Aliran Aether', stat: 'mp_on_hit', val: 2, desc: '+2 MP setiap serangan kena.' },
  // Pemburu Harta
  { id: 'tl_exp1', branch: '🧭 Pemburu Harta', tier: 1, name: 'Langkah Cepat', stat: 'initiative', val: 3, desc: '+3 Initiative saat battle.' },
  { id: 'tl_exp2', branch: '🧭 Pemburu Harta', tier: 2, name: 'Negosiator Ulung', stat: 'discount', val: 8, desc: '+8% Diskon belanja di Toko & Tempa.' },
  { id: 'tl_exp3', branch: '🧭 Pemburu Harta', tier: 3, name: 'Insting Petualang', stat: 'sp_max', val: 8, desc: '+8 Max SP & +2 Passive Perception.' }
];

const TITLE_CATALOG = {
  boss_slayer: { id: 'boss_slayer', name: 'Boss Slayer', icon: '🏆', bonus: { atk: 2 }, desc: 'Mengalahkan Boss tangguh (+2 ATK).' },
  jackpot_master: { id: 'jackpot_master', name: 'Jackpot Master', icon: '🎰', bonus: { crit: 8 }, desc: 'Meraih Jackpot dadu 6 (+8% Crit).' },
  unbreakable: { id: 'unbreakable', name: 'Unbreakable', icon: '🛡', bonus: { hp_max: 8 }, desc: 'Selamat lewat Guts 1 HP (+8 Max HP).' },
  master_smith: { id: 'master_smith', name: 'Master Smith', icon: '⚒️', bonus: { def: 2 }, desc: 'Menempa gear sampai +3 atau lebih (+2 DEF).' },
  guild_tycoon: { id: 'guild_tycoon', name: 'Guild Tycoon', icon: '💰', bonus: { discount: 5 }, desc: 'Mengumpulkan 500+ Gold (+5% Diskon).' },
  part_breaker: { id: 'part_breaker', name: 'Part Breaker', icon: '🐉', bonus: { atk: 2 }, desc: 'Menghancurkan bagian tubuh Boss (+2 ATK).' },
  duel_champion: { id: 'duel_champion', name: 'Duel Champion', icon: '⚔', bonus: { initiative: 2 }, desc: 'Berlaga di Mode Duel PvP (+2 Initiative).' },
  soulbound: { id: 'soulbound', name: 'Soulbound', icon: '💞', bonus: { mp_max: 6 }, desc: 'Mencapai Bond Lv 2+ bersama rekan (+6 Max MP).' }
};

const CAMP_MEALS = {
  dragon_stew: { id: 'dragon_stew', name: 'Stew Daging Naga', icon: '🍲', gold: 20, bonus: { hp_max: 12 }, desc: '+12 Max HP untuk seluruh party sampai Long Rest berikutnya!' },
  spiced_coffee: { id: 'spiced_coffee', name: 'Kopi Rempah Aetheria', icon: '☕', gold: 18, bonus: { initiative: 4, crit: 10 }, desc: '+4 Initiative & +10% Crit untuk seluruh party!' },
  herbal_soup: { id: 'herbal_soup', name: 'Sup Herbal Kristal', icon: '🥣', gold: 18, bonus: { mp_max: 8, regen_hp: 2 }, desc: '+8 Max MP & +2 HP Regen/giliran!' },
  hunter_roast: { id: 'hunter_roast', name: 'Panggang Pemburu', icon: '🍖', gold: 22, bonus: { atk: 3, sp_max: 6 }, desc: '+3 ATK & +6 Max SP untuk seluruh party!' }
};

const GUILD_FACILITIES = {
  blacksmith: { id: 'blacksmith', name: '⚒️ Bengkel Guild', costs: [120, 260, 450], desc: 'Diskon biaya tempa Blacksmith −10% / −20% / −30%.' },
  library: { id: 'library', name: '📚 Perpustakaan', costs: [120, 260, 450], desc: 'Bonus EXP Kelas dari battle +15% / +30% / +45%.' },
  clinic: { id: 'clinic', name: '🏥 Klinik Suci', costs: [120, 260, 450], desc: 'Long Rest otomatis memberi +10 / +20 / +30 Shield awal!' },
  kitchen: { id: 'kitchen', name: '🍳 Dapur Markas', costs: [100, 220, 400], desc: 'Efek bonus Makanan Api Unggun naik +25% / +50% / +75%!' }
};

const MOUNT_PRESETS = {
  warhorse: { name: 'Kuda Perang Aetheria', icon: '🐎', hp_max: 60, ac: 13, speed: '60 ft', cargo: 6, initBonus: 1, desc: 'Tunggangan cepat dan tangguh di jalanan.' },
  griffin: { name: 'Sky Griffin', icon: '🦅', hp_max: 85, ac: 15, speed: '80 ft (Terbang)', cargo: 4, initBonus: 3, desc: 'Makhluk bersayap cepat yang memberi +3 Initiative!' },
  wagon: { name: 'Kereta Lapis Baja', icon: '🛞', hp_max: 140, ac: 16, speed: '40 ft', cargo: 20, initBonus: 0, desc: 'Kereta party luas dengan banyak ruang logistik.' },
  airship: { name: 'Kapal Udara Aether', icon: '⛵', hp_max: 220, ac: 17, speed: '100 ft (Udara)', cargo: 40, initBonus: 2, desc: 'Markas terbang legendaris penjelajah benua!' }
};

const TRAVEL_EVENTS = [
  { id: 'merchant', title: '🛒 Pedagang Keliling Misterius', kind: 'good', desc: 'Seorang pedagang bertopeng menawarkan ramuan langka dengan harga miring! Party mendapat +1 Potion of Healing gratis.', rewardItem: { name: 'Potion of Healing', qty: 1, type: 'heal', formula: '2d6+4', desc: 'Hadiah pedagang keliling.' } },
  { id: 'shrine', title: '✨ Kuil Cahaya Kuno', kind: 'good', desc: 'Party menemukan altar cahaya tersembunyi — HP & MP semua pemain pulih +10!', healParty: 10 },
  { id: 'storm', title: '⛈️ Badai Petir Mendadak', kind: 'weather', weather: 'storm', desc: 'Langit mendadak gelap & petir menyambar! Cuaca peta otomatis berubah menjadi Badai.' },
  { id: 'chest', title: '💰 Gerobak Terbengkalai', kind: 'good', desc: 'Party menemukan peti koin tersembunyi di balik semak: +40 Gold masuk ke Tas Party!', stashGold: 40 },
  { id: 'ambush', title: '⚔️ Sergapan Bandit / Monster!', kind: 'danger', desc: 'Suara ranting patah di sekeliling jalan! DM bisa langsung spawn musuh dari Bestiary / Generator!' },
  { id: 'trap', title: '⚠️ Jebakan Runtuhan Kuno', kind: 'danger', desc: 'Jalan batu ambles! DM bisa meminta Roll DEX (Acrobatics) dari seluruh party!' }
];

function effectiveSheetStats(sheet, sessionCtx = null) {
  const s = sheet || {};
  const sc = computeAbilityScaling(s);
  const extra = { hp_max: sc.hp_max, mp_max: sc.mp_max, sp_max: sc.sp_max, ac: sc.ac, atk: 0, def: sc.def, initiative: 0, crit: 0, dmg_pct: 0, heal: 0, mp_on_hit: 0, regen_hp: 0, lifesteal: 0, discount: 0 };
  (s.gears || []).forEach(g => {
    if (g && g.equipped && g.stat in extra) extra[g.stat] += parseFloat(g.amount) || 0;
    if (g && g.equipped && g.rune && RUNE_CATALOG[g.rune]) {
      const rn = RUNE_CATALOG[g.rune];
      if (rn.stat in extra) extra[rn.stat] += rn.amount || 0;
      if (rn.ac) extra.ac += rn.ac;
    }
  });
  (s.weapons || []).forEach(w => {
    if (w && w.rune && RUNE_CATALOG[w.rune]) {
      const rn = RUNE_CATALOG[w.rune];
      if (rn.stat in extra) extra[rn.stat] += rn.amount || 0;
      if (rn.ac) extra.ac += rn.ac;
    }
  });
  (s.talents || []).forEach(tid => {
    const nd = TALENT_TREE.find(t => t.id === tid);
    if (nd) {
      if (nd.stat in extra) extra[nd.stat] += nd.val || 0;
      if (nd.def) extra.def += nd.def;
    }
  });
  if (s.activeTitle && TITLE_CATALOG[s.activeTitle]) {
    const tb = TITLE_CATALOG[s.activeTitle].bonus || {};
    Object.keys(tb).forEach(k => { if (k in extra) extra[k] += tb[k]; });
  }
  if (sessionCtx && sessionCtx.campBuff && CAMP_MEALS[sessionCtx.campBuff.mealId]) {
    const kLv = Math.max(0, Math.min(3, parseInt(sessionCtx.guildBase?.kitchen, 10) || 0));
    const mult = 1 + kLv * 0.25;
    const cb = CAMP_MEALS[sessionCtx.campBuff.mealId].bonus || {};
    Object.keys(cb).forEach(k => { if (k in extra) extra[k] += Math.round(cb[k] * mult); });
  }
  if (sessionCtx && sessionCtx.partyVehicle && sessionCtx.partyVehicle.initBonus) {
    extra.initiative += parseInt(sessionCtx.partyVehicle.initBonus, 10) || 0;
  }
  (s.buffs || []).forEach(b => {
    if (b && b.stat in extra) extra[b.stat] += parseFloat(b.amount) || 0;
  });
  return {
    scaling: sc,
    hp_max: Math.max(1, Math.round((parseFloat(s.max_hp) || 30) + extra.hp_max)),
    mp_max: Math.max(0, Math.round((parseFloat(s.mp_max) || 20) + extra.mp_max)),
    sp_max: Math.max(0, Math.round((parseFloat(s.sp_max) || 15) + extra.sp_max)),
    ac: Math.max(1, Math.round((parseFloat(s.ac) || 10) + extra.ac)),
    initiative: ((s.initiative !== '' && s.initiative !== undefined && !isNaN(parseFloat(s.initiative)))
      ? parseFloat(s.initiative)
      : sc.initiative) + Math.round(extra.initiative),
    atk: Math.round(extra.atk),
    def: Math.max(0, Math.round(extra.def)),
    crit_bonus: Math.round(extra.crit),
    dmg_pct: Math.round(extra.dmg_pct),
    heal_bonus: Math.round(extra.heal),
    mp_on_hit: Math.round(extra.mp_on_hit),
    regen_hp: Math.round(extra.regen_hp),
    lifesteal_pct: Math.round(extra.lifesteal),
    passive_perception: sc.passive_perception + ((s.talents || []).includes('tl_exp3') ? 2 : 0),
    shop_discount_pct: Math.max(-25, Math.min(45, sc.shop_discount_pct + Math.round(extra.discount)))
  };
}

function rollFormula(formula, advMode = '') {
  const clean = String(formula || '1d20').replace(/\s+/g, '');
  const singleD20 = clean.match(/^1?d20([+-]\d+)?$/i);
  if (singleD20 && (advMode === 'adv' || advMode === 'dis')) {
    const mod = parseInt(singleD20[1] || '0', 10);
    const a = 1 + Math.floor(Math.random() * 20);
    const b = 1 + Math.floor(Math.random() * 20);
    const pick = advMode === 'adv' ? Math.max(a, b) : Math.min(a, b);
    const modTxt = mod ? (mod > 0 ? `+${mod}` : `${mod}`) : '';
    return {
      formula: clean,
      sides: 20,
      count: 1,
      total: pick + mod,
      rawDie: pick,
      detail: `${advMode.toUpperCase()} ${a}/${b} → ${pick}${modTxt}`,
      adv: advMode.toUpperCase(),
      nat20: pick === 20,
      nat1: pick === 1
    };
  }
  const terms = clean.match(/[+-]?(?:\d*d\d+|\d+)/gi);
  if (!terms) return { formula: clean, sides: 20, count: 1, total: 0, rawDie: null, detail: '0', adv: '', nat20: false, nat1: false };
  let total = 0, parts = [], firstSides = 20, totalDice = 0, singleDieVal = null;
  for (const t of terms) {
    const sign = t[0] === '-' ? -1 : 1;
    const body = t.replace(/^[+-]/, '');
    const dm = body.match(/^(\d*)d(\d+)$/i);
    if (dm) {
      const n = Math.min(50, Math.max(1, parseInt(dm[1] || '1', 10)));
      const sides = Math.max(2, parseInt(dm[2], 10));
      if (totalDice === 0) firstSides = sides;
      const rolls = [];
      for (let i = 0; i < n; i++) {
        const r = 1 + Math.floor(Math.random() * sides);
        rolls.push(r);
        total += sign * r;
        totalDice++;
        if (totalDice === 1) singleDieVal = r;
      }
      parts.push((sign < 0 ? '-' : (parts.length ? '+' : '')) + rolls.join('+'));
    } else {
      const num = parseInt(body, 10) || 0;
      total += sign * num;
      parts.push((sign < 0 ? '-' : (parts.length ? '+' : '')) + num);
    }
  }
  const nat20 = totalDice === 1 && firstSides === 20 && singleDieVal === 20;
  const nat1 = totalDice === 1 && firstSides === 20 && singleDieVal === 1;
  return {
    formula: clean,
    sides: firstSides,
    count: Math.max(1, totalDice),
    total,
    rawDie: totalDice === 1 ? singleDieVal : total,
    detail: parts.join(''),
    adv: '',
    nat20,
    nat1
  };
}

function blankSheet(name = 'Petualang') {
  return {
    nama_karakter: name,
    kelas: '',
    kelas_id: '',
    ras: 'Manusia',
    lv: 1,
    exp: 0,
    kelas_exp: 0,
    element: '',
    portrait: '',
    ability: {
      str: { score: 12 },
      dex: { score: 12 },
      con: { score: 12 },
      int: { score: 10 },
      wis: { score: 12 },
      cha: { score: 10 }
    },
    max_hp: 30,
    current_hp: 30,
    mp_max: 20,
    mp_current: 20,
    sp_max: 15,
    sp_current: 15,
    ac: 11,
    initiative: '',
    gold: 100,
    weapons: [
      { id: genId('wp'), nama: 'Iron Sword', atk_bonus: 1, damage: '1d8+2', element: '', desc: 'Pedang besi standar.' }
    ],
    gears: [
      { key: 'helmet', label: 'Helmet', item: '', stat: 'ac', amount: 0, equipped: false },
      { key: 'armor', label: 'Armor', item: 'Leather Vest', stat: 'ac', amount: 1, equipped: true },
      { key: 'gloves', label: 'Gloves', item: '', stat: 'atk', amount: 0, equipped: false },
      { key: 'boots', label: 'Boots', item: '', stat: 'sp_max', amount: 0, equipped: false },
      { key: 'acc1', label: 'Accessory I', item: '', stat: 'hp_max', amount: 0, equipped: false },
      { key: 'acc2', label: 'Accessory II', item: '', stat: 'mp_max', amount: 0, equipped: false }
    ],
    skills: [
      { id: genId('sk'), nama: 'Power Slash', cat: 'active', action: 'damage', targetScope: 'single', formula: '1d8+3', mp_cost: 0, sp_cost: 3, cooldown: 0, element: '', effectType: '', effectRounds: 0, effectFormula: '', approved: true, desc: 'Serangan tebasan bertenaga.' },
      { id: genId('sk'), nama: 'Renewing Light', cat: 'active', action: 'buff', targetScope: 'single', formula: '1d6+2', mp_cost: 4, sp_cost: 0, cooldown: 2, element: 'light', effectType: 'hot', effectRounds: 3, effectFormula: '1d6+2', approved: true, desc: 'Heal Over Time: pulihkan HP tiap giliran selama 3 ronde.' }
    ],
    inventory: [
      { id: genId('it'), name: 'Potion of Healing', qty: 2, type: 'heal', formula: '2d4+2', desc: 'Memulihkan HP instan.' },
      { id: genId('it'), name: 'Antidote Herb', qty: 1, type: 'cure', formula: '', desc: 'Menghapus semua debuff & status buruk.' }
    ],
    companions: [],
    talents: [],
    titles: [],
    activeTitle: '',
    buffs: [],
    notes: ''
  };
}

function newMap(name = 'Map 1') {
  return {
    id: genId('map'),
    name,
    imageUrl: '',
    gridCols: 20,
    gridFt: 5,
    gridVisible: true,
    snap: true,
    fogEnabled: false,
    torchEnabled: true,
    torchRadius: 2,
    fogRevealed: {},
    tokens: {},
    hazards: {},
    triggers: {},
    aoeZone: null
  };
}

function blankSession(code, dmName) {
  const m = newMap('Peta Utama');
  m.id = 'main';
  return {
    code,
    dmName: dmName || 'Dungeon Master',
    dmSocketId: null,
    createdAt: Date.now(),
    rules: { sheetLocked: false, skillApproval: false, maxSummons: 2 },
    players: {},
    npcs: {
      npc_goblin: { id: 'npc_goblin', name: 'Goblin Scout', cr: '1/4', hp_max: 18, ac: 13, element: 'wind', skills: [{ nama: 'Scimitar Slash', action: 'damage', formula: '1d6+2', element: '' }] },
      npc_drake: { id: 'npc_drake', name: 'Ember Drake', cr: '3', hp_max: 68, ac: 15, element: 'fire', skills: [{ nama: 'Fire Breath', action: 'damage', formula: '3d6+3', element: 'fire' }, { nama: 'Claw Rend', action: 'damage', formula: '2d6+3', element: '' }] }
    },
    classes: {},
    maps: { [m.id]: m },
    activeMapId: m.id,
    battle: {
      mode: 'rpg', // 'rpg' | 'dnd'
      autoNext: true,
      autoEnemy: false,
      round: 1,
      activeId: null,
      combo: { n: 0, side: '' },
      entries: {},
      mvp: {}
    },
    bossBar: null,
    activeCheck: null,
    atmosphere: { weather: 'none', intensity: 60, tint: 'none' },
    ambience: { layers: { rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 }, master: 0.7 },
    bgm: { track: 'none', volume: 0.45, customUrl: '', youtubeId: '', label: '' },
    customBgm: [],
    timer: null,
    turnTimerSec: 0,
    poll: null,
    activeChest: null,
    activeLockpick: null,
    story: {
      scene: { active: false, title: '', desc: '', imageUrl: '' },
      dialogue: { active: false, npcName: '', portrait: '', text: '' },
      quests: {},
      handouts: []
    },
    shop: {
      items: {
        sh_hp: { id: 'sh_hp', name: 'Potion of Healing', price: 35, type: 'heal', formula: '2d4+2', stock: '', desc: 'Pulihkan HP instan.' },
        sh_mp: { id: 'sh_mp', name: 'Aether Mana Elixir', price: 45, type: 'mana_regen', formula: '2d6+2', stock: '', desc: 'Pulihkan MP di battle.' }
      }
    },
    stash: { gold: 0, items: {} },
    crafting: {
      recipes: {
        rec_hi_pot: {
          id: 'rec_hi_pot', name: 'Greater Healing Potion', gold: 10,
          ingredients: [{ name: 'Healing Herb', qty: 2 }],
          output: { name: 'Greater Healing Potion', type: 'heal', formula: '3d6+6', qty: 1, desc: 'Ramuan penyembuh tingkat tinggi.' }
        },
        rec_frost_bomb: {
          id: 'rec_frost_bomb', name: 'Frost Nova Bomb', gold: 15,
          ingredients: [{ name: 'Frost Shard', qty: 2 }],
          output: { name: 'Frost Nova Bomb', type: 'damage', formula: '3d6+3', element: 'ice', qty: 1, desc: 'Bom kristal es pembuat reaksi Freeze/Melt.' }
        },
        rec_fury_elx: {
          id: 'rec_fury_elx', name: 'Elixir of Fury (ATK↑)', gold: 20,
          ingredients: [{ name: 'Ember Core', qty: 1 }, { name: 'Healing Herb', qty: 1 }],
          output: { name: 'Elixir of Fury', type: 'buff', formula: '30', effectType: 'atk_up', effectRounds: 3, qty: 1, desc: 'Buff +30% ATK selama 3 ronde!' }
        },
        rec_aegis_scr: {
          id: 'rec_aegis_scr', name: 'Aegis Shield Scroll', gold: 20,
          ingredients: [{ name: 'Frost Shard', qty: 1 }, { name: 'Ember Core', qty: 1 }],
          output: { name: 'Aegis Shield Scroll', type: 'buff', formula: '1d8+4', effectType: 'hot', effectRounds: 3, qty: 1, desc: 'Gulungan sihir Regen HP tiap giliran (3 ronde).' }
        }
      }
    },
    world: { npcs: {} },
    worldClock: { day: 1, phase: 'siang', moon: 'sabit', note: 'Hari Cerah' },
    worldMap: {
      imageUrl: '',
      pins: {
        pin_town: { id: 'pin_town', name: 'Kota Aetheria', kind: 'town', x: 26, y: 58, status: 'aktif', mapId: 'main', desc: 'Ibu kota guild petualang & pusat perdagangan.' },
        pin_crater: { id: 'pin_crater', name: 'Kawah Bara Ignis', kind: 'dungeon', x: 74, y: 34, status: 'belum', mapId: 'main', desc: 'Sarang penjaga api kuno di puncak utara.' }
      }
    },
    partyJournal: [],
    secretObjectives: {},
    sceneMacros: [],
    guildBase: { name: 'Benteng Aetheria', blacksmith: 0, library: 0, clinic: 0, kitchen: 0 },
    bountyBoard: {},
    partyFame: { fame: 10, wanted: 0, label: 'Petualang Baru' },
    partyVehicle: null,
    bonds: {},
    pvpMode: { active: false, snapshot: null },
    campBuff: null,
    notes: '',
    log: []
  };
}

function buildFantasyClassPresets(existingClasses = {}) {
  const out = Object.assign({}, existingClasses);
  const byName = (n) => Object.values(out).find(c => String(c.nama || '').toLowerCase() === n.toLowerCase());
  const add = (def) => {
    const ex = byName(def.nama);
    if (ex) return ex.id;
    const id = genId('cls');
    out[id] = Object.assign({ id, auto_unlock: true, skills: [] }, def);
    return id;
  };
  const sw = add({ nama: 'Swordsman', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 8, mp: 0, sp: 6, ac: 1 }, deskripsi: 'Pendekar garis depan serbaguna.', skills: [{ nama: 'Power Slash', cat: 'active', action: 'damage', targetScope: 'single', formula: '1d8+3', sp_cost: 3, cooldown: 0, element: '', approved: true, desc: 'Tebasan kuat.' }, { nama: 'Counter Stance', cat: 'active', action: 'buff', targetScope: 'single', formula: '1d8+2', sp_cost: 4, cooldown: 2, element: '', effectType: 'counter', effectRounds: 2, effectFormula: '1d8+2', approved: true, desc: 'Siaga Counter: otomatis balas serang tiap dipukul!' }] });
  const fk = add({ nama: 'Fire Knight', tier: 2, parent_id: sw, lv_req: 5, exp_req: 400, bonus: { hp: 20, mp: 10, sp: 8, ac: 1 }, deskripsi: 'Ksatria bersenjata api membara.', skills: [{ nama: 'Flame Cleave', cat: 'active', action: 'damage', targetScope: 'all_enemies', formula: '2d6+3', mp_cost: 6, cooldown: 2, element: 'fire', effectType: 'dot', effectRounds: 2, effectFormula: '1d6', approved: true, desc: 'Tebasan api AoE semua musuh + Burn 2 ronde.' }, { nama: 'Inferno Charge', cat: 'ultimate', action: 'ultimate', targetScope: 'single', formula: '4d8+6', mp_cost: 12, cooldown: 3, element: 'fire', approved: true, desc: 'Serbuan kobaran api dahsyat.' }] });
  add({ nama: 'Paladin', tier: 2, parent_id: sw, lv_req: 5, exp_req: 400, bonus: { hp: 25, mp: 15, sp: 5, ac: 2 }, deskripsi: 'Pelindung suci dengan Barrier, Taunt & cahaya.', skills: [{ nama: 'Aegis Barrier', cat: 'active', action: 'shield', targetScope: 'all_allies', formula: '2d8+6', mp_cost: 7, cooldown: 3, element: 'light', effectType: 'def_up', effectRounds: 2, effectFormula: '2', approved: true, desc: 'Perisai seluruh party + DEF↑ 2 ronde!' }, { nama: 'Iron Provoke', cat: 'active', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 3, cooldown: 2, element: '', effectType: 'taunt', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Taunt: paksa semua musuh AI menyerangmu selama 2 ronde!' }] });
  add({ nama: 'Bastion Warden', tier: 2, parent_id: sw, lv_req: 5, exp_req: 400, bonus: { hp: 32, mp: 5, sp: 10, ac: 3 }, deskripsi: 'Benteng berjalan yang mengubah Shield & AC menjadi serangan penghancur.', skills: [{ nama: 'Fortress Wall', cat: 'active', action: 'shield', targetScope: 'single', formula: '3d8+10', sp_cost: 5, cooldown: 2, element: 'earth', effectType: 'taunt', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Bentuk perisai raksasa + Taunt 2 ronde!' }, { nama: 'Aegis Slam', cat: 'active', action: 'copy_shield_dmg', targetScope: 'single', formula: '1d6', sp_cost: 4, cooldown: 2, element: 'earth', approved: true, desc: 'Hantam musuh dengan damage sebesar total Shield aktif + AC kamu!' }] });
  add({ nama: 'Flame Emperor', tier: 3, parent_id: fk, lv_req: 10, exp_req: 1200, bonus: { hp: 35, mp: 20, sp: 12, ac: 2 }, deskripsi: 'Penguasa api tertinggi.', skills: [{ nama: 'Solar Cataclysm', cat: 'ultimate', action: 'ultimate', targetScope: 'all_enemies', formula: '5d10+8', mp_cost: 20, cooldown: 4, element: 'fire', effectType: 'dot', effectRounds: 3, effectFormula: '2d6', approved: true, desc: 'Ledakan matahari AoE + Burn berat 3 ronde.' }] });

  const mg = add({ nama: 'Mage', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 0, mp: 15, sp: 0, ac: 0 }, deskripsi: 'Perapal mantra elemen jarak jauh.', skills: [{ nama: 'Arcane Bolt', cat: 'active', action: 'damage', targetScope: 'single', formula: '1d10+2', mp_cost: 3, cooldown: 0, element: 'lightning', approved: true, desc: 'Panah petir sihir.' }, { nama: 'Mirror Reflect', cat: 'active', action: 'buff', targetScope: 'single', formula: '40', mp_cost: 5, cooldown: 3, element: 'light', effectType: 'reflect', effectRounds: 2, effectFormula: '40', approved: true, desc: 'Reflect: pantulkan 40% damage kembali ke penyerang!' }] });
  add({ nama: 'Archmage', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 10, mp: 30, sp: 0, ac: 1 }, deskripsi: 'Ahli sihir elemental & manipulasi ruang-waktu.', skills: [{ nama: 'Fireball AoE', cat: 'active', action: 'damage', targetScope: 'all_enemies', formula: '3d8+4', mp_cost: 10, cooldown: 2, element: 'fire', approved: true, desc: 'Bola api AoE menghantam semua musuh!' }, { nama: 'Chrono Time Bomb', cat: 'active', action: 'debuff', targetScope: 'single', formula: '4d8+6', mp_cost: 7, cooldown: 3, element: 'lightning', effectType: 'time_bomb', effectRounds: 2, effectFormula: '4d8+6', approved: true, desc: 'Pasang bom waktu 2 ronde — meledak dahsyat saat durasi habis!' }, { nama: 'Territory Creation', cat: 'passive', action: 'passive', passiveType: 'territory_creation', passiveVal: 20, formula: '20', approved: true, desc: '★ Passive Kelas: +20% damage sihir/elemen, Heal & Shield!' }] });
  const cm = add({ nama: 'Chronomancer', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 12, mp: 32, sp: 4, ac: 1 }, deskripsi: 'Pengendali aliran waktu: Rewind HP, Haste, Slow & Time Stop.', skills: [{ nama: 'Chronoshift Rewind', cat: 'active', action: 'rewind', targetScope: 'single', formula: '1', mp_cost: 6, cooldown: 3, element: 'light', approved: true, desc: 'Putar balik waktu target — kembalikan HP ke kondisi sebelumnya & hapus debuff!' }, { nama: 'Time Stop Stasis', cat: 'active', action: 'debuff', targetScope: 'all_enemies', formula: '1', mp_cost: 11, cooldown: 4, element: 'ice', effectType: 'stun', effectRounds: 1, effectFormula: '1', approved: true, desc: 'Bekukan waktu semua musuh selama 1 ronde!' }, { nama: 'High-Speed Divine Words', cat: 'passive', action: 'passive', passiveType: 'divine_words', passiveVal: 8, formula: '8', approved: true, desc: '★ Passive Kelas: +8 MP awal battle & kurangi −1 CD skill yang dipakai!' }] });
  add({ nama: 'Time Lord', tier: 3, parent_id: cm, lv_req: 10, exp_req: 1200, bonus: { hp: 22, mp: 45, sp: 8, ac: 2 }, deskripsi: 'Penguasa mutlak ruang & waktu — percepat party & jatuhkan bom waktu massal.', skills: [{ nama: 'Chrono Acceleration', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '5', mp_cost: 10, cooldown: 4, element: 'wind', effectType: 'haste', effectRounds: 3, effectFormula: '5', approved: true, desc: 'Haste seluruh party (+5 Init, -1 CD tiap ronde, +20% Crit)!' }, { nama: 'Gravity Singularity', cat: 'ultimate', action: 'gravity', targetScope: 'all_enemies', formula: '30', mp_cost: 14, cooldown: 4, element: 'dark', approved: true, desc: 'Potong 30% HP saat ini dari SEMUA musuh sekaligus!' }, { nama: 'Independent Manifestation', cat: 'passive', action: 'passive', passiveType: 'indep_manifest', passiveVal: 20, formula: '20', approved: true, desc: '★ Passive Kelas: kebal 100% Stun/Sleep/Confuse/Terror + Crit↑!' }] });
  add({ nama: 'Void Walker', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 28, sp: 8, ac: 2 }, deskripsi: 'Pengembara dimensi hampa — curi buff, tarik token musuh & kebal dimensi.', skills: [{ nama: 'Void Devour', cat: 'active', action: 'steal_buffs', targetScope: 'single', formula: '1d8+2', mp_cost: 6, cooldown: 3, element: 'dark', approved: true, desc: 'Curi Shield & seluruh Buff musuh untuk dirimu sendiri!' }, { nama: 'Singularity Pull', cat: 'active', action: 'pull_tokens', targetScope: 'all_enemies', formula: '2d6+2', mp_cost: 7, cooldown: 3, element: 'dark', approved: true, desc: 'Tarik semua token musuh di peta ke 1 titik + damage gravitasi!' }, { nama: 'Phase Shift', cat: 'active', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 6, cooldown: 4, element: 'dark', effectType: 'phase', effectRounds: 1, effectFormula: '1', approved: true, desc: 'Kebal 100% dari semua serangan selama 1 ronde!' }, { nama: 'Boundary of Emptiness', cat: 'passive', action: 'passive', passiveType: 'void_boundary', passiveVal: 15, formula: '15', approved: true, desc: '★ Passive Kelas: semua serangan tembus DEF + 15% peluang Rupture!' }] });
  add({ nama: 'Hemomancer', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 28, mp: 20, sp: 4, ac: 0 }, deskripsi: 'Penyihir darah berisiko tinggi: bakar HP, transfer nyawa & ikat luka.', skills: [{ nama: 'Blood Pact', cat: 'active', action: 'blood_sacrifice', targetScope: 'single', formula: '3d8+4', sp_cost: 3, cooldown: 2, element: 'dark', approved: true, desc: 'Kurbankan 25% HP sendiri → ×1.8 DMG & +6 SP!' }, { nama: 'Crimson Transfusion', cat: 'active', action: 'transfusion', targetScope: 'single', formula: '25', mp_cost: 3, cooldown: 1, element: 'dark', approved: true, desc: 'Kurbankan 25% HP untuk menyembuhkan kawan 2× lipat!' }, { nama: 'Blood Link', cat: 'active', action: 'debuff', targetScope: 'single', formula: '50', mp_cost: 5, cooldown: 3, element: 'dark', effectType: 'blood_link', effectRounds: 3, effectFormula: '50', approved: true, desc: '50% damage yang kamu terima ikut melukai target selama 3 ronde!' }] });
  add({ nama: 'Necromancer', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 12, mp: 25, sp: 0, ac: 0 }, deskripsi: 'Pengendali bayangan & jiwa gelap.', skills: [{ nama: 'Vampiric Drain', cat: 'active', action: 'lifesteal', targetScope: 'single', formula: '2d8+4', mp_cost: 6, cooldown: 1, element: 'dark', approved: true, desc: 'Lifesteal: serang & sedot 50% damage jadi HP!' }] });

  const rg = add({ nama: 'Rogue', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 4, mp: 0, sp: 10, ac: 1 }, deskripsi: 'Pengintai gesit spesialis serangan kritis.', skills: [{ nama: 'Expose Weakness', cat: 'active', action: 'debuff', targetScope: 'single', formula: '35', sp_cost: 4, cooldown: 2, element: '', effectType: 'vulnerable', effectRounds: 2, effectFormula: '35', approved: true, desc: 'Vulnerable: target menerima +35% damage selama 2 ronde!' }] });
  add({ nama: 'Shadow Assassin', tier: 2, parent_id: rg, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 8, sp: 16, ac: 2 }, deskripsi: 'Pembunuh bayangan mematikan.', skills: [{ nama: 'Shield Breaker', cat: 'active', action: 'dispel', targetScope: 'single', formula: '2d6+4', sp_cost: 5, cooldown: 2, element: 'dark', approved: true, desc: 'Hancurkan Shield & hapus semua buff musuh!' }] });
  add({ nama: 'Soul Reaper', tier: 2, parent_id: rg, lv_req: 5, exp_req: 400, bonus: { hp: 16, mp: 14, sp: 14, ac: 1 }, deskripsi: 'Pencabut nyawa spesialis eksekusi musuh sekarat.', skills: [{ nama: 'Guillotine Scythe', cat: 'active', action: 'execution', targetScope: 'single', formula: '2d8+4', sp_cost: 5, cooldown: 2, element: 'dark', approved: true, desc: '×2.5 DMG jika HP target <35%; bila Kill dapat +30% MP, +30% SP & −1 semua CD!' }, { nama: 'Soul Harvest', cat: 'active', action: 'lifesteal', targetScope: 'all_enemies', formula: '2d6+2', mp_cost: 6, cooldown: 3, element: 'dark', approved: true, desc: 'Tebasan sabit AoE menyedot HP semua musuh!' }] });
  add({ nama: 'Ranger', tier: 2, parent_id: rg, lv_req: 5, exp_req: 400, bonus: { hp: 16, mp: 6, sp: 14, ac: 1 }, deskripsi: 'Pemanah ulung penjelajah rimba.', skills: [{ nama: 'Wind Volley', cat: 'active', action: 'damage', targetScope: 'all_enemies', formula: '2d6+3', sp_cost: 6, cooldown: 2, element: 'wind', approved: true, desc: 'Hujan panah angin menghantam semua musuh!' }] });

  // 5 CABANG KELAS UNIK (TIER 1 -> TIER 2)
  const gm = add({ nama: 'Gambler', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 6, mp: 8, sp: 8, ac: 1 }, deskripsi: 'Penjudi takdir yang bertarung mengandalkan keberuntungan dadu.', skills: [{ nama: 'Jackpot Roulette', cat: 'active', action: 'gamble', targetScope: 'single', formula: '2d8+3', mp_cost: 3, cooldown: 1, element: '', approved: true, desc: 'Roll 1d6: angka 4-5 = ×1.8 DMG, angka 6 = JACKPOT ×2.8 + Reset semua CD!' }, { nama: 'Loaded Dice', cat: 'active', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 4, cooldown: 3, element: '', effectType: 'loaded', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Jamin serangan/heal berikutnya Auto-Crit & Max Roll!' }] });
  add({ nama: 'Fate Weaver', tier: 2, parent_id: gm, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 20, sp: 14, ac: 2 }, deskripsi: 'Master manipulasi probabilitas, roulette massal & peniru takdir.', skills: [{ nama: 'All-In Roulette', cat: 'active', action: 'gamble', targetScope: 'all_enemies', formula: '2d8+4', mp_cost: 7, cooldown: 2, element: 'lightning', approved: true, desc: 'Jackpot Roulette AoE ke seluruh musuh!' }, { nama: 'Arcane Mimic', cat: 'active', action: 'mimic', targetScope: 'single', formula: '1', mp_cost: 5, cooldown: 2, element: '', approved: true, desc: 'Tiru aksi/skill terakhir di medan tempur!' }] });

  const il = add({ nama: 'Illusionist', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 4, mp: 14, sp: 4, ac: 1 }, deskripsi: 'Ahli tipu daya bayangan yang membuat musuh memukul udara kosong.', skills: [{ nama: 'Phantom Decoy', cat: 'active', action: 'buff', targetScope: 'single', formula: '1d8+2', mp_cost: 4, cooldown: 2, element: 'dark', effectType: 'evade', effectRounds: 2, effectFormula: '1d8+2', approved: true, desc: 'Hindari serangan berikutnya (0 DMG) & klon meledak balik!' }, { nama: 'Fate Swap', cat: 'active', action: 'swap_debuffs', targetScope: 'single', formula: '1', mp_cost: 5, cooldown: 3, element: 'dark', approved: true, desc: 'Pindahkan semua debuff-mu langsung ke musuh!' }] });
  add({ nama: 'Puppeteer', tier: 2, parent_id: il, lv_req: 5, exp_req: 400, bonus: { hp: 12, mp: 28, sp: 6, ac: 2 }, deskripsi: 'Dalang boneka ilusi yang mengendalikan pikiran musuh.', skills: [{ nama: 'Marionette Control', cat: 'active', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 6, cooldown: 3, element: 'dark', effectType: 'confuse', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Paksa musuh menyerang temannya sendiri di gilirannya!' }, { nama: 'Mirror Clones', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '1d6+2', mp_cost: 8, cooldown: 4, element: 'dark', effectType: 'evade', effectRounds: 2, effectFormula: '1d6+2', approved: true, desc: 'Beri Phantom Decoy (Evade) ke seluruh party!' }] });

  const al = add({ nama: 'Alchemist', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 6, mp: 12, sp: 4, ac: 0 }, deskripsi: 'Peracik ramuan asam, racun berantai & bom alkimia.', skills: [{ nama: 'Acid Flask', cat: 'active', action: 'damage', targetScope: 'single', formula: '1d8+2', mp_cost: 3, cooldown: 0, element: 'water', effectType: 'dot', effectRounds: 3, effectFormula: '1d6+1', approved: true, desc: 'Lempar ramuan asam + racun DoT 3 ronde.' }, { nama: 'Pandemic Spread', cat: 'active', action: 'spread_debuffs', targetScope: 'single', formula: '1', mp_cost: 5, cooldown: 3, element: 'water', approved: true, desc: 'Sebarkan semua debuff dari 1 musuh ke seluruh musuh lain!' }] });
  add({ nama: 'Plague Doctor', tier: 2, parent_id: al, lv_req: 5, exp_req: 400, bonus: { hp: 16, mp: 26, sp: 6, ac: 1 }, deskripsi: 'Dokter wabah yang meledakkan tumpukan racun & debuff sekaligus.', skills: [{ nama: 'Plague Detonate', cat: 'active', action: 'detonate_dots', targetScope: 'single', formula: '2d6+3', mp_cost: 6, cooldown: 2, element: 'dark', approved: true, desc: 'Ledakkan semua DoT/Debuff di musuh jadi damage instan brutal!' }, { nama: 'Toxic Miasma', cat: 'active', action: 'debuff', targetScope: 'all_enemies', formula: '1d6+2', mp_cost: 7, cooldown: 3, element: 'water', effectType: 'dot', effectRounds: 3, effectFormula: '1d6+2', approved: true, desc: 'Racuni seluruh musuh selama 3 ronde (siap diledakkan!).' }, { nama: 'Item Construction', cat: 'passive', action: 'passive', passiveType: 'item_construction', passiveVal: 35, formula: '35', approved: true, desc: '★ Passive Kelas: semua debuff +1 ronde & DoT +35% lebih sakit!' }, { nama: 'Cursed Bloodline', cat: 'passive', action: 'passive', passiveType: 'cursed_blood', passiveVal: 1, formula: '1', approved: true, desc: '★ Passive Kelas: tiap serangan kena otomatis pasang Curse DoT 2 ronde!' }] });

  const bd = add({ nama: 'Bard', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 6, mp: 12, sp: 6, ac: 1 }, deskripsi: 'Penyair pengatur tempo battle: menidurkan musuh & membangkitkan semangat.', skills: [{ nama: 'Lullaby of Slumber', cat: 'active', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 5, cooldown: 3, element: 'wind', effectType: 'sleep', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Tidurkan musuh (skip giliran; serangan pembangun pertama ×2 DMG!).' }, { nama: 'Battle Anthem', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '25', mp_cost: 5, cooldown: 3, element: 'light', effectType: 'atk_up', effectRounds: 3, effectFormula: '25', approved: true, desc: 'Naikkan ATK seluruh party +25% (3 ronde).' }] });
  add({ nama: 'Resonance Maestro', tier: 2, parent_id: bd, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 28, sp: 10, ac: 1 }, deskripsi: 'Maestro musik agung yang me-reset Cooldown & menggandakan ritme party.', skills: [{ nama: 'Encore!', cat: 'active', action: 'encore', targetScope: 'single', formula: '6', mp_cost: 6, cooldown: 3, element: 'light', approved: true, desc: 'Reset seluruh Cooldown kawan + pulihkan +6 MP & +6 SP!' }, { nama: 'Symphony of Slumber', cat: 'active', action: 'debuff', targetScope: 'all_enemies', formula: '1', mp_cost: 9, cooldown: 4, element: 'wind', effectType: 'sleep', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Tidurkan semua musuh sekaligus (hit pertama ×2 DMG)!' }] });

  const mc = add({ nama: 'Merchant', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 8, mp: 4, sp: 8, ac: 1 }, deskripsi: 'Pedagang cerdik yang mengubah Gold menjadi senjata mematikan.', skills: [{ nama: 'Coin Barrage', cat: 'active', action: 'coin_barrage', targetScope: 'single', formula: '20', sp_cost: 2, cooldown: 1, element: '', approved: true, desc: 'Lempar 20 Gold dari tas jadi True Damage tembus DEF & Shield!' }, { nama: 'Bounty Mark', cat: 'active', action: 'debuff', targetScope: 'single', formula: '60', sp_cost: 3, cooldown: 2, element: '', effectType: 'bounty', effectRounds: 4, effectFormula: '60', approved: true, desc: 'Tandai musuh: saat tumbang, party otomatis dapat +60 Gold!' }] });
  add({ nama: 'Golden Arbiter', tier: 2, parent_id: mc, lv_req: 5, exp_req: 400, bonus: { hp: 20, mp: 10, sp: 14, ac: 2 }, deskripsi: 'Penguasa emas & negosiasi: suap musuh & hujan koin emas massal.', skills: [{ nama: 'Golden Rain', cat: 'active', action: 'coin_barrage', targetScope: 'all_enemies', formula: '40', sp_cost: 4, cooldown: 2, element: 'light', approved: true, desc: 'Bayar 40 Gold untuk menghujani SEMUA musuh dengan True Damage!' }, { nama: 'Golden Bribe', cat: 'active', action: 'debuff', targetScope: 'single', formula: '40', sp_cost: 3, cooldown: 3, element: '', effectType: 'atk_down', effectRounds: 3, effectFormula: '40', approved: true, desc: 'Suap musuh agar ATK-nya melemah drastis -40% selama 3 ronde!' }, { nama: 'Golden Rule', cat: 'passive', action: 'passive', passiveType: 'golden_rule', passiveVal: 12, formula: '12', approved: true, desc: '★ Passive Kelas: +12 Gold tiap Crit/Kill & +10% Diskon Toko!' }] });

  const ac = add({ nama: 'Acolyte', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 4, mp: 12, sp: 0, ac: 0 }, deskripsi: 'Penyembuh & pendukung setia party.', skills: [{ nama: 'Healing Light', cat: 'active', action: 'heal', targetScope: 'single', formula: '2d6+3', mp_cost: 4, cooldown: 0, element: 'light', effectType: 'hot', effectRounds: 2, effectFormula: '1d4+2', approved: true, desc: 'Heal + Regen HP 2 ronde.' }, { nama: 'Purify Cleanse', cat: 'active', action: 'cleanse', targetScope: 'all_allies', formula: '1d4', mp_cost: 5, cooldown: 2, element: 'light', approved: true, desc: 'Hapus semua debuff & racun dari seluruh party!' }] });
  add({ nama: 'High Priest', tier: 2, parent_id: ac, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 28, sp: 0, ac: 1 }, deskripsi: 'Imam agung pemulih & pelindung suci.', skills: [{ nama: 'Sanctuary Regen', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '2d6+3', mp_cost: 8, cooldown: 3, element: 'light', effectType: 'hot', effectRounds: 3, effectFormula: '2d6+3', approved: true, desc: 'Party HoT: seluruh party pulih HP tiap giliran selama 3 ronde!' }, { nama: 'Soul Equalize', cat: 'active', action: 'hp_equalize', targetScope: 'all_allies', formula: '1', mp_cost: 8, cooldown: 4, element: 'light', approved: true, desc: 'Ratakan persentase HP seluruh party (+10% bonus heal) untuk menyelamatkan kawan sekarat!' }] });

  const sm = add({
    nama: 'Summoner', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 4, mp: 14, sp: 4, ac: 0 },
    deskripsi: 'Pemanggil roh & makhluk pendamping untuk bertarung di sisinya.',
    skills: [{ nama: 'Spirit Link', cat: 'active', action: 'heal', targetScope: 'all_allies', formula: '1d8+2', mp_cost: 4, cooldown: 1, element: 'light', approved: true, desc: 'Pulihkan HP diri sendiri & seluruh summon.' }],
    companions: [{
      id: 'cmp_ifrit', name: 'Ifrit Spirit', hp_max: 28, ac: 13, element: 'fire', mp_cost: 5, sp_cost: 0, duration: 4, color: '#fb923c', approved: true,
      desc: 'Roh api pembara (4 ronde).',
      skills: [
        { id: 'csk_ifrit_1', nama: 'Ember Claw', action: 'damage', targetScope: 'single', formula: '1d8+3', element: 'fire', effectType: 'dot', effectFormula: '1d4', effectRounds: 2 },
        { id: 'csk_ifrit_2', nama: 'Flame Nova', action: 'damage', targetScope: 'all_enemies', formula: '1d6+2', element: 'fire', cooldown: 2 }
      ]
    }]
  });
  add({
    nama: 'Beastmaster', tier: 2, parent_id: sm, lv_req: 5, exp_req: 400, bonus: { hp: 18, mp: 12, sp: 12, ac: 1 },
    deskripsi: 'Pawang binatang mistis dengan companion setia permanen.',
    skills: [{ nama: 'Pack Frenzy', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '25', mp_cost: 5, cooldown: 3, element: '', effectType: 'atk_up', effectFormula: '25', effectRounds: 2, approved: true, desc: 'Tingkatkan ATK party & summon +25% (2 ronde).' }],
    companions: [{
      id: 'cmp_fenrir', name: 'Frost Fenrir', hp_max: 45, ac: 14, element: 'ice', mp_cost: 4, sp_cost: 2, duration: 0, color: '#38bdf8', approved: true,
      desc: 'Serigala es permanen pelindung party.',
      skills: [
        { id: 'csk_fenrir_1', nama: 'Frost Fang', action: 'damage', targetScope: 'single', formula: '2d6+3', element: 'ice' },
        { id: 'csk_fenrir_2', nama: 'Guardian Taunt', action: 'buff', targetScope: 'single', formula: '1', element: 'ice', effectType: 'taunt', effectFormula: '1', effectRounds: 2 }
      ]
    }]
  });
  add({
    nama: 'Astral Conjurer', tier: 2, parent_id: sm, lv_req: 5, exp_req: 400, bonus: { hp: 10, mp: 30, sp: 4, ac: 1 },
    deskripsi: 'Pemanggil entitas astral & pelindung cahaya tingkat tinggi.',
    skills: [{ nama: 'Astral Aegis', cat: 'active', action: 'shield', targetScope: 'all_allies', formula: '2d6+4', mp_cost: 6, cooldown: 3, element: 'light', approved: true, desc: 'Beri Shield ke party & summon.' }],
    companions: [{
      id: 'cmp_seraph', name: 'Astral Seraph', hp_max: 36, ac: 15, element: 'light', mp_cost: 7, sp_cost: 0, duration: 4, color: '#fde047', approved: true,
      desc: 'Malaikat astral penyembuh & pelindung (4 ronde).',
      skills: [
        { id: 'csk_seraph_1', nama: 'Halo Regen', action: 'buff', targetScope: 'all_allies', formula: '1d6+2', element: 'light', effectType: 'hot', effectFormula: '1d6+2', effectRounds: 2 },
        { id: 'csk_seraph_2', nama: 'Starlight Beam', action: 'damage', targetScope: 'single', formula: '2d8+3', element: 'light' }
      ]
    }]
  });

  // 10 KELAS ARCHETYPE SOVEREIGN (DENGAN CLASS PASSIVE & KEUNGGULAN TAKTIS MASING-MASING!)
  const ln = add({
    nama: 'Lancer', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 10, mp: 4, sp: 10, ac: 1 },
    deskripsi: 'Ahli tombak gesit — unggul menembus pertahanan/Evade & bertahan hidup dengan Guts.',
    skills: [
      { nama: 'Piercing Thrust', cat: 'active', action: 'pierce_strike', targetScope: 'single', formula: '2d8+3', sp_cost: 4, cooldown: 2, element: '', approved: true, desc: 'Tusukan pasti kena yang menembus Evade, Invincible, Shield & DEF!' },
      { nama: 'Protection of Wind', cat: 'active', action: 'buff', targetScope: 'single', formula: '1d6', sp_cost: 3, cooldown: 3, element: 'wind', effectType: 'evade', effectRounds: 2, effectFormula: '1d6', approved: true, desc: 'Hindari serangan berikutnya (0 DMG) dengan hembusan angin!' },
      { nama: 'Magic Resistance', cat: 'passive', action: 'passive', passiveType: 'magic_resist', passiveVal: 20, formula: '20', approved: true, desc: '★ Passive Kelas: -20% damage elemen/sihir & 35% kebal debuff!' }
    ]
  });
  add({
    nama: 'Valkyrie Lancer', tier: 2, parent_id: ln, lv_req: 5, exp_req: 400, bonus: { hp: 22, mp: 12, sp: 14, ac: 2 },
    deskripsi: 'Ksatria tombak surgawi dengan Divinity & hujan tombak menembus perisai.',
    skills: [
      { nama: 'Spear of Destiny', cat: 'ultimate', action: 'pierce_strike', targetScope: 'all_enemies', formula: '3d8+5', sp_cost: 7, cooldown: 3, element: 'light', approved: true, desc: 'Hujan tombak cahaya AoE menembus Invincible, Evade & DEF!' },
      { nama: 'Divinity', cat: 'passive', action: 'passive', passiveType: 'divinity', passiveVal: 6, formula: '6', approved: true, desc: '★ Passive Kelas: +6 Flat True Damage tembus DEF di setiap serangan!' }
    ]
  });

  const rd = add({
    nama: 'Rider', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 8, mp: 8, sp: 10, ac: 1 },
    deskripsi: 'Penunggang cepat — unggul di Initiative tinggi, Crit beruntun & mobilitas party.',
    skills: [
      { nama: 'Chariot Blitz', cat: 'active', action: 'damage', targetScope: 'all_enemies', formula: '2d6+3', sp_cost: 4, cooldown: 2, element: 'wind', approved: true, desc: 'Tabrakan kereta perang AoE berkecepatan tinggi!' },
      { nama: 'Vanguard Surge', cat: 'active', action: 'charge_limit', targetScope: 'single', formula: '8', mp_cost: 2, cooldown: 3, element: '', approved: true, desc: 'Pulihkan +8 MP & +8 SP secara instan!' },
      { nama: 'Riding Mastery', cat: 'passive', action: 'passive', passiveType: 'riding', passiveVal: 15, formula: '15', approved: true, desc: '★ Passive Kelas: +4 Initiative awal battle & +15% Peluang Crit!' }
    ]
  });
  add({
    nama: 'Chariot Sovereign', tier: 2, parent_id: rd, lv_req: 5, exp_req: 400, bonus: { hp: 20, mp: 18, sp: 14, ac: 2 },
    deskripsi: 'Raja penunggang dengan serbuan Crit massal & komando pengisi energi seluruh party.',
    skills: [
      { nama: 'Tactical Order', cat: 'active', action: 'charge_limit', targetScope: 'all_allies', formula: '6', mp_cost: 5, cooldown: 4, element: 'light', effectType: 'atk_up', effectRounds: 2, effectFormula: '25', approved: true, desc: '+6 MP/SP & +25% ATK untuk seluruh party!' },
      { nama: 'Hero Creation', cat: 'active', action: 'buff', targetScope: 'single', formula: '40', mp_cost: 6, cooldown: 3, element: 'fire', effectType: 'crit_up', effectRounds: 2, effectFormula: '40', approved: true, desc: '+40% Crit Rate & +50% Crit Damage selama 2 ronde!' }
    ]
  });

  const bk = add({
    nama: 'Berserker', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, bonus: { hp: 16, mp: 0, sp: 12, ac: 0 },
    deskripsi: 'Petarung amuk risiko tinggi — damage brutal ke segala musuh & tahan mati 1× (Guts).',
    skills: [
      { nama: 'Frenzied Smash', cat: 'active', action: 'damage', targetScope: 'single', formula: '2d10+4', sp_cost: 4, cooldown: 1, element: '', approved: true, desc: 'Hantaman buas berdaya hancur ekstrem!' },
      { nama: 'Madness Enhancement', cat: 'passive', action: 'passive', passiveType: 'madness', passiveVal: 25, formula: '25', approved: true, desc: '★ Passive Kelas: +25% semua damage serangan (+10% damage diterima)!' },
      { nama: 'Battle Continuation', cat: 'passive', action: 'passive', passiveType: 'guts', passiveVal: 1, formula: '1', approved: true, desc: '★ Passive Kelas: 1× per battle selamat dari serangan fatal dengan 1 HP!' }
    ]
  });
  add({
    nama: 'Chaos Ravager', tier: 2, parent_id: bk, lv_req: 5, exp_req: 400, bonus: { hp: 32, mp: 4, sp: 16, ac: 0 },
    deskripsi: 'Amukan mutlak — makin sekarat makin ganas (Last Stand + Madness Enhancement).',
    skills: [
      { nama: 'Cataclysmic Cleave', cat: 'ultimate', action: 'damage', targetScope: 'all_enemies', formula: '4d8+6', sp_cost: 8, cooldown: 3, element: 'fire', approved: true, desc: 'Tebasan amuk AoE menghancurkan barisan musuh!' },
      { nama: 'Last Stand', cat: 'passive', action: 'passive', passiveType: 'berserk', passiveVal: 35, formula: '35', approved: true, desc: '★ Passive Kelas: +35% damage ekstra saat HP di bawah 40%!' }
    ]
  });

  add({
    nama: 'Sovereign Ruler', tier: 2, parent_id: ac, lv_req: 5, exp_req: 400, bonus: { hp: 28, mp: 24, sp: 8, ac: 2 },
    deskripsi: 'Hakim agung super-tanky — kurangi 25% semua damage masuk, kuras energi musuh & kebal sihir.',
    skills: [
      { nama: 'True Judgment', cat: 'active', action: 'np_drain', targetScope: 'single', formula: '8', mp_cost: 5, cooldown: 3, element: 'light', effectType: 'stun', effectRounds: 1, effectFormula: '1', approved: true, desc: 'Kuras −8 MP/SP musuh & tambah +1 CD musuh + Stun 1 ronde!' },
      { nama: 'Solemn Aegis', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '1', mp_cost: 9, cooldown: 5, element: 'light', effectType: 'solemn_def', effectRounds: 2, effectFormula: '1', approved: true, desc: 'Pertahanan mutlak seluruh party (menahan bahkan Pierce Invuln)!' },
      { nama: 'Iron Bastion', cat: 'passive', action: 'passive', passiveType: 'iron_bastion', passiveVal: 25, formula: '25', approved: true, desc: '★ Passive Kelas: -25% SEMUA damage yang diterima secara permanen!' }
    ]
  });

  add({
    nama: 'Avenger', tier: 2, parent_id: rg, lv_req: 5, exp_req: 400, bonus: { hp: 16, mp: 20, sp: 12, ac: 1 },
    deskripsi: 'Roh pembalasan — energi terisi otomatis tiap giliran, makin ganas saat dipukul & blokir Buff musuh!',
    skills: [
      { nama: 'Oblivion Retribution', cat: 'active', action: 'blood_sacrifice', targetScope: 'single', formula: '3d8+5', mp_cost: 5, cooldown: 2, element: 'dark', effectType: 'buff_block', effectRounds: 3, effectFormula: '1', approved: true, desc: 'Korban HP demi ×1.8 DMG + segel Buff Block musuh 3 ronde!' },
      { nama: 'Oblivion Vengeance', cat: 'passive', action: 'passive', passiveType: 'oblivion_gauge', passiveVal: 3, formula: '3', approved: true, desc: '★ Passive Kelas: +3 MP/SP tiap awal giliran & +20% ATK (1 ronde) tiap kali menerima serangan!' }
    ]
  });

  add({
    nama: 'Aegis Shielder', tier: 2, parent_id: sw, lv_req: 5, exp_req: 400, bonus: { hp: 34, mp: 16, sp: 10, ac: 3 },
    deskripsi: 'Pelindung murni garis depan: Damage Cut party, Invincible target & suplai energi!',
    skills: [
      { nama: 'Lord Bulwark Wall', cat: 'active', action: 'buff', targetScope: 'all_allies', formula: '10', mp_cost: 6, cooldown: 3, element: 'earth', effectType: 'dmg_cut', effectRounds: 3, effectFormula: '10', approved: true, desc: 'Kurangi −10 damage flat dari setiap serangan ke seluruh party (3 ronde)!' },
      { nama: 'Shielder Aegis', cat: 'active', action: 'charge_limit', targetScope: 'single', formula: '8', mp_cost: 5, cooldown: 3, element: 'light', effectType: 'invuln', effectRounds: 1, effectFormula: '1', approved: true, desc: 'Beri +8 MP/SP & Invincible 1 ronde ke 1 kawan!' },
      { nama: 'Iron Bastion', cat: 'passive', action: 'passive', passiveType: 'iron_bastion', passiveVal: 20, formula: '20', approved: true, desc: '★ Passive Kelas: -20% semua damage masuk secara permanen!' }
    ]
  });

  add({
    nama: 'Grand Archer', tier: 2, parent_id: rg, lv_req: 5, exp_req: 400, bonus: { hp: 16, mp: 14, sp: 16, ac: 2 },
    deskripsi: 'Pemanah agung — spesialis Crit Damage ekstrem & tembakan menembus pertahanan.',
    skills: [
      { nama: 'Hawkeye Pierce', cat: 'active', action: 'pierce_strike', targetScope: 'single', formula: '3d8+4', sp_cost: 5, cooldown: 2, element: 'wind', approved: true, desc: 'Tembakan menembus Evade, Invincible & DEF!' },
      { nama: 'True Sight', cat: 'active', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 4, cooldown: 3, element: '', effectType: 'pierce', effectRounds: 3, effectFormula: '1', approved: true, desc: 'Semua serangan menembus Evade & Invincible selama 3 ronde!' },
      { nama: 'Independent Action', cat: 'passive', action: 'passive', passiveType: 'independent_action', passiveVal: 35, formula: '35', approved: true, desc: '★ Passive Kelas: +35% Critical Damage permanen!' }
    ]
  });

  add({
    nama: 'Eldritch Foreigner', tier: 2, parent_id: mg, lv_req: 5, exp_req: 400, bonus: { hp: 18, mp: 34, sp: 6, ac: 1 },
    deskripsi: 'Utusan dimensi luar — menyebarkan Terror (Stun acak tiap giliran) & Divinity True Damage.',
    skills: [
      { nama: 'Cosmic Terror', cat: 'active', action: 'debuff', targetScope: 'all_enemies', formula: '50', mp_cost: 7, cooldown: 3, element: 'dark', effectType: 'terror', effectRounds: 3, effectFormula: '50', approved: true, desc: 'Teror kosmik: musuh punya 50% peluang lumpuh otomatis di tiap gilirannya!' },
      { nama: 'Starlight Piercer', cat: 'active', action: 'pierce_strike', targetScope: 'single', formula: '3d8+5', mp_cost: 8, cooldown: 3, element: 'dark', approved: true, desc: 'Sinar bintang luar angkasa menembus semua perisai & Invincible!' },
      { nama: 'Existence Outside Domain', cat: 'passive', action: 'passive', passiveType: 'outside_domain', passiveVal: 15, formula: '15', approved: true, desc: '★ Passive Kelas: +15% Crit DMG & otomatis ganggu 1 musuh acak (DEF↓) tiap giliran!' },
      { nama: 'Divinity', cat: 'passive', action: 'passive', passiveType: 'divinity', passiveVal: 6, formula: '6', approved: true, desc: '★ Passive Kelas: +6 True Damage tembus DEF di setiap serangan!' }
    ]
  });

  add({
    nama: 'Grand Tactician', tier: 2, parent_id: bd, lv_req: 5, exp_req: 400, bonus: { hp: 14, mp: 32, sp: 8, ac: 1 },
    deskripsi: 'Ahli strategi pendukung tertinggi — mengisi MP/SP, kurangi CD, Crit↑ & Buff Block.',
    skills: [
      { nama: 'Heroic Overdrive', cat: 'active', action: 'overdrive', targetScope: 'single', formula: '10', mp_cost: 7, cooldown: 4, element: 'light', effectType: 'crit_up', effectRounds: 2, effectFormula: '40', approved: true, desc: '+10 MP/SP, Crit Mastery (+40% Crit / +50% Crit DMG) & −1 semua CD kawan!' },
      { nama: 'Seal of Denial', cat: 'active', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 5, cooldown: 3, element: 'dark', effectType: 'buff_block', effectRounds: 3, effectFormula: '1', approved: true, desc: 'Blokir musuh agar gagal memasang Buff/Shield baru selama 3 ronde!' },
      { nama: 'Mana Mastery', cat: 'passive', action: 'passive', passiveType: 'mp_saver', passiveVal: 30, formula: '30', approved: true, desc: '★ Passive Kelas: hemat 30% biaya MP & SP!' }
    ]
  });

  const sa = byName('Shadow Assassin');
  add({
    nama: 'Grand Assassin', tier: 3, parent_id: sa ? sa.id : rg, lv_req: 10, exp_req: 1200, bonus: { hp: 24, mp: 14, sp: 24, ac: 3 },
    deskripsi: 'Pembunuh bayangan tertinggi — Presence Concealment (Start Evade) & Eksekusi maut!',
    skills: [
      { nama: 'Evening Bell', cat: 'ultimate', action: 'execution', targetScope: 'single', formula: '4d8+6', sp_cost: 7, cooldown: 3, element: 'dark', approved: true, desc: 'Eksekusi maut: ×2.5 DMG ke HP <35% + bonus MP, SP & −1 CD bila Kill!' },
      { nama: 'Presence Concealment', cat: 'passive', action: 'passive', passiveType: 'presence_conceal', passiveVal: 18, formula: '18', approved: true, desc: '★ Passive Kelas: mulai battle dengan 1× Phantom Decoy (Evade) & +18% Crit!' }
    ]
  });
  return out;
}

module.exports = {
  XP_THRESHOLDS,
  ASI_LEVELS,
  ELEM_META,
  ELEM_REACTIONS,
  RUNE_CATALOG,
  TALENT_TREE,
  TITLE_CATALOG,
  CAMP_MEALS,
  GUILD_FACILITIES,
  MOUNT_PRESETS,
  TRAVEL_EVENTS,
  reactionFor,
  xpLevelOf,
  rawAbilityMod,
  computeAbilityScaling,
  effectiveSheetStats,
  rollFormula,
  blankSheet,
  newMap,
  blankSession,
  buildFantasyClassPresets
};
