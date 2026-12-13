const { sessions, genId, genCode, scheduleSave } = require('./store');
const {
  ASI_LEVELS, ELEM_META, TITLE_CATALOG, reactionFor, xpLevelOf, rawAbilityMod,
  computeAbilityScaling, effectiveSheetStats, rollFormula,
  blankSheet, newMap, blankSession, buildFantasyClassPresets
} = require('./rules');
const { registerWorldFeatures } = require('./features');

const str = (v, max = 300) => String(v == null ? '' : v).slice(0, max);

function parseYoutubeId(input) {
  const s = String(input || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return m ? m[1] : '';
}

const EFFECT_META = {
  hot: { kind: 'buff', icon: '💚', label: 'Regen HP' },
  dot: { kind: 'debuff', icon: '🔥', label: 'DoT' },
  mp_regen: { kind: 'buff', icon: '💧', label: 'Regen MP' },
  sp_regen: { kind: 'buff', icon: '⚡', label: 'Regen SP' },
  atk_up: { kind: 'buff', icon: '⚔', label: 'ATK↑' },
  atk_down: { kind: 'debuff', icon: '🔻', label: 'ATK↓' },
  def_up: { kind: 'buff', icon: '🛡', label: 'DEF↑' },
  def_down: { kind: 'debuff', icon: '💔', label: 'DEF↓' },
  stun: { kind: 'debuff', icon: '💫', label: 'Pingsan' },
  taunt: { kind: 'buff', icon: '📣', label: 'Taunt' },
  counter: { kind: 'buff', icon: '⚡', label: 'Counter' },
  reflect: { kind: 'buff', icon: '🪞', label: 'Reflect' },
  vulnerable: { kind: 'debuff', icon: '🎯', label: 'Vulnerable' },
  haste: { kind: 'buff', icon: '⏳', label: 'Haste' },
  slow: { kind: 'debuff', icon: '🐢', label: 'Slow' },
  time_bomb: { kind: 'debuff', icon: '💣', label: 'Time Bomb' },
  evade: { kind: 'buff', icon: '👻', label: 'Phantom Decoy' },
  confuse: { kind: 'debuff', icon: '🎭', label: 'Confuse' },
  sleep: { kind: 'debuff', icon: '💤', label: 'Sleep' },
  loaded: { kind: 'buff', icon: '🎲', label: 'Loaded Dice' },
  blood_link: { kind: 'debuff', icon: '🩸', label: 'Blood Link' },
  bounty: { kind: 'debuff', icon: '🪙', label: 'Bounty Mark' },
  phase: { kind: 'buff', icon: '🌌', label: 'Phase Shift' },
  invuln: { kind: 'buff', icon: '🛡', label: 'Invincible' },
  solemn_def: { kind: 'buff', icon: '💠', label: 'Solemn Defense' },
  pierce: { kind: 'buff', icon: '👁', label: 'Pierce Invuln' },
  dmg_cut: { kind: 'buff', icon: '🔰', label: 'Damage Cut' },
  crit_up: { kind: 'buff', icon: '💥', label: 'Crit Mastery' },
  buff_block: { kind: 'debuff', icon: '🚫', label: 'Buff Block' },
  terror: { kind: 'debuff', icon: '😱', label: 'Terror' }
};

function attachEffect(entry, { name, effectType, formula, rounds, sourceId }) {
  if (!entry || !EFFECT_META[effectType]) return null;
  if (!Array.isArray(entry.effects)) entry.effects = [];
  const meta = EFFECT_META[effectType];
  // BUFF BLOCK: jika target terkena segel Buff Block, tolak semua Buff baru!
  if (meta.kind === 'buff' && entry.effects.some(e => e && e.effectType === 'buff_block')) {
    return null;
  }
  const r = Math.max(1, Math.min(20, parseInt(rounds, 10) || 3));
  const cleanName = str(name || meta.label, 50);
  const defaultF = (effectType === 'atk_up' || effectType === 'atk_down' || effectType === 'vulnerable') ? '30'
    : (effectType === 'reflect' ? '40' : (effectType === 'blood_link' || effectType === 'terror' ? '50' : (effectType === 'bounty' ? '60' : (effectType === 'dmg_cut' ? '10' : (effectType === 'crit_up' ? '40' : (effectType === 'def_up' || effectType === 'def_down' ? '3' : '1d6'))))));
  const f = str(formula || defaultF, 30);
  const idx = entry.effects.findIndex(e => e.effectType === effectType && e.name === cleanName);
  const obj = { id: genId('ef'), name: cleanName, kind: meta.kind, effectType, formula: f, rounds: r, icon: meta.icon, sourceId: sourceId || '' };
  if (idx >= 0) entry.effects[idx] = obj;
  else entry.effects.push(obj);
  // Efek langsung Haste (+Init & -1 semua Cooldown) dan Slow (-Init)
  if (effectType === 'haste' && idx < 0) {
    entry.roll = (parseFloat(entry.roll) || 10) + (parseInt(f, 10) || 5);
    if (entry.cooldowns) {
      Object.keys(entry.cooldowns).forEach(k => {
        if (entry.cooldowns[k] <= 1) delete entry.cooldowns[k];
        else entry.cooldowns[k]--;
      });
    }
  } else if (effectType === 'slow' && idx < 0) {
    entry.roll = Math.max(1, (parseFloat(entry.roll) || 10) - (parseInt(f, 10) || 5));
  }
  return obj;
}

function pendingSkillsList(s) {
  const out = [];
  Object.values(s.players || {}).forEach(pl => {
    (pl.sheet?.skills || []).forEach(sk => {
      if (sk && sk.approved === false) {
        out.push({ playerId: pl.id, playerName: pl.sheet.nama_karakter || pl.name, skill: sk });
      }
    });
  });
  return out;
}

function effectStatSum(entry, effectType) {
  let sum = 0;
  ((entry && entry.effects) || []).forEach(e => {
    if (e && e.effectType === effectType) sum += parseFloat(e.formula) || 0;
  });
  return sum;
}

function passiveVal(pl, pType, elem = '') {
  if (!pl || !Array.isArray(pl.sheet?.skills)) return 0;
  let sum = 0;
  pl.sheet.skills.forEach(sk => {
    if (!sk || sk.cat !== 'passive' || sk.approved === false || sk.passiveType !== pType) return;
    if (pType === 'elem_amp' && sk.element && elem && sk.element !== elem) return;
    if (pType === 'elem_amp' && sk.element && !elem) return;
    sum += parseFloat(sk.passiveVal) || parseFloat(sk.formula) || 0;
  });
  return sum;
}

function activeMap(s) {
  if (!s.maps || !Object.keys(s.maps).length) {
    const m = newMap('Peta Utama');
    m.id = 'main';
    s.maps = { main: m };
    s.activeMapId = 'main';
  }
  return s.maps[s.activeMapId] || Object.values(s.maps)[0];
}

function publicPlayers(s) {
  return Object.values(s.players || {}).map(p => {
    const eff = effectiveSheetStats(p.sheet, s);
    return {
      id: p.id,
      name: p.name,
      online: !!p.socketId,
      nama_karakter: p.sheet.nama_karakter || p.name,
      kelas: p.sheet.kelas || '',
      lv: parseInt(p.sheet.lv, 10) || 1,
      exp: parseInt(p.sheet.exp, 10) || 0,
      kelas_exp: parseInt(p.sheet.kelas_exp, 10) || 0,
      hp_current: parseFloat(p.sheet.current_hp) || 0,
      hp_max: eff.hp_max,
      mp_current: parseFloat(p.sheet.mp_current) || 0,
      mp_max: eff.mp_max,
      sp_current: parseFloat(p.sheet.sp_current) || 0,
      sp_max: eff.sp_max,
      ac: eff.ac,
      gold: parseFloat(p.sheet.gold) || 0,
      portrait: p.sheet.portrait || '',
      activeTitle: p.sheet.activeTitle || '',
      levelup: p.levelup || null,
      unlockedClasses: p.unlockedClasses || []
    };
  });
}

function mapForViewer(m) {
  if (!m) return null;
  const tokens = {};
  Object.values(m.tokens || {}).forEach(t => {
    if (t.layer === 'secret') return;
    if (m.fogEnabled && !t.ownerId) {
      const col = Math.min(29, Math.max(0, Math.floor((parseFloat(t.x) || 0) / 100 * 30)));
      const row = Math.min(19, Math.max(0, Math.floor((parseFloat(t.y) || 0) / 100 * 20)));
      if (!(m.fogRevealed || {})[`${col},${row}`]) return;
    }
    tokens[t.id] = t;
  });
  const triggers = {};
  Object.values(m.triggers || {}).forEach(tr => {
    if (!tr.hidden || tr.triggered) triggers[tr.id] = tr;
  });
  return Object.assign({}, m, { tokens, triggers });
}

function bossOut(s) {
  const b = s && s.bossBar;
  if (!b || !b.visible) return null;
  const out = Object.assign({}, b);
  if (b.entryId && s.battle.entries[b.entryId]) {
    const e = s.battle.entries[b.entryId];
    out.hp_current = Math.max(0, parseFloat(e.hp_current) || 0);
    out.hp_max = Math.max(1, parseFloat(e.hp_max) || 1);
    out.conditions = e.conditions || [];
    if (!out.title) out.title = e.name;
  }
  return out;
}

function checkOut(chk, isDM) {
  if (!chk) return null;
  const hide = !isDM && !!chk.dcSecret && !chk.revealed;
  const results = {};
  Object.keys(chk.results || {}).forEach(pid => {
    const r = chk.results[pid];
    results[pid] = hide ? Object.assign({}, r, { pass: null }) : Object.assign({}, r);
  });
  return Object.assign({}, chk, { dc: hide ? null : chk.dc, results });
}

function sortedBattle(s) {
  return Object.values((s.battle && s.battle.entries) || {}).sort((a, b) => {
    const rb = parseFloat(b.roll) || 0, ra = parseFloat(a.roll) || 0;
    return rb !== ra ? rb - ra : String(a.name || '').localeCompare(String(b.name || ''));
  });
}

function stateFor(s, role, playerId) {
  const isDM = role === 'dm';
  const map = activeMap(s);
  const pl = playerId && s.players ? s.players[playerId] : null;
  return {
    code: s.code,
    dmName: s.dmName,
    role,
    rules: s.rules || { sheetLocked: false, skillApproval: false },
    pendingSkills: isDM ? pendingSkillsList(s) : [],
    me: pl || null,
    players: publicPlayers(s),
    npcs: isDM ? s.npcs : {},
    classes: s.classes,
    maps: Object.values(s.maps || {}).map(m => ({ id: m.id, name: m.name })),
    activeMapId: s.activeMapId,
    map: isDM ? map : mapForViewer(map),
    battle: Object.assign({}, s.battle, { bossBar: bossOut(s) }),
    bossBar: bossOut(s),
    activeCheck: checkOut(s.activeCheck, isDM),
    atmosphere: s.atmosphere,
    ambience: s.ambience,
    bgm: s.bgm || { track: 'none', volume: 0.45, customUrl: '', youtubeId: '', label: '' },
    customBgm: s.customBgm || [],
    timer: s.timer,
    turnTimerSec: s.turnTimerSec || 0,
    poll: s.poll,
    activeChest: s.activeChest,
    activeLockpick: s.activeLockpick,
    story: s.story,
    shop: s.shop,
    stash: s.stash,
    crafting: s.crafting || { recipes: {} },
    world: s.world || { npcs: {} },
    worldClock: s.worldClock || { day: 1, phase: 'siang', moon: 'sabit', note: '' },
    worldMap: s.worldMap || { imageUrl: '', pins: {} },
    partyJournal: s.partyJournal || [],
    secretObjectives: isDM ? (s.secretObjectives || {}) : {},
    mySecret: (!isDM && playerId && s.secretObjectives) ? (s.secretObjectives[playerId] || null) : null,
    sceneMacros: isDM ? (s.sceneMacros || []) : [],
    guildBase: s.guildBase || { name: 'Benteng Aetheria', blacksmith: 0, library: 0, clinic: 0, kitchen: 0 },
    bountyBoard: s.bountyBoard || {},
    partyFame: s.partyFame || { fame: 0, wanted: 0, label: 'Petualang' },
    partyVehicle: s.partyVehicle || null,
    bonds: s.bonds || {},
    pvpMode: { active: !!(s.pvpMode && s.pvpMode.active) },
    campBuff: s.campBuff || null,
    notes: isDM ? s.notes : '',
    log: isDM ? s.log.slice(-120) : (role === 'tv' ? [] : s.log.filter(e => !e.secret || e.toPlayerId === playerId).slice(-120))
  };
}

function registerSockets(io) {
  function pushLog(s, code, entry) {
    const item = Object.assign({ id: genId('log'), ts: Date.now(), secret: false }, entry);
    s.log.push(item);
    if (s.log.length > 300) s.log.shift();
    if (item.secret) {
      io.to('dm-' + code).emit('chat:new', item);
      if (item.toPlayerId && s.players[item.toPlayerId] && s.players[item.toPlayerId].socketId) {
        io.to(s.players[item.toPlayerId].socketId).emit('chat:new', item);
      }
    } else {
      io.to('room-' + code).emit('chat:new', item);
    }
    return item;
  }

  function broadcastMap(s, code) {
    const m = activeMap(s);
    io.to('dm-' + code).emit('map:updated', { map: m, maps: Object.values(s.maps).map(x => ({ id: x.id, name: x.name })), activeMapId: s.activeMapId });
    const viewer = mapForViewer(m);
    Object.values(s.players || {}).forEach(p => {
      if (p.socketId) io.to(p.socketId).emit('map:updated', { map: viewer, maps: Object.values(s.maps).map(x => ({ id: x.id, name: x.name })), activeMapId: s.activeMapId });
    });
    io.to('tv-' + code).emit('map:updated', { map: viewer, maps: Object.values(s.maps).map(x => ({ id: x.id, name: x.name })), activeMapId: s.activeMapId });
  }

  function broadcastBattle(s, code) {
    io.to('room-' + code).emit('battle:updated', Object.assign({}, s.battle, { bossBar: bossOut(s) }));
  }

  function broadcastCheck(s, code) {
    io.to('dm-' + code).emit('check:updated', checkOut(s.activeCheck, true));
    const v = checkOut(s.activeCheck, false);
    Object.values(s.players || {}).forEach(p => { if (p.socketId) io.to(p.socketId).emit('check:updated', v); });
    io.to('tv-' + code).emit('check:updated', v);
  }

  function queueLevelUp(s, code, pl) {
    const lv = parseInt(pl.sheet.lv, 10) || 1;
    if (pl.levelup || lv >= 20 || xpLevelOf(pl.sheet.exp) <= lv) return false;
    pl.levelup = { from: lv, to: lv + 1, asi: ASI_LEVELS.includes(lv + 1) };
    if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    return true;
  }

  function checkClassUnlocks(s, code, pl) {
    if (!pl.unlockedClasses) pl.unlockedClasses = [];
    if (!pl.classHistory) pl.classHistory = [];
    const lv = parseInt(pl.sheet.lv, 10) || 1;
    const cExp = parseInt(pl.sheet.kelas_exp, 10) || 0;
    const curId = pl.sheet.kelas_id || '';
    const newly = [];
    Object.values(s.classes || {}).forEach(c => {
      if (!c || pl.unlockedClasses.includes(c.id) || c.auto_unlock === false) return;
      const lvReq = parseInt(c.lv_req, 10) || 0;
      const expReq = parseInt(c.exp_req, 10) || 0;
      if (!lvReq && !expReq && !c.parent_id) return;
      if (lvReq > 0 && lv < lvReq) return;
      if (expReq > 0 && cExp < expReq) return;
      if (c.parent_id && curId !== c.parent_id && !pl.classHistory.includes(c.parent_id)) return;
      pl.unlockedClasses.push(c.id);
      newly.push(c);
    });
    if (newly.length) {
      pushLog(s, code, { from: '✨ Evolusi', type: 'system', text: `${pl.sheet.nama_karakter || pl.name} memenuhi syarat evolusi kelas → ${newly.map(c => c.nama).join(', ')}!` });
      if (pl.socketId) {
        io.to(pl.socketId).emit('player:updated', pl);
        io.to(pl.socketId).emit('class:evolve-ready', { classes: newly });
      }
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
    }
    return newly;
  }

  function syncPlayerToBattle(s, code, pl) {
    const eff = effectiveSheetStats(pl.sheet, s);
    let touched = false;
    Object.values(s.battle.entries || {}).forEach(en => {
      if (en.refType === 'player' && en.refId === pl.id) {
        en.name = pl.sheet.nama_karakter || pl.name;
        en.hp_max = eff.hp_max;
        en.hp_current = Math.min(eff.hp_max, parseFloat(pl.sheet.current_hp) || 0);
        en.mp_max = eff.mp_max;
        en.mp_current = Math.min(eff.mp_max, parseFloat(pl.sheet.mp_current) || 0);
        en.sp_max = eff.sp_max;
        en.sp_current = Math.min(eff.sp_max, parseFloat(pl.sheet.sp_current) || 0);
        en.ac = eff.ac;
        en.initiative = eff.initiative + (passiveVal(pl, 'riding') > 0 ? 4 : 0);
        en.element = pl.sheet.element || en.element || '';
        en.portrait = pl.sheet.portrait || '';
        touched = true;
      }
    });
    if (touched) broadcastBattle(s, code);
  }

  function unlockTitle(s, code, pl, titleId) {
    if (!pl || !TITLE_CATALOG[titleId]) return false;
    if (!Array.isArray(pl.sheet.titles)) pl.sheet.titles = [];
    if (pl.sheet.titles.includes(titleId)) return false;
    pl.sheet.titles.push(titleId);
    const t = TITLE_CATALOG[titleId];
    if (!pl.sheet.activeTitle) pl.sheet.activeTitle = titleId;
    pushLog(s, code, { from: '🏅 Gelar Baru', type: 'heal', text: `🏅 ${pl.sheet.nama_karakter || pl.name} membuka Gelar "${t.icon} ${t.name}"! (${t.desc})` });
    if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    return true;
  }

  function addBond(s, code, pidA, pidB, pts = 1) {
    if (!pidA || !pidB || pidA === pidB || !s.players[pidA] || !s.players[pidB]) return null;
    if (!s.bonds) s.bonds = {};
    const key = [pidA, pidB].sort().join('__');
    const cur = s.bonds[key] || { a: pidA, b: pidB, pts: 0, lv: 1 };
    const prevLv = cur.lv || 1;
    cur.pts = (cur.pts || 0) + pts;
    cur.lv = Math.min(5, 1 + Math.floor(cur.pts / 3));
    s.bonds[key] = cur;
    if (cur.lv > prevLv) {
      const nA = s.players[pidA].sheet.nama_karakter || s.players[pidA].name;
      const nB = s.players[pidB].sheet.nama_karakter || s.players[pidB].name;
      pushLog(s, code, { from: '💞 Bond Naik!', type: 'heal', text: `💞 Ikatan ${nA} & ${nB} naik ke Bond Lv ${cur.lv}! (Bonus Damage Team-Up Duet +${(cur.lv - 1) * 10}%!)` });
      if (cur.lv >= 2) {
        unlockTitle(s, code, s.players[pidA], 'soulbound');
        unlockTitle(s, code, s.players[pidB], 'soulbound');
      }
    }
    io.to('room-' + code).emit('bonds:updated', s.bonds);
    return cur;
  }

  function revealTorchForToken(m, t) {
    if (!m || !t || !m.fogEnabled || m.torchEnabled === false || !t.ownerId) return false;
    if (!m.fogRevealed) m.fogRevealed = {};
    const rad = Math.max(1, Math.min(5, parseInt(m.torchRadius, 10) || 2));
    const col = Math.min(29, Math.max(0, Math.floor((parseFloat(t.x) || 0) / 100 * 30)));
    const row = Math.min(19, Math.max(0, Math.floor((parseFloat(t.y) || 0) / 100 * 20)));
    let changed = false;
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dy = -rad; dy <= rad; dy++) {
        if (dx * dx + dy * dy > rad * rad + 1) continue;
        const c = col + dx, r = row + dy;
        if (c >= 0 && c < 30 && r >= 0 && r < 20) {
          const k = `${c},${r}`;
          if (!m.fogRevealed[k]) { m.fogRevealed[k] = true; changed = true; }
        }
      }
    }
    return changed;
  }

  function activateMapTrigger(s, code, m, trg, pl, who) {
    if (!trg) return { ok: false };
    trg.triggered = true;
    trg.hidden = false;
    let msg = '';
    if (trg.kind === 'trap') {
      const dmg = Math.max(1, rollFormula(trg.formula || '2d6').total);
      if (pl) {
        pl.sheet.current_hp = Math.max(0, (parseFloat(pl.sheet.current_hp) || 0) - dmg);
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        syncPlayerToBattle(s, code, pl);
      }
      msg = `💥 JEBAKAN "${trg.label}" AKTIF! ${who} terkena −${dmg} DMG!${trg.note ? ` (${trg.note})` : ''}`;
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'explosion' });
    } else if (trg.kind === 'door') {
      msg = `🚪 ${who} membuka/mengaktifkan Pintu "${trg.label}"!${trg.note ? ` ${trg.note}` : ''}`;
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'door' });
    } else if (trg.kind === 'lever') {
      if (m.fogEnabled) {
        if (!m.fogRevealed) m.fogRevealed = {};
        const col = Math.min(29, Math.max(0, Math.floor((parseFloat(trg.x) || 50) / 100 * 30)));
        const row = Math.min(19, Math.max(0, Math.floor((parseFloat(trg.y) || 50) / 100 * 20)));
        for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
          const c = col + dx, r = row + dy;
          if (c >= 0 && c < 30 && r >= 0 && r < 20) m.fogRevealed[`${c},${r}`] = true;
        }
      }
      msg = `⚙️ ${who} menarik Tuas "${trg.label}"! Area tersembunyi terbuka!${trg.note ? ` (${trg.note})` : ''}`;
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'chime' });
    } else if (trg.kind === 'chest') {
      const g = Math.max(5, parseInt(trg.gold, 10) || 35);
      if (pl) {
        pl.sheet.gold = Math.round(((parseFloat(pl.sheet.gold) || 0) + g) * 100) / 100;
        if (pl.sheet.gold >= 500) unlockTitle(s, code, pl, 'guild_tycoon');
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      } else {
        s.stash.gold = (parseFloat(s.stash.gold) || 0) + g;
        io.to('room-' + code).emit('stash:updated', s.stash);
      }
      msg = `🎁 ${who} membuka Peti Peta "${trg.label}" dan menemukan 🪙 +${g} Gold!${trg.note ? ` (${trg.note})` : ''}`;
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'coins' });
    }
    pushLog(s, code, { from: '🚪 Objek Peta', type: trg.kind === 'trap' ? 'damage' : 'heal', text: msg });
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    broadcastMap(s, code);
    scheduleSave(code);
    return { ok: true, msg, trigger: trg };
  }

  function despawnSummon(s, code, entryId, reason = 'kembali ke alam roh') {
    const en = s.battle.entries[entryId];
    if (!en) return false;
    const nm = en.name;
    delete s.battle.entries[entryId];
    if (s.battle.activeId === entryId) s.battle.activeId = null;
    // Hapus token summon di semua peta yang terkait
    let mapChanged = false;
    Object.values(s.maps || {}).forEach(m => {
      Object.keys(m.tokens || {}).forEach(tid => {
        if (m.tokens[tid] && m.tokens[tid].summonEntryId === entryId) {
          delete m.tokens[tid];
          mapChanged = true;
        }
      });
    });
    pushLog(s, code, { from: '🐾 Summon', type: 'system', text: `💨 ${nm} ${reason}.` });
    if (mapChanged) broadcastMap(s, code);
    broadcastBattle(s, code);
    scheduleSave(code);
    return true;
  }

  function applyMapHazardsForEntry(s, code, entry, tokOverride = null) {
    if (!entry || (parseFloat(entry.hp_current) || 0) <= 0) return false;
    const m = activeMap(s);
    const hazards = Object.values((m && m.hazards) || {});
    if (!hazards.length) return false;
    const tok = tokOverride || Object.values(m.tokens || {}).find(t =>
      (t.summonEntryId && t.summonEntryId === entry.id)
      || (entry.refType === 'player' && t.ownerId === entry.refId && !t.summonEntryId)
      || String(t.label || t.name || '').toLowerCase() === String(entry.name || '').toLowerCase()
    );
    if (!tok) return false;
    const gCols = Math.max(4, parseInt(m.gridCols, 10) || 20);
    const gFt = Math.max(1, parseInt(m.gridFt, 10) || 5);
    const pl = (entry.refType === 'player' && s.players[entry.refId]) ? s.players[entry.refId] : null;
    let triggered = false;

    for (const h of hazards) {
      const rPctX = ((parseFloat(h.radiusFt) || 15) / gFt) / gCols * 100;
      const dist = Math.hypot((tok.x - h.x) * 16, (tok.y - h.y) * 9);
      if (dist > (rPctX + 2.2) * 16) continue;
      triggered = true;
      const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
      if (h.kind === 'fire') {
        const dmg = Math.max(1, rollFormula('1d6').total);
        entry.hp_current = Math.max(0, (parseFloat(entry.hp_current) || 0) - dmg);
        entry.aura = 'fire';
        if (pl) { pl.sheet.current_hp = entry.hp_current; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '🌋 Medan Api', type: 'damage', text: `🔥 ${entry.name} menginjak Petak Api: −${dmg} HP & terkena Aura Api! (${entry.hp_current}/${mx} HP)` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Petak Api', targetId: entry.id, targetName: entry.name, amount: -dmg, crit: false, hit: true, fxType: 'fire', label: 'Medan Api', badge: '🔥 TERBAKAR!' });
      } else if (h.kind === 'water') {
        entry.aura = 'water';
        pushLog(s, code, { from: '💧 Medan Air', type: 'system', text: `💧 ${entry.name} basah kuyup (Aura Air — rentan reaksi Petir/Api/Es)!` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Petak Air', targetId: entry.id, targetName: entry.name, amount: 1, crit: false, hit: true, fxType: 'water', label: 'Basah (Wet)', badge: '💧 AURA AIR!' });
      } else if (h.kind === 'ice') {
        entry.aura = 'ice';
        attachEffect(entry, { name: 'Beku Licin', effectType: 'def_down', formula: '2', rounds: 1 });
        pushLog(s, code, { from: '❄ Medan Es', type: 'roll', text: `❄ ${entry.name} di atas Petak Es: Aura Es & DEF↓ -2 (1 ronde)!` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Petak Es', targetId: entry.id, targetName: entry.name, amount: -1, crit: false, hit: true, fxType: 'ice', label: 'Medan Es', badge: '❄ LICIN DEF↓' });
      } else if (h.kind === 'poison') {
        const dmg = Math.max(1, rollFormula('1d4').total);
        entry.hp_current = Math.max(0, (parseFloat(entry.hp_current) || 0) - dmg);
        attachEffect(entry, { name: 'Kabut Racun', effectType: 'dot', formula: '1d4', rounds: 2 });
        if (pl) { pl.sheet.current_hp = entry.hp_current; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '☠ Medan Racun', type: 'damage', text: `☠ ${entry.name} menghirup Kabut Racun: −${dmg} HP & Poison DoT 2 ronde!` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Kabut Racun', targetId: entry.id, targetName: entry.name, amount: -dmg, crit: false, hit: true, fxType: 'debuff', label: 'Kabut Racun', badge: '☠ RACUN!' });
      } else if (h.kind === 'heal') {
        const hv = Math.max(2, rollFormula('1d6+2').total);
        entry.hp_current = Math.min(mx, (parseFloat(entry.hp_current) || 0) + hv);
        if (pl) { pl.sheet.current_hp = entry.hp_current; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '✨ Medan Heal', type: 'heal', text: `✨ ${entry.name} berdiri di Lingkaran Suci: +${hv} HP → ${entry.hp_current}/${mx} HP!` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Lingkaran Heal', targetId: entry.id, targetName: entry.name, amount: hv, crit: false, hit: true, fxType: 'heal', label: 'Lingkaran Heal', badge: '✨ HEAL ZONE!' });
      }
    }
    if (triggered) {
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      broadcastBattle(s, code);
      scheduleSave(code);
    }
    return triggered;
  }

  function tickEntryEffectsOnTurnStart(s, code, entry) {
    if (!entry) return { stunned: false, despawned: false };
    // Cek Petak Elemen / Hazard di Battle Map saat awal giliran!
    applyMapHazardsForEntry(s, code, entry);
    // Cek durasi Summon sementara (jika summonRounds > 0, berkurang 1 tiap giliran!)
    if (entry.isSummon && entry.summonRounds > 0) {
      entry.summonRounds = (parseInt(entry.summonRounds, 10) || 1) - 1;
      if (entry.summonRounds <= 0) {
        despawnSummon(s, code, entry.id, 'habis durasi dan kembali ke alam roh');
        return { stunned: false, despawned: true };
      }
    }
    // Kurangi cooldown skill peserta setiap giliran dimulai!
    if (entry.cooldowns && typeof entry.cooldowns === 'object') {
      Object.keys(entry.cooldowns).forEach(k => {
        const nextCd = (parseInt(entry.cooldowns[k], 10) || 0) - 1;
        if (nextCd <= 0) delete entry.cooldowns[k];
        else entry.cooldowns[k] = nextCd;
      });
    }
    const plTurn = entry.refType === 'player' && entry.refId ? s.players[entry.refId] : null;
    // PASSIVE / RUNE / TALENT AWAL GILIRAN: Auto-Regen & Aegis Core (Auto-Shield)!
    if (plTurn && (parseFloat(entry.hp_current) || 0) > 0) {
      const turnEff = effectiveSheetStats(plTurn.sheet, s);
      const aRegen = Math.round(passiveVal(plTurn, 'auto_regen') + (turnEff.regen_hp || 0));
      if (aRegen > 0) {
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        const cur = parseFloat(entry.hp_current) || 0;
        if (cur < mx) {
          entry.hp_current = Math.min(mx, cur + aRegen);
          plTurn.sheet.current_hp = entry.hp_current;
          if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
          pushLog(s, code, { from: '💚 Passive', type: 'heal', text: `Auto-Regen memulihkan ${entry.name} +${aRegen} HP → ${entry.hp_current}/${mx} HP!` });
          io.to('room-' + code).emit('combat:fx', { actorName: 'Auto-Regen', targetId: entry.id, targetName: entry.name, amount: aRegen, crit: false, hit: true, fxType: 'heal', label: 'Auto-Regen', badge: '💚 PASSIVE' });
        }
      }
      const aShield = Math.round(passiveVal(plTurn, 'auto_shield'));
      if (aShield > 0 && (parseFloat(entry.shield) || 0) <= 0) {
        entry.shield = aShield;
        pushLog(s, code, { from: '🔵 Passive', type: 'heal', text: `Aegis Core membentuk +${aShield} Shield otomatis untuk ${entry.name}!` });
        io.to('room-' + code).emit('combat:fx', { actorName: 'Aegis Core', targetId: entry.id, targetName: entry.name, amount: aShield, crit: false, hit: true, fxType: 'shield', label: 'Aegis Core', badge: `🔵 +${aShield} SHIELD` });
      }
      const pObliv = Math.round(passiveVal(plTurn, 'oblivion_gauge'));
      if (pObliv > 0) {
        const gain = Math.max(2, Math.min(10, pObliv));
        const mmx = parseFloat(entry.mp_max) || 20, smx = parseFloat(entry.sp_max) || 15;
        entry.mp_current = Math.min(mmx, (parseFloat(entry.mp_current) || 0) + gain);
        entry.sp_current = Math.min(smx, (parseFloat(entry.sp_current) || 0) + gain);
        plTurn.sheet.mp_current = entry.mp_current;
        plTurn.sheet.sp_current = entry.sp_current;
        if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
        pushLog(s, code, { from: '🌑 Passive', type: 'system', text: `Oblivion Vengeance memulihkan +${gain} MP & +${gain} SP untuk ${entry.name}!` });
      }
      // PASSIVE AWAL GILIRAN BARU: Dragon Core, Innocent Monster, Outside Domain, Sun/Lunar Blessing!
      const pDrag = Math.round(passiveVal(plTurn, 'dragon_core'));
      if (pDrag > 0) {
        const mmx = parseFloat(entry.mp_max) || 20, smx = parseFloat(entry.sp_max) || 15;
        entry.mp_current = Math.min(mmx, (parseFloat(entry.mp_current) || 0) + pDrag);
        entry.sp_current = Math.min(smx, (parseFloat(entry.sp_current) || 0) + Math.max(2, pDrag - 1));
        plTurn.sheet.mp_current = entry.mp_current; plTurn.sheet.sp_current = entry.sp_current;
        if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
        pushLog(s, code, { from: '🐉 Passive', type: 'system', text: `Dragon Heart Core memulihkan +${pDrag} MP & +${Math.max(2, pDrag - 1)} SP untuk ${entry.name}!` });
      }
      if (passiveVal(plTurn, 'innocent_monster') > 0) {
        const smx = parseFloat(entry.sp_max) || 15;
        entry.sp_current = Math.min(smx, (parseFloat(entry.sp_current) || 0) + 3);
        plTurn.sheet.sp_current = entry.sp_current;
        if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
      }
      if (passiveVal(plTurn, 'outside_domain') > 0) {
        const foes = Object.values(s.battle.entries || {}).filter(e => e.type === 'enemy' && (parseFloat(e.hp_current) || 0) > 0);
        if (foes.length) {
          const pick = foes[Math.floor(Math.random() * foes.length)];
          attachEffect(pick, { name: 'Distorsi Luar', effectType: 'def_down', formula: '2', rounds: 1 });
          pushLog(s, code, { from: '👁 Passive', type: 'roll', text: `Existence Outside Domain mengganggu ${pick.name} (DEF↓ −2, 1 ronde)!` });
        }
      }
      const clkPhase = s.worldClock?.phase || 'siang';
      if (passiveVal(plTurn, 'sun_blessing') > 0 && (clkPhase === 'pagi' || clkPhase === 'siang')) {
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        entry.hp_current = Math.min(mx, (parseFloat(entry.hp_current) || 0) + 3);
        plTurn.sheet.current_hp = entry.hp_current;
        if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
      }
      if (passiveVal(plTurn, 'lunar_blessing') > 0 && (clkPhase === 'senja' || clkPhase === 'malam')) {
        const mmx = parseFloat(entry.mp_max) || 20;
        entry.mp_current = Math.min(mmx, (parseFloat(entry.mp_current) || 0) + 3);
        plTurn.sheet.mp_current = entry.mp_current;
        if (plTurn.socketId) io.to(plTurn.socketId).emit('player:updated', plTurn);
      }
    }
    if (!Array.isArray(entry.effects) || !entry.effects.length) return { stunned: false, despawned: false };
    let stunned = false;
    const expired = [];
    const pl = entry.refType === 'player' && entry.refId ? s.players[entry.refId] : null;

    entry.effects.forEach(ef => {
      if (!ef) return;
      if (ef.effectType === 'hot' && (parseFloat(entry.hp_current) || 0) > 0) {
        const val = Math.max(1, rollFormula(ef.formula || '1d6').total);
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        const next = Math.min(mx, (parseFloat(entry.hp_current) || 0) + val);
        entry.hp_current = next;
        if (pl) { pl.sheet.current_hp = next; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '💚 HoT', type: 'heal', text: `${ef.name} memulihkan ${entry.name} +${val} HP → ${next}/${mx} HP (sisa ${Math.max(0, ef.rounds - 1)} ronde)` });
        io.to('room-' + code).emit('combat:fx', { actorName: ef.name, targetId: entry.id, targetName: entry.name, amount: val, crit: false, hit: true, fxType: 'heal', label: ef.name, badge: '💚 REGEN' });
      } else if (ef.effectType === 'dot' && (parseFloat(entry.hp_current) || 0) > 0) {
        const val = Math.max(1, rollFormula(ef.formula || '1d6').total);
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        const next = Math.max(0, (parseFloat(entry.hp_current) || 0) - val);
        entry.hp_current = next;
        if (pl) { pl.sheet.current_hp = next; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '🔥 DoT', type: 'damage', text: `${ef.name} melukai ${entry.name} −${val} HP → ${next}/${mx} HP (sisa ${Math.max(0, ef.rounds - 1)} ronde)` });
        io.to('room-' + code).emit('combat:fx', { actorName: ef.name, targetId: entry.id, targetName: entry.name, amount: -val, crit: false, hit: true, fxType: 'fire', label: ef.name, badge: '🔥 DoT' });
      } else if (ef.effectType === 'mp_regen') {
        const val = Math.max(1, rollFormula(ef.formula || '1d4').total);
        const mx = Math.max(0, parseFloat(entry.mp_max) || 20);
        const next = Math.min(mx, (parseFloat(entry.mp_current) || 0) + val);
        entry.mp_current = next;
        if (pl) { pl.sheet.mp_current = next; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '💧 Regen', type: 'system', text: `${ef.name}: ${entry.name} +${val} MP → ${next}/${mx} MP` });
      } else if (ef.effectType === 'sp_regen') {
        const val = Math.max(1, rollFormula(ef.formula || '1d4').total);
        const mx = Math.max(0, parseFloat(entry.sp_max) || 15);
        const next = Math.min(mx, (parseFloat(entry.sp_current) || 0) + val);
        entry.sp_current = next;
        if (pl) { pl.sheet.sp_current = next; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
        pushLog(s, code, { from: '⚡ Regen', type: 'system', text: `${ef.name}: ${entry.name} +${val} SP → ${next}/${mx} SP` });
      } else if (ef.effectType === 'haste') {
        // Percepat semua cooldown ekstra -1 ronde tiap awal giliran!
        if (entry.cooldowns) {
          Object.keys(entry.cooldowns).forEach(k => {
            if (entry.cooldowns[k] <= 1) delete entry.cooldowns[k];
            else entry.cooldowns[k]--;
          });
        }
      } else if (ef.effectType === 'stun' || ef.effectType === 'sleep') {
        stunned = ef.effectType;
      } else if (ef.effectType === 'terror') {
        const ch = Math.max(10, Math.min(95, parseFloat(ef.formula) || 50));
        if (Math.random() * 100 < ch) {
          stunned = 'terror';
          ef.rounds = 1; // Terror berakhir setelah berhasil melumpuhkan!
        }
      }
      ef.rounds = (parseInt(ef.rounds, 10) || 1) - 1;
      if (ef.rounds <= 0) {
        // TIME BOMB DETONATION! Meledak dahsyat saat hitung mundur mencapai 0!
        if (ef.effectType === 'time_bomb' && (parseFloat(entry.hp_current) || 0) > 0) {
          const boom = Math.max(4, rollFormula(ef.formula || '4d8+6').total);
          const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
          const curSh = Math.max(0, parseFloat(entry.shield) || 0);
          const abs = Math.min(curSh, boom);
          if (abs > 0) entry.shield = curSh - abs;
          const next = Math.max(0, (parseFloat(entry.hp_current) || 0) - (boom - abs));
          entry.hp_current = next;
          if (pl) { pl.sheet.current_hp = next; if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl); }
          pushLog(s, code, { from: '💣 TIME BOMB', type: 'damage', text: `💥 BOM WAKTU (${ef.name}) MELEDAK pada ${entry.name}: −${boom} DMG${abs ? ` (Shield −${abs})` : ''} → ${next}/${mx} HP!` });
          io.to('room-' + code).emit('combat:fx', { actorName: ef.name, targetId: entry.id, targetName: entry.name, amount: -boom, crit: true, hit: true, isUltimate: true, fxType: 'fire', label: `${ef.name} MELEDAK!`, badge: '💣 BOOM!' });
          io.to('room-' + code).emit('sfx:trigger', { sfx: 'explosion' });
        }
        expired.push(ef.name);
      }
    });

    entry.effects = entry.effects.filter(ef => ef && ef.rounds > 0);
    if (expired.length) {
      pushLog(s, code, { from: '⏳ Status', type: 'system', text: `Efek berakhir pada ${entry.name}: ${expired.join(', ')}.` });
    }
    if (pl) io.to('room-' + code).emit('players:updated', publicPlayers(s));
    if (plTurn && stunned && passiveVal(plTurn, 'indep_manifest') > 0) {
      stunned = false;
      pushLog(s, code, { from: '🌌 Passive', type: 'system', text: `Independent Manifestation membuat ${entry.name} KEBAL dari Stun/Sleep/Terror!` });
    }
    return { stunned };
  }

  function advanceTurn(s, code, depth = 0) {
    const list = sortedBattle(s);
    if (!list.length) return;
    let idx = list.findIndex(e => e.id === s.battle.activeId);
    idx = (idx + 1) % list.length;
    if (idx === 0 && s.battle.activeId) s.battle.round = (s.battle.round || 1) + 1;
    s.battle.activeId = list[idx].id;
    const act = list[idx];

    // Eksekusi semua efek HoT / DoT / Regen MP & SP + kurangi durasi ronde pada awal giliran!
    const { stunned, despawned } = tickEntryEffectsOnTurnStart(s, code, act);
    if (despawned && depth < list.length) {
      return advanceTurn(s, code, depth + 1);
    }
    if (stunned && depth < list.length - 1) {
      pushLog(s, code, {
        from: stunned === 'sleep' ? '💤 Tidur' : (stunned === 'terror' ? '😱 Terror' : '💫 Stun'),
        type: 'system',
        text: stunned === 'sleep'
          ? `${act.name} masih tertidur pulas (Sleep) — giliran terlewati!`
          : (stunned === 'terror' ? `😱 ${act.name} dilanda Terror Kosmik dan membeku ketakutan — giliran terlewati!` : `${act.name} sedang Pingsan/Stun — giliran terlewati!`)
      });
      return advanceTurn(s, code, depth + 1);
    }

    if (s.turnTimerSec > 0) {
      s.timer = {
        kind: 'turn',
        label: '⏱ Giliran: ' + act.name,
        durationSec: s.turnTimerSec,
        endsAt: Date.now() + s.turnTimerSec * 1000,
        paused: false,
        remainingSec: s.turnTimerSec
      };
      io.to('room-' + code).emit('timer:updated', s.timer);
    }
    scheduleSave(code);
    broadcastBattle(s, code);
    if (s.battle.autoEnemy && act.type === 'enemy' && (parseFloat(act.hp_current) || 0) > 0) {
      setTimeout(() => runEnemyAutoTurn(s, code, act.id), 950);
    }
  }

  function runCombatAction(s, code, payload) {
    const {
      actorEntryId, actorPlayerId, targetId, targetIds, aoeOrigin, actionType, formula, element, advMode, label,
      mpCost, spCost, limitBreak, atkBonus, effectType, effectRounds, effectFormula,
      skillId, cooldown, targetScope, isCounter
    } = payload;
    const actorEntry = actorEntryId ? s.battle.entries[actorEntryId] : Object.values(s.battle.entries).find(e => e.refType === 'player' && e.refId === actorPlayerId);
    const isSummonActor = !!(actorEntry && actorEntry.isSummon);
    const actorPl = isSummonActor ? null : (actorPlayerId && s.players[actorPlayerId] ? s.players[actorPlayerId] : (actorEntry && actorEntry.refType === 'player' ? s.players[actorEntry.refId] : null));
    const actorName = (actorEntry && actorEntry.name) || (actorPl && (actorPl.sheet.nama_karakter || actorPl.name)) || 'Aktor';

    // Cek status Persetujuan DM jika skill masih menunggu ACC
    if (actorPl && skillId && !isCounter) {
      const ownedSkill = (actorPl.sheet.skills || []).find(sk => sk && (sk.id === skillId || sk.nama === skillId));
      if (ownedSkill && ownedSkill.approved === false) {
        return { ok: false, error: `Skill "${ownedSkill.nama}" masih menunggu persetujuan (ACC) DM!` };
      }
    }

    // Cek Cooldown Ronde skill pada peserta
    if (actorEntry && skillId && !isCounter) {
      const cdLeft = (actorEntry.cooldowns && actorEntry.cooldowns[skillId]) || 0;
      if (cdLeft > 0) return { ok: false, error: `Skill "${label || skillId}" masih Cooldown (sisa ${cdLeft} ronde)!` };
    }

    // Tentukan daftar target (Targeted Map AoE `targetIds` / Single / All Enemies AoE / All Allies Party)
    const actorSide = (actorEntry && actorEntry.type === 'enemy') ? 'enemy' : 'pc';
    let targets = [];
    if (Array.isArray(targetIds) && targetIds.length > 0) {
      targets = targetIds.map(id => s.battle.entries[id]).filter(e => e && (parseFloat(e.hp_current) || 0) > 0);
    } else if (targetScope === 'all_enemies') {
      targets = Object.values(s.battle.entries).filter(e => e && e.type !== actorSide && (parseFloat(e.hp_current) || 0) > 0);
    } else if (targetScope === 'all_allies') {
      targets = Object.values(s.battle.entries).filter(e => e && e.type === actorSide && (parseFloat(e.hp_current) || 0) > 0);
    } else if (targetId && s.battle.entries[targetId]) {
      targets = [s.battle.entries[targetId]];
    }
    if (!targets.length) return { ok: false, error: 'Target tidak ditemukan atau sudah tumbang.' };

    // PASSIVE: MP/SP Saver (ala Octopath Traveler / Persona Spell Master) -> potong biaya MP & SP!
    const saverPct = actorPl ? Math.min(75, Math.max(0, passiveVal(actorPl, 'mp_saver'))) : 0;
    const effMpCost = (mpCost > 0) ? Math.max(1, Math.round((parseInt(mpCost, 10) || 0) * (1 - saverPct / 100))) : 0;
    const effSpCost = (spCost > 0) ? Math.max(1, Math.round((parseInt(spCost, 10) || 0) * (1 - saverPct / 100))) : 0;

    // Bayar MP / SP & pasang Cooldown (1x walau AoE!)
    if (actorPl && !isCounter && (effMpCost || effSpCost)) {
      const curMp = parseFloat(actorPl.sheet.mp_current) || 0;
      const curSp = parseFloat(actorPl.sheet.sp_current) || 0;
      if (effMpCost > curMp) return { ok: false, error: `MP tidak cukup (butuh ${effMpCost}, sisa ${curMp}).` };
      if (effSpCost > curSp) return { ok: false, error: `SP tidak cukup (butuh ${effSpCost}, sisa ${curSp}).` };
      if (effMpCost) actorPl.sheet.mp_current = curMp - effMpCost;
      if (effSpCost) actorPl.sheet.sp_current = curSp - effSpCost;
      // PASSIVE: Aether Reactor (30% peluang kembalikan 50% MP yang baru dipakai!)
      const pReac = passiveVal(actorPl, 'aether_reactor');
      if (effMpCost >= 2 && pReac > 0 && Math.random() * 100 < Math.min(80, pReac)) {
        const ref = Math.max(1, Math.round(effMpCost * 0.5));
        actorPl.sheet.mp_current = Math.min(effectiveSheetStats(actorPl.sheet, s).mp_max, (parseFloat(actorPl.sheet.mp_current) || 0) + ref);
        pushLog(s, code, { from: '⚡ Passive', type: 'system', text: `Aether Reactor mengembalikan +${ref} MP untuk ${actorName}!` });
      }
      if (actorPl.socketId) io.to(actorPl.socketId).emit('player:updated', actorPl);
      syncPlayerToBattle(s, code, actorPl);
    }

    // Jika AoE (target > 1 atau memakai Zona AoE Peta), pancarkan ledakan gelombang kejut AoE di peta!
    if ((targets.length > 1 || aoeOrigin) && !isCounter) {
      io.to('room-' + code).emit('combat:aoe-fx', {
        x: aoeOrigin ? aoeOrigin.x : 64,
        y: aoeOrigin ? aoeOrigin.y : 50,
        radiusFt: aoeOrigin ? (aoeOrigin.radiusFt || 20) : 20,
        element: element || (actorEntry && actorEntry.element) || '',
        fxType: actionType === 'shield' ? 'shield' : (actionType === 'heal' || actionType === 'cleanse' ? 'heal' : (element || 'fire')),
        label: label || 'AoE Blast'
      });
    }
    const rawCdVal = parseInt(cooldown, 10) || 0;
    const cdVal = (actorPl && rawCdVal > 0 && passiveVal(actorPl, 'divine_words') > 0) ? Math.max(0, rawCdVal - 1) : rawCdVal;
    if (actorEntry && skillId && cdVal > 0 && !isCounter) {
      if (!actorEntry.cooldowns) actorEntry.cooldowns = {};
      actorEntry.cooldowns[skillId] = cdVal;
    }

    const syncEntryPl = (en) => {
      if (en && en.refType === 'player' && s.players[en.refId]) {
        const p = s.players[en.refId];
        p.sheet.current_hp = en.hp_current;
        p.sheet.mp_current = en.mp_current;
        p.sheet.sp_current = en.sp_current;
        if (p.socketId) io.to(p.socketId).emit('player:updated', p);
      }
    };

    const mk = (nm) => {
      if (!s.battle.mvp[nm]) s.battle.mvp[nm] = { name: nm, dmg: 0, heal: 0, taken: 0, crits: 0, kills: 0 };
      return s.battle.mvp[nm];
    };

    let lastRes = { ok: true };
    const counterQueue = [];

    // 0a) Aksi MIMIC (Tiru aksi terakhir di medan tempur!)
    if (actionType === 'mimic') {
      const prev = s.battle.lastAction;
      if (!prev) return { ok: false, error: 'Belum ada aksi/skill sebelumnya untuk ditiru!' };
      pushLog(s, code, { from: actorName, type: 'roll', text: `🎭 ${actorName} memakai ${label || 'Arcane Mimic'} → meniru "${prev.label}"!` });
      return runCombatAction(s, code, Object.assign({}, prev, {
        actorEntryId: actorEntry?.id,
        actorPlayerId,
        targetId,
        targetIds,
        aoeOrigin,
        mpCost: 0,
        spCost: 0,
        skillId: '',
        cooldown: 0,
        label: `🎭 Mimic: ${prev.label}`
      }));
    }

    // 0b) Aksi SOUL EQUALIZE (Ratakan % HP seluruh sekutu + bonus!)
    if (actionType === 'hp_equalize') {
      const alive = targets.filter(e => (parseFloat(e.hp_current) || 0) > 0);
      if (!alive.length) return { ok: false, error: 'Tidak ada sekutu hidup untuk disamakan HP-nya.' };
      const bonusPct = Math.max(0, Math.min(30, parseFloat(formula) || 10)) / 100;
      const avgPct = alive.reduce((acc, e) => acc + ((parseFloat(e.hp_current) || 0) / Math.max(1, parseFloat(e.hp_max) || 1)), 0) / alive.length;
      const targetPct = Math.min(1, avgPct + bonusPct);
      const parts = [];
      alive.forEach(e => {
        const mx = Math.max(1, parseFloat(e.hp_max) || 1);
        e.hp_current = Math.max(1, Math.min(mx, Math.round(mx * targetPct)));
        syncEntryPl(e);
        parts.push(`${e.name}→${e.hp_current}/${mx}`);
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: e.id, targetName: e.name, amount: 1, crit: false, hit: true, fxType: 'light', label: label || 'Soul Equalize', badge: `⚖️ ${Math.round(targetPct * 100)}% HP!` });
      });
      pushLog(s, code, { from: actorName, type: 'heal', text: `⚖️ ${actorName} memakai ${label || 'Soul Equalize'} → menyamakan HP party ke ${Math.round(targetPct * 100)}%: ${parts.join(', ')}!` });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      broadcastBattle(s, code);
      return { ok: true, targetPct: Math.round(targetPct * 100), targetsHit: alive.length };
    }

    // Simpan lastAction untuk skill Mimic!
    if (!isCounter && !['mimic', 'hp_equalize', 'pull_tokens'].includes(actionType)) {
      s.battle.lastAction = { actionType, formula, element, label: label || actionType, targetScope: targetScope || 'single', effectType, effectFormula, effectRounds };
    }

    // Helper: hadiah Bounty Mark otomatis jika target mati!
    const awardBountyIfDead = (deadEntry) => {
      if (!deadEntry || (parseFloat(deadEntry.hp_current) || 0) > 0) return;
      const bEff = (deadEntry.effects || []).find(ef => ef.effectType === 'bounty');
      if (!bEff) return;
      const reward = Math.max(10, parseInt(bEff.formula, 10) || 60);
      deadEntry.effects = deadEntry.effects.filter(ef => ef.effectType !== 'bounty');
      Object.values(s.players || {}).forEach(pl => {
        pl.sheet.gold = (parseFloat(pl.sheet.gold) || 0) + reward;
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      });
      pushLog(s, code, { from: '🪙 Bounty', type: 'heal', text: `🪙 BOUNTY TERKLAIM! ${deadEntry.name} tumbang — tiap pemain otomatis mendapat +${reward} Gold!` });
      io.to('room-' + code).emit('combat:fx', { actorName: 'Bounty Mark', targetId: deadEntry.id, targetName: deadEntry.name, amount: reward, crit: true, hit: true, fxType: 'buff', label: `Bounty +${reward} Gold!`, badge: `🪙 +${reward} GOLD!` });
    };

    // 0b2) Aksi SINGULARITY PULL (Tarik semua token musuh di Battle Map ke 1 titik + damage gravitasi!)
    if (actionType === 'pull_tokens') {
      const m = activeMap(s);
      const anchorTok = targets[0] && Object.values((m && m.tokens) || {}).find(t => String(t.label || '').toLowerCase() === String(targets[0].name || '').toLowerCase());
      const cx = anchorTok ? anchorTok.x : 64;
      const cy = anchorTok ? anchorTok.y : 50;
      let moved = 0;
      targets.forEach((e, idx) => {
        const tok = Object.values((m && m.tokens) || {}).find(t => String(t.label || '').toLowerCase() === String(e.name || '').toLowerCase());
        if (tok) {
          const ang = (idx * 2.1);
          tok.x = Math.max(6, Math.min(94, Math.round((cx + Math.cos(ang) * 3.5) * 10) / 10));
          tok.y = Math.max(8, Math.min(92, Math.round((cy + Math.sin(ang) * 4.5) * 10) / 10));
          moved++;
        }
        const dmg = Math.max(3, rollFormula(formula || '2d6+2').total);
        const cur = parseFloat(e.hp_current) || 0;
        const mx = Math.max(1, parseFloat(e.hp_max) || 1);
        e.prevHp = Math.max(e.prevHp || 0, cur);
        e.hp_current = Math.max(0, cur - dmg);
        syncEntryPl(e);
        awardBountyIfDead(e);
        mk(actorName).dmg += dmg;
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: e.id, targetName: e.name, amount: -dmg, crit: false, hit: true, fxType: 'dark', label: label || 'Singularity Pull', badge: '🌀 DITARIK!' });
      });
      if (moved > 0) broadcastMap(s, code);
      pushLog(s, code, { from: actorName, type: 'damage', text: `🌀 ${actorName} memakai ${label || 'Singularity Pull'}: menarik ${targets.length} musuh ke 1 titik gravitasi (${moved} token bergeser di peta)!` });
      scheduleSave(code);
      broadcastBattle(s, code);
      return { ok: true, pulled: moved, targetsHit: targets.length };
    }

    // 0b3) Aksi COIN BARRAGE (Bayar Gold asli dari tas -> True Damage tembus DEF & Shield!)
    if (actionType === 'coin_barrage') {
      const goldCost = Math.max(5, parseInt(formula, 10) || 25);
      if (actorPl) {
        const curGold = parseFloat(actorPl.sheet.gold) || 0;
        if (curGold < goldCost) return { ok: false, error: `Gold tidak cukup untuk ${label || 'Coin Barrage'} (butuh ${goldCost} Gold, sisa ${curGold}).` };
        actorPl.sheet.gold = Math.round((curGold - goldCost) * 100) / 100;
        if (actorPl.socketId) io.to(actorPl.socketId).emit('player:updated', actorPl);
      }
      const perHit = Math.max(6, Math.round(goldCost * (targets.length > 1 ? 0.85 : 1.25)));
      targets.forEach(e => {
        const cur = parseFloat(e.hp_current) || 0;
        const mx = Math.max(1, parseFloat(e.hp_max) || 1);
        e.prevHp = Math.max(e.prevHp || 0, cur);
        e.hp_current = Math.max(0, cur - perHit);
        syncEntryPl(e);
        awardBountyIfDead(e);
        mk(actorName).dmg += perHit;
        mk(e.name).taken += perHit;
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: e.id, targetName: e.name, amount: -perHit, crit: true, hit: true, fxType: 'light', label: label || 'Coin Barrage', badge: `🪙 −${perHit} TRUE DMG!` });
      });
      pushLog(s, code, { from: actorName, type: 'damage', text: `🪙 ${actorName} melempar ${goldCost} Gold (${label || 'Coin Barrage'}) ke ${targets.map(x => x.name).join(', ')}: −${perHit} TRUE DMG tembus DEF & Shield!` });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      broadcastBattle(s, code);
      return { ok: true, goldSpent: goldCost, dmg: perHit, targetsHit: targets.length };
    }

    for (const entry of targets) {
      // 0c) Aksi ENCORE! (Reset semua Cooldown kawan + pulihkan MP & SP!)
      if (actionType === 'encore') {
        entry.cooldowns = {};
        const eGain = Math.max(3, Math.min(15, parseInt(formula, 10) || 6));
        const mmx = parseFloat(entry.mp_max) || 20, smx = parseFloat(entry.sp_max) || 15;
        entry.mp_current = Math.min(mmx, (parseFloat(entry.mp_current) || 0) + eGain);
        entry.sp_current = Math.min(smx, (parseFloat(entry.sp_current) || 0) + eGain);
        syncEntryPl(entry);
        pushLog(s, code, { from: actorName, type: 'heal', text: `🎵 ${actorName} memainkan ${label || 'Encore!'} untuk ${entry.name}: SEMUA Cooldown direset & +${eGain} MP/SP!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: eGain, crit: true, hit: true, fxType: 'buff', label: label || 'Encore!', badge: '🎵 CD RESET!' });
        lastRes = { ok: true, mp: entry.mp_current, sp: entry.sp_current };
        continue;
      }

      // 0c_bat) Aksi AETHER BATTERY (`charge_limit`) & HEROIC OVERDRIVE (`overdrive`)
      if (actionType === 'charge_limit' || actionType === 'overdrive') {
        const eGain = Math.max(4, Math.min(25, parseInt(formula, 10) || (actionType === 'overdrive' ? 10 : 8)));
        const spGain = Math.max(3, Math.round(eGain * 0.7));
        const mmx = parseFloat(entry.mp_max) || 20, smx = parseFloat(entry.sp_max) || 15;
        entry.mp_current = Math.min(mmx, (parseFloat(entry.mp_current) || 0) + eGain);
        entry.sp_current = Math.min(smx, (parseFloat(entry.sp_current) || 0) + spGain);
        syncEntryPl(entry);
        let extraTxt = '';
        if (actionType === 'overdrive' && entry.cooldowns) {
          Object.keys(entry.cooldowns).forEach(k => {
            if (entry.cooldowns[k] <= 1) delete entry.cooldowns[k];
            else entry.cooldowns[k]--;
          });
          extraTxt += ' & −1 semua CD';
        }
        const optEff = effectType || (actionType === 'overdrive' ? 'crit_up' : '');
        if (optEff && EFFECT_META[optEff]) {
          const att = attachEffect(entry, { name: label || EFFECT_META[optEff].label, effectType: optEff, formula: effectFormula || '40', rounds: effectRounds || 2 });
          if (att) extraTxt += ` [+${att.icon} ${att.name} ${att.rounds}r]`;
        }
        pushLog(s, code, { from: actorName, type: 'heal', text: `⚡ ${actorName} memakai ${label || (actionType === 'overdrive' ? 'Heroic Overdrive' : 'Aether Battery')} ke ${entry.name}: +${eGain} MP & +${spGain} SP${extraTxt}!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: eGain, crit: eGain >= 10, hit: true, fxType: 'buff', label: label || 'Aether Battery', badge: `⚡ +${eGain} MP/SP!` });
        lastRes = { ok: true, mp: entry.mp_current, sp: entry.sp_current, added: eGain };
        continue;
      }

      // 0c_drn) Aksi AETHER DRAIN (`np_drain` — kuras MP/SP musuh, tambah +1 CD musuh & serap ke caster!)
      if (actionType === 'np_drain') {
        const drainAmt = Math.max(4, Math.min(25, parseInt(formula, 10) || 8));
        const curM = parseFloat(entry.mp_current) || 0;
        const curS = parseFloat(entry.sp_current) || 0;
        entry.mp_current = Math.max(0, curM - drainAmt);
        entry.sp_current = Math.max(0, curS - Math.round(drainAmt * 0.7));
        if (entry.cooldowns) {
          Object.keys(entry.cooldowns).forEach(k => { entry.cooldowns[k] = (entry.cooldowns[k] || 0) + 1; });
        }
        syncEntryPl(entry);
        if (actorEntry) {
          const amx = parseFloat(actorEntry.mp_max) || 20;
          actorEntry.mp_current = Math.min(amx, (parseFloat(actorEntry.mp_current) || 0) + Math.max(4, Math.round(drainAmt * 0.75)));
          syncEntryPl(actorEntry);
        }
        let effTxt = '';
        if (effectType && EFFECT_META[effectType]) {
          const att = attachEffect(entry, { name: label || EFFECT_META[effectType].label, effectType, formula: effectFormula || '4', rounds: effectRounds || 2 });
          if (att) effTxt = ` [+${att.icon} ${att.name} ${att.rounds}r]`;
        }
        pushLog(s, code, { from: actorName, type: 'roll', text: `🌑 ${actorName} menguras energi ${entry.name} (−${drainAmt} MP/SP & +1 CD) lalu menyerap energi ke diri sendiri${effTxt}!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -drainAmt, crit: true, hit: true, fxType: 'debuff', label: label || 'Aether Drain', badge: `🌑 −${drainAmt} MP/SP!` });
        lastRes = { ok: true, targetMp: entry.mp_current, drained: drainAmt };
        continue;
      }

      // 0c2) Aksi FATE SWAP (Pindahkan semua debuff dari diri sendiri ke musuh!)
      if (actionType === 'swap_debuffs') {
        const myDebuffs = ((actorEntry && actorEntry.effects) || []).filter(ef => ef.kind === 'debuff');
        if (actorEntry) actorEntry.effects = (actorEntry.effects || []).filter(ef => ef.kind !== 'debuff');
        if (!Array.isArray(entry.effects)) entry.effects = [];
        myDebuffs.forEach(ef => entry.effects.push(Object.assign({}, ef, { id: genId('ef') })));
        pushLog(s, code, { from: actorName, type: 'roll', text: `🔄 ${actorName} memakai ${label || 'Fate Swap'} ke ${entry.name}: ${myDebuffs.length ? `memindahkan ${myDebuffs.length} debuff [${myDebuffs.map(d => d.name).join(', ')}]!` : 'tidak ada debuff untuk dipindah.'}` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -Math.max(1, myDebuffs.length), crit: myDebuffs.length > 0, hit: true, fxType: 'debuff', label: label || 'Fate Swap', badge: `🔄 ${myDebuffs.length} DEBUFF!` });
        lastRes = { ok: true, swapped: myDebuffs.length };
        continue;
      }

      // 0c3) Aksi PANDEMIC SPREAD (Salin semua debuff dari 1 musuh ke SEMUA musuh lain!)
      if (actionType === 'spread_debuffs') {
        const srcDebuffs = (entry.effects || []).filter(ef => ef.kind === 'debuff');
        const others = Object.values(s.battle.entries).filter(e => e && e.id !== entry.id && e.type === entry.type && (parseFloat(e.hp_current) || 0) > 0);
        others.forEach(o => {
          if (!Array.isArray(o.effects)) o.effects = [];
          srcDebuffs.forEach(ef => {
            if (!o.effects.some(x => x.effectType === ef.effectType && x.name === ef.name)) {
              o.effects.push(Object.assign({}, ef, { id: genId('ef') }));
            }
          });
          io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: o.id, targetName: o.name, amount: -Math.max(1, srcDebuffs.length), crit: false, hit: true, fxType: 'debuff', label: label || 'Pandemic Spread', badge: '🦠 TERINFEKSI!' });
        });
        pushLog(s, code, { from: actorName, type: 'roll', text: `🦠 ${actorName} menyebarkan ${srcDebuffs.length} debuff dari ${entry.name} ke ${others.length} musuh lain!` });
        lastRes = { ok: true, spreadCount: srcDebuffs.length, othersHit: others.length };
        continue;
      }

      // 0c4) Aksi PLAGUE DETONATE (Ledakkan semua stack DoT/Time Bomb/Debuff jadi damage instan!)
      if (actionType === 'detonate_dots') {
        const debuffs = (entry.effects || []).filter(ef => ef.kind === 'debuff');
        let bonusDmg = 0;
        debuffs.forEach(ef => {
          if (ef.effectType === 'dot' || ef.effectType === 'time_bomb') {
            const ticks = Math.max(1, parseInt(ef.rounds, 10) || 1);
            for (let t = 0; t < ticks; t++) bonusDmg += Math.max(2, rollFormula(ef.formula || '1d6').total);
          } else {
            bonusDmg += 6;
          }
        });
        const baseD = Math.max(2, rollFormula(formula || '2d6+3').total);
        const totalBoom = baseD + bonusDmg;
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
        const cur = parseFloat(entry.hp_current) || 0;
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        entry.prevHp = Math.max(entry.prevHp || 0, cur);
        entry.hp_current = Math.max(0, cur - totalBoom);
        syncEntryPl(entry);
        awardBountyIfDead(entry);
        mk(actorName).dmg += totalBoom;
        mk(entry.name).taken += totalBoom;
        pushLog(s, code, { from: actorName, type: 'damage', text: `⚗️ ${actorName} meledakkan ${debuffs.length} debuff pada ${entry.name} (${label || 'Plague Detonate'}): ${baseD} + ${bonusDmg} ledakan = −${totalBoom} DMG → ${entry.hp_current}/${mx} HP!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -totalBoom, crit: debuffs.length > 0, hit: true, isUltimate: debuffs.length >= 2, fxType: 'dark', label: label || 'Plague Detonate', badge: `⚗️ ${debuffs.length}× DETONATE!` });
        lastRes = { ok: true, finalVal: totalBoom, detonated: debuffs.length };
        continue;
      }

      // 0c5) Aksi VOID DEVOUR / STEAL BUFFS (Curi Shield & semua Buff musuh ke caster!)
      if (actionType === 'steal_buffs') {
        const stolenShield = Math.max(0, parseFloat(entry.shield) || 0);
        entry.shield = 0;
        const buffs = (entry.effects || []).filter(ef => ef.kind === 'buff');
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'buff');
        if (actorEntry) {
          actorEntry.shield = (parseFloat(actorEntry.shield) || 0) + stolenShield;
          if (!Array.isArray(actorEntry.effects)) actorEntry.effects = [];
          buffs.forEach(bf => actorEntry.effects.push(Object.assign({}, bf, { id: genId('ef') })));
        }
        const dv = (formula && /[1-9]/.test(formula)) ? Math.max(1, rollFormula(formula).total) : 0;
        if (dv > 0) {
          entry.hp_current = Math.max(0, (parseFloat(entry.hp_current) || 0) - dv);
          syncEntryPl(entry);
          awardBountyIfDead(entry);
        }
        pushLog(s, code, { from: actorName, type: 'damage', text: `🌌 ${actorName} memakai ${label || 'Void Devour'} pada ${entry.name}: mencuri ${stolenShield ? `+${stolenShield} Shield ` : ''}${buffs.length ? `& ${buffs.length} Buff [${buffs.map(b => b.name).join(', ')}]` : ''}${dv ? ` + −${dv} DMG` : ''}!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -Math.max(1, dv + stolenShield), crit: stolenShield > 0 || buffs.length > 0, hit: true, fxType: 'dark', label: label || 'Void Devour', badge: '🌌 BUFF STOLEN!' });
        lastRes = { ok: true, stolenShield, stolenBuffs: buffs.length };
        continue;
      }

      // 0c6) Aksi CRIMSON TRANSFUSION (Korban 25% HP sendiri -> Heal kawan 2× lipat!)
      if (actionType === 'transfusion') {
        if (!actorEntry) continue;
        const pct = Math.max(10, Math.min(50, parseFloat(formula) || 25)) / 100;
        const aCur = parseFloat(actorEntry.hp_current) || 1;
        const sac = Math.max(1, Math.min(aCur - 1, Math.round(aCur * pct)));
        actorEntry.hp_current = Math.max(1, aCur - sac);
        syncEntryPl(actorEntry);
        const healVal = sac * 2;
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        entry.hp_current = Math.min(mx, (parseFloat(entry.hp_current) || 0) + healVal);
        if (entry.hp_current > 0 && entry.deathSaves) entry.deathSaves = null;
        syncEntryPl(entry);
        mk(actorName).heal += healVal;
        pushLog(s, code, { from: actorName, type: 'heal', text: `🩸 ${actorName} memakai ${label || 'Crimson Transfusion'} (−${sac} HP sendiri) → menyembuhkan ${entry.name} +${healVal} HP (${entry.hp_current}/${mx})!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: healVal, crit: true, hit: true, fxType: 'heal', label: label || 'Crimson Transfusion', badge: `🩸 +${healVal} HP!` });
        lastRes = { ok: true, sacrificed: sac, healed: healVal };
        continue;
      }

      // 0c7) Aksi CHRONOSHIFT REWIND (Putar Balik Waktu HP + Hapus Debuff!)
      if (actionType === 'rewind') {
        const cur = parseFloat(entry.hp_current) || 0;
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        const pastHp = parseFloat(entry.prevHp) || 0;
        const nextHp = Math.min(mx, Math.max(cur + Math.max(4, Math.round(mx * 0.2)), pastHp));
        const gained = Math.max(0, nextHp - cur);
        entry.hp_current = nextHp;
        entry.prevHp = nextHp;
        entry.deathSaves = null;
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
        syncEntryPl(entry);
        pushLog(s, code, { from: actorName, type: 'heal', text: `⏪ ${actorName} memutar balik waktu ${entry.name} (${label || 'Chronoshift'}): HP kembali +${gained} → ${nextHp}/${mx} HP & semua debuff hilang!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: Math.max(1, gained), crit: true, hit: true, fxType: 'light', label: label || 'Chronoshift Rewind', badge: '⏪ REWIND!' });
        lastRes = { ok: true, rewoundTo: nextHp, gained };
        continue;
      }

      // 0d) Aksi GRAVITY CRUSH (% dari HP Musuh Saat Ini!)
      if (actionType === 'gravity') {
        const pct = Math.max(5, Math.min(50, parseFloat(formula) || 25));
        const cur = parseFloat(entry.hp_current) || 0;
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        const dmg = Math.max(5, Math.min(90, Math.round(cur * (pct / 100))));
        entry.prevHp = Math.max(entry.prevHp || 0, cur);
        const nextHp = Math.max(0, cur - dmg);
        entry.hp_current = nextHp;
        syncEntryPl(entry);
        pushLog(s, code, { from: actorName, type: 'damage', text: `🌀 ${actorName} memakai ${label || 'Gravity Crush'} (${pct}% HP) ke ${entry.name}: −${dmg} DMG → ${nextHp}/${mx} HP!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -dmg, crit: dmg >= 25, hit: true, fxType: 'dark', label: label || 'Gravity Crush', badge: `🌀 −${pct}% HP!` });
        mk(actorName).dmg += dmg;
        mk(entry.name).taken += dmg;
        lastRes = { ok: true, finalVal: dmg, hit: true };
        continue;
      }

      // 1) Aksi SHIELD / BARRIER
      if (actionType === 'shield') {
        if ((entry.effects || []).some(e => e && e.effectType === 'buff_block')) {
          pushLog(s, code, { from: '🚫 Buff Block', type: 'roll', text: `🚫 ${actorName} gagal memberi Shield ke ${entry.name} karena segel Buff Block!` });
          io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'debuff', label: 'Buff Block', badge: '🚫 BLOCKED!' });
          lastRes = { ok: true, blocked: true, shield: entry.shield || 0 };
          continue;
        }
        const r = rollFormula(formula || '2d6+4', advMode);
        const wisBonus = actorPl ? Math.max(0, computeAbilityScaling(actorPl.sheet).heal) : 0;
        const pTerrSh = actorPl ? passiveVal(actorPl, 'territory_creation') : 0;
        const shVal = Math.max(1, Math.round((r.total + wisBonus) * (1 + pTerrSh / 100)));
        entry.shield = Math.max(0, parseFloat(entry.shield) || 0) + shVal;
        let effTxt = '';
        if (effectType && EFFECT_META[effectType]) {
          const att = attachEffect(entry, { name: label || EFFECT_META[effectType].label, effectType, formula: effectFormula || '2', rounds: effectRounds || 2 });
          if (att) effTxt = ` [+${att.icon} ${att.name} ${att.rounds}r]`;
        }
        pushLog(s, code, { from: actorName, type: 'heal', text: `🔵 ${actorName} memberi ${label || 'Barrier'} ke ${entry.name}: +${shVal} Shield (Total Shield: ${entry.shield})${effTxt}` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: shVal, crit: false, hit: true, fxType: 'shield', label: label || 'Barrier', badge: `🔵 +${shVal} SHIELD` });
        lastRes = { ok: true, shield: entry.shield, added: shVal };
        continue;
      }

      // 2) Aksi CLEANSE / ESUNA (hapus semua debuff kawan)
      if (actionType === 'cleanse') {
        const removed = (entry.effects || []).filter(ef => ef.kind === 'debuff').map(ef => ef.name);
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
        entry.conditions = [];
        let healTxt = '';
        if (formula && /[1-9]/.test(formula)) {
          const hv = Math.max(1, rollFormula(formula).total);
          const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
          entry.hp_current = Math.min(mx, (parseFloat(entry.hp_current) || 0) + hv);
          syncEntryPl(entry);
          healTxt = ` & +${hv} HP (${entry.hp_current}/${mx})`;
        }
        pushLog(s, code, { from: actorName, type: 'heal', text: `🌿 ${actorName} memakai ${label || 'Cleanse'} pada ${entry.name}: ${removed.length ? `hapus [${removed.join(', ')}]` : 'bersih dari debuff'}${healTxt}!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 1, crit: false, hit: true, fxType: 'heal', label: label || 'Cleanse', badge: '🌿 CLEANSE!' });
        lastRes = { ok: true, removed };
        continue;
      }

      // 3) Aksi DISPEL / SHIELD BREAK (hapus buff + hancurkan Shield musuh, opsional bonus damage!)
      if (actionType === 'dispel') {
        const brokenShield = parseFloat(entry.shield) || 0;
        entry.shield = 0;
        const stripped = (entry.effects || []).filter(ef => ef.kind === 'buff').map(ef => ef.name);
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'buff');
        let dmgTxt = '';
        if (formula && /[1-9]/.test(formula)) {
          const dv = Math.max(1, rollFormula(formula).total);
          const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
          entry.hp_current = Math.max(0, (parseFloat(entry.hp_current) || 0) - dv);
          syncEntryPl(entry);
          dmgTxt = ` & −${dv} HP (${entry.hp_current}/${mx})`;
        }
        pushLog(s, code, { from: actorName, type: 'damage', text: `💥 ${actorName} memakai ${label || 'Shield Break'} pada ${entry.name}: ${brokenShield ? `Shield ${brokenShield} HANCUR! ` : ''}${stripped.length ? `Buff [${stripped.join(', ')}] terhapus!` : 'Dispel!'}${dmgTxt}` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: -Math.max(1, brokenShield), crit: brokenShield > 0, hit: true, fxType: 'break', label: label || 'Shield Break', badge: brokenShield ? '💥 SHIELD BREAK!' : '💥 DISPEL!' });
        lastRes = { ok: true, brokenShield, stripped };
        continue;
      }

      // 4) Aksi murni Buff / Debuff -> langsung pasang efek berdurasi pada target!
      if (actionType === 'buff' || actionType === 'debuff') {
        const effKey = effectType || (actionType === 'buff' ? 'hot' : 'dot');
        const targetPlEff = (entry.refType === 'player' && s.players[entry.refId]) ? s.players[entry.refId] : null;
        // Independent Manifestation: 100% kebal Stun/Sleep/Confuse/Terror!
        if (targetPlEff && ['stun', 'sleep', 'confuse', 'terror'].includes(effKey) && passiveVal(targetPlEff, 'indep_manifest') > 0) {
          pushLog(s, code, { from: '🌌 Independent', type: 'roll', text: `🌌 ${entry.name} KEBAL MUTLAK terhadap ${EFFECT_META[effKey].label} berkat Independent Manifestation!` });
          io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'shield', label: 'Independent Manifestation', badge: '🌌 CC IMMUNE!' });
          lastRes = { ok: true, resisted: true, ccImmune: true };
          continue;
        }
        // Magic Resistance (35%) & Divine Core / Goddess Essence (50%) tolak Debuff!
        const resChance = targetPlEff ? (passiveVal(targetPlEff, 'goddess_essence') > 0 ? 0.5 : (passiveVal(targetPlEff, 'magic_resist') > 0 ? 0.35 : 0)) : 0;
        if (EFFECT_META[effKey]?.kind === 'debuff' && resChance > 0 && Math.random() < resChance) {
          pushLog(s, code, { from: '🔮 Resist', type: 'roll', text: `🔮 ${entry.name} MENOLAK debuff ${label || EFFECT_META[effKey].label} berkat Passive Magic/Divine Resistance!` });
          io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'shield', label: 'Resistance', badge: '🔮 RESIST!' });
          lastRes = { ok: true, resisted: true };
          continue;
        }
        const extraDebuffRounds = (EFFECT_META[effKey]?.kind === 'debuff' && actorPl && passiveVal(actorPl, 'item_construction') > 0) ? 1 : 0;
        const attached = attachEffect(entry, {
          name: label || EFFECT_META[effKey]?.label || actionType,
          effectType: effKey,
          formula: effectFormula || formula || (effKey === 'hot' || effKey === 'dot' ? '1d6+2' : (effKey === 'reflect' ? '40' : (effKey === 'blood_link' || effKey === 'terror' ? '50' : (effKey === 'bounty' ? '60' : (effKey === 'dmg_cut' ? '10' : (effKey === 'crit_up' ? '40' : (effKey.startsWith('atk') || effKey === 'vulnerable' ? '30' : '3'))))))),
          rounds: (effectRounds || 3) + extraDebuffRounds,
          sourceId: actorEntry?.id || ''
        });
        const msg = attached
          ? `${actorName} memasang ${attached.icon} ${attached.name} (${EFFECT_META[effKey]?.label} ${attached.formula}, ${attached.rounds} ronde) pada ${entry.name}!`
          : (EFFECT_META[effKey]?.kind === 'buff' && (entry.effects || []).some(e => e.effectType === 'buff_block')
            ? `🚫 ${entry.name} terkena Buff Block — ${label || actionType} GAGAL terpasang!`
            : `${actorName} memakai ${label || actionType} pada ${entry.name}.`);
        pushLog(s, code, { from: actorName, type: actionType === 'buff' ? 'heal' : 'roll', text: msg });
        io.to('room-' + code).emit('combat:fx', {
          actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name,
          amount: actionType === 'buff' ? 1 : -1, crit: false, hit: !!attached,
          fxType: actionType === 'buff' ? (effKey === 'reflect' || effKey === 'invuln' || effKey === 'solemn_def' ? 'shield' : 'buff') : 'debuff',
          label: label || EFFECT_META[effKey]?.label || actionType,
          badge: attached ? `${attached.icon} ${attached.name.toUpperCase()}!` : '🚫 BLOCKED!'
        });
        lastRes = { ok: true, attached, blocked: !attached };
        continue;
      }

      // 5) Serangan (damage / ultimate / lifesteal / blood_sacrifice / gamble / execution / copy_shield_dmg / pierce_strike) & Pemulihan (heal / mana_regen / sp_regen)
      const isAttack = ['damage', 'ultimate', 'lifesteal', 'blood_sacrifice', 'gamble', 'execution', 'copy_shield_dmg', 'pierce_strike'].includes(actionType);
      const hasPierce = isAttack && (actionType === 'pierce_strike' || !!(actorEntry && (actorEntry.effects || []).some(ef => ef.effectType === 'pierce')));
      const roll = actionType === 'copy_shield_dmg'
        ? { total: Math.max(4, Math.round((parseFloat(actorEntry?.shield) || 0) + (parseFloat(actorEntry?.ac) || 10) + rollFormula(formula || '1d6').total)) }
        : rollFormula(formula || '1d8', advMode);
      let elem = element || (actorEntry && actorEntry.element) || (actorPl && actorPl.sheet.element) || '';

      // 1) SOLEMN DEFENSE (Anti-Purge!): menahan serangan BAHKAN yang memiliki Pierce Invuln!
      if (isAttack && (entry.effects || []).some(ef => ef.effectType === 'solemn_def')) {
        const si = entry.effects.findIndex(ef => ef.effectType === 'solemn_def');
        entry.effects.splice(si, 1);
        pushLog(s, code, { from: '💠 Solemn Def', type: 'roll', text: `💠 Pertahanan Mutlak (Solemn Defense) ${entry.name} MENAHAN serangan ${actorName} sepenuhnya (0 DMG, kebal Pierce)!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'shield', label: 'Solemn Defense', badge: '💠 SOLEMN BLOCK!' });
        lastRes = { ok: true, finalVal: 0, hit: false, solemnBlocked: true };
        continue;
      }

      // 2) PHASE SHIFT & INVINCIBLE: kebal 0 DMG kecuali serangan memiliki Pierce Invuln!
      if (isAttack && !hasPierce && (entry.effects || []).some(ef => ef.effectType === 'phase' || ef.effectType === 'invuln')) {
        const isPh = (entry.effects || []).some(ef => ef.effectType === 'phase');
        pushLog(s, code, { from: isPh ? '🌌 Phase' : '🛡 Invincible', type: 'roll', text: `${isPh ? '🌌' : '🛡'} ${actorName} menyerang ${entry.name}, namun ${entry.name} kebal (${isPh ? 'Phase Shift' : 'Invincible'} — 0 DMG)!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: isPh ? 'dark' : 'shield', label: isPh ? 'Phase Shift' : 'Invincible', badge: isPh ? '🌌 PHASE IMMUNE!' : '🛡 INVINCIBLE!' });
        lastRes = { ok: true, finalVal: 0, hit: false, invulnBlocked: true };
        continue;
      }

      // 3) PHANTOM DECOY (EVADE): hindari serangan 0 DMG & klon meledak balik, kecuali serangan punya Pierce!
      if (isAttack && !hasPierce && (entry.effects || []).some(ef => ef.effectType === 'evade')) {
        const decIdx = entry.effects.findIndex(ef => ef.effectType === 'evade');
        const dec = entry.effects[decIdx];
        entry.effects.splice(decIdx, 1);
        let boomTxt = '';
        if (actorEntry && actorEntry.id !== entry.id && dec.formula && /[1-9]/.test(dec.formula)) {
          const bd = Math.max(2, rollFormula(dec.formula).total);
          const amx = Math.max(1, parseFloat(actorEntry.hp_max) || 1);
          actorEntry.hp_current = Math.max(0, (parseFloat(actorEntry.hp_current) || 0) - bd);
          syncEntryPl(actorEntry);
          boomTxt = ` Klon ilusi meledak −${bd} DMG balik ke ${actorEntry.name} (${actorEntry.hp_current}/${amx} HP)!`;
        }
        pushLog(s, code, { from: '👻 Decoy', type: 'roll', text: `👻 ${actorName} memukul klon bayangan ${entry.name} (0 DMG — EVADE)!${boomTxt}` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'dark', label: 'Phantom Decoy', badge: '👻 EVADE!' });
        lastRes = { ok: true, finalVal: 0, hit: false, evaded: true };
        continue;
      }

      // BLOOD PACT / HP SACRIFICE: kurbankan 25% HP sendiri untuk damage ×1.8 & +6 SP!
      let bloodTag = '';
      if (actionType === 'blood_sacrifice' && actorEntry) {
        const aCur = parseFloat(actorEntry.hp_current) || 1;
        const sac = Math.max(1, Math.min(aCur - 1, Math.round(aCur * 0.25)));
        actorEntry.hp_current = Math.max(1, aCur - sac);
        const smx = parseFloat(actorEntry.sp_max) || 15;
        actorEntry.sp_current = Math.min(smx, (parseFloat(actorEntry.sp_current) || 0) + 6);
        syncEntryPl(actorEntry);
        bloodTag = ` [🩸 Korban −${sac} HP, ×1.8 DMG, +6 SP]`;
      }

      // GAMBLER: JACKPOT ROULETTE (1d6 Fate Die!)
      let gambleMult = 1;
      if (actionType === 'gamble') {
        const d6 = Math.floor(Math.random() * 6) + 1;
        if (d6 === 1) { gambleMult = 0.5; bloodTag += ` [🎲 Dadu 1 — Apes ×0.5]`; }
        else if (d6 <= 3) { gambleMult = 1.0; bloodTag += ` [🎲 Dadu ${d6} — Biasa]`; }
        else if (d6 <= 5) {
          gambleMult = 1.8;
          if (actorEntry) {
            actorEntry.mp_current = Math.min(parseFloat(actorEntry.mp_max) || 20, (parseFloat(actorEntry.mp_current) || 0) + 5);
            syncEntryPl(actorEntry);
          }
          bloodTag += ` [🎲 Dadu ${d6} — BIG WIN ×1.8 & +5 MP!]`;
        } else {
          gambleMult = 2.8;
          if (actorEntry) actorEntry.cooldowns = {};
          if (actorPl) unlockTitle(s, code, actorPl, 'jackpot_master');
          bloodTag += ` [🎰 Dadu 6 — JACKPOT ×2.8 & RESET SEMUA CD!]`;
        }
      }

      // LOADED DICE BUFF: Auto-Crit & ×1.35 Max-Roll boost (dikonsumsi sekali pakai!)
      let loadedUsed = false;
      if (actorEntry && (actorEntry.effects || []).some(ef => ef.effectType === 'loaded')) {
        const li = actorEntry.effects.findIndex(ef => ef.effectType === 'loaded');
        actorEntry.effects.splice(li, 1);
        loadedUsed = true;
        bloodTag += ' [🎲 LOADED DICE AUTO-CRIT!]';
      }

      let statBonus = 0, statTag = '';
      const actorEff = actorPl ? effectiveSheetStats(actorPl.sheet, s) : null;
      const gearAtk = actorEff ? (actorEff.atk || 0) : 0;
      const wpAtk = parseInt(atkBonus, 10) || 0;
      if (actorPl) {
        const sc = computeAbilityScaling(actorPl.sheet);
        if (isAttack) {
          const isMagic = !!elem || actionType === 'ultimate';
          statBonus = (isMagic ? sc.atk_magic : sc.atk_phys) + gearAtk + wpAtk;
          if (statBonus) statTag = ` [${isMagic ? 'INT' : 'STR'}${gearAtk || wpAtk ? '+Gear/Wp' : ''} ${statBonus > 0 ? '+' : ''}${statBonus}]`;
        } else if (actionType === 'heal' || actionType === 'mana_regen') {
          const hb = Math.max(0, sc.heal) + (actorEff?.heal_bonus || 0);
          if (hb > 0) { statBonus = hb; statTag = ` [WIS+Bakat +${hb}]`; }
        } else if (actionType === 'sp_regen') {
          if (sc.sp_regen > 0) { statBonus = sc.sp_regen; statTag = ` [CHA +${sc.sp_regen}]`; }
        }
      }

      const hasHaste = !!(actorEntry && (actorEntry.effects || []).some(e => e.effectType === 'haste'));
      const hasSlow = !!(actorEntry && (actorEntry.effects || []).some(e => e.effectType === 'slow'));
      const atkPctNet = (actorEntry ? (effectStatSum(actorEntry, 'atk_up') - effectStatSum(actorEntry, 'atk_down')) : 0) - (hasSlow ? 25 : 0);
      const defEffNet = effectStatSum(entry, 'def_up') - effectStatSum(entry, 'def_down');
      const vulnPct = isAttack ? effectStatSum(entry, 'vulnerable') : 0;
      let defRed = 0;
      const pVoidBound = actorPl ? passiveVal(actorPl, 'void_boundary') : 0;
      if (isAttack && !hasPierce && pVoidBound <= 0) {
        const baseDef = (entry.refType === 'player' && s.players[entry.refId]) ? (effectiveSheetStats(s.players[entry.refId].sheet, s).def || 0) : 0;
        const shpDef = (entry.refType === 'player' && s.players[entry.refId] && (s.battle.round || 1) <= 2 && passiveVal(s.players[entry.refId], 'shapeshift') > 0) ? 4 : 0;
        const innPen = (entry.refType === 'player' && s.players[entry.refId] && passiveVal(s.players[entry.refId], 'innocent_monster') > 0) ? -1 : 0;
        defRed = Math.max(0, Math.round(baseDef + defEffNet + shpDef + innPen));
      }

      // PASSIVE PENYERANG & TARGET
      const targetPl = (entry.refType === 'player' && s.players[entry.refId]) ? s.players[entry.refId] : null;
      // CLAIRVOYANCE / MIND'S EYE DODGE (on Target): % peluang otomatis menghindari serangan biasa!
      if (isAttack && !hasPierce && targetPl && !limitBreak && passiveVal(targetPl, 'clairvoyance') > 0 && Math.random() * 100 < Math.min(50, passiveVal(targetPl, 'clairvoyance'))) {
        pushLog(s, code, { from: '🦅 Clairvoyance', type: 'roll', text: `🦅 ${entry.name} membaca gerakan ${actorName} & MENGHINDAR (0 DMG — Mind's Eye)!` });
        io.to('room-' + code).emit('combat:fx', { actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name, amount: 0, crit: false, hit: false, fxType: 'wind', label: 'Clairvoyance Dodge', badge: '🦅 DODGE!' });
        lastRes = { ok: true, finalVal: 0, hit: false, dodged: true };
        continue;
      }

      const clkPh = s.worldClock?.phase || 'siang';
      const isDay = clkPh === 'pagi' || clkPh === 'siang';
      const isNight = clkPh === 'senja' || clkPh === 'malam';
      const hasCritUp = !!(actorEntry && (actorEntry.effects || []).some(e => e.effectType === 'crit_up'));
      const pRiding = actorPl ? passiveVal(actorPl, 'riding') : 0;
      const pPresence = actorPl ? passiveVal(actorPl, 'presence_conceal') : 0;
      const pIndepMan = actorPl ? passiveVal(actorPl, 'indep_manifest') : 0;
      const pInno = actorPl ? passiveVal(actorPl, 'innocent_monster') : 0;
      const pLunar = (actorPl && isNight) ? passiveVal(actorPl, 'lunar_blessing') : 0;
      const pSun = (actorPl && isDay) ? passiveVal(actorPl, 'sun_blessing') : 0;
      const pCritBonus = (actorPl ? passiveVal(actorPl, 'crit_rate') : 0) + (actorEff?.crit_bonus || 0) + (hasHaste ? 20 : 0) + (hasCritUp ? 40 : 0) + pRiding + pPresence + (pIndepMan > 0 ? 10 : 0) + pInno + pLunar;
      const pIndepAct = (actorPl ? passiveVal(actorPl, 'independent_action') : 0) + pIndepMan + (actorPl ? passiveVal(actorPl, 'outside_domain') : 0) + (actorPl ? passiveVal(actorPl, 'beast_authority') : 0) + (pLunar > 0 ? 25 : 0);
      const pMadness = actorPl ? passiveVal(actorPl, 'madness') : 0;
      const pDivinity = (actorPl ? Math.round(passiveVal(actorPl, 'divinity') + passiveVal(actorPl, 'goddess_essence')) : 0);
      const pElemAmp = (actorPl && elem) ? passiveVal(actorPl, 'elem_amp', elem) : 0;
      const pTerritory = actorPl ? passiveVal(actorPl, 'territory_creation') : 0;
      const pDragAtk = (actorPl && elem && passiveVal(actorPl, 'dragon_core') > 0) ? 15 : 0;
      const pBeastBoss = (actorPl && passiveVal(actorPl, 'beast_authority') > 0 && ((s.bossBar && s.bossBar.entryId === entry.id) || (parseFloat(entry.hp_max) || 0) >= 80)) ? 15 : 0;
      const pClairAtk = actorPl ? passiveVal(actorPl, 'clairvoyance') : 0;
      const actorHpPct = actorEntry ? ((parseFloat(actorEntry.hp_current) || 0) / Math.max(1, parseFloat(actorEntry.hp_max) || 1)) : 1;
      const pBerserk = (actorPl && actorHpPct < 0.4) ? passiveVal(actorPl, 'berserk') : 0;
      const targetHpPct = (parseFloat(entry.hp_current) || 0) / Math.max(1, parseFloat(entry.hp_max) || 1);
      const pExec = (actorPl && targetHpPct < 0.4) ? passiveVal(actorPl, 'executioner') : 0;
      const passiveTags = [];
      if (hasPierce) passiveTags.push('👁PIERCE');
      if (pVoidBound > 0) passiveTags.push('🗡DEF-IGNORE');

      let hit = true, crit = !!limitBreak || loadedUsed, hitTag = '', reactTag = '', wheelTag = '';
      let mult = loadedUsed ? 1.35 : 1;
      if (!isAttack && actionType === 'heal' && pTerritory > 0) {
        mult *= (1 + pTerritory / 100);
        passiveTags.push(`🏛️Territory +${pTerritory}%`);
      }
      if (isAttack) {
        if (actionType === 'blood_sacrifice') mult *= 1.8;
        if (actionType === 'gamble') mult *= gambleMult;
        if (actionType === 'execution' && targetHpPct < 0.35) { mult *= 2.5; bloodTag += ' [☠️ EKSEKUSI ×2.5!]'; }
        // SLEEP WAKE-UP BONUS: serangan pertama ke target yang tidur otomatis ×2 DMG & membangunkannya!
        if ((entry.effects || []).some(ef => ef.effectType === 'sleep')) {
          mult *= 2.0;
          entry.effects = entry.effects.filter(ef => ef.effectType !== 'sleep');
          bloodTag += ' [💤 WAKE-UP ×2 DMG!]';
        }
        if (atkPctNet) mult *= Math.max(0.4, 1 + atkPctNet / 100);
        if (vulnPct > 0) mult *= (1 + vulnPct / 100);
        if (pMadness > 0) { mult *= (1 + pMadness / 100); passiveTags.push(`🔥Madness +${pMadness}%`); }
        if (pSun > 0) { mult *= (1 + pSun / 100); passiveTags.push(`☀️Sun +${pSun}%`); }
        if (pTerritory > 0 && (elem || actionType === 'ultimate')) { mult *= (1 + pTerritory / 100); passiveTags.push(`🏛️Territory +${pTerritory}%`); }
        if (pDragAtk > 0) { mult *= 1.15; passiveTags.push('🐉Dragon +15%'); }
        if (pBeastBoss > 0) { mult *= 1.15; passiveTags.push('👹Beast +15%'); }
        if (actorEff && actorEff.dmg_pct > 0) { mult *= (1 + actorEff.dmg_pct / 100); }
        if (pElemAmp > 0) { mult *= (1 + pElemAmp / 100); passiveTags.push(`Amp +${pElemAmp}%`); }
        if (pBerserk > 0) { mult *= (1 + pBerserk / 100); passiveTags.push(`🔥Berserk +${pBerserk}%`); }
        if (pExec > 0) { mult *= (1 + pExec / 100); passiveTags.push(`💀Exec +${pExec}%`); }
        // PASSIVE TARGET: Iron Bastion, Magic Resistance, Divine Core (-15%), Shapeshift (R1-2 -15%), Madness (+10% risiko)
        if (targetPl) {
          const pBastion = Math.min(50, passiveVal(targetPl, 'iron_bastion'));
          if (pBastion > 0) { mult *= (1 - pBastion / 100); passiveTags.push(`⚖️Bastion -${pBastion}%`); }
          if (passiveVal(targetPl, 'goddess_essence') > 0) { mult *= 0.85; passiveTags.push('👑Divine -15%'); }
          if ((s.battle.round || 1) <= 2 && passiveVal(targetPl, 'shapeshift') > 0) { mult *= 0.85; passiveTags.push('🦊Shapeshift -15%'); }
          const pMagRes = (elem || actionType === 'ultimate') ? Math.min(50, passiveVal(targetPl, 'magic_resist')) : 0;
          if (pMagRes > 0) { mult *= (1 - pMagRes / 100); passiveTags.push(`🔮MagRes -${pMagRes}%`); }
          if (passiveVal(targetPl, 'madness') > 0) { mult *= 1.1; }
        }
        const critDmgMult = 1.5 + (pIndepAct / 100) + (hasCritUp ? 0.5 : 0);
        if (s.battle.mode === 'rpg') {
          const miss = !limitBreak && !loadedUsed && !hasPierce && pClairAtk <= 0 && !isCounter && Math.random() < 0.05;
          hit = !miss;
          const critChance = Math.min(0.9, 0.12 + pCritBonus / 100);
          if (!limitBreak && hit && Math.random() < critChance) crit = true;
          const side = actorEntry && actorEntry.type === 'enemy' ? 'enemy' : 'party';
          if (s.battle.combo.side !== side) { s.battle.combo = { n: 0, side }; }
          if (hit) s.battle.combo.n++; else s.battle.combo.n = 0;
          const comboMult = 1 + Math.min(50, Math.max(0, s.battle.combo.n - 1) * 5) / 100;

          if (hit && elem && entry.element && ELEM_META[elem]) {
            if (ELEM_META[elem].beats === entry.element) { mult *= 1.3; wheelTag = ` [${ELEM_META[elem].icon}>${ELEM_META[entry.element].icon} ×1.3]`; }
            else if (ELEM_META[entry.element] && ELEM_META[entry.element].beats === elem) { mult *= 0.75; wheelTag = ` [tahan ×0.75]`; }
          }
          if (hit && elem && ELEM_META[elem]) {
            if (entry.aura && entry.aura !== elem) {
              const R = reactionFor(entry.aura, elem);
              if (R) {
                mult *= R.mult;
                reactTag = ` [⚗ ${R.icon} ${R.name} ×${R.mult}]`;
                if (R.cond === 'Frozen' || R.cond === 'Stunned' || R.cond === 'Paralyzed') attachEffect(entry, { name: R.cond, effectType: 'stun', formula: '1', rounds: 1 });
                else if (R.cond === 'Burn') attachEffect(entry, { name: 'Terbakar', effectType: 'dot', formula: '1d6', rounds: 2 });
                else if (R.cond === 'DEF↓') attachEffect(entry, { name: 'Superconduct DEF↓', effectType: 'def_down', formula: '3', rounds: 2 });
                if (R.mpGain && actorEntry) {
                  actorEntry.mp_current = Math.min(parseFloat(actorEntry.mp_max) || 20, (parseFloat(actorEntry.mp_current) || 0) + R.mpGain);
                  syncEntryPl(actorEntry);
                }
                entry.aura = '';
              }
            } else {
              entry.aura = elem;
            }
          }
          mult *= (crit ? critDmgMult : 1) * comboMult;
          hitTag = !hit ? ' — ❌ MELESET!' : (crit ? ' — 💢 CRITICAL!' : ' — 🎯 Kena');
        } else {
          const toHit = rollFormula('1d20', advMode);
          const effAc = Math.max(1, (parseFloat(entry.ac) || 10) + Math.round(defEffNet));
          const critMin = pCritBonus >= 10 ? 19 : 20;
          crit = loadedUsed || toHit.rawDie >= critMin;
          hit = hasPierce || loadedUsed || (!toHit.nat1 && (crit || (toHit.total + wpAtk) >= effAc));
          if (crit) mult *= (2 + pIndepAct / 100 + (hasCritUp ? 0.5 : 0));
          hitTag = !hit ? ` — ❌ MELESET (d20=${toHit.rawDie}${wpAtk ? `+${wpAtk}` : ''} vs AC ${effAc})` : (crit ? ` — 💢 CRITICAL (${toHit.rawDie})!` : ` — 🎯 Kena (d20=${toHit.rawDie}${wpAtk ? `+${wpAtk}` : ''} vs AC ${effAc})`);
        }
      }

      const dmgCutFlat = isAttack ? Math.round(effectStatSum(entry, 'dmg_cut')) : 0;
      const baseVal = Math.max(0, roll.total + statBonus - defRed);
      let rawFinal = isAttack ? (hit ? Math.max(0, Math.round(baseVal * mult) + pDivinity - dmgCutFlat) : 0) : Math.max(1, Math.round(baseVal * mult));
      // BOUNDARY OF EMPTINESS: 15% peluang Rupture (+25% current HP DMG pada non-Boss)!
      if (isAttack && hit && pVoidBound > 0 && !(s.bossBar && s.bossBar.entryId === entry.id) && Math.random() * 100 < Math.min(50, pVoidBound)) {
        const rup = Math.max(4, Math.min(35, Math.round((parseFloat(entry.hp_current) || 0) * 0.25)));
        rawFinal += rup;
        passiveTags.push(`🗡RUPTURE +${rup}`);
      }
      const finalVal = isAttack ? (hit ? (dmgCutFlat > 0 ? Math.max(0, rawFinal) : Math.max(1, rawFinal)) : 0) : rawFinal;
      if (isAttack && hit && pDivinity > 0) passiveTags.push(`☀Divinity +${pDivinity}`);
      if (isAttack && hit && dmgCutFlat > 0) passiveTags.push(`🔰Cut -${dmgCutFlat}`);

      const curHp = parseFloat(entry.hp_current) || 0;
      const maxHp = Math.max(1, parseFloat(entry.hp_max) || 1);
      let afterTxt = '', shieldTag = '', drainTag = '', gutsTag = '';
      if (isAttack) {
        // Simpan snapshot HP sebelum kena damage (untuk skill Chronoshift Rewind!)
        if (hit && finalVal > 0) entry.prevHp = Math.max(parseFloat(entry.prevHp) || 0, curHp);
        const curSh = hasPierce ? 0 : Math.max(0, parseFloat(entry.shield) || 0);
        const absorbed = Math.min(curSh, finalVal);
        if (absorbed > 0) {
          entry.shield = curSh - absorbed;
          shieldTag = ` [🔵 Shield −${absorbed}${entry.shield > 0 ? `, sisa ${entry.shield}` : ' PECAH!'}]`;
        }
        const hpDmg = finalVal - absorbed;
        // PASSIVE TARGET: Oblivion Vengeance (+20% ATK 1 ronde saat menerima damage!)
        if (hpDmg > 0 && targetPl && passiveVal(targetPl, 'oblivion_gauge') > 0) {
          attachEffect(entry, { name: 'Vengeance Rage', effectType: 'atk_up', formula: '20', rounds: 1 });
          passiveTags.push('🌑Vengeance ATK+20%');
        }
        let nextHp = Math.max(0, curHp - hpDmg);

        // PASSIVE TARGET: Guts / Endure (tahan 1 HP sekali per battle!)
        if (nextHp <= 0 && curHp > 0 && targetPl && !entry.gutsUsed && passiveVal(targetPl, 'guts') > 0) {
          nextHp = 1;
          entry.gutsUsed = true;
          gutsTag = ' [🛡 GUTS! BERTAHAN 1 HP!]';
          unlockTitle(s, code, targetPl, 'unbreakable');
          io.to('room-' + code).emit('combat:fx', { actorName: entry.name, targetId: entry.id, targetName: entry.name, amount: 1, crit: true, hit: true, fxType: 'light', label: 'Guts / Endure', badge: '🛡 GUTS 1 HP!' });
        }

        // PASSIVE TARGET: Astral Soul Barrier (1× per battle saat HP <50%: auto Cleanse & Invincible 1 ronde!)
        if (nextHp > 0 && curHp >= maxHp * 0.5 && nextHp < maxHp * 0.5 && targetPl && !entry.soulBarrierUsed && passiveVal(targetPl, 'soul_barrier') > 0) {
          entry.soulBarrierUsed = true;
          entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
          attachEffect(entry, { name: 'Astral Soul Barrier', effectType: 'invuln', formula: '1', rounds: 1 });
          gutsTag += ' [💠 SOUL BARRIER: CLEANSE + INVINCIBLE!]';
          io.to('room-' + code).emit('combat:fx', { actorName: entry.name, targetId: entry.id, targetName: entry.name, amount: 1, crit: true, hit: true, fxType: 'shield', label: 'Astral Soul Barrier', badge: '💠 INVINCIBLE!' });
        }

        // PASSIVE TARGET: Counter Hero (penyerang otomatis kena ATK↓ −val% 1 ronde!)
        if (hpDmg > 0 && targetPl && actorEntry && actorEntry.id !== entry.id && passiveVal(targetPl, 'counter_hero') > 0) {
          const chVal = Math.max(10, Math.min(40, Math.round(passiveVal(targetPl, 'counter_hero'))));
          attachEffect(actorEntry, { name: 'Counter Hero ATK↓', effectType: 'atk_down', formula: String(chVal), rounds: 1 });
          passiveTags.push(`⛓CounterHero -${chVal}%ATK`);
        }

        // PASSIVE PENYERANG ON-HIT: Cursed Bloodline (auto Curse DoT), Fairy Eyes (strip Shield/Buff), Golden Rule (+Gold on Crit/Kill)!
        if (hit && actorPl && entry.id !== actorEntry?.id) {
          if (passiveVal(actorPl, 'cursed_blood') > 0 && nextHp > 0) {
            const cRounds = passiveVal(actorPl, 'item_construction') > 0 ? 3 : 2;
            attachEffect(entry, { name: 'Curse Blood', effectType: 'dot', formula: '1d4', rounds: cRounds });
            passiveTags.push('🩸Curse DoT');
          }
          const pFairy = passiveVal(actorPl, 'fairy_eyes');
          if (pFairy > 0 && Math.random() * 100 < Math.min(80, pFairy)) {
            if ((entry.shield || 0) > 0) {
              entry.shield = Math.max(0, entry.shield - 10);
              passiveTags.push('🧚Fairy -10 Shield');
            } else {
              const bIdx = (entry.effects || []).findIndex(ef => ef.kind === 'buff');
              if (bIdx >= 0) {
                const rm = entry.effects.splice(bIdx, 1)[0];
                passiveTags.push(`🧚Lucuti ${rm.name}`);
              }
            }
          }
          const pGoldR = Math.round(passiveVal(actorPl, 'golden_rule'));
          if (pGoldR > 0 && (crit || (curHp > 0 && nextHp <= 0))) {
            actorPl.sheet.gold = Math.round(((parseFloat(actorPl.sheet.gold) || 0) + pGoldR) * 100) / 100;
            if (actorPl.sheet.gold >= 500) unlockTitle(s, code, actorPl, 'guild_tycoon');
            if (actorPl.socketId) io.to(actorPl.socketId).emit('player:updated', actorPl);
            passiveTags.push(`💰+${pGoldR} Gold`);
          }
        }

        entry.hp_current = nextHp;
        afterTxt = `${nextHp}/${maxHp} HP`;
        syncEntryPl(entry);
        awardBountyIfDead(entry);
        if (curHp > 0 && nextHp <= 0 && actorPl && s.bossBar && s.bossBar.entryId === entry.id) {
          unlockTitle(s, code, actorPl, 'boss_slayer');
        }
        // SOUL REAPER EXECUTION BONUS ON KILL (+30% MP, +30% SP & −1 semua CD!)
        if (actionType === 'execution' && curHp > 0 && nextHp <= 0 && actorEntry) {
          const amxMp = parseFloat(actorEntry.mp_max) || 20, amxSp = parseFloat(actorEntry.sp_max) || 15;
          actorEntry.mp_current = Math.min(amxMp, (parseFloat(actorEntry.mp_current) || 0) + Math.max(3, Math.round(amxMp * 0.3)));
          actorEntry.sp_current = Math.min(amxSp, (parseFloat(actorEntry.sp_current) || 0) + Math.max(3, Math.round(amxSp * 0.3)));
          if (actorEntry.cooldowns) Object.keys(actorEntry.cooldowns).forEach(k => { if (actorEntry.cooldowns[k] <= 1) delete actorEntry.cooldowns[k]; else actorEntry.cooldowns[k]--; });
          syncEntryPl(actorEntry);
          passiveTags.push('☠️Reaper Harvest (+30% MP/SP & −1 CD)');
        }
        // BLOOD LINK: jika target (caster) terluka, 50% HP damage ikut melukai semua musuh yang terikat Blood Link!
        if (hpDmg > 0) {
          Object.values(s.battle.entries || {}).forEach(other => {
            if (!other || other.id === entry.id || (parseFloat(other.hp_current) || 0) <= 0) return;
            const bl = (other.effects || []).find(ef => ef.effectType === 'blood_link' && ef.sourceId === entry.id);
            if (!bl) return;
            const lPct = Math.max(10, Math.min(100, parseFloat(bl.formula) || 50));
            const lDmg = Math.max(1, Math.round(hpDmg * lPct / 100));
            const omx = Math.max(1, parseFloat(other.hp_max) || 1);
            other.hp_current = Math.max(0, (parseFloat(other.hp_current) || 0) - lDmg);
            syncEntryPl(other);
            awardBountyIfDead(other);
            pushLog(s, code, { from: '🩸 Blood Link', type: 'damage', text: `🩸 Ikatan Darah menyalurkan −${lDmg} DMG (${lPct}%) dari ${entry.name} ke ${other.name} → ${other.hp_current}/${omx} HP!` });
            io.to('room-' + code).emit('combat:fx', { actorId: entry.id, actorName: entry.name, targetId: other.id, targetName: other.name, amount: -lDmg, crit: false, hit: true, fxType: 'dark', label: 'Blood Link', badge: '🩸 LINK DMG!' });
          });
        }
        if (entry.isSummon && nextHp <= 0) {
          despawnSummon(s, code, entry.id, 'tumbang di medan tempur dan menghilang');
        }

        // Lifesteal (Active 50% + Passive Sanguine Thirst % + Rune Onyx)
        const pVamp = (actorPl ? passiveVal(actorPl, 'vampire_passive') : 0) + (actorEff?.lifesteal_pct || 0);
        const drainPct = (actionType === 'lifesteal' ? 50 : 0) + pVamp;
        if (drainPct > 0 && hit && finalVal > 0 && actorEntry) {
          const drain = Math.max(1, Math.round(finalVal * Math.min(80, drainPct) / 100));
          const amx = Math.max(1, parseFloat(actorEntry.hp_max) || 1);
          actorEntry.hp_current = Math.min(amx, (parseFloat(actorEntry.hp_current) || 0) + drain);
          syncEntryPl(actorEntry);
          drainTag = ` [🩸 Lifesteal +${drain} HP → ${actorEntry.hp_current}/${amx}]`;
          mk(actorName).heal += drain;
        }

        // PASSIVE / RUNE / TALENT PENYERANG: Arcane Siphon (+MP on hit)
        const pMpSiphon = ((actorPl && hit) ? Math.round(passiveVal(actorPl, 'mp_siphon') + (actorEff?.mp_on_hit || 0)) : 0);
        if (pMpSiphon > 0 && actorEntry) {
          const mmx = parseFloat(actorEntry.mp_max) || 20;
          actorEntry.mp_current = Math.min(mmx, (parseFloat(actorEntry.mp_current) || 0) + pMpSiphon);
          syncEntryPl(actorEntry);
          passiveTags.push(`💧+${pMpSiphon} MP`);
        }

        // PASSIVE PENYERANG: Executioner / Resurgence on Kill (+4 MP, +4 SP & −1 semua CD!)
        if (curHp > 0 && nextHp <= 0 && actorPl && actorEntry && passiveVal(actorPl, 'executioner') > 0) {
          const mmx = parseFloat(actorEntry.mp_max) || 20, smx = parseFloat(actorEntry.sp_max) || 15;
          actorEntry.mp_current = Math.min(mmx, (parseFloat(actorEntry.mp_current) || 0) + 4);
          actorEntry.sp_current = Math.min(smx, (parseFloat(actorEntry.sp_current) || 0) + 4);
          if (actorEntry.cooldowns) Object.keys(actorEntry.cooldowns).forEach(k => { if (actorEntry.cooldowns[k] <= 1) delete actorEntry.cooldowns[k]; else actorEntry.cooldowns[k]--; });
          syncEntryPl(actorEntry);
          passiveTags.push('⚡Resurgence (+4 MP/SP & −1 CD)');
        }
      } else if (actionType === 'heal') {
        const nextHp = Math.min(maxHp, curHp + finalVal);
        entry.hp_current = nextHp;
        if (nextHp > 0 && entry.deathSaves) entry.deathSaves = null;
        afterTxt = `${nextHp}/${maxHp} HP`;
        syncEntryPl(entry);
        if (actorPl && targetPl && actorPl.id !== targetPl.id) addBond(s, code, actorPl.id, targetPl.id, 1);
      } else if (actionType === 'mana_regen') {
        const curM = parseFloat(entry.mp_current) || 0, mxM = parseFloat(entry.mp_max) || 20;
        entry.mp_current = Math.min(mxM, curM + finalVal);
        afterTxt = `${entry.mp_current}/${mxM} MP`;
        syncEntryPl(entry);
      } else if (actionType === 'sp_regen') {
        const curS = parseFloat(entry.sp_current) || 0, mxS = parseFloat(entry.sp_max) || 15;
        entry.sp_current = Math.min(mxS, curS + finalVal);
        afterTxt = `${entry.sp_current}/${mxS} SP`;
        syncEntryPl(entry);
      }

      let effSuffix = '';
      if (effectType && EFFECT_META[effectType] && (!isAttack || hit)) {
        const att = attachEffect(entry, {
          name: label || EFFECT_META[effectType].label,
          effectType,
          formula: effectFormula || formula || '1d6',
          rounds: effectRounds || 3
        });
        if (att) effSuffix = ` [+${att.icon} ${att.name} ${att.rounds} ronde]`;
      }

      const aM = mk(actorName), tM = mk(entry.name);
      if (isAttack && hit) {
        aM.dmg += finalVal;
        tM.taken += finalVal;
        if (crit) aM.crits++;
        if (curHp > 0 && entry.hp_current <= 0 && entry.type === 'enemy') aM.kills++;
      } else if (actionType === 'heal') {
        aM.heal += finalVal;
      }

      const pTagTxt = passiveTags.length ? ` [★ ${passiveTags.join(', ')}]` : '';
      const logMsg = `${isCounter ? '⚡ COUNTER: ' : ''}${actorName} pakai ${label || actionType} ke ${entry.name}${hitTag}: ${finalVal}${statTag}${bloodTag}${atkPctNet ? ` [ATK ${atkPctNet > 0 ? '+' : ''}${atkPctNet}%]` : ''}${vulnPct ? ` [🎯 Vuln +${vulnPct}%]` : ''}${pTagTxt}${wheelTag}${reactTag}${defRed ? ` (DEF -${defRed})` : ''}${shieldTag}${gutsTag} → ${afterTxt}${drainTag}${effSuffix}`;
      pushLog(s, code, { from: actorName, type: isAttack ? 'damage' : (actionType === 'heal' ? 'heal' : 'roll'), text: logMsg });
      io.to('room-' + code).emit('combat:fx', {
        actorId: actorEntry?.id, actorName, targetId: entry.id, targetName: entry.name,
        amount: isAttack ? -finalVal : finalVal, crit, hit, reaction: reactTag.trim(),
        element: elem,
        label: label || actionType,
        fxType: isAttack ? (actionType === 'lifesteal' ? 'dark' : (elem || 'slash')) : (actionType === 'heal' ? 'heal' : 'buff'),
        isUltimate: actionType === 'ultimate' || !!limitBreak,
        isCounter: !!isCounter,
        badge: isCounter ? '⚡ COUNTER!' : (actionType === 'lifesteal' && hit ? '🩸 LIFESTEAL!' : (actionType === 'ultimate' || limitBreak ? '💥 ULTIMATE!' : (reactTag.trim() || '')))
      });

      // REFLECT (Buff Reflect + Passive Thorns!): pantulkan % damage ke penyerang!
      if (isAttack && hit && !isCounter && finalVal > 0 && actorEntry && actorEntry.id !== entry.id) {
        const pThorns = targetPl ? passiveVal(targetPl, 'thorns') : 0;
        const refPct = effectStatSum(entry, 'reflect') + pThorns;
        if (refPct > 0) {
          const bounce = Math.max(1, Math.round(finalVal * Math.min(80, refPct) / 100));
          const amx = Math.max(1, parseFloat(actorEntry.hp_max) || 1);
          actorEntry.hp_current = Math.max(0, (parseFloat(actorEntry.hp_current) || 0) - bounce);
          syncEntryPl(actorEntry);
          pushLog(s, code, { from: pThorns && !effectStatSum(entry, 'reflect') ? '🌵 Thorns' : '🪞 Reflect', type: 'damage', text: `${pThorns && !effectStatSum(entry, 'reflect') ? '🌵' : '🪞'} ${entry.name} memantulkan ${bounce} damage (${refPct}%) balik ke ${actorEntry.name} → ${actorEntry.hp_current}/${amx} HP!` });
          io.to('room-' + code).emit('combat:fx', { actorId: entry.id, actorName: entry.name, targetId: actorEntry.id, targetName: actorEntry.name, amount: -bounce, crit: false, hit: true, fxType: 'light', label: pThorns ? 'Thorns' : 'Mirror Reflect', badge: pThorns ? '🌵 THORNS!' : '🪞 REFLECT!' });
        }
        // COUNTER STANCE (ala FF Tactics / HSR Clara): otomatis balas serang bila masih hidup!
        const ctr = (entry.effects || []).find(ef => ef.effectType === 'counter');
        if (ctr && (parseFloat(entry.hp_current) || 0) > 0 && (parseFloat(actorEntry.hp_current) || 0) > 0) {
          counterQueue.push({ defender: entry, attacker: actorEntry, formula: ctr.formula || '1d8+2', name: ctr.name || 'Counter-Attack' });
        }
      }
      lastRes = { ok: true, finalVal, hit, crit };
    }

    // Jalankan antrean Counter-Attack setelah serangan selesai
    counterQueue.forEach(c => {
      if ((parseFloat(c.defender.hp_current) || 0) > 0 && (parseFloat(c.attacker.hp_current) || 0) > 0) {
        runCombatAction(s, code, {
          actorEntryId: c.defender.id,
          actorPlayerId: c.defender.refType === 'player' ? c.defender.refId : null,
          targetId: c.attacker.id,
          actionType: 'damage',
          formula: c.formula,
          label: c.name,
          isCounter: true
        });
      }
    });

    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    broadcastBattle(s, code);

    if (!isCounter && s.battle.autoNext && actorEntry && actorEntry.id === s.battle.activeId && actorEntry.type === 'pc') {
      setTimeout(() => { if (s.battle.activeId === actorEntry.id) advanceTurn(s, code); }, 950);
    }
    return Object.assign(lastRes, { targetsHit: targets.length });
  }

  function runEnemyAutoTurn(s, code, enemyId) {
    const enemy = s.battle.entries[enemyId];
    if (!enemy || enemy.id !== s.battle.activeId || (parseFloat(enemy.hp_current) || 0) <= 0) return;
    // CONFUSE / MARIONETTE CONTROL: paksa musuh menyerang sekutunya sendiri!
    const isConfused = (enemy.effects || []).some(ef => ef.effectType === 'confuse');
    let chosen = null;
    if (isConfused) {
      const enemyAllies = Object.values(s.battle.entries).filter(e => e.type === 'enemy' && e.id !== enemy.id && (parseFloat(e.hp_current) || 0) > 0);
      chosen = enemyAllies.length ? enemyAllies[Math.floor(Math.random() * enemyAllies.length)] : enemy;
      pushLog(s, code, { from: '🎭 Marionette', type: 'roll', text: `🎭 ${enemy.name} terkena Confuse/Marionette — berbalik menyerang ${chosen.id === enemy.id ? 'dirinya sendiri' : chosen.name}!` });
    } else {
      const targets = Object.values(s.battle.entries).filter(e => e.type !== 'enemy' && (parseFloat(e.hp_current) || 0) > 0);
      if (!targets.length) return;
      // TAUNT: jika ada PC yang memasang Taunt, musuh AI WAJIB menyerang dia!
      const taunter = targets.find(t => (t.effects || []).some(ef => ef.effectType === 'taunt'));
      chosen = taunter;
      if (!chosen) {
        targets.sort((a, b) => (parseFloat(a.hp_current) || 0) - (parseFloat(b.hp_current) || 0));
        chosen = targets[0];
      } else {
        pushLog(s, code, { from: '📣 Taunt', type: 'system', text: `${enemy.name} terpancing oleh Taunt dari ${chosen.name}!` });
      }
    }
    const npc = enemy.refId && s.npcs[enemy.refId];
    const sk = npc && npc.skills && npc.skills.length ? npc.skills[Math.floor(Math.random() * npc.skills.length)] : { nama: 'Serangan Musuh', action: 'damage', formula: '1d8+2', element: enemy.element || '' };
    runCombatAction(s, code, {
      actorEntryId: enemy.id,
      targetId: chosen.id,
      actionType: sk.action || 'damage',
      formula: sk.formula || '1d8+2',
      element: sk.element || enemy.element || '',
      label: sk.nama || 'Serangan'
    });
    setTimeout(() => { if (s.battle.activeId === enemy.id) advanceTurn(s, code); }, 950);
  }

  io.on('connection', (socket) => {
    const dmGuard = (code) => {
      const s = sessions[code];
      return (s && socket.data.role === 'dm') ? s : null;
    };

    // --- SESSION AUTH & SYNC ---
    socket.on('dm:create-session', ({ dmName }, cb) => {
      const code = genCode();
      const s = blankSession(code, str(dmName || 'Dungeon Master', 60));
      s.dmSocketId = socket.id;
      sessions[code] = s;
      socket.join('room-' + code);
      socket.join('dm-' + code);
      socket.data = { role: 'dm', code };
      scheduleSave(code);
      cb && cb({ ok: true, code, state: stateFor(s, 'dm') });
    });

    socket.on('dm:rejoin-session', ({ code, dmName }, cb) => {
      code = String(code || '').toUpperCase().trim();
      const s = sessions[code];
      if (!s) return cb && cb({ ok: false, error: 'Kode sesi tidak ditemukan.' });
      if (String(dmName || '').trim().toLowerCase() !== String(s.dmName || '').trim().toLowerCase()) {
        return cb && cb({ ok: false, error: 'Nama DM tidak cocok dengan sesi ini.' });
      }
      s.dmSocketId = socket.id;
      socket.join('room-' + code);
      socket.join('dm-' + code);
      socket.data = { role: 'dm', code };
      cb && cb({ ok: true, code, state: stateFor(s, 'dm') });
    });

    socket.on('player:join-session', ({ code, name, playerId }, cb) => {
      code = String(code || '').toUpperCase().trim();
      const s = sessions[code];
      if (!s) return cb && cb({ ok: false, error: 'Kode sesi tidak ditemukan.' });
      let pl = playerId && s.players[playerId] ? s.players[playerId] : null;
      if (!pl) {
        const byName = Object.values(s.players).find(p => String(p.name || '').toLowerCase() === String(name || '').trim().toLowerCase());
        if (byName) pl = byName;
      }
      if (!pl) {
        const id = genId('p');
        pl = { id, name: str(name || 'Player', 50), socketId: socket.id, sheet: blankSheet(str(name || 'Player', 50)), unlockedClasses: [], appliedClassBonuses: [], classHistory: [], levelup: null };
        s.players[id] = pl;
      } else {
        pl.socketId = socket.id;
        if (name) pl.name = str(name, 50);
      }
      socket.join('room-' + code);
      socket.data = { role: 'player', code, playerId: pl.id };
      scheduleSave(code);
      cb && cb({ ok: true, code, playerId: pl.id, state: stateFor(s, 'player', pl.id) });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
    });

    socket.on('tv:join', ({ code }, cb) => {
      code = String(code || '').toUpperCase().trim();
      const s = sessions[code];
      if (!s) return cb && cb({ ok: false, error: 'Kode sesi tidak ditemukan.' });
      socket.join('room-' + code);
      socket.join('tv-' + code);
      socket.data = { role: 'tv', code };
      cb && cb({ ok: true, code, state: stateFor(s, 'tv') });
    });

    // --- CHARACTER SHEET, XP, LEVEL-UP & CLASS EVOLUTION ---
    socket.on('player:update-sheet', ({ code, playerId, sheet }, cb) => {
      const s = sessions[code];
      const pl = s && s.players[playerId];
      if (!pl || pl.socketId !== socket.id || !sheet) return cb && cb({ ok: false });
      const rules = s.rules || { sheetLocked: false, skillApproval: false };
      if (rules.sheetLocked) {
        io.to(pl.socketId).emit('player:updated', pl);
        return cb && cb({ ok: false, error: '🔒 Sheet sedang dikunci oleh DM!' });
      }
      // Jaga field kontrol DM (lv, exp, kelas_exp) agar tetap aman
      sheet.lv = pl.sheet.lv;
      sheet.exp = pl.sheet.exp;
      sheet.kelas_exp = pl.sheet.kelas_exp;
      // Mode Wajib ACC Skill DM: skill baru / yang angka mekaniknya diubah player otomatis berstatus pending!
      if (rules.skillApproval && Array.isArray(sheet.skills)) {
        const oldById = Object.fromEntries((pl.sheet.skills || []).map(sk => [sk.id || sk.nama, sk]));
        const sig = (sk) => JSON.stringify([sk.action, sk.formula, sk.mp_cost, sk.sp_cost, sk.cooldown || 0, sk.targetScope || 'single', sk.effectType || '', sk.effectFormula || '', sk.effectRounds || 0]);
        sheet.skills = sheet.skills.map(sk => {
          const prev = oldById[sk.id || sk.nama];
          if (prev && prev.approved !== false && sig(prev) === sig(sk)) return Object.assign({}, sk, { approved: true });
          return Object.assign({}, sk, { approved: false });
        });
      }
      pl.sheet = sheet;
      scheduleSave(code);
      syncPlayerToBattle(s, code, pl);
      io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      io.to('dm-' + code).emit('player:sheet-detail', { playerId: pl.id, player: pl });
      io.to('dm-' + code).emit('pending-skills:updated', pendingSkillsList(s));
      cb && cb({ ok: true });
    });

    socket.on('dm:session-rules', ({ code, sheetLocked, skillApproval, maxSummons }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (!s.rules) s.rules = { sheetLocked: false, skillApproval: false, maxSummons: 2 };
      if (sheetLocked !== undefined) s.rules.sheetLocked = !!sheetLocked;
      if (skillApproval !== undefined) s.rules.skillApproval = !!skillApproval;
      if (maxSummons !== undefined) s.rules.maxSummons = Math.max(1, Math.min(5, parseInt(maxSummons, 10) || 2));
      scheduleSave(code);
      io.to('room-' + code).emit('rules:updated', s.rules);
      pushLog(s, code, { from: '🛡 Aturan DM', type: 'system', text: `Aturan sesi diperbarui: Kunci Sheet=${s.rules.sheetLocked ? 'ON' : 'OFF'}, Wajib ACC Skill=${s.rules.skillApproval ? 'ON' : 'OFF'}, Maks Summon=${s.rules.maxSummons}.` });
      cb && cb({ ok: true, rules: s.rules });
    });

    socket.on('dm:skill-review', ({ code, playerId, skillId, decision, patch, reason }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl || !Array.isArray(pl.sheet.skills)) return cb && cb({ ok: false });
      const idx = pl.sheet.skills.findIndex(sk => sk && (sk.id === skillId || sk.nama === skillId));
      if (idx < 0) return cb && cb({ ok: false, error: 'Skill tidak ditemukan.' });
      const sk = pl.sheet.skills[idx];
      if (decision === 'approve') {
        pl.sheet.skills[idx] = Object.assign({}, sk, patch || {}, { approved: true });
        pushLog(s, code, { from: '✅ ACC DM', type: 'system', text: `DM menyetujui skill "${pl.sheet.skills[idx].nama}" milik ${pl.sheet.nama_karakter || pl.name}!` });
      } else {
        pl.sheet.skills.splice(idx, 1);
        pushLog(s, code, { from: '✕ Tolak DM', type: 'system', text: `DM menolak skill "${sk.nama}" milik ${pl.sheet.nama_karakter || pl.name}${reason ? ` (${str(reason, 120)})` : ''}.` });
      }
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('dm-' + code).emit('pending-skills:updated', pendingSkillsList(s));
      scheduleSave(code);
      cb && cb({ ok: true });
    });

    socket.on('dm:give-xp', ({ code, playerId, amount }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      const amt = parseInt(amount, 10);
      if (!pl || isNaN(amt) || amt <= 0) return cb && cb({ ok: false, error: 'Jumlah XP tidak valid.' });
      pl.sheet.exp = (parseInt(pl.sheet.exp, 10) || 0) + amt;
      const lvReady = queueLevelUp(s, code, pl);
      const unlocked = checkClassUnlocks(s, code, pl);
      pushLog(s, code, { from: '🎁 XP', type: 'system', text: `${pl.sheet.nama_karakter || pl.name} mendapat +${amt} XP${lvReady ? ` 🎉 Level Up → LV ${pl.levelup.to}!` : ''}` });
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true, exp: pl.sheet.exp, levelup: pl.levelup, unlocked: unlocked.map(c => c.nama) });
    });

    socket.on('dm:give-class-xp', ({ code, playerId, amount }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      const amt = parseInt(amount, 10);
      if (!pl || isNaN(amt) || amt === 0) return cb && cb({ ok: false, error: 'Jumlah EXP Kelas tidak valid.' });
      pl.sheet.kelas_exp = Math.max(0, (parseInt(pl.sheet.kelas_exp, 10) || 0) + amt);
      const unlocked = checkClassUnlocks(s, code, pl);
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true, kelas_exp: pl.sheet.kelas_exp, unlocked: unlocked.map(c => c.nama) });
    });

    socket.on('dm:give-gold', ({ code, playerId, amount }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      const amt = parseInt(amount, 10);
      if (!pl || isNaN(amt)) return cb && cb({ ok: false });
      pl.sheet.gold = Math.max(0, (parseFloat(pl.sheet.gold) || 0) + amt);
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true, gold: pl.sheet.gold });
    });

    socket.on('dm:set-progress', ({ code, playerId, lv, exp, kelas_exp }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl) return cb && cb({ ok: false });
      if (lv !== undefined && lv !== '') pl.sheet.lv = Math.max(1, Math.min(20, parseInt(lv, 10) || 1));
      if (exp !== undefined && exp !== '') pl.sheet.exp = Math.max(0, parseInt(exp, 10) || 0);
      if (kelas_exp !== undefined && kelas_exp !== '') pl.sheet.kelas_exp = Math.max(0, parseInt(kelas_exp, 10) || 0);
      const unlocked = checkClassUnlocks(s, code, pl);
      syncPlayerToBattle(s, code, pl);
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true, unlocked: unlocked.map(c => c.nama) });
    });

    socket.on('player:levelup-apply', ({ code, playerId, die, hpMode, asi }, cb) => {
      const s = sessions[code]; const pl = s && s.players[playerId];
      if (!pl || pl.socketId !== socket.id || !pl.levelup) return cb && cb({ ok: false, error: 'Tidak ada level-up.' });
      const d = [6, 8, 10, 12].includes(parseInt(die, 10)) ? parseInt(die, 10) : 8;
      if (pl.levelup.asi && Array.isArray(asi)) {
        asi.slice(0, 2).forEach(k => {
          if (pl.sheet.ability[k]) pl.sheet.ability[k].score = Math.min(20, (parseInt(pl.sheet.ability[k].score, 10) || 10) + 1);
        });
      }
      const conMod = rawAbilityMod(pl.sheet, 'con');
      const gain = Math.max(1, (hpMode === 'roll' ? 1 + Math.floor(Math.random() * d) : Math.floor(d / 2) + 1) + conMod);
      pl.sheet.max_hp = (parseFloat(pl.sheet.max_hp) || 30) + gain;
      pl.sheet.current_hp = (parseFloat(pl.sheet.current_hp) || 0) + gain;
      const to = pl.levelup.to;
      pl.sheet.lv = to;
      pl.levelup = null;
      pushLog(s, code, { from: '⬆ Level Up', type: 'system', text: `${pl.sheet.nama_karakter || pl.name} naik ke LV ${to}! (+${gain} Base HP)` });
      checkClassUnlocks(s, code, pl);
      queueLevelUp(s, code, pl);
      syncPlayerToBattle(s, code, pl);
      io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true, lv: to, gain });
    });

    // Classes & Evolution Tree
    socket.on('dm:class-save', ({ code, kelas }, cb) => {
      const s = dmGuard(code); if (!s || !kelas || !String(kelas.nama || '').trim()) return cb && cb({ ok: false, error: 'Nama kelas kosong.' });
      const id = kelas.id || genId('cls');
      s.classes[id] = {
        id,
        nama: str(kelas.nama, 60).trim(),
        tier: Math.max(1, Math.min(4, parseInt(kelas.tier, 10) || 1)),
        parent_id: kelas.parent_id && kelas.parent_id !== id && s.classes[kelas.parent_id] ? kelas.parent_id : '',
        lv_req: Math.max(0, parseInt(kelas.lv_req, 10) || 0),
        exp_req: Math.max(0, parseInt(kelas.exp_req, 10) || 0),
        auto_unlock: kelas.auto_unlock !== false,
        bonus: {
          hp: parseInt(kelas.bonus && kelas.bonus.hp, 10) || 0,
          mp: parseInt(kelas.bonus && kelas.bonus.mp, 10) || 0,
          sp: parseInt(kelas.bonus && kelas.bonus.sp, 10) || 0,
          ac: parseInt(kelas.bonus && kelas.bonus.ac, 10) || 0
        },
        deskripsi: str(kelas.deskripsi || '', 300),
        skills: Array.isArray(kelas.skills) ? kelas.skills.filter(x => x && x.nama).slice(0, 8) : []
      };
      Object.values(s.players).forEach(pl => checkClassUnlocks(s, code, pl));
      scheduleSave(code);
      io.to('room-' + code).emit('classes:updated', s.classes);
      cb && cb({ ok: true, kelas: s.classes[id] });
    });

    socket.on('dm:class-delete', ({ code, classId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      delete s.classes[classId];
      Object.values(s.players).forEach(p => { p.unlockedClasses = (p.unlockedClasses || []).filter(id => id !== classId); });
      scheduleSave(code);
      io.to('room-' + code).emit('classes:updated', s.classes);
      cb && cb({ ok: true });
    });

    socket.on('dm:class-preset-load', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.classes = buildFantasyClassPresets(s.classes);
      Object.values(s.players).forEach(pl => checkClassUnlocks(s, code, pl));
      scheduleSave(code);
      io.to('room-' + code).emit('classes:updated', s.classes);
      cb && cb({ ok: true, count: Object.keys(s.classes).length });
    });

    socket.on('dm:set-unlocked-classes', ({ code, playerId, classIds }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl) return cb && cb({ ok: false });
      pl.unlockedClasses = (Array.isArray(classIds) ? classIds : []).filter(id => s.classes[id]);
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true });
    });

    socket.on('player:change-class', ({ code, playerId, classId }, cb) => {
      const s = sessions[code]; const pl = s && s.players[playerId];
      const cls = s && s.classes[classId];
      if (!pl || pl.socketId !== socket.id || !cls) return cb && cb({ ok: false, error: 'Kelas tidak ditemukan.' });
      if (!(pl.unlockedClasses || []).includes(classId)) return cb && cb({ ok: false, error: 'Kelas belum terbuka.' });
      const prev = pl.sheet.kelas || '';
      pl.sheet.kelas = cls.nama;
      pl.sheet.kelas_id = cls.id;
      if (!pl.classHistory) pl.classHistory = [];
      if (!pl.classHistory.includes(cls.id)) pl.classHistory.push(cls.id);
      if (!pl.appliedClassBonuses) pl.appliedClassBonuses = [];

      // Skill lama tetap aman! Skill baru ditambahkan tanpa duplikat
      if (!Array.isArray(pl.sheet.skills)) pl.sheet.skills = [];
      const addedSkills = [];
      (cls.skills || []).forEach(sk => {
        const exists = pl.sheet.skills.some(o => String(o.nama || '').toLowerCase() === String(sk.nama || '').toLowerCase());
        if (!exists) { pl.sheet.skills.push(Object.assign({ id: genId('sk'), approved: true }, sk)); addedSkills.push(sk.nama); }
      });
      // Companion / Summon bawaan kelas (mis. Summoner / Beastmaster / Astral Conjurer)
      if (!Array.isArray(pl.sheet.companions)) pl.sheet.companions = [];
      (cls.companions || []).forEach(cmp => {
        const exists = pl.sheet.companions.some(o => String(o.name || '').toLowerCase() === String(cmp.name || '').toLowerCase());
        if (!exists) pl.sheet.companions.push(Object.assign({ id: genId('cmp'), approved: true }, cmp));
      });

      const bonuses = [];
      if (!pl.appliedClassBonuses.includes(cls.id)) {
        const b = cls.bonus || {};
        if (b.hp) { pl.sheet.max_hp = (parseFloat(pl.sheet.max_hp) || 30) + b.hp; pl.sheet.current_hp = (parseFloat(pl.sheet.current_hp) || 0) + b.hp; bonuses.push(`+${b.hp} HP`); }
        if (b.mp) { pl.sheet.mp_max = (parseFloat(pl.sheet.mp_max) || 20) + b.mp; pl.sheet.mp_current = (parseFloat(pl.sheet.mp_current) || 0) + b.mp; bonuses.push(`+${b.mp} MP`); }
        if (b.sp) { pl.sheet.sp_max = (parseFloat(pl.sheet.sp_max) || 15) + b.sp; pl.sheet.sp_current = (parseFloat(pl.sheet.sp_current) || 0) + b.sp; bonuses.push(`+${b.sp} SP`); }
        if (b.ac) { pl.sheet.ac = (parseFloat(pl.sheet.ac) || 10) + b.ac; bonuses.push(`+${b.ac} AC`); }
        pl.appliedClassBonuses.push(cls.id);
      }

      const charName = pl.sheet.nama_karakter || pl.name;
      pushLog(s, code, { from: '🌟 Evolusi', type: 'narrative', text: `${charName} berevolusi menjadi ${cls.nama} (Tier ${cls.tier})!${bonuses.length ? ' Bonus: ' + bonuses.join(', ') : ''}` });
      checkClassUnlocks(s, code, pl);
      syncPlayerToBattle(s, code, pl);
      io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      io.to('room-' + code).emit('class:evolved', { charName, fromClass: prev, toClass: cls.nama, tier: cls.tier, bonuses, skills: addedSkills });
      scheduleSave(code);
      cb && cb({ ok: true, sheet: pl.sheet, bonuses, addedSkills });
    });

    // --- NPCs ---
    socket.on('dm:npc-save', ({ code, npc }, cb) => {
      const s = dmGuard(code); if (!s || !npc || !npc.name) return cb && cb({ ok: false });
      const id = npc.id || genId('npc');
      s.npcs[id] = {
        id,
        name: str(npc.name, 60),
        cr: str(npc.cr || '1', 10),
        hp_max: Math.max(1, parseInt(npc.hp_max, 10) || 20),
        ac: Math.max(1, parseInt(npc.ac, 10) || 12),
        element: ELEM_META[npc.element] ? npc.element : '',
        skills: Array.isArray(npc.skills) ? npc.skills : []
      };
      scheduleSave(code);
      io.to('dm-' + code).emit('npcs:updated', s.npcs);
      cb && cb({ ok: true, npc: s.npcs[id] });
    });
    socket.on('dm:npc-delete', ({ code, npcId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      delete s.npcs[npcId];
      scheduleSave(code);
      io.to('dm-' + code).emit('npcs:updated', s.npcs);
      cb && cb({ ok: true });
    });

    // --- BATTLE & COMBAT ---
    socket.on('dm:battle-add', ({ code, entry }, cb) => {
      const s = dmGuard(code); if (!s || !entry) return cb && cb({ ok: false });
      const id = genId('bt');
      let hp = parseFloat(entry.hp_max) || 25, mp = parseFloat(entry.mp_max) || 20, sp = parseFloat(entry.sp_max) || 15, ac = parseFloat(entry.ac) || 12, ini = parseFloat(entry.initiative) || 0, hpCur = hp, mpCur = mp, spCur = sp, portrait = entry.portrait || '';
      let initEffects = [];
      if (entry.refType === 'player' && s.players[entry.refId]) {
        const pl = s.players[entry.refId];
        const eff = effectiveSheetStats(pl.sheet, s);
        hp = eff.hp_max; hpCur = Math.min(hp, parseFloat(pl.sheet.current_hp) || hp);
        mp = eff.mp_max; mpCur = Math.min(mp, parseFloat(pl.sheet.mp_current) || mp);
        sp = eff.sp_max; spCur = Math.min(sp, parseFloat(pl.sheet.sp_current) || sp);
        ac = eff.ac; ini = eff.initiative + (passiveVal(pl, 'riding') > 0 ? 4 : 0); portrait = pl.sheet.portrait || '';
        const pDivW = Math.round(passiveVal(pl, 'divine_words'));
        if (pDivW > 0) { mp += pDivW; mpCur += pDivW; }
        if (passiveVal(pl, 'presence_conceal') > 0) {
          initEffects.push({ id: genId('ef'), name: 'Presence Concealment', kind: 'buff', effectType: 'evade', formula: '1d6', rounds: 3, icon: '👻', sourceId: '' });
        }
      }
      s.battle.entries[id] = {
        id, name: str(entry.name || 'Peserta', 60), type: entry.type || 'enemy',
        refType: entry.refType || null, refId: entry.refId || null,
        roll: parseFloat(entry.roll) || 0, initiative: ini,
        hp_max: hp, hp_current: hpCur, shield: 0, mp_max: mp, mp_current: mpCur, sp_max: sp, sp_current: spCur,
        ac, element: entry.element || '', aura: '', gauge: 0, conditions: [], effects: initEffects, cooldowns: {}, portrait
      };
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true, id });
    });

    socket.on('dm:battle-update', ({ code, id, patch }, cb) => {
      const s = dmGuard(code); if (!s || !s.battle.entries[id]) return cb && cb({ ok: false });
      Object.assign(s.battle.entries[id], patch || {});
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-remove', ({ code, id }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const wasSummon = s.battle.entries[id] && s.battle.entries[id].isSummon;
      if (wasSummon) {
        despawnSummon(s, code, id, 'dihapus oleh DM');
        return cb && cb({ ok: true });
      }
      delete s.battle.entries[id];
      if (s.battle.activeId === id) s.battle.activeId = null;
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-clear', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.battle.entries = {}; s.battle.activeId = null; s.battle.round = 1; s.battle.combo = { n: 0, side: '' }; s.battle.mvp = {};
      // Bersihkan token summon dari peta
      let mapChanged = false;
      Object.values(s.maps || {}).forEach(m => {
        Object.keys(m.tokens || {}).forEach(tid => {
          if (m.tokens[tid] && m.tokens[tid].summonEntryId) { delete m.tokens[tid]; mapChanged = true; }
        });
      });
      if (s.bossBar && s.bossBar.entryId) { s.bossBar = null; io.to('room-' + code).emit('boss:updated', null); }
      if (s.timer && s.timer.kind === 'turn') { s.timer = null; io.to('room-' + code).emit('timer:updated', null); }
      scheduleSave(code);
      if (mapChanged) broadcastMap(s, code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-roll-init', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      Object.values(s.battle.entries).forEach(e => {
        const r = 1 + Math.floor(Math.random() * 20);
        e.roll = r + (parseFloat(e.initiative) || 0);
      });
      const list = sortedBattle(s);
      s.battle.round = 1;
      s.battle.activeId = list[0] ? list[0].id : null;
      pushLog(s, code, { from: '⚔ Battle', type: 'system', text: `Initiative di-roll! Urutan: ${list.map(e => `${e.name}(${e.roll})`).join(' → ')}` });
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-next', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      advanceTurn(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-mode', ({ code, mode }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.battle.mode = mode === 'dnd' ? 'dnd' : 'rpg';
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-flags', ({ code, autoNext, autoEnemy }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (autoNext !== undefined) s.battle.autoNext = !!autoNext;
      if (autoEnemy !== undefined) s.battle.autoEnemy = !!autoEnemy;
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-auto-enemy', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (s.battle.activeId) runEnemyAutoTurn(s, code, s.battle.activeId);
      cb && cb({ ok: true });
    });

    socket.on('dm:battle-award', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const dead = Object.values(s.battle.entries).filter(e => e.type === 'enemy' && (parseFloat(e.hp_current) || 0) <= 0 && !e.xpGiven);
      const pcs = Object.values(s.battle.entries).filter(e => e.type === 'pc' && e.refId && s.players[e.refId]).map(e => s.players[e.refId]);
      if (!dead.length || !pcs.length) return cb && cb({ ok: false, error: 'Belum ada musuh kalah atau PC di battle.' });
      const total = dead.reduce((acc, e) => acc + Math.max(50, Math.round((parseFloat(e.hp_max) || 20) * 4)), 0);
      const each = Math.floor(total / pcs.length);
      const libLv = Math.max(0, Math.min(3, parseInt(s.guildBase?.library, 10) || 0));
      const classEach = Math.max(20, Math.round(each * 0.5 * (1 + libLv * 0.15)));
      dead.forEach(e => { e.xpGiven = true; });
      pcs.forEach(pl => {
        pl.sheet.exp = (parseInt(pl.sheet.exp, 10) || 0) + each;
        pl.sheet.kelas_exp = (parseInt(pl.sheet.kelas_exp, 10) || 0) + classEach;
        queueLevelUp(s, code, pl);
        checkClassUnlocks(s, code, pl);
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      });
      pushLog(s, code, { from: '🏆 Hadiah Battle', type: 'system', text: `Musuh kalah (${dead.map(e => e.name).join(', ')}) → masing-masing +${each} XP & +${classEach} EXP Kelas!` });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true, each, classEach });
    });

    // --- COMPANION / SUMMON DI BATTLE (Auto Spawn Entry + Token Peta!) ---
    socket.on('battle:summon', ({ code, playerId, companionId }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const pl = s && pid && s.players[pid];
      if (!pl) return cb && cb({ ok: false, error: 'Player tidak ditemukan.' });
      const comp = (pl.sheet.companions || []).find(c => c && c.id === companionId);
      if (!comp) return cb && cb({ ok: false, error: 'Companion/Summon tidak ditemukan di Character Sheet.' });

      const maxSum = (s.rules && s.rules.maxSummons) || 2;
      const activeOwn = Object.values(s.battle.entries || {}).filter(e => e && e.isSummon && e.ownerPlayerId === pid);
      if (activeOwn.length >= maxSum) {
        return cb && cb({ ok: false, error: `Batas maksimal ${maxSum} Summon aktif tercapai! Tarik kembali salah satu summon dulu.` });
      }
      if (activeOwn.some(e => e.companionId === companionId)) {
        return cb && cb({ ok: false, error: `${comp.name} sudah aktif di medan tempur!` });
      }

      // Bayar MP / SP pemanggilan
      const mc = parseInt(comp.mp_cost, 10) || 0, sc = parseInt(comp.sp_cost, 10) || 0;
      const curMp = parseFloat(pl.sheet.mp_current) || 0, curSp = parseFloat(pl.sheet.sp_current) || 0;
      if (mc > curMp) return cb && cb({ ok: false, error: `MP tidak cukup untuk memanggil ${comp.name} (butuh ${mc}, sisa ${curMp}).` });
      if (sc > curSp) return cb && cb({ ok: false, error: `SP tidak cukup untuk memanggil ${comp.name} (butuh ${sc}, sisa ${curSp}).` });
      if (mc) pl.sheet.mp_current = curMp - mc;
      if (sc) pl.sheet.sp_current = curSp - sc;

      // Tentukan initiative tepat di bawah pemiliknya (atau 1d20+2)
      const ownerEntry = Object.values(s.battle.entries || {}).find(e => e.refType === 'player' && e.refId === pid);
      const initRoll = ownerEntry ? Math.max(1, Math.round(((parseFloat(ownerEntry.roll) || 10) - 0.5) * 10) / 10) : (1 + Math.floor(Math.random() * 20));
      const eid = genId('sum');
      const hpMax = Math.max(1, parseInt(comp.hp_max, 10) || 25);
      const dur = Math.max(0, parseInt(comp.duration, 10) || 0);
      s.battle.entries[eid] = {
        id: eid,
        name: str(comp.name, 50),
        type: 'pc',
        refType: 'summon',
        refId: comp.id,
        isSummon: true,
        ownerPlayerId: pid,
        ownerName: pl.sheet.nama_karakter || pl.name,
        companionId: comp.id,
        summonRounds: dur, // 0 = permanen (Companion), >0 = jumlah ronde tersisa!
        roll: initRoll,
        initiative: 2,
        hp_max: hpMax,
        hp_current: hpMax,
        shield: 0,
        mp_max: 0, mp_current: 0, sp_max: 0, sp_current: 0,
        ac: Math.max(1, parseInt(comp.ac, 10) || 12),
        element: comp.element || '',
        aura: '',
        gauge: 0,
        conditions: [],
        effects: [],
        cooldowns: {},
        skills: Array.isArray(comp.skills) ? comp.skills : [],
        portrait: ''
      };

      // Auto-spawn Token di Peta tepat di sebelah token pemiliknya!
      const m = activeMap(s);
      const ownerTok = Object.values(m.tokens || {}).find(t => t && t.ownerId === pid && !t.summonEntryId);
      const tx = ownerTok ? Math.min(92, (parseFloat(ownerTok.x) || 30) + 6 + activeOwn.length * 4) : 32;
      const ty = ownerTok ? Math.max(8, Math.min(92, (parseFloat(ownerTok.y) || 50) + (activeOwn.length % 2 === 0 ? -7 : 7))) : 48;
      const tid = genId('tok');
      m.tokens[tid] = {
        id: tid,
        label: str(comp.name, 30),
        type: 'ally',
        color: comp.color || '#c084fc',
        ownerId: pid,
        summonEntryId: eid,
        x: tx,
        y: ty,
        size: 0.9,
        layer: 'tokens',
        speed: 30
      };

      const caster = pl.sheet.nama_karakter || pl.name;
      pushLog(s, code, { from: '🐾 Summon', type: 'heal', text: `✨ ${caster} memanggil ${comp.name} (HP ${hpMax} · AC ${comp.ac || 12}${dur ? ` · ${dur} ronde` : ' · Permanen'}) ke medan tempur!` });
      io.to('room-' + code).emit('combat:fx', {
        actorId: ownerEntry?.id, actorName: caster, targetId: eid, targetName: comp.name,
        amount: hpMax, crit: false, hit: true,
        fxType: comp.element || 'light', label: `Panggil ${comp.name}`, badge: '🐾 SUMMON!'
      });
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      syncPlayerToBattle(s, code, pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      broadcastMap(s, code);
      broadcastBattle(s, code);
      scheduleSave(code);
      cb && cb({ ok: true, entryId: eid, tokenId: tid });
    });

    socket.on('battle:dismiss-summon', ({ code, playerId, entryId }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const en = s && s.battle.entries[entryId];
      if (!en || !en.isSummon) return cb && cb({ ok: false, error: 'Summon tidak ditemukan.' });
      if (socket.data.role !== 'dm' && en.ownerPlayerId !== pid) {
        return cb && cb({ ok: false, error: 'Bukan summon milikmu.' });
      }
      despawnSummon(s, code, entryId, 'ditarik kembali ke alam roh');
      cb && cb({ ok: true });
    });

    socket.on('battle:action', (payload, cb) => {
      const s = sessions[payload && payload.code];
      if (!s) return cb && cb({ ok: false, error: 'Sesi tidak ditemukan.' });
      const res = runCombatAction(s, payload.code, Object.assign({}, payload, { actorPlayerId: socket.data.playerId || payload.actorPlayerId }));
      cb && cb(res);
    });

    // Pakai item inventory langsung di battle (otomatis mengurangi qty!)
    socket.on('battle:use-item', ({ code, playerId, itemId, targetId }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const pl = s && pid && s.players[pid];
      if (!pl || !Array.isArray(pl.sheet.inventory)) return cb && cb({ ok: false, error: 'Player tidak ditemukan.' });
      const idx = pl.sheet.inventory.findIndex(it => it && it.id === itemId);
      if (idx < 0) return cb && cb({ ok: false, error: 'Item tidak ditemukan.' });
      const it = pl.sheet.inventory[idx];
      const qty = parseInt(it.qty, 10) || 1;
      if (qty <= 0) return cb && cb({ ok: false, error: 'Item sudah habis.' });

      const entry = targetId ? s.battle.entries[targetId] : Object.values(s.battle.entries).find(e => e.refType === 'player' && e.refId === pid);
      if (!entry) return cb && cb({ ok: false, error: 'Target tidak ada di Battle.' });

      const actorName = pl.sheet.nama_karakter || pl.name;
      const t = it.type || 'misc';
      if (t === 'cure') {
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
        entry.conditions = [];
        pushLog(s, code, { from: actorName, type: 'heal', text: `✨ ${actorName} memakai ${it.name} ke ${entry.name} — semua debuff & status buruk dihapus!` });
      } else if (t === 'revive') {
        const val = Math.max(5, rollFormula(it.formula || '2d6+4').total);
        const mx = Math.max(1, parseFloat(entry.hp_max) || 1);
        entry.hp_current = Math.min(mx, Math.max(val, (parseFloat(entry.hp_current) || 0) + val));
        entry.deathSaves = null;
        entry.effects = (entry.effects || []).filter(ef => ef.kind !== 'debuff');
        if (entry.refType === 'player' && s.players[entry.refId]) {
          s.players[entry.refId].sheet.current_hp = entry.hp_current;
          if (s.players[entry.refId].socketId) io.to(s.players[entry.refId].socketId).emit('player:updated', s.players[entry.refId]);
        }
        pushLog(s, code, { from: actorName, type: 'heal', text: `⚕ ${actorName} memakai ${it.name} ke ${entry.name} — bangkit dengan ${entry.hp_current}/${mx} HP!` });
      } else if (['heal', 'mana_regen', 'sp_regen', 'damage', 'buff', 'debuff'].includes(t)) {
        const res = runCombatAction(s, code, {
          actorPlayerId: pid,
          targetId: entry.id,
          actionType: t,
          formula: it.formula || (t === 'heal' ? '2d4+2' : '1d6'),
          element: it.element || '',
          label: `🎒 ${it.name}`,
          effectType: it.effectType || (t === 'buff' ? 'hot' : (t === 'debuff' ? 'dot' : '')),
          effectRounds: it.effectRounds || 3,
          effectFormula: it.formula || '1d6'
        });
        if (!res.ok) return cb && cb(res);
      } else {
        pushLog(s, code, { from: actorName, type: 'chat', text: `🎒 ${actorName} menggunakan ${it.name} pada ${entry.name}.` });
      }

      // Kurangi qty otomatis (hapus bila habis)
      if (qty <= 1) pl.sheet.inventory.splice(idx, 1);
      else it.qty = qty - 1;
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      scheduleSave(code);
      broadcastBattle(s, code);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      cb && cb({ ok: true, remaining: Math.max(0, qty - 1) });
    });

    // DM bisa pasang/hapus status efek langsung ke peserta battle
    socket.on('dm:battle-effect', ({ code, entryId, effect, removeId }, cb) => {
      const s = dmGuard(code); const entry = s && s.battle.entries[entryId];
      if (!entry) return cb && cb({ ok: false });
      if (removeId) {
        entry.effects = (entry.effects || []).filter(e => e.id !== removeId);
      } else if (effect && effect.effectType) {
        const att = attachEffect(entry, effect);
        if (att) pushLog(s, code, { from: '✨ DM Status', type: 'system', text: `DM memasang ${att.icon} ${att.name} (${att.formula}, ${att.rounds} ronde) pada ${entry.name}.` });
      }
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true });
    });

    // --- DEATH SAVING THROWS (ala D&D 5e / Baldur's Gate 3) ---
    socket.on('battle:death-save', ({ code, playerId, entryId }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const entry = s && (entryId ? s.battle.entries[entryId] : Object.values(s.battle.entries).find(e => e.refType === 'player' && e.refId === pid));
      if (!entry) return cb && cb({ ok: false, error: 'Peserta tidak ada di Battle.' });
      if ((parseFloat(entry.hp_current) || 0) > 0) return cb && cb({ ok: false, error: 'HP masih > 0, tidak perlu Death Save.' });
      if (!entry.deathSaves) entry.deathSaves = { ok: 0, fail: 0, status: 'dying' };
      if (entry.deathSaves.status === 'dead' || entry.deathSaves.status === 'stabilized') {
        return cb && cb({ ok: false, error: `Status sudah ${entry.deathSaves.status}.` });
      }
      const r = rollFormula('1d20');
      const ds = entry.deathSaves;
      let outcome = '';
      if (r.nat20) {
        entry.hp_current = 1;
        entry.deathSaves = null;
        if (entry.refType === 'player' && s.players[entry.refId]) {
          s.players[entry.refId].sheet.current_hp = 1;
          if (s.players[entry.refId].socketId) io.to(s.players[entry.refId].socketId).emit('player:updated', s.players[entry.refId]);
        }
        outcome = '✨ NAT 20! AJAIB — BANGKIT DENGAN 1 HP!';
        io.to('room-' + code).emit('combat:fx', { actorName: entry.name, targetId: entry.id, targetName: entry.name, amount: 1, crit: true, hit: true, fxType: 'light', label: 'Death Save NAT 20!', badge: '✨ BANGKIT 1 HP!' });
      } else if (r.nat1) {
        ds.fail = Math.min(3, ds.fail + 2);
        outcome = `💀 NAT 1! 2 GAGAL (${ds.ok}✓ / ${ds.fail}✕)`;
      } else if (r.total >= 10) {
        ds.ok = Math.min(3, ds.ok + 1);
        outcome = `💚 Sukses (${ds.ok}✓ / ${ds.fail}✕)`;
      } else {
        ds.fail = Math.min(3, ds.fail + 1);
        outcome = `🩸 Gagal (${ds.ok}✓ / ${ds.fail}✕)`;
      }
      if (entry.deathSaves) {
        if (ds.ok >= 3) { ds.status = 'stabilized'; outcome += ' — 💚 STABIL!'; }
        else if (ds.fail >= 3) { ds.status = 'dead'; outcome += ' — 💀 GUGUR!'; }
      }
      io.to('room-' + code).emit('dice:rolled', Object.assign({}, r, { from: entry.name, label: '💀 Death Saving Throw' }));
      pushLog(s, code, { from: '💀 Death Save', type: r.nat20 || r.total >= 10 ? 'heal' : 'damage', text: `${entry.name} roll d20 = ${r.total} → ${outcome}` });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true, roll: r.total, nat20: r.nat20, nat1: r.nat1, deathSaves: entry.deathSaves, hp: entry.hp_current });
    });

    // --- SHORT REST & LONG REST (CAMPFIRE PARTY) ---
    socket.on('dm:party-rest', ({ code, kind = 'short' }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const isLong = kind === 'long';
      const summary = [];
      const clinicLv = Math.max(0, Math.min(3, parseInt(s.guildBase?.clinic, 10) || 0));
      if (isLong) {
        s.campBuff = null;
        io.to('room-' + code).emit('camp:updated', null);
      }
      Object.values(s.players || {}).forEach(pl => {
        const eff = effectiveSheetStats(pl.sheet, s);
        if (isLong) {
          pl.sheet.current_hp = eff.hp_max;
          pl.sheet.mp_current = eff.mp_max;
          pl.sheet.sp_current = eff.sp_max;
          summary.push(`${pl.sheet.nama_karakter || pl.name} (Full HP/MP/SP)`);
        } else {
          const heal = Math.max(2, rollFormula('1d8').total + rawAbilityMod(pl.sheet, 'con'));
          pl.sheet.current_hp = Math.min(eff.hp_max, (parseFloat(pl.sheet.current_hp) || 0) + heal);
          pl.sheet.sp_current = eff.sp_max;
          summary.push(`${pl.sheet.nama_karakter || pl.name} (+${heal} HP, Full SP)`);
        }
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        syncPlayerToBattle(s, code, pl);
      });
      Object.values(s.battle.entries || {}).forEach(en => {
        if (en.type !== 'enemy') {
          en.cooldowns = {};
          if ((parseFloat(en.hp_current) || 0) > 0) en.deathSaves = null;
          if (isLong) {
            en.effects = (en.effects || []).filter(ef => ef.kind !== 'debuff');
            en.gutsUsed = false;
            en.deathSaves = null;
            if (clinicLv > 0) en.shield = Math.max(parseFloat(en.shield) || 0, clinicLv * 10);
          }
        }
      });
      pushLog(s, code, {
        from: isLong ? '🌙 Long Rest' : '☕ Short Rest',
        type: 'heal',
        text: isLong
          ? `🏕️ Party berkemah & beristirahat semalaman! HP, MP, SP pulih 100%, semua debuff & cooldown bersih!`
          : `☕ Party beristirahat sejenak (Short Rest): ${summary.join(', ')} · Cooldown skill direset!`
      });
      io.to('room-' + code).emit('party:rest-fx', { kind: isLong ? 'long' : 'short', summary });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      broadcastBattle(s, code);
      scheduleSave(code);
      cb && cb({ ok: true, kind, summary });
    });

    // --- BGM MUSIK SUASANA (CC0 LOKAL, UPLOAD MP3/OGG, & YOUTUBE!) ---
    socket.on('dm:bgm-set', ({ code, track, volume, customUrl, youtubeUrl, youtubeId, label }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const vol = Math.max(0.05, Math.min(1, parseFloat(volume) || (s.bgm && s.bgm.volume) || 0.45));
      let nextTrack = str(track || 'none', 20);
      let ytId = parseYoutubeId(youtubeId || youtubeUrl || '');
      let cUrl = str(customUrl || '', 240);
      if (youtubeUrl && !ytId) return cb && cb({ ok: false, error: 'Link YouTube tidak valid. Contoh: https://youtu.be/dQw4w9WgXcQ' });
      if (ytId) { nextTrack = 'youtube'; cUrl = ''; }
      else if (cUrl) { nextTrack = 'upload'; ytId = ''; }
      else if (nextTrack !== 'youtube' && nextTrack !== 'upload') { ytId = ''; cUrl = ''; }
      s.bgm = { track: nextTrack, volume: vol, customUrl: cUrl, youtubeId: ytId, label: str(label || '', 80) };
      scheduleSave(code);
      io.to('room-' + code).emit('bgm:updated', s.bgm);
      cb && cb({ ok: true, bgm: s.bgm });
    });

    socket.on('dm:bgm-library-save', ({ code, name, kind, url }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (!Array.isArray(s.customBgm)) s.customBgm = [];
      const k = kind === 'upload' ? 'upload' : 'youtube';
      const ytId = k === 'youtube' ? parseYoutubeId(url) : '';
      if (k === 'youtube' && !ytId) return cb && cb({ ok: false, error: 'Link YouTube tidak valid.' });
      if (k === 'upload' && !String(url || '').startsWith('/uploads/')) return cb && cb({ ok: false, error: 'URL file upload tidak valid.' });
      const item = {
        id: genId('mus'),
        name: str(name || (k === 'youtube' ? `YouTube (${ytId})` : 'Musik Upload'), 70),
        kind: k,
        youtubeId: ytId,
        customUrl: k === 'upload' ? str(url, 240) : ''
      };
      s.customBgm.push(item);
      scheduleSave(code);
      io.to('dm-' + code).emit('bgm-library:updated', s.customBgm);
      cb && cb({ ok: true, item, list: s.customBgm });
    });

    socket.on('dm:bgm-library-delete', ({ code, id }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.customBgm = (s.customBgm || []).filter(x => x && x.id !== id);
      scheduleSave(code);
      io.to('dm-' + code).emit('bgm-library:updated', s.customBgm);
      cb && cb({ ok: true, list: s.customBgm });
    });

    // --- KIRIM GOLD / ITEM ANTAR PEMAIN (DIRECT TRADE) ---
    socket.on('player:trade', ({ code, fromPlayerId, toPlayerId, gold = 0, itemId = '', qty = 1 }, cb) => {
      const s = sessions[code];
      const fid = fromPlayerId || socket.data.playerId;
      const fromPl = s && s.players[fid];
      const toPl = s && s.players[toPlayerId];
      if (!fromPl || !toPl || fid === toPlayerId) return cb && cb({ ok: false, error: 'Pemain tujuan tidak valid.' });
      const gAmt = Math.max(0, parseInt(gold, 10) || 0);
      if (gAmt > (parseFloat(fromPl.sheet.gold) || 0)) return cb && cb({ ok: false, error: 'Gold tidak cukup.' });

      let tradedItemTxt = '';
      if (itemId) {
        const inv = Array.isArray(fromPl.sheet.inventory) ? fromPl.sheet.inventory : [];
        const idx = inv.findIndex(it => it && it.id === itemId);
        if (idx < 0) return cb && cb({ ok: false, error: 'Item tidak ditemukan di tasmu.' });
        const it = inv[idx];
        const q = Math.max(1, Math.min(parseInt(it.qty, 10) || 1, parseInt(qty, 10) || 1));
        if (q >= (parseInt(it.qty, 10) || 1)) inv.splice(idx, 1);
        else it.qty = (parseInt(it.qty, 10) || 1) - q;

        if (!Array.isArray(toPl.sheet.inventory)) toPl.sheet.inventory = [];
        const existing = toPl.sheet.inventory.find(x => x && x.name === it.name && x.type === it.type);
        if (existing) existing.qty = (parseInt(existing.qty, 10) || 1) + q;
        else toPl.sheet.inventory.push(Object.assign({}, it, { id: genId('it'), qty: q }));
        tradedItemTxt = `${it.name} ×${q}`;
      }
      if (gAmt === 0 && !tradedItemTxt) return cb && cb({ ok: false, error: 'Pilih Gold atau Item untuk dikirim.' });
      if (gAmt > 0) {
        fromPl.sheet.gold = (parseFloat(fromPl.sheet.gold) || 0) - gAmt;
        toPl.sheet.gold = (parseFloat(toPl.sheet.gold) || 0) + gAmt;
      }
      const parts = [gAmt ? `🪙 ${gAmt} Gold` : '', tradedItemTxt ? `🎒 ${tradedItemTxt}` : ''].filter(Boolean).join(' & ');
      addBond(s, code, fromPl.id, toPl.id, 1);
      if ((parseFloat(toPl.sheet.gold) || 0) >= 500) unlockTitle(s, code, toPl, 'guild_tycoon');
      pushLog(s, code, { from: '🤝 Trade', type: 'system', text: `${fromPl.sheet.nama_karakter || fromPl.name} mengirim ${parts} ke ${toPl.sheet.nama_karakter || toPl.name}!` });
      if (fromPl.socketId) io.to(fromPl.socketId).emit('player:updated', fromPl);
      if (toPl.socketId) io.to(toPl.socketId).emit('player:updated', toPl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'coins' });
      scheduleSave(code);
      cb && cb({ ok: true });
    });

    // --- BLACKSMITH / TEMPA UPGRADE SENJATA & GEAR (+1 s/d +5!) ---
    socket.on('player:blacksmith-upgrade', ({ code, playerId, kind, index }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const pl = s && s.players[pid];
      if (!pl) return cb && cb({ ok: false, error: 'Player tidak ditemukan.' });
      const list = kind === 'gear' ? (pl.sheet.gears || []) : (pl.sheet.weapons || []);
      const target = list[index];
      if (!target) return cb && cb({ ok: false, error: 'Equipment tidak ditemukan.' });
      if (kind === 'gear' && !String(target.item || '').trim()) return cb && cb({ ok: false, error: 'Slot gear masih kosong — isi nama item dulu di Sheet!' });

      const curTier = Math.max(0, parseInt(target.upgrade, 10) || 0);
      if (curTier >= 5) return cb && cb({ ok: false, error: 'Sudah mencapai level tempa maksimal (+5)!' });

      const eff = effectiveSheetStats(pl.sheet, s);
      const bsGuildDisc = Math.max(0, Math.min(3, parseInt(s.guildBase?.blacksmith, 10) || 0)) * 10;
      const baseCost = 40 * (curTier + 1);
      const cost = Math.max(10, Math.round(baseCost * Math.max(0.4, 1 - ((eff.shop_discount_pct || 0) + bsGuildDisc) / 100)));
      const curGold = parseFloat(pl.sheet.gold) || 0;
      if (curGold < cost) return cb && cb({ ok: false, error: `Gold tidak cukup! Butuh 🪙 ${cost} Gold (punyamu: ${curGold}).` });

      pl.sheet.gold = curGold - cost;
      const nextTier = curTier + 1;
      // +1 & +2 dijamin sukses 100%; +3/+4/+5 lempar d20 + CHA mod (gagal tidak menghancurkan item!)
      const dc = nextTier <= 2 ? 0 : (nextTier === 3 ? 6 : nextTier === 4 ? 8 : 10);
      const r = rollFormula('1d20');
      const chaLuck = Math.max(0, rawAbilityMod(pl.sheet, 'cha'));
      const success = dc === 0 || (r.total + chaLuck) >= dc;

      const nmField = kind === 'gear' ? 'item' : 'nama';
      const baseName = String(target[nmField] || 'Item').replace(/\s*\+\d+$/, '').trim();
      if (success) {
        target.upgrade = nextTier;
        target[nmField] = `${baseName} +${nextTier}`;
        if (kind === 'weapon') {
          target.atk_bonus = (parseInt(target.atk_bonus, 10) || 0) + 1;
          const dm = String(target.damage || '1d8').match(/^(.*?)([+-])(\d+)$/);
          if (dm) target.damage = `${dm[1]}${dm[2]}${parseInt(dm[3], 10) + (dm[2] === '+' ? 1 : -1)}`;
          else target.damage = `${target.damage || '1d8'}+1`;
        } else {
          target.amount = (parseFloat(target.amount) || 0) + 1;
        }
        if (nextTier >= 3) unlockTitle(s, code, pl, 'master_smith');
        pushLog(s, code, { from: '⚒️ Blacksmith', type: 'heal', text: `🔥 TEMPA SUKSES! ${pl.sheet.nama_karakter || pl.name} menempa ${target[nmField]} (🪙 −${cost} Gold)!` });
      } else {
        pushLog(s, code, { from: '⚒️ Blacksmith', type: 'roll', text: `💨 Tempa ${baseName} → +${nextTier} gagal (d20=${r.total}+${chaLuck} vs DC ${dc}, 🪙 −${cost} Gold), namun item tetap aman di +${curTier}!` });
      }
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      syncPlayerToBattle(s, code, pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      io.to('room-' + code).emit('sfx:trigger', { sfx: success ? 'anvil' : 'nat1' });
      scheduleSave(code);
      cb && cb({ ok: true, success, tier: target.upgrade || curTier, cost, name: target[nmField] });
    });

    // --- COMBO TEAM-UP ATTACK (DUET 2 PEMAIN — Biaya 5 SP/MP + Cooldown 3 Ronde!) ---
    socket.on('battle:team-up', ({ code, actorEntryId, partnerEntryId, targetId, label }, cb) => {
      const s = sessions[code]; if (!s) return cb && cb({ ok: false, error: 'Sesi tidak ditemukan.' });
      const a = s.battle.entries[actorEntryId];
      const b = s.battle.entries[partnerEntryId];
      if (!a || !b || a.id === b.id) return cb && cb({ ok: false, error: 'Pilih partner duet yang berbeda.' });
      if ((parseFloat(a.hp_current) || 0) <= 0 || (parseFloat(b.hp_current) || 0) <= 0) return cb && cb({ ok: false, error: 'Kedua pemain harus masih berdiri (HP > 0).' });
      if ((a.cooldowns && a.cooldowns.teamup_cd > 0) || (b.cooldowns && b.cooldowns.teamup_cd > 0)) {
        return cb && cb({ ok: false, error: 'Team-Up Duet sedang Cooldown!' });
      }
      const canPay = (en) => (parseFloat(en.sp_current) || 0) >= 5 || (parseFloat(en.mp_current) || 0) >= 5;
      if (!canPay(a) || !canPay(b)) return cb && cb({ ok: false, error: 'Kedua pemain butuh minimal 5 SP atau 5 MP untuk Team-Up Duet!' });

      const target = targetId && s.battle.entries[targetId]
        ? s.battle.entries[targetId]
        : Object.values(s.battle.entries).find(e => e.type === 'enemy' && (parseFloat(e.hp_current) || 0) > 0);
      if (!target) return cb && cb({ ok: false, error: 'Tidak ada target musuh hidup.' });

      const payCost = (en) => {
        if ((parseFloat(en.sp_current) || 0) >= 5) en.sp_current = Math.max(0, (parseFloat(en.sp_current) || 0) - 5);
        else en.mp_current = Math.max(0, (parseFloat(en.mp_current) || 0) - 5);
        if (!en.cooldowns) en.cooldowns = {};
        en.cooldowns.teamup_cd = 3;
        if (en.refType === 'player' && s.players[en.refId]) {
          const pl = s.players[en.refId];
          pl.sheet.mp_current = en.mp_current;
          pl.sheet.sp_current = en.sp_current;
          if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        }
      };
      payCost(a);
      payCost(b);

      const bondRec = (a.refType === 'player' && b.refType === 'player') ? addBond(s, code, a.refId, b.refId, 2) : null;
      const bondMult = bondRec ? (1 + (bondRec.lv - 1) * 0.1) : 1;
      const fusion = (a.element && b.element) ? reactionFor(a.element, b.element) : null;
      const fusionMult = (fusion ? fusion.mult : 1.25) * bondMult;
      const roll = rollFormula('5d8+8');
      const dmg = Math.max(10, Math.round(roll.total * fusionMult));

      const curSh = Math.max(0, parseFloat(target.shield) || 0);
      const absorbed = Math.min(curSh, dmg);
      if (absorbed > 0) target.shield = curSh - absorbed;
      const nextHp = Math.max(0, (parseFloat(target.hp_current) || 0) - (dmg - absorbed));
      target.hp_current = nextHp;

      const comboName = str(label || (fusion ? `${fusion.icon} ${fusion.name} Showtime!` : '🌟 Astral Unity Finisher!'), 70);
      pushLog(s, code, {
        from: '🌟 TEAM-UP',
        type: 'damage',
        text: `🌟 DUET SHOWTIME! ${a.name} × ${b.name} melancarkan ${comboName} ke ${target.name}: 💥 ${dmg} DMG${fusion ? ` [Fusi ${fusion.icon} ${fusion.name} ×${fusion.mult}]` : ''}${absorbed ? ` (Shield −${absorbed})` : ''} → ${nextHp}/${target.hp_max} HP!`
      });
      io.to('room-' + code).emit('battle:teamup-fx', {
        heroA: a.name, heroB: b.name, comboName, targetName: target.name, dmg,
        fusion: fusion ? `${fusion.icon} ${fusion.name} ×${fusion.mult}` : '🌟 DUET COMBO'
      });
      io.to('room-' + code).emit('combat:fx', {
        actorId: a.id, actorName: `${a.name} × ${b.name}`, targetId: target.id, targetName: target.name,
        amount: -dmg, crit: true, hit: true, isUltimate: true,
        fxType: a.element || b.element || 'light', label: comboName, badge: '🌟 TEAM-UP!'
      });
      scheduleSave(code);
      broadcastBattle(s, code);
      cb && cb({ ok: true, dmg, comboName, nextHp });
    });

    // --- CRAFTING & ALKIMIA ---
    socket.on('player:craft', ({ code, playerId, recipeId }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const pl = s && pid && s.players[pid];
      const rec = s && s.crafting && s.crafting.recipes && s.crafting.recipes[recipeId];
      if (!pl || !rec) return cb && cb({ ok: false, error: 'Resep tidak ditemukan.' });
      const goldNeed = Math.max(0, parseInt(rec.gold, 10) || 0);
      if ((parseFloat(pl.sheet.gold) || 0) < goldNeed) return cb && cb({ ok: false, error: `Gold tidak cukup (butuh 🪙 ${goldNeed}).` });

      const inv = Array.isArray(pl.sheet.inventory) ? pl.sheet.inventory : [];
      // Cek kecukupan semua bahan
      for (const ing of (rec.ingredients || [])) {
        const totalHave = inv
          .filter(it => it && String(it.name || '').toLowerCase() === String(ing.name || '').toLowerCase())
          .reduce((acc, it) => acc + (parseInt(it.qty, 10) || 1), 0);
        if (totalHave < (parseInt(ing.qty, 10) || 1)) {
          return cb && cb({ ok: false, error: `Bahan "${ing.name}" kurang (butuh ×${ing.qty}, punyamu ×${totalHave}).` });
        }
      }
      // Kurangi bahan & gold
      for (const ing of (rec.ingredients || [])) {
        let need = parseInt(ing.qty, 10) || 1;
        for (let i = inv.length - 1; i >= 0 && need > 0; i--) {
          if (inv[i] && String(inv[i].name || '').toLowerCase() === String(ing.name || '').toLowerCase()) {
            const have = parseInt(inv[i].qty, 10) || 1;
            if (have <= need) { need -= have; inv.splice(i, 1); }
            else { inv[i].qty = have - need; need = 0; }
          }
        }
      }
      pl.sheet.gold = (parseFloat(pl.sheet.gold) || 0) - goldNeed;

      // Tambah hasil racikan ke inventory
      const out = rec.output || { name: rec.name, type: 'heal', formula: '2d6+4', qty: 1 };
      const existing = inv.find(it => it && it.name === out.name && it.type === out.type);
      if (existing) existing.qty = (parseInt(existing.qty, 10) || 1) + (parseInt(out.qty, 10) || 1);
      else inv.push(Object.assign({ id: genId('it') }, out));
      pl.sheet.inventory = inv;

      pushLog(s, code, { from: '⚗️ Crafting', type: 'heal', text: `⚗️ ${pl.sheet.nama_karakter || pl.name} berhasil meracik ${out.name} ×${out.qty || 1}!` });
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'magic' });
      scheduleSave(code);
      cb && cb({ ok: true, crafted: out.name });
    });

    socket.on('dm:recipe-save', ({ code, recipe }, cb) => {
      const s = dmGuard(code); if (!s || !recipe || !recipe.name) return cb && cb({ ok: false });
      if (!s.crafting) s.crafting = { recipes: {} };
      const id = recipe.id || genId('rec');
      s.crafting.recipes[id] = {
        id, name: str(recipe.name, 60), gold: Math.max(0, parseInt(recipe.gold, 10) || 0),
        ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.filter(x => x && x.name) : [],
        output: recipe.output || { name: str(recipe.name, 60), type: 'heal', formula: '2d6+4', qty: 1, desc: '' }
      };
      scheduleSave(code);
      io.to('room-' + code).emit('crafting:updated', s.crafting);
      cb && cb({ ok: true, id });
    });

    socket.on('dm:recipe-delete', ({ code, recipeId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (s.crafting && s.crafting.recipes) delete s.crafting.recipes[recipeId];
      scheduleSave(code);
      io.to('room-' + code).emit('crafting:updated', s.crafting);
      cb && cb({ ok: true });
    });

    // --- BUKU DUNIA: NPC & REPUTASI FRAKSI ---
    socket.on('dm:lore-npc-save', ({ code, npc }, cb) => {
      const s = dmGuard(code); if (!s || !npc || !npc.name) return cb && cb({ ok: false });
      if (!s.world) s.world = { npcs: {} };
      const id = npc.id || genId('wnpc');
      s.world.npcs[id] = {
        id,
        name: str(npc.name, 60),
        role: str(npc.role || 'Penduduk', 50),
        faction: str(npc.faction || 'Netral', 50),
        rep: Math.max(-100, Math.min(100, parseInt(npc.rep, 10) || 0)),
        notes: str(npc.notes || '', 260)
      };
      scheduleSave(code);
      io.to('room-' + code).emit('world:updated', s.world);
      cb && cb({ ok: true, id, npc: s.world.npcs[id] });
    });

    socket.on('dm:lore-npc-rep', ({ code, npcId, delta }, cb) => {
      const s = dmGuard(code); const n = s && s.world && s.world.npcs && s.world.npcs[npcId];
      if (!n) return cb && cb({ ok: false });
      n.rep = Math.max(-100, Math.min(100, (parseInt(n.rep, 10) || 0) + (parseInt(delta, 10) || 0)));
      pushLog(s, code, { from: '🎭 Reputasi', type: 'system', text: `Hubungan Party dengan ${n.name} (${n.faction}) berubah ${delta >= 0 ? '+' + delta : delta} → ${n.rep}!` });
      scheduleSave(code);
      io.to('room-' + code).emit('world:updated', s.world);
      cb && cb({ ok: true, rep: n.rep });
    });

    socket.on('dm:lore-npc-delete', ({ code, npcId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (s.world && s.world.npcs) delete s.world.npcs[npcId];
      scheduleSave(code);
      io.to('room-' + code).emit('world:updated', s.world);
      cb && cb({ ok: true });
    });

    // --- EKSPOR / IMPOR KARAKTER (.JSON) ---
    socket.on('player:import-sheet', ({ code, playerId, sheet }, cb) => {
      const s = sessions[code];
      const pid = playerId || socket.data.playerId;
      const pl = s && pid && s.players[pid];
      if (!pl || !sheet || typeof sheet !== 'object') return cb && cb({ ok: false, error: 'File karakter JSON tidak valid.' });
      if (s.rules && s.rules.sheetLocked) return cb && cb({ ok: false, error: '🔒 Sheet sedang dikunci oleh DM!' });
      const clean = Object.assign(blankSheet(pl.name), sheet);
      pl.sheet = clean;
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      syncPlayerToBattle(s, code, pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      pushLog(s, code, { from: '💾 Impor', type: 'system', text: `${pl.name} mengimpor karakter "${clean.nama_karakter || pl.name}" (LV ${clean.lv || 1})!` });
      scheduleSave(code);
      cb && cb({ ok: true, sheet: pl.sheet });
    });

    // --- GENERATOR DADAKAN UNTUK DM (HYBRID ONLINE Open5e D&D 5e API + OFFLINE FALLBACK!) ---
    const open5eCache = new Map();
    socket.on('dm:generate', async ({ code, kind, biome = 'hutan', tier = 1, query = '', useOnline = true }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      const qClean = str(query || '', 60).trim();

      const fetchOpen5e = async (endpoint) => {
        if (!useOnline) return null;
        if (open5eCache.has(endpoint)) return open5eCache.get(endpoint);
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 7500);
        try {
          const r = await fetch(`https://api.open5e.com/v1/${endpoint}`, {
            signal: ctrl.signal,
            headers: { 'User-Agent': 'AetheriaVTT/2.0' }
          });
          clearTimeout(tm);
          if (!r.ok) return null;
          const j = await r.json();
          if (open5eCache.size > 60) open5eCache.clear();
          open5eCache.set(endpoint, j);
          return j;
        } catch (_) {
          clearTimeout(tm);
          return null;
        }
      };

      const guessElement = (txt) => {
        const t = String(txt || '').toLowerCase();
        if (/fire|flame|magma|burn|pyro|inferno|ember|red dragon/.test(t)) return 'fire';
        if (/cold|frost|ice|winter|blizzard|white dragon|frozen/.test(t)) return 'ice';
        if (/lightning|thunder|storm|shock|blue dragon|electric/.test(t)) return 'lightning';
        if (/water|acid|sea|ocean|tidal|aqua/.test(t)) return 'water';
        if (/wind|air|gale|gust|tempest/.test(t)) return 'wind';
        if (/earth|stone|rock|quake|golem|sand/.test(t)) return 'earth';
        if (/radiant|holy|light|celestial|angel|sun|cure|heal/.test(t)) return 'light';
        if (/necrotic|shadow|dark|undead|vampire|demon|fiend|void|death/.test(t)) return 'dark';
        return '';
      };

      const extractDice = (txt, fallback = '1d8+2') => {
        const m = String(txt || '').match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)/i);
        return m ? m[1].replace(/\s+/g, '') : fallback;
      };

      // 1) ENCOUNTER / MONSTER D&D 5e ONLINE
      if (kind === 'encounter') {
        let ep = 'monsters/?limit=12';
        if (qClean) ep += `&name__icontains=${encodeURIComponent(qClean)}`;
        else {
          const crMap = { 1: pick(['1/4', '1/2', '1']), 2: pick(['2', '3']), 3: pick(['4', '5', '6']), 4: pick(['7', '8', '10']) };
          ep += `&document__slug=wotc-srd&cr=${encodeURIComponent(crMap[tier] || '2')}`;
        }
        const json = await fetchOpen5e(ep);
        if (json && Array.isArray(json.results) && json.results.length > 0) {
          const pool = json.results;
          const cnt = qClean ? Math.min(3, pool.length) : Math.min(pool.length, 2 + Math.floor(Math.random() * 2));
          const chosen = [];
          for (let i = 0; i < cnt; i++) {
            const m = qClean ? pool[i] : pick(pool);
            const actions = (m.actions || []).slice(0, 2).map(a => ({
              nama: str(a.name || 'Attack', 40),
              action: 'damage',
              formula: a.damage_dice ? `${a.damage_dice}${a.damage_bonus ? (a.damage_bonus > 0 ? `+${a.damage_bonus}` : a.damage_bonus) : ''}` : extractDice(a.desc, '1d8+2'),
              element: guessElement(`${m.name} ${a.name} ${a.desc}`)
            }));
            chosen.push({
              name: str(m.name, 50),
              cr: String(m.challenge_rating || '1'),
              type: str(m.type || 'Monster', 30),
              size: str(m.size || 'Medium', 20),
              hp_max: Math.max(8, parseInt(m.hit_points, 10) || 30),
              ac: Math.max(10, parseInt(m.armor_class, 10) || 13),
              element: guessElement(`${m.name} ${m.type} ${(m.actions || []).map(x => x.desc).join(' ')}`),
              skills: actions.length ? actions : [{ nama: 'Attack', action: 'damage', formula: '1d8+2', element: '' }]
            });
          }
          return cb && cb({ ok: true, kind: 'encounter', source: '🌐 Open5e D&D 5e SRD', data: { biome: qClean || biome, enemies: chosen } });
        }

        // Offline fallback
        const table = {
          hutan: [{ name: 'Dire Wolf', cr: '1', hp_max: 34, ac: 13, element: 'wind', skills: [{ nama: 'Bite', action: 'damage', formula: '2d6+3', element: '' }] }, { name: 'Forest Bandit', cr: '1/2', hp_max: 28, ac: 12, element: '', skills: [{ nama: 'Scimitar', action: 'damage', formula: '1d6+2', element: '' }] }, { name: 'Thorn Dryad', cr: '2', hp_max: 42, ac: 13, element: 'earth', skills: [{ nama: 'Vine Whip', action: 'damage', formula: '2d6+2', element: 'earth' }] }],
          gua: [{ name: 'Cave Troll', cr: '3', hp_max: 65, ac: 14, element: 'earth', skills: [{ nama: 'Claw Rend', action: 'damage', formula: '2d6+4', element: '' }] }, { name: 'Crystal Slime', cr: '1', hp_max: 36, ac: 11, element: 'ice', skills: [{ nama: 'Frost Acid', action: 'damage', formula: '1d8+2', element: 'ice' }] }, { name: 'Shadow Bat', cr: '1/2', hp_max: 24, ac: 14, element: 'dark', skills: [{ nama: 'Drain Bite', action: 'lifesteal', formula: '1d6+2', element: 'dark' }] }],
          kota: [{ name: 'Guild Assassin', cr: '3', hp_max: 45, ac: 15, element: 'dark', skills: [{ nama: 'Poison Blade', action: 'damage', formula: '2d6+3', element: 'dark' }] }, { name: 'Corrupt Guard', cr: '1', hp_max: 38, ac: 14, element: '', skills: [{ nama: 'Spear Thrust', action: 'damage', formula: '1d8+2', element: '' }] }, { name: 'Street Pyromancer', cr: '2', hp_max: 32, ac: 12, element: 'fire', skills: [{ nama: 'Fire Bolt', action: 'damage', formula: '2d6+2', element: 'fire' }] }],
          reruntuhan: [{ name: 'Bone Sentinel', cr: '2', hp_max: 48, ac: 14, element: 'dark', skills: [{ nama: 'Rusty Greatsword', action: 'damage', formula: '2d6+3', element: '' }] }, { name: 'Arcane Golem', cr: '4', hp_max: 72, ac: 15, element: 'lightning', skills: [{ nama: 'Thunder Slam', action: 'damage', formula: '2d8+4', element: 'lightning' }] }, { name: 'Cursed Wraith', cr: '3', hp_max: 40, ac: 13, element: 'ice', skills: [{ nama: 'Soul Chill', action: 'damage', formula: '2d6+3', element: 'ice' }] }]
        };
        const list = table[biome] || table.hutan;
        const count = 2 + Math.floor(Math.random() * 2);
        const enemies = Array.from({ length: count }, (_, i) => Object.assign({}, pick(list), { name: `${pick(list).name} ${i + 1}` }));
        return cb && cb({ ok: true, kind: 'encounter', source: '📦 Offline', data: { biome, enemies } });
      }

      // 2) MAGIC ITEM / LOOT D&D 5e ONLINE
      if (kind === 'loot') {
        const lv = Math.max(1, Math.min(4, parseInt(tier, 10) || 1));
        const gold = (30 + Math.floor(Math.random() * 50)) * lv;
        const page = qClean ? 1 : (1 + Math.floor(Math.random() * 8));
        const ep = qClean
          ? `magicitems/?limit=10&name__icontains=${encodeURIComponent(qClean)}`
          : `magicitems/?limit=15&page=${page}`;
        const json = await fetchOpen5e(ep);
        if (json && Array.isArray(json.results) && json.results.length > 0) {
          const it1 = qClean ? json.results[0] : pick(json.results);
          const it2 = json.results.length > 1 ? (qClean ? json.results[1] : pick(json.results)) : null;
          const mapItem = (m) => {
            const desc = str(m.desc || '', 220);
            const isHeal = /heal|regain|hit points/i.test(desc);
            const isDmg = /damage/i.test(desc);
            return {
              name: str(m.name, 60),
              qty: 1,
              rarity: str(m.rarity || 'rare', 20),
              type: isHeal ? 'heal' : (isDmg ? 'damage' : 'misc'),
              formula: (isHeal || isDmg) ? extractDice(desc, '2d6+2') : '',
              desc
            };
          };
          const items = [mapItem(it1), ...(it2 && it2.name !== it1.name ? [mapItem(it2)] : [])];
          const rarTxt = String(it1.rarity || '').toLowerCase();
          const chestRar = rarTxt.includes('legendary') ? 'legendary' : (rarTxt.includes('very rare') ? 'epic' : (rarTxt.includes('rare') ? 'rare' : 'common'));
          return cb && cb({ ok: true, kind: 'loot', source: '🌐 Open5e D&D 5e SRD', data: { title: qClean ? `Loot: ${qClean}` : `Harta: ${it1.name}`, rarity: chestRar, gold, items } });
        }

        const pool = [
          { name: 'Potion of Healing', qty: 2, type: 'heal', formula: '2d4+2', desc: 'Pulihkan HP instan.' },
          { name: 'Ember Core', qty: 2, type: 'misc', formula: '', desc: 'Bahan crafting api.' },
          { name: 'Frost Shard', qty: 2, type: 'misc', formula: '', desc: 'Bahan crafting es.' },
          { name: 'Healing Herb', qty: 3, type: 'misc', formula: '', desc: 'Bahan crafting potion.' },
          { name: 'Aether Mana Elixir', qty: 1, type: 'mana_regen', formula: '2d6+2', desc: 'Pulihkan MP.' }
        ];
        return cb && cb({ ok: true, kind: 'loot', source: '📦 Offline', data: { title: pick(['Peti Petualang Hilang', 'Harta Karun Kuno', 'Rampasan Bandit']), rarity: lv >= 3 ? 'epic' : (lv === 2 ? 'rare' : 'common'), gold, items: [pick(pool), pick(pool)] } });
      }

      // 3) SPELL / JURUS D&D 5e ONLINE (1-klik berikan sebagai Skill ke Player!)
      if (kind === 'spell') {
        const page = qClean ? 1 : (1 + Math.floor(Math.random() * 12));
        const ep = qClean ? `spells/?limit=8&name__icontains=${encodeURIComponent(qClean)}` : `spells/?limit=15&page=${page}`;
        const json = await fetchOpen5e(ep);
        if (json && Array.isArray(json.results) && json.results.length > 0) {
          const sp = qClean ? json.results[0] : pick(json.results);
          const desc = str(sp.desc || '', 320);
          const isHeal = /regain|heal|hit points/i.test(desc);
          const isAoe = /each creature|sphere|radius|cone|line|cube/i.test(desc);
          const lvNum = Math.max(0, parseInt(sp.level_int, 10) || 1);
          const elem = guessElement(`${sp.name} ${sp.school} ${desc}`);
          return cb && cb({
            ok: true, kind: 'spell', source: '🌐 Open5e D&D 5e SRD',
            data: {
              nama: str(sp.name, 55),
              level: sp.level || `Level ${lvNum}`,
              school: sp.school || 'Evocation',
              action: isHeal ? 'heal' : 'damage',
              targetScope: isAoe ? (isHeal ? 'all_allies' : 'all_enemies') : 'single',
              formula: extractDice(desc, `${Math.max(1, lvNum + 1)}d6`),
              mp_cost: Math.max(2, lvNum * 2),
              cooldown: lvNum >= 3 ? 2 : 0,
              element: elem,
              desc
            }
          });
        }
        return cb && cb({
          ok: true, kind: 'spell', source: '📦 Offline',
          data: { nama: 'Arcane Nova', level: 'Level 3', school: 'Evocation', action: 'damage', targetScope: 'all_enemies', formula: '3d8+4', mp_cost: 6, cooldown: 2, element: 'lightning', desc: 'Ledakan petir sihir menghantam semua musuh di area.' }
        });
      }

      // 4) NPC DADAKAN (Online Races Open5e + Variasi Fantasi!)
      if (kind === 'npc') {
        let races = ['Manusia', 'High Elf', 'Dwarf', 'Tiefling', 'Oni-Kin', 'Halfling', 'Dragonborn'];
        let src = '📦 Offline';
        const rJson = await fetchOpen5e('races/?limit=20');
        if (rJson && Array.isArray(rJson.results) && rJson.results.length) {
          races = rJson.results.map(r => r.name);
          src = '🌐 Open5e D&D 5e SRD';
        }
        const names = ['Aldric', 'Seraphina', 'Kaelen', 'Mireille', 'Bramwell', 'Yuki', 'Dorian', 'Talia', 'Ronan', 'Elara', 'Vesper', 'Thorne', 'Lyanna', 'Caspian'];
        const roles = ['Pandai Besi', 'Pedagang Rempah', 'Penjaga Gerbang', 'Alkemis Keliling', 'Mata-Mata Kerajaan', 'Bard Pengelana', 'Pendeta Kuil', 'Pemburu Monster'];
        const quirks = ['Selalu berbicara sambil memutar koin emas', 'Takut banget sama kucing hitam', 'Punya tawa yang menggelegar keras', 'Suka lupa nama orang tapi hafal wajahnya', 'Selalu mencatat setiap ucapan di buku kecil', 'Selalu mencicipi rempah aneh di sakunya'];
        const secrets = ['Diam-diam menyembunyikan peta harta kuno di sepatunya', 'Mantan anggota guild pembunuh bayaran yang pensiun', 'Berutang besar pada sindikat bawah tanah kota', 'Sebenarnya mata-mata dari kerajaan tetangga', 'Mengetahui jalan rahasia menuju ruang Boss'];
        return cb && cb({ ok: true, kind: 'npc', source: src, data: { name: `${pick(names)}`, race: pick(races), role: pick(roles), quirk: pick(quirks), secret: pick(secrets), faction: pick(['Guild Petualang', 'Kerajaan Aetheria', 'Pedagang Bebas', 'Kultus Bayangan']) } });
      }

      // 5) TAVERN & RUMOR QUEST
      const tNames = ['Kedai Naga Terbang', 'Tavern Gelas Emas', 'Penginapan Bintang Utara', 'Warung Pedang Patah', 'Lentera Merah Tavern'];
      const drinks = ['Ale Madu Api (5 Gold)', 'Anggur Bulan Perak (8 Gold)', 'Teh Akar Elf (4 Gold)', 'Sup Daging Wyvern (10 Gold)'];
      const rumors = [
        { title: 'Misteri Sumur Bercahaya', desc: 'Warga mendengar nyanyian aneh dari sumur tua di pinggir desa tiap tengah malam.' },
        { title: 'Karavan Pedagang Hilang', desc: 'Karavan pembawa Ember Core hilang di jalur hutan timur sejak 2 hari lalu.' },
        { title: 'Sayembara Kepala Goblin Raja', desc: 'Kepala desa menawarkan 200 Gold bagi siapa saja yang mengusir Goblin dari gua utara.' },
        { title: 'Artefak Terkutuk di Menara', desc: 'Cahaya ungu menyala dari puncak menara terbengkalai — kabarnya ada peti Legendary di sana!' }
      ];
      return cb && cb({ ok: true, kind: 'tavern', source: '📦 Offline', data: { name: pick(tNames), drink: pick(drinks), rumor: pick(rumors) } });
    });

    // DM bisa langsung menghadiahkan Skill/Spell hasil Generator Online ke salah satu Player!
    socket.on('dm:grant-skill', ({ code, playerId, skill }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl || !skill || !skill.nama) return cb && cb({ ok: false });
      if (!Array.isArray(pl.sheet.skills)) pl.sheet.skills = [];
      pl.sheet.skills.push(Object.assign({ id: genId('sk'), cat: 'active', approved: true }, skill));
      pushLog(s, code, { from: '✨ Hadiah DM', type: 'heal', text: `DM memberikan jurus/mantra "${skill.nama}" kepada ${pl.sheet.nama_karakter || pl.name}!` });
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code);
      cb && cb({ ok: true });
    });

    socket.on('dm:boss-set', ({ code, boss }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (!boss || boss.visible === false) s.bossBar = null;
      else s.bossBar = {
        visible: true,
        entryId: boss.entryId || '',
        title: str(boss.title || 'Boss', 80),
        subtitle: str(boss.subtitle || '', 120),
        phase: Math.max(1, parseInt(boss.phase, 10) || 1),
        maxPhase: Math.max(1, Math.min(5, parseInt(boss.maxPhase, 10) || 2)),
        color: boss.color || 'crimson',
        hp_current: parseFloat(boss.hp_current) || 200,
        hp_max: Math.max(1, parseFloat(boss.hp_max) || 200)
      };
      scheduleSave(code);
      io.to('room-' + code).emit('boss:updated', bossOut(s));
      cb && cb({ ok: true, bossBar: bossOut(s) });
    });

    socket.on('dm:boss-phase', ({ code, phase, subtitle, healPct }, cb) => {
      const s = dmGuard(code); if (!s || !s.bossBar) return cb && cb({ ok: false });
      s.bossBar.phase = Math.max(1, Math.min(s.bossBar.maxPhase || 5, parseInt(phase, 10) || (s.bossBar.phase + 1)));
      if (subtitle !== undefined) s.bossBar.subtitle = str(subtitle, 120);
      const hpPct = parseFloat(healPct) || 0;
      if (hpPct > 0 && s.bossBar.entryId && s.battle.entries[s.bossBar.entryId]) {
        const en = s.battle.entries[s.bossBar.entryId];
        en.hp_current = Math.round((parseFloat(en.hp_max) || 100) * Math.min(100, hpPct) / 100);
        broadcastBattle(s, code);
      }
      const out = bossOut(s);
      pushLog(s, code, { from: '👑 BOSS', type: 'narrative', text: `${out.title} memasuki Fase ${out.phase}${out.subtitle ? ' — ' + out.subtitle : ''}!` });
      scheduleSave(code);
      io.to('room-' + code).emit('boss:updated', out);
      io.to('room-' + code).emit('boss:phase-fx', out);
      cb && cb({ ok: true, bossBar: out });
    });

    socket.on('dm:battle-mvp', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const list = Object.values(s.battle.mvp || {});
      const top = (fn) => { const a = list.filter(x => fn(x) > 0).sort((x, y) => fn(y) - fn(x)); return a[0] ? { name: a[0].name, val: fn(a[0]) } : null; };
      const mvp = { rounds: s.battle.round || 1, topDmg: top(x => x.dmg), topHeal: top(x => x.heal), topCrits: top(x => x.crits), topTank: top(x => x.taken), topKills: top(x => x.kills), leaderboard: list.sort((a, b) => (b.dmg + b.heal) - (a.dmg + a.heal)).slice(0, 8), ts: Date.now() };
      io.to('room-' + code).emit('battle:mvp', mvp);
      cb && cb({ ok: true, mvp });
    });

    // --- BATTLE MAP, FOG, TOKENS & PING ---
    socket.on('dm:map-add', ({ code, name }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const m = newMap(str(name || 'Map Baru', 40));
      s.maps[m.id] = m; s.activeMapId = m.id;
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true, mapId: m.id });
    });
    socket.on('dm:map-switch', ({ code, mapId }, cb) => {
      const s = dmGuard(code); if (!s || !s.maps[mapId]) return cb && cb({ ok: false });
      s.activeMapId = mapId;
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true });
    });
    socket.on('dm:map-delete', ({ code, mapId }, cb) => {
      const s = dmGuard(code); if (!s || !s.maps[mapId]) return cb && cb({ ok: false, error: 'Peta tidak ditemukan.' });
      const keys = Object.keys(s.maps);
      if (keys.length <= 1) return cb && cb({ ok: false, error: 'Minimal harus tersisa 1 peta utama!' });
      delete s.maps[mapId];
      if (s.activeMapId === mapId) s.activeMapId = Object.keys(s.maps)[0];
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true, activeMapId: s.activeMapId });
    });
    socket.on('dm:map-rename', ({ code, mapId, name }, cb) => {
      const s = dmGuard(code); if (!s || !s.maps[mapId]) return cb && cb({ ok: false });
      s.maps[mapId].name = str(name || 'Peta', 40).trim() || 'Peta';
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true, name: s.maps[mapId].name });
    });
    socket.on('dm:map-update', ({ code, patch }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const m = activeMap(s);
      if (patch.imageUrl && String(patch.imageUrl).length > 7 * 1024 * 1024) return cb && cb({ ok: false, error: 'Gambar terlalu besar (maks 5 MB).' });
      ['name', 'imageUrl', 'gridCols', 'gridFt', 'gridVisible', 'snap', 'fogEnabled', 'torchEnabled', 'torchRadius'].forEach(k => {
        if (patch[k] !== undefined) m[k] = patch[k];
      });
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true });
    });
    socket.on('dm:fog-paint', ({ code, cells, reveal }) => {
      const s = dmGuard(code); if (!s) return;
      const m = activeMap(s);
      if (!m.fogRevealed) m.fogRevealed = {};
      (cells || []).forEach(k => { if (reveal) m.fogRevealed[k] = true; else delete m.fogRevealed[k]; });
      scheduleSave(code); broadcastMap(s, code);
    });
    socket.on('dm:fog-reset', ({ code }) => {
      const s = dmGuard(code); if (!s) return;
      activeMap(s).fogRevealed = {};
      scheduleSave(code); broadcastMap(s, code);
    });
    // Interactive Tactical AoE Zone on Battle Map (visible to DM, Player, and TV!)
    socket.on('map:aoe-set', ({ code, aoe }) => {
      const s = sessions[code]; if (!s) return;
      const m = activeMap(s);
      m.aoeZone = aoe ? {
        x: Math.max(0, Math.min(100, parseFloat(aoe.x) || 50)),
        y: Math.max(0, Math.min(100, parseFloat(aoe.y) || 50)),
        radiusFt: Math.max(5, Math.min(60, parseInt(aoe.radiusFt, 10) || 20)),
        element: aoe.element || 'fire',
        by: str(aoe.by || '', 40)
      } : null;
      broadcastMap(s, code);
    });
    socket.on('token:add', ({ code, token }, cb) => {
      const s = dmGuard(code); if (!s || !token) return cb && cb({ ok: false });
      const m = activeMap(s);
      const id = genId('tok');
      m.tokens[id] = {
        id, label: str(token.label || 'Token', 30), color: token.color || '#38bdf8',
        type: token.type || 'ally', ownerId: token.ownerId || '',
        x: Math.max(2, Math.min(98, parseFloat(token.x) || 50)),
        y: Math.max(2, Math.min(98, parseFloat(token.y) || 50)),
        size: parseFloat(token.size) || 1,
        layer: token.layer || 'normal',
        imageUrl: token.imageUrl || '',
        auraRadius: parseFloat(token.auraRadius) || 0,
        auraColor: token.auraColor || '#f4d68c',
        elevation: parseInt(token.elevation, 10) || 0,
        speed: parseInt(token.speed, 10) || 30
      };
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true, id });
    });
    socket.on('token:move', ({ code, tokenId, x, y }) => {
      const s = sessions[code]; if (!s) return;
      const m = activeMap(s); const t = m.tokens[tokenId];
      if (!t) return;
      if (socket.data.role !== 'dm' && t.ownerId !== socket.data.playerId) return;
      t.x = Math.max(1, Math.min(99, parseFloat(x) || 50));
      t.y = Math.max(1, Math.min(99, parseFloat(y) || 50));
      // A2) Dynamic Torch: otomatis sibak Fog of War di sekitar token pemain saat digeser!
      revealTorchForToken(m, t);
      // Cek apakah token mendarat di atas Petak Elemen / Hazard!
      const en = Object.values(s.battle?.entries || {}).find(e =>
        (t.summonEntryId && t.summonEntryId === e.id)
        || (e.refType === 'player' && t.ownerId === e.refId && !t.summonEntryId)
        || String(t.label || t.name || '').toLowerCase() === String(e.name || '').toLowerCase()
      );
      if (en) applyMapHazardsForEntry(s, code, en, t);
      // A4) Cek apakah token menginjak Objek Interaktif / Jebakan di Peta!
      const moverPl = t.ownerId && s.players[t.ownerId];
      Object.values(m.triggers || {}).forEach(trg => {
        if (!trg || trg.triggered) return;
        const dist = Math.hypot((t.x - trg.x) * 16, (t.y - trg.y) * 9);
        if (dist <= 65) {
          activateMapTrigger(s, code, m, trg, moverPl, t.label || 'Token');
        }
      });
      scheduleSave(code); broadcastMap(s, code);
    });
    // DM Petak Elemen / Hazard di Peta (Api / Air / Es / Racun / Heal)
    socket.on('dm:hazard-add', ({ code, hazard }, cb) => {
      const s = dmGuard(code); if (!s || !hazard) return cb && cb({ ok: false });
      const m = activeMap(s);
      if (!m.hazards) m.hazards = {};
      const id = genId('hz');
      m.hazards[id] = {
        id,
        kind: ['fire', 'water', 'ice', 'poison', 'heal'].includes(hazard.kind) ? hazard.kind : 'fire',
        x: Math.max(2, Math.min(98, parseFloat(hazard.x) || 50)),
        y: Math.max(2, Math.min(98, parseFloat(hazard.y) || 50)),
        radiusFt: Math.max(5, Math.min(40, parseInt(hazard.radiusFt, 10) || 15))
      };
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true, id, hazard: m.hazards[id] });
    });
    socket.on('dm:hazard-remove', ({ code, hazardId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const m = activeMap(s);
      if (m.hazards) delete m.hazards[hazardId];
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true });
    });
    socket.on('dm:hazard-clear', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      activeMap(s).hazards = {};
      scheduleSave(code); broadcastMap(s, code);
      cb && cb({ ok: true });
    });
    socket.on('token:update', ({ code, tokenId, patch }) => {
      const s = sessions[code]; if (!s) return;
      const m = activeMap(s); const t = m.tokens[tokenId];
      if (!t) return;
      if (socket.data.role !== 'dm' && t.ownerId !== socket.data.playerId) return;
      Object.assign(t, patch || {});
      scheduleSave(code); broadcastMap(s, code);
    });
    socket.on('token:remove', ({ code, tokenId }) => {
      const s = dmGuard(code); if (!s) return;
      delete activeMap(s).tokens[tokenId];
      scheduleSave(code); broadcastMap(s, code);
    });
    socket.on('map:ping', ({ code, x, y, color, from }) => {
      if (!sessions[code]) return;
      io.to('room-' + code).emit('map:ping', { x, y, color: color || '#f4d68c', from: str(from || '', 40), id: genId('pg') });
    });

    // --- GROUP SKILL CHECK ---
    socket.on('dm:check-start', ({ code, label, ability, kind, dc, dcSecret, note, targetIds }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false, error: 'Hanya DM.' });
      const all = Object.values(s.players || {});
      const wanted = Array.isArray(targetIds) && targetIds.length ? all.filter(p => targetIds.includes(p.id)) : all;
      if (!wanted.length) return cb && cb({ ok: false, error: 'Belum ada pemain di sesi.' });
      const parsedDc = (dc === '' || dc == null) ? null : Math.max(1, Math.min(50, parseInt(dc, 10) || 12));
      s.activeCheck = {
        id: genId('chk'), label: str(label || 'Skill Check', 70), ability: ability || '', kind: kind || 'skill',
        dc: parsedDc, dcSecret: !!dcSecret, revealed: false, note: str(note || '', 200),
        targetIds: wanted.map(p => p.id),
        targets: wanted.map(p => ({ id: p.id, name: p.sheet.nama_karakter || p.name })),
        results: {}, createdAt: Date.now()
      };
      pushLog(s, code, { from: '🎯 DM Check', type: 'system', text: `DM meminta ${s.activeCheck.label}${parsedDc != null ? (dcSecret ? ' (DC Rahasia)' : ` (DC ${parsedDc})`) : ''}` });
      scheduleSave(code); broadcastCheck(s, code);
      cb && cb({ ok: true, check: checkOut(s.activeCheck, true) });
    });
    socket.on('player:check-roll', ({ code, playerId, checkId, adv, bonusMod }, cb) => {
      const s = sessions[code]; const chk = s && s.activeCheck;
      const pid = playerId || socket.data.playerId;
      const pl = pid && s && s.players[pid];
      if (!chk || !pl || (checkId && chk.id !== checkId) || chk.results[pid]) return cb && cb({ ok: false, error: 'Check tidak valid / sudah roll.' });
      const baseMod = chk.ability ? rawAbilityMod(pl.sheet, chk.ability) : 0;
      const mod = baseMod + Math.max(-20, Math.min(20, parseInt(bonusMod, 10) || 0));
      const r = rollFormula(`1d20${mod >= 0 ? '+' + mod : mod}`, adv || '');
      const pass = chk.dc != null ? r.total >= chk.dc : null;
      const name = pl.sheet.nama_karakter || pl.name;
      chk.results[pid] = { playerId: pid, name, total: r.total, raw: r.rawDie, mod, adv: r.adv, nat20: r.nat20, nat1: r.nat1, pass, ts: Date.now() };
      pushLog(s, code, { from: name, type: 'roll', text: `🎯 ${chk.label}: ${r.formula} = ${r.total} (${r.detail})${r.nat20 ? ' 🌟 NAT 20!' : (r.nat1 ? ' 💀 NAT 1!' : '')}` });
      io.to('room-' + code).emit('dice:rolled', Object.assign({ from: name, label: chk.label }, r));
      scheduleSave(code); broadcastCheck(s, code);
      cb && cb({ ok: true, result: checkOut(chk, false).results[pid] });
    });
    socket.on('dm:check-reveal', ({ code }, cb) => {
      const s = dmGuard(code); if (!s || !s.activeCheck) return cb && cb({ ok: false });
      s.activeCheck.revealed = true;
      scheduleSave(code);
      io.to('room-' + code).emit('check:updated', checkOut(s.activeCheck, true));
      cb && cb({ ok: true });
    });
    socket.on('dm:check-close', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.activeCheck = null;
      scheduleSave(code);
      io.to('room-' + code).emit('check:updated', null);
      cb && cb({ ok: true });
    });

    // --- TABLE TOOLS: TIMER, POLL, CHEST, LOCKPICK ---
    socket.on('dm:turn-timer-config', ({ code, sec }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.turnTimerSec = Math.max(0, Math.min(600, parseInt(sec, 10) || 0));
      scheduleSave(code); io.to('room-' + code).emit('turn-timer:config', s.turnTimerSec);
      cb && cb({ ok: true, sec: s.turnTimerSec });
    });
    socket.on('dm:timer-set', ({ code, timer }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (!timer || timer.action === 'stop') s.timer = null;
      else if (timer.action === 'pause' && s.timer) { s.timer.paused = true; s.timer.remainingSec = Math.max(0, Math.ceil((s.timer.endsAt - Date.now()) / 1000)); }
      else if (timer.action === 'resume' && s.timer) { s.timer.paused = false; s.timer.endsAt = Date.now() + (s.timer.remainingSec || 0) * 1000; }
      else {
        const dur = Math.max(5, Math.min(3600, parseInt(timer.durationSec, 10) || 60));
        s.timer = { kind: 'countdown', label: str(timer.label || '⏳ Hitung Mundur', 80), durationSec: dur, endsAt: Date.now() + dur * 1000, paused: false, remainingSec: dur };
      }
      scheduleSave(code); io.to('room-' + code).emit('timer:updated', s.timer);
      cb && cb({ ok: true, timer: s.timer });
    });
    socket.on('dm:poll-start', ({ code, question, options }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const opts = (options || []).map(o => str(o, 80).trim()).filter(Boolean).slice(0, 6);
      if (!question || opts.length < 2) return cb && cb({ ok: false, error: 'Minimal 2 pilihan.' });
      s.poll = { id: genId('poll'), question: str(question, 160), options: opts.map((text, i) => ({ id: 'o' + i, text })), votes: {}, closed: false };
      scheduleSave(code); io.to('room-' + code).emit('poll:updated', s.poll);
      cb && cb({ ok: true, poll: s.poll });
    });
    socket.on('player:poll-vote', ({ code, playerId, optionId }, cb) => {
      const s = sessions[code]; const pid = playerId || socket.data.playerId;
      if (!s || !s.poll || s.poll.closed || !s.players[pid]) return cb && cb({ ok: false });
      s.poll.votes[pid] = { optionId, name: s.players[pid].sheet.nama_karakter || s.players[pid].name };
      scheduleSave(code); io.to('room-' + code).emit('poll:updated', s.poll);
      cb && cb({ ok: true });
    });
    socket.on('dm:poll-close', ({ code, clear }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      if (clear || !s.poll) s.poll = null; else s.poll.closed = true;
      scheduleSave(code); io.to('room-' + code).emit('poll:updated', s.poll);
      cb && cb({ ok: true });
    });
    socket.on('dm:chest-send', ({ code, targetPlayerId, title, rarity, gold, items, toStash }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      const tp = targetPlayerId && s.players[targetPlayerId] ? s.players[targetPlayerId] : null;
      s.activeChest = {
        id: genId('ch'), title: str(title || 'Peti Harta', 80), rarity: rarity || 'rare',
        gold: Math.max(0, parseInt(gold, 10) || 0),
        items: (items || []).filter(i => i && i.name).slice(0, 10),
        targetPlayerId: tp ? tp.id : '', targetName: tp ? (tp.sheet.nama_karakter || tp.name) : 'Party',
        toStash: !!toStash || !tp, claimedBy: null
      };
      scheduleSave(code); io.to('room-' + code).emit('chest:updated', s.activeChest);
      cb && cb({ ok: true, chest: s.activeChest });
    });
    socket.on('player:chest-claim', ({ code, playerId, chestId }, cb) => {
      const s = sessions[code]; const ch = s && s.activeChest; const pid = playerId || socket.data.playerId;
      const pl = pid && s && s.players[pid];
      if (!ch || !pl || ch.claimedBy || (chestId && ch.id !== chestId)) return cb && cb({ ok: false, error: 'Peti sudah dibuka.' });
      const opener = pl.sheet.nama_karakter || pl.name;
      ch.claimedBy = opener;
      if (ch.toStash) {
        s.stash.gold = (s.stash.gold || 0) + ch.gold;
        ch.items.forEach(it => { const sid = genId('st'); s.stash.items[sid] = { id: sid, name: it.name, qty: it.qty || 1, by: opener }; });
        io.to('room-' + code).emit('stash:updated', s.stash);
      } else {
        pl.sheet.gold = (parseFloat(pl.sheet.gold) || 0) + ch.gold;
        ch.items.forEach(it => pl.sheet.inventory.push({ id: genId('it'), name: it.name, qty: it.qty || 1, type: 'misc', formula: '', desc: 'Dari ' + ch.title }));
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        io.to('room-' + code).emit('players:updated', publicPlayers(s));
      }
      pushLog(s, code, { from: '🧰 Loot', type: 'narrative', text: `${opener} membuka ${ch.title} [${ch.rarity.toUpperCase()}]!` });
      scheduleSave(code); io.to('room-' + code).emit('chest:updated', ch);
      cb && cb({ ok: true, chest: ch });
    });
    socket.on('dm:chest-clear', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.activeChest = null; scheduleSave(code); io.to('room-' + code).emit('chest:updated', null); cb && cb({ ok: true });
    });
    socket.on('dm:lockpick-start', ({ code, playerId, title, kind, difficulty, trapDmg, rewardNote }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl) return cb && cb({ ok: false, error: 'Pilih player.' });
      const diff = ['easy', 'medium', 'hard', 'master'].includes(difficulty) ? difficulty : 'medium';
      s.activeLockpick = {
        id: genId('lp'), playerId: pl.id, playerName: pl.sheet.nama_karakter || pl.name,
        title: str(title || 'Buka Kunci', 80), kind: kind === 'trap' ? 'trap' : 'lock', difficulty: diff,
        dexMod: rawAbilityMod(pl.sheet, 'dex'),
        pinsNeeded: diff === 'easy' ? 2 : (diff === 'medium' ? 3 : (diff === 'hard' ? 4 : 5)),
        maxFails: diff === 'master' ? 2 : 3, trapDmg: str(trapDmg || '', 24), rewardNote: str(rewardNote || '', 160), status: 'active'
      };
      scheduleSave(code); io.to('room-' + code).emit('lockpick:updated', s.activeLockpick);
      cb && cb({ ok: true, challenge: s.activeLockpick });
    });
    socket.on('player:lockpick-result', ({ code, playerId, success, hits }, cb) => {
      const s = sessions[code]; const lp = s && s.activeLockpick; const pid = playerId || socket.data.playerId;
      if (!lp || lp.status !== 'active' || lp.playerId !== pid) return cb && cb({ ok: false });
      lp.status = success ? 'success' : 'fail'; lp.hits = parseInt(hits, 10) || 0; lp.dmgReport = '';
      if (!success && lp.trapDmg && s.players[pid]) {
        const dmg = Math.max(0, rollFormula(lp.trapDmg).total);
        const pl = s.players[pid];
        pl.sheet.current_hp = Math.max(0, (parseFloat(pl.sheet.current_hp) || 0) - dmg);
        lp.dmgReport = `💥 Jebakan meledak: −${dmg} HP!`;
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        syncPlayerToBattle(s, code, pl);
        io.to('room-' + code).emit('players:updated', publicPlayers(s));
      }
      pushLog(s, code, { from: '🔓 Lockpick', type: 'system', text: `${lp.playerName} ${success ? 'BERHASIL' : 'GAGAL'} pada "${lp.title}". ${lp.dmgReport}` });
      scheduleSave(code); io.to('room-' + code).emit('lockpick:updated', lp);
      cb && cb({ ok: true, challenge: lp });
    });
    socket.on('dm:lockpick-close', ({ code }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.activeLockpick = null; scheduleSave(code); io.to('room-' + code).emit('lockpick:updated', null); cb && cb({ ok: true });
    });

    // --- ATMOSPHERE, AMBIENCE & SFX ---
    socket.on('dm:atmosphere-set', ({ code, atmosphere }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.atmosphere = Object.assign({ weather: 'none', intensity: 60, tint: 'none' }, atmosphere || {});
      scheduleSave(code); io.to('room-' + code).emit('atmosphere:updated', s.atmosphere);
      cb && cb({ ok: true, atmosphere: s.atmosphere });
    });
    socket.on('dm:ambience-set', ({ code, layers, master }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.ambience = { layers: Object.assign({ rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 }, layers || {}), master: master ?? 0.7 };
      scheduleSave(code); io.to('room-' + code).emit('ambience:updated', s.ambience);
      cb && cb({ ok: true, ambience: s.ambience });
    });
    socket.on('dm:sfx-play', ({ code, sfx }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      io.to('room-' + code).emit('sfx:trigger', { sfx, ts: Date.now() });
      cb && cb({ ok: true });
    });

    // --- SHOP, STASH & STORY ---
    socket.on('dm:shop-save', ({ code, item }, cb) => {
      const s = dmGuard(code); if (!s || !item || !item.name) return cb && cb({ ok: false });
      const id = item.id || genId('sh');
      s.shop.items[id] = { id, name: str(item.name, 80), price: Math.max(0, parseFloat(item.price) || 0), type: item.type || 'misc', formula: str(item.formula || '', 40), stock: item.stock === '' ? '' : parseInt(item.stock, 10), desc: str(item.desc || '', 200) };
      scheduleSave(code); io.to('room-' + code).emit('shop:updated', s.shop);
      cb && cb({ ok: true, item: s.shop.items[id] });
    });
    socket.on('dm:shop-delete', ({ code, itemId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      delete s.shop.items[itemId]; scheduleSave(code); io.to('room-' + code).emit('shop:updated', s.shop); cb && cb({ ok: true });
    });
    socket.on('player:buy-item', ({ code, playerId, itemId, qty }, cb) => {
      const s = sessions[code]; const pid = playerId || socket.data.playerId;
      const pl = s && s.players[pid]; const it = s && s.shop.items[itemId];
      if (!pl || !it) return cb && cb({ ok: false, error: 'Item tidak ditemukan.' });
      const q = Math.max(1, parseInt(qty, 10) || 1);
      const effShop = effectiveSheetStats(pl.sheet, s);
      const fameDisc = s.partyFame ? ((s.partyFame.wanted >= 2 ? -s.partyFame.wanted * 5 : (s.partyFame.fame >= 25 ? 10 : 0))) : 0;
      const goldRuleDisc = passiveVal(pl, 'golden_rule') > 0 ? 10 : 0;
      const disc = (effShop.shop_discount_pct || 0) + fameDisc + goldRuleDisc;
      const unit = Math.round(it.price * Math.max(0.45, 1 - disc / 100) * 100) / 100;
      const total = unit * q;
      if ((parseFloat(pl.sheet.gold) || 0) < total) return cb && cb({ ok: false, error: 'Gold tidak cukup.' });
      pl.sheet.gold = Math.round(((parseFloat(pl.sheet.gold) || 0) - total) * 100) / 100;
      pl.sheet.inventory.push({ id: genId('it'), name: it.name, qty: q, type: it.type || 'misc', formula: it.formula || '', desc: it.desc || '' });
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      scheduleSave(code); cb && cb({ ok: true, gold: pl.sheet.gold });
    });
    socket.on('stash:add', ({ code, name, qty }, cb) => {
      const s = sessions[code]; if (!s || !name) return cb && cb({ ok: false });
      const id = genId('st');
      s.stash.items[id] = { id, name: str(name, 80), qty: Math.max(1, parseInt(qty, 10) || 1), by: socket.data.role === 'dm' ? 'DM' : 'Party' };
      scheduleSave(code); io.to('room-' + code).emit('stash:updated', s.stash); cb && cb({ ok: true });
    });
    socket.on('stash:take', ({ code, playerId, itemId }, cb) => {
      const s = sessions[code]; const pid = playerId || socket.data.playerId;
      const pl = s && s.players[pid]; const it = s && s.stash.items[itemId];
      if (!pl || !it) return cb && cb({ ok: false });
      pl.sheet.inventory.push({ id: genId('it'), name: it.name, qty: it.qty || 1, type: 'misc', formula: '', desc: 'Dari Tas Party' });
      delete s.stash.items[itemId];
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      scheduleSave(code); io.to('room-' + code).emit('stash:updated', s.stash); cb && cb({ ok: true });
    });
    socket.on('stash:gold', ({ code, amount }, cb) => {
      const s = sessions[code]; if (!s) return cb && cb({ ok: false });
      s.stash.gold = Math.max(0, (s.stash.gold || 0) + (parseInt(amount, 10) || 0));
      scheduleSave(code); io.to('room-' + code).emit('stash:updated', s.stash); cb && cb({ ok: true });
    });

    socket.on('dm:scene-set', ({ code, scene }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.story.scene = scene && scene.active ? { active: true, title: str(scene.title, 100), desc: str(scene.desc, 400), imageUrl: scene.imageUrl || '' } : { active: false, title: '', desc: '', imageUrl: '' };
      scheduleSave(code); io.to('room-' + code).emit('story:updated', s.story); cb && cb({ ok: true });
    });
    socket.on('dm:dialogue-say', ({ code, dialogue }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      s.story.dialogue = dialogue && dialogue.active ? { active: true, npcName: str(dialogue.npcName, 60), portrait: dialogue.portrait || '', text: str(dialogue.text, 400) } : { active: false, npcName: '', portrait: '', text: '' };
      scheduleSave(code); io.to('room-' + code).emit('story:updated', s.story); cb && cb({ ok: true });
    });
    socket.on('dm:quest-save', ({ code, quest }, cb) => {
      const s = dmGuard(code); if (!s || !quest || !quest.title) return cb && cb({ ok: false });
      const id = quest.id || genId('q');
      s.story.quests[id] = { id, title: str(quest.title, 100), desc: str(quest.desc || '', 300), status: quest.status || 'aktif' };
      scheduleSave(code); io.to('room-' + code).emit('story:updated', s.story); cb && cb({ ok: true });
    });
    socket.on('dm:quest-delete', ({ code, questId }, cb) => {
      const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
      delete s.story.quests[questId]; scheduleSave(code); io.to('room-' + code).emit('story:updated', s.story); cb && cb({ ok: true });
    });
    socket.on('dm:notes-save', ({ code, notes }) => {
      const s = dmGuard(code); if (!s) return;
      s.notes = str(notes || '', 20000); scheduleSave(code);
    });

    // --- CHAT & DICE ---
    socket.on('chat:send', ({ code, from, text, type, formula, advMode, label, secret }) => {
      const s = sessions[code]; if (!s) return;
      const isDM = socket.data.role === 'dm';
      const isSecret = isDM && !!secret;
      if (type === 'roll' || formula) {
        const f = formula || text || '1d20';
        const r = rollFormula(f, advMode || '');
        const msg = `${label ? label + ': ' : ''}${r.formula} = ${r.total} (${r.detail})${r.nat20 ? ' 🌟 NAT 20!' : (r.nat1 ? ' 💀 NAT 1!' : '')}`;
        pushLog(s, code, { from: str(from || '?', 50), type: 'roll', text: msg, secret: isSecret });
        const dmPayload = Object.assign({ from: str(from || '?', 50), label: label || '', secret: isSecret }, r);
        if (isSecret) io.to('dm-' + code).emit('dice:rolled', dmPayload);
        else io.to('room-' + code).emit('dice:rolled', dmPayload);
      } else {
        pushLog(s, code, { from: str(from || '?', 50), type: type || 'chat', text: str(text || '', 500), secret: false });
      }
      scheduleSave(code);
    });
    socket.on('dm:whisper', ({ code, playerId, text }, cb) => {
      const s = dmGuard(code); const pl = s && s.players[playerId];
      if (!pl || !text) return cb && cb({ ok: false });
      pushLog(s, code, { from: `DM ➜ ${pl.sheet.nama_karakter || pl.name}`, type: 'whisper', text: str(text, 400), secret: true, toPlayerId: playerId });
      scheduleSave(code); cb && cb({ ok: true });
    });
    socket.on('chat:clear', ({ code }) => {
      const s = dmGuard(code); if (!s) return;
      s.log = []; scheduleSave(code); io.to('room-' + code).emit('chat:cleared');
    });

    // Daftarkan 19 Fitur Dunia, Guild, Boss Parts, Map Triggers, Runes, Talents, Titles, Bonds, Camp & Macros!
    registerWorldFeatures({
      io, socket, sessions, dmGuard, genId, str, activeMap, pushLog,
      broadcastMap, broadcastBattle, publicPlayers, syncPlayerToBattle,
      scheduleSave, attachEffect, unlockTitle, addBond, activateMapTrigger
    });

    socket.on('disconnect', () => {
      const { code, role, playerId } = socket.data || {};
      const s = code && sessions[code];
      if (!s) return;
      if (role === 'dm' && s.dmSocketId === socket.id) s.dmSocketId = null;
      if (role === 'player' && playerId && s.players[playerId] && s.players[playerId].socketId === socket.id) {
        s.players[playerId].socketId = null;
        io.to('room-' + code).emit('players:updated', publicPlayers(s));
      }
    });
  });
}

module.exports = { registerSockets };
