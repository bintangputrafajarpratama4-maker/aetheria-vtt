const {
  RUNE_CATALOG, TALENT_TREE, TITLE_CATALOG, CAMP_MEALS,
  GUILD_FACILITIES, MOUNT_PRESETS, TRAVEL_EVENTS, rollFormula
} = require('./rules');

const PHASE_TINTS = {
  pagi: 'none',
  siang: 'none',
  senja: 'dusk',
  malam: 'night'
};

function registerWorldFeatures(ctx) {
  const {
    io, socket, sessions, dmGuard, genId, str, activeMap, pushLog,
    broadcastMap, broadcastBattle, publicPlayers, syncPlayerToBattle,
    scheduleSave, attachEffect, unlockTitle, addBond
  } = ctx;

  // --- A3) BOSS MULTI-BAGIAN (BREAKABLE PARTS) ---
  socket.on('dm:boss-part-add', ({ code, part }, cb) => {
    const s = dmGuard(code); if (!s || !s.bossBar || !part?.name) return cb && cb({ ok: false, error: 'Aktifkan Boss Bar dulu.' });
    if (!Array.isArray(s.bossBar.parts)) s.bossBar.parts = [];
    const hp = Math.max(5, parseInt(part.hp_max, 10) || 40);
    const item = {
      id: genId('bpt'),
      name: str(part.name, 40),
      hp_max: hp,
      hp_current: hp,
      broken: false,
      debuffType: ['atk_down', 'def_down', 'vulnerable'].includes(part.debuffType) ? part.debuffType : 'def_down',
      dropItem: str(part.dropItem || 'Dragon Scale', 40)
    };
    s.bossBar.parts.push(item);
    scheduleSave(code);
    io.to('room-' + code).emit('boss:updated', s.bossBar);
    cb && cb({ ok: true, part: item, bossBar: s.bossBar });
  });

  socket.on('dm:boss-part-delete', ({ code, partId }, cb) => {
    const s = dmGuard(code); if (!s || !s.bossBar) return cb && cb({ ok: false });
    s.bossBar.parts = (s.bossBar.parts || []).filter(p => p.id !== partId);
    scheduleSave(code);
    io.to('room-' + code).emit('boss:updated', s.bossBar);
    cb && cb({ ok: true });
  });

  socket.on('battle:attack-part', ({ code, playerId, partId, formula = '2d8+3' }, cb) => {
    const s = sessions[code];
    if (!s || !s.bossBar || !Array.isArray(s.bossBar.parts)) return cb && cb({ ok: false, error: 'Tidak ada bagian Boss aktif.' });
    const part = s.bossBar.parts.find(p => p.id === partId);
    if (!part) return cb && cb({ ok: false, error: 'Bagian Boss tidak ditemukan.' });
    if (part.broken) return cb && cb({ ok: false, error: `${part.name} sudah hancur!` });
    const pid = playerId || socket.data.playerId;
    const pl = pid && s.players[pid];
    const actorName = (pl && (pl.sheet.nama_karakter || pl.name)) || 'Petualang';
    const dmg = Math.max(1, rollFormula(formula || '2d8+3').total);
    part.hp_current = Math.max(0, (parseFloat(part.hp_current) || 0) - dmg);
    let brokeNow = false;
    if (part.hp_current <= 0) {
      part.broken = true;
      brokeNow = true;
      // Lemahkan Boss permanen + drop material langka!
      const bossEntry = s.bossBar.entryId && s.battle.entries[s.bossBar.entryId];
      if (bossEntry) {
        attachEffect(bossEntry, {
          name: `${part.name} Hancur`,
          effectType: part.debuffType || 'def_down',
          formula: part.debuffType === 'def_down' ? '3' : '25',
          rounds: 6
        });
      }
      if (pl && part.dropItem) {
        if (!Array.isArray(pl.sheet.inventory)) pl.sheet.inventory = [];
        const ex = pl.sheet.inventory.find(i => i && i.name.toLowerCase() === part.dropItem.toLowerCase());
        if (ex) ex.qty = (parseInt(ex.qty, 10) || 1) + 1;
        else pl.sheet.inventory.push({ id: genId('it'), name: part.dropItem, qty: 1, type: 'misc', desc: `Material langka dari ${part.name} Boss!` });
        if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        unlockTitle(s, code, pl, 'part_breaker');
      }
      pushLog(s, code, { from: '🐉 PART BREAK', type: 'damage', text: `💥 ${actorName} MENGHANCURKAN ${part.name} milik ${s.bossBar.title}! Boss melemah & menjatuhkan material langka [${part.dropItem}]!` });
      io.to('room-' + code).emit('combat:fx', { actorName, targetId: s.bossBar.entryId || '', targetName: part.name, amount: -dmg, crit: true, hit: true, isUltimate: true, fxType: 'break', label: `${part.name} HANCUR!`, badge: '🐉 PART BREAK!' });
      io.to('room-' + code).emit('sfx:trigger', { sfx: 'explosion' });
    } else {
      pushLog(s, code, { from: actorName, type: 'damage', text: `⚔ ${actorName} mengincar ${part.name} (${s.bossBar.title}): −${dmg} DMG → ${part.hp_current}/${part.hp_max} HP!` });
    }
    io.to('room-' + code).emit('boss:updated', s.bossBar);
    broadcastBattle(s, code);
    scheduleSave(code);
    cb && cb({ ok: true, dmg, broken: brokeNow, part });
  });

  // --- A4) OBJEK INTERAKTIF DI PETA (PINTU, TUAS, JEBAKAN, PETI) ---
  socket.on('dm:trigger-add', ({ code, trigger }, cb) => {
    const s = dmGuard(code); if (!s || !trigger) return cb && cb({ ok: false });
    const m = activeMap(s);
    if (!m.triggers) m.triggers = {};
    const id = genId('trg');
    m.triggers[id] = {
      id,
      kind: ['door', 'lever', 'trap', 'chest'].includes(trigger.kind) ? trigger.kind : 'trap',
      label: str(trigger.label || 'Objek', 40),
      x: Math.max(2, Math.min(98, parseFloat(trigger.x) || 50)),
      y: Math.max(2, Math.min(98, parseFloat(trigger.y) || 50)),
      hidden: !!trigger.hidden,
      triggered: false,
      formula: str(trigger.formula || '2d6', 24),
      gold: Math.max(0, parseInt(trigger.gold, 10) || 25),
      note: str(trigger.note || '', 120)
    };
    scheduleSave(code); broadcastMap(s, code);
    cb && cb({ ok: true, id, trigger: m.triggers[id] });
  });

  socket.on('dm:trigger-delete', ({ code, triggerId }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    const m = activeMap(s);
    if (m.triggers) delete m.triggers[triggerId];
    scheduleSave(code); broadcastMap(s, code);
    cb && cb({ ok: true });
  });

  socket.on('map:trigger-activate', ({ code, triggerId, playerId }, cb) => {
    const s = sessions[code]; if (!s) return cb && cb({ ok: false });
    const m = activeMap(s);
    const trg = m && m.triggers && m.triggers[triggerId];
    if (!trg) return cb && cb({ ok: false, error: 'Objek tidak ditemukan.' });
    const pid = playerId || socket.data.playerId;
    const pl = pid && s.players[pid];
    const who = (pl && (pl.sheet.nama_karakter || pl.name)) || 'DM';
    const res = ctx.activateMapTrigger(s, code, m, trg, pl, who);
    cb && cb(res);
  });

  // --- A5) MODE DUEL / SPARRING PvP ---
  socket.on('dm:pvp-toggle', ({ code, active }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    if (!s.pvpMode) s.pvpMode = { active: false, snapshot: null };
    const nextOn = active !== undefined ? !!active : !s.pvpMode.active;
    if (nextOn && !s.pvpMode.active) {
      // Simpan snapshot HP/MP/SP/effects semua PC sebelum latih tanding!
      const snap = {};
      Object.values(s.battle.entries || {}).forEach(e => {
        if (e.type === 'pc') {
          snap[e.id] = { hp_current: e.hp_current, mp_current: e.mp_current, sp_current: e.sp_current, shield: e.shield || 0, effects: JSON.parse(JSON.stringify(e.effects || [])), cooldowns: JSON.parse(JSON.stringify(e.cooldowns || {})) };
        }
      });
      s.pvpMode = { active: true, snapshot: snap };
      pushLog(s, code, { from: '⚔ Arena PvP', type: 'system', text: '⚔ MODE DUEL / SPARRING PvP AKTIF! Pemain bisa saling serang di arena — HP/MP/SP akan pulih 100% begitu duel berakhir!' });
    } else if (!nextOn && s.pvpMode.active) {
      // Pulihkan snapshot 100%!
      const snap = s.pvpMode.snapshot || {};
      Object.keys(snap).forEach(eid => {
        const e = s.battle.entries[eid];
        if (!e) return;
        Object.assign(e, snap[eid]);
        if (e.refType === 'player' && s.players[e.refId]) {
          const pl = s.players[e.refId];
          pl.sheet.current_hp = e.hp_current;
          pl.sheet.mp_current = e.mp_current;
          pl.sheet.sp_current = e.sp_current;
          unlockTitle(s, code, pl, 'duel_champion');
          if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
        }
      });
      s.pvpMode = { active: false, snapshot: null };
      pushLog(s, code, { from: '⚔ Arena PvP', type: 'heal', text: '🏁 Mode Duel PvP selesai! Seluruh HP, MP, SP & Cooldown peserta dipulihkan seperti sebelum duel!' });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
      broadcastBattle(s, code);
    }
    io.to('room-' + code).emit('pvp:updated', { active: s.pvpMode.active });
    scheduleSave(code);
    cb && cb({ ok: true, active: s.pvpMode.active });
  });

  // --- A6) PETA DUNIA (WORLD MAP + PIN LOKASI) ---
  socket.on('dm:worldmap-update', ({ code, imageUrl }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    if (!s.worldMap) s.worldMap = { imageUrl: '', pins: {} };
    s.worldMap.imageUrl = String(imageUrl || '');
    scheduleSave(code);
    io.to('room-' + code).emit('worldmap:updated', s.worldMap);
    cb && cb({ ok: true });
  });

  socket.on('dm:worldmap-pin-save', ({ code, pin }, cb) => {
    const s = dmGuard(code); if (!s || !pin?.name) return cb && cb({ ok: false });
    if (!s.worldMap) s.worldMap = { imageUrl: '', pins: {} };
    const id = pin.id || genId('pin');
    s.worldMap.pins[id] = {
      id,
      name: str(pin.name, 50),
      kind: ['town', 'dungeon', 'forest', 'tower', 'port'].includes(pin.kind) ? pin.kind : 'town',
      x: Math.max(3, Math.min(97, parseFloat(pin.x) || 50)),
      y: Math.max(5, Math.min(95, parseFloat(pin.y) || 50)),
      status: ['belum', 'aktif', 'selesai'].includes(pin.status) ? pin.status : 'belum',
      mapId: str(pin.mapId || '', 40),
      desc: str(pin.desc || '', 180)
    };
    scheduleSave(code);
    io.to('room-' + code).emit('worldmap:updated', s.worldMap);
    cb && cb({ ok: true, id, pin: s.worldMap.pins[id] });
  });

  socket.on('dm:worldmap-pin-delete', ({ code, pinId }, cb) => {
    const s = dmGuard(code); if (!s || !s.worldMap) return cb && cb({ ok: false });
    delete s.worldMap.pins[pinId];
    scheduleSave(code);
    io.to('room-' + code).emit('worldmap:updated', s.worldMap);
    cb && cb({ ok: true });
  });

  socket.on('dm:worldmap-travel', ({ code, pinId }, cb) => {
    const s = dmGuard(code); if (!s || !s.worldMap?.pins?.[pinId]) return cb && cb({ ok: false });
    const pin = s.worldMap.pins[pinId];
    Object.values(s.worldMap.pins).forEach(p => { if (p.status === 'aktif') p.status = 'selesai'; });
    pin.status = 'aktif';
    if (pin.mapId && s.maps[pin.mapId]) {
      s.activeMapId = pin.mapId;
      broadcastMap(s, code);
    }
    pushLog(s, code, { from: '🌍 Perjalanan', type: 'narrative', text: `🧭 Party tiba di lokasi: ${pin.name}${pin.desc ? ` — ${pin.desc}` : ''}` });
    io.to('room-' + code).emit('worldmap:updated', s.worldMap);
    scheduleSave(code);
    cb && cb({ ok: true, pin });
  });

  // --- B10) JAM DUNIA, KALENDER & FASE BULAN ---
  socket.on('dm:clock-set', ({ code, day, phase, moon, note, autoTint = true }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    if (!s.worldClock) s.worldClock = { day: 1, phase: 'siang', moon: 'sabit', note: '' };
    if (day !== undefined) s.worldClock.day = Math.max(1, parseInt(day, 10) || 1);
    if (phase && ['pagi', 'siang', 'senja', 'malam'].includes(phase)) s.worldClock.phase = phase;
    if (moon && ['sabit', 'purnama', 'gerhana'].includes(moon)) s.worldClock.moon = moon;
    if (note !== undefined) s.worldClock.note = str(note, 80);
    if (autoTint && s.atmosphere) {
      s.atmosphere.tint = s.worldClock.moon === 'gerhana' && s.worldClock.phase === 'malam' ? 'crimson' : (PHASE_TINTS[s.worldClock.phase] || 'none');
      io.to('room-' + code).emit('atmosphere:updated', s.atmosphere);
    }
    io.to('room-' + code).emit('clock:updated', s.worldClock);
    scheduleSave(code);
    cb && cb({ ok: true, worldClock: s.worldClock });
  });

  // --- B11) JURNAL & PAPAN PETUNJUK PARTY (KOLABORATIF) ---
  socket.on('journal:add', ({ code, author, title, body }, cb) => {
    const s = sessions[code]; if (!s || !String(body || title || '').trim()) return cb && cb({ ok: false });
    if (!Array.isArray(s.partyJournal)) s.partyJournal = [];
    const item = {
      id: genId('jrn'),
      author: str(author || 'Petualang', 40),
      title: str(title || 'Catatan', 60),
      body: str(body || '', 500),
      pinned: false,
      ts: Date.now()
    };
    s.partyJournal.unshift(item);
    if (s.partyJournal.length > 80) s.partyJournal.pop();
    scheduleSave(code);
    io.to('room-' + code).emit('journal:updated', s.partyJournal);
    cb && cb({ ok: true, item });
  });

  socket.on('journal:toggle-pin', ({ code, id }, cb) => {
    const s = sessions[code]; if (!s || !Array.isArray(s.partyJournal)) return cb && cb({ ok: false });
    const it = s.partyJournal.find(x => x.id === id);
    if (it) it.pinned = !it.pinned;
    scheduleSave(code);
    io.to('room-' + code).emit('journal:updated', s.partyJournal);
    cb && cb({ ok: true });
  });

  socket.on('journal:delete', ({ code, id }, cb) => {
    const s = sessions[code]; if (!s || !Array.isArray(s.partyJournal)) return cb && cb({ ok: false });
    s.partyJournal = s.partyJournal.filter(x => x.id !== id);
    scheduleSave(code);
    io.to('room-' + code).emit('journal:updated', s.partyJournal);
    cb && cb({ ok: true });
  });

  // --- B12) KARTU MISI RAHASIA PRIBADI (SECRET OBJECTIVE) ---
  socket.on('dm:secret-send', ({ code, playerId, title, text, reward }, cb) => {
    const s = dmGuard(code); if (!s || !s.players[playerId] || !text) return cb && cb({ ok: false });
    if (!s.secretObjectives) s.secretObjectives = {};
    const obj = { id: genId('sec'), playerId, title: str(title || 'Misi Rahasia', 60), text: str(text, 400), reward: str(reward || '', 80), ts: Date.now() };
    s.secretObjectives[playerId] = obj;
    const pl = s.players[playerId];
    if (pl.socketId) io.to(pl.socketId).emit('secret:updated', obj);
    io.to('dm-' + code).emit('secrets:updated', s.secretObjectives);
    scheduleSave(code);
    cb && cb({ ok: true, secret: obj });
  });

  socket.on('dm:secret-delete', ({ code, playerId }, cb) => {
    const s = dmGuard(code); if (!s || !s.secretObjectives) return cb && cb({ ok: false });
    delete s.secretObjectives[playerId];
    const pl = s.players[playerId];
    if (pl && pl.socketId) io.to(pl.socketId).emit('secret:updated', null);
    io.to('dm-' + code).emit('secrets:updated', s.secretObjectives);
    scheduleSave(code);
    cb && cb({ ok: true });
  });

  // --- B14) PAKET ADEGAN 1-KLIK DM (SCENE MACRO) ---
  socket.on('dm:macro-save', ({ code, macro }, cb) => {
    const s = dmGuard(code); if (!s || !macro?.name) return cb && cb({ ok: false });
    if (!Array.isArray(s.sceneMacros)) s.sceneMacros = [];
    const item = {
      id: macro.id || genId('mac'),
      name: str(macro.name, 50),
      mapId: str(macro.mapId || '', 40),
      bgmTrack: str(macro.bgmTrack || '', 20),
      weather: str(macro.weather || 'none', 20),
      tint: str(macro.tint || 'none', 20),
      sceneTitle: str(macro.sceneTitle || '', 80),
      sceneDesc: str(macro.sceneDesc || '', 200),
      showBoss: !!macro.showBoss
    };
    const idx = s.sceneMacros.findIndex(m => m.id === item.id);
    if (idx >= 0) s.sceneMacros[idx] = item; else s.sceneMacros.push(item);
    scheduleSave(code);
    io.to('dm-' + code).emit('macros:updated', s.sceneMacros);
    cb && cb({ ok: true, macro: item });
  });

  socket.on('dm:macro-delete', ({ code, macroId }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    s.sceneMacros = (s.sceneMacros || []).filter(m => m.id !== macroId);
    scheduleSave(code);
    io.to('dm-' + code).emit('macros:updated', s.sceneMacros);
    cb && cb({ ok: true });
  });

  socket.on('dm:macro-run', ({ code, macroId }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    const mc = (s.sceneMacros || []).find(m => m.id === macroId);
    if (!mc) return cb && cb({ ok: false, error: 'Macro tidak ditemukan.' });
    if (mc.mapId && s.maps[mc.mapId]) {
      s.activeMapId = mc.mapId;
      broadcastMap(s, code);
    }
    if (mc.bgmTrack) {
      s.bgm = Object.assign({}, s.bgm || { volume: 0.45 }, { track: mc.bgmTrack, youtubeId: '', customUrl: '' });
      io.to('room-' + code).emit('bgm:updated', s.bgm);
    }
    s.atmosphere = Object.assign({}, s.atmosphere || { intensity: 65 }, { weather: mc.weather || 'none', tint: mc.tint || 'none' });
    io.to('room-' + code).emit('atmosphere:updated', s.atmosphere);
    if (mc.sceneTitle) {
      s.story.scene = { active: true, title: mc.sceneTitle, desc: mc.sceneDesc || '', imageUrl: '' };
      io.to('room-' + code).emit('scene:updated', s.story.scene);
    }
    if (mc.showBoss && s.bossBar) {
      s.bossBar.visible = true;
      io.to('room-' + code).emit('boss:updated', s.bossBar);
    }
    pushLog(s, code, { from: '🎬 Adegan', type: 'narrative', text: `🎬 DM memicu Paket Adegan "${mc.name}"!` });
    scheduleSave(code);
    cb && cb({ ok: true, macro: mc });
  });

  // --- C15) SOCKET RUNE / PERMATA PADA SENJATA & GEAR ---
  socket.on('player:socket-rune', ({ code, playerId, kind, index, runeId }, cb) => {
    const s = sessions[code];
    const pid = playerId || socket.data.playerId;
    const pl = s && pid && s.players[pid];
    if (!pl) return cb && cb({ ok: false });
    if (s.rules?.sheetLocked && socket.data.role !== 'dm') return cb && cb({ ok: false, error: '🔒 Sheet sedang dikunci DM!' });
    const list = kind === 'gear' ? (pl.sheet.gears || []) : (pl.sheet.weapons || []);
    const item = list[index];
    if (!item) return cb && cb({ ok: false, error: 'Slot item tidak ditemukan.' });
    if (runeId && !RUNE_CATALOG[runeId]) return cb && cb({ ok: false, error: 'Rune tidak dikenal.' });
    item.rune = runeId || '';
    if (kind === 'weapon' && runeId && RUNE_CATALOG[runeId].element) {
      item.element = RUNE_CATALOG[runeId].element;
    }
    syncPlayerToBattle(s, code, pl);
    if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    cb && cb({ ok: true, rune: item.rune });
  });

  // --- C16) POHON BAKAT (TALENT POINTS TIAP 2 LEVEL) ---
  socket.on('player:toggle-talent', ({ code, playerId, talentId }, cb) => {
    const s = sessions[code];
    const pid = playerId || socket.data.playerId;
    const pl = s && pid && s.players[pid];
    if (!pl) return cb && cb({ ok: false });
    if (!TALENT_TREE.some(t => t.id === talentId)) return cb && cb({ ok: false, error: 'Bakat tidak dikenal.' });
    if (!Array.isArray(pl.sheet.talents)) pl.sheet.talents = [];
    const maxPts = Math.floor((parseInt(pl.sheet.lv, 10) || 1) / 2);
    const has = pl.sheet.talents.includes(talentId);
    if (has) {
      pl.sheet.talents = pl.sheet.talents.filter(x => x !== talentId);
    } else {
      if (pl.sheet.talents.length >= maxPts) return cb && cb({ ok: false, error: `Poin Bakat habis (${pl.sheet.talents.length}/${maxPts}). Naik level lagi untuk membuka poin!` });
      pl.sheet.talents.push(talentId);
    }
    syncPlayerToBattle(s, code, pl);
    if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    cb && cb({ ok: true, talents: pl.sheet.talents, maxPts });
  });

  // --- C17) PASANG GELAR (TITLE) ---
  socket.on('player:equip-title', ({ code, playerId, titleId }, cb) => {
    const s = sessions[code];
    const pid = playerId || socket.data.playerId;
    const pl = s && pid && s.players[pid];
    if (!pl) return cb && cb({ ok: false });
    if (titleId && (!(pl.sheet.titles || []).includes(titleId) || !TITLE_CATALOG[titleId])) {
      return cb && cb({ ok: false, error: 'Gelar ini belum terbuka!' });
    }
    pl.sheet.activeTitle = titleId || '';
    syncPlayerToBattle(s, code, pl);
    if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    cb && cb({ ok: true, activeTitle: pl.sheet.activeTitle });
  });

  // --- C19) MASAK API UNGGUN (CAMP BUFF) & EVENT PERJALANAN ---
  socket.on('party:cook-meal', ({ code, playerId, mealId }, cb) => {
    const s = sessions[code];
    const meal = CAMP_MEALS[mealId];
    if (!s || !meal) return cb && cb({ ok: false, error: 'Menu masakan tidak ditemukan.' });
    const pid = playerId || socket.data.playerId;
    const pl = pid && s.players[pid];
    if (pl) {
      const g = parseFloat(pl.sheet.gold) || 0;
      if (g < meal.gold) return cb && cb({ ok: false, error: `Gold tidak cukup (butuh ${meal.gold} Gold).` });
      pl.sheet.gold = Math.round((g - meal.gold) * 100) / 100;
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    }
    const kLv = Math.max(0, Math.min(3, parseInt(s.guildBase?.kitchen, 10) || 0));
    s.campBuff = { mealId: meal.id, name: meal.name, icon: meal.icon, desc: meal.desc, kitchenLv: kLv, ts: Date.now() };
    Object.values(s.players || {}).forEach(p => syncPlayerToBattle(s, code, p));
    pushLog(s, code, { from: '🍲 Api Unggun', type: 'heal', text: `🍲 Party menikmati ${meal.icon} ${meal.name}! Efek aktif ke seluruh party${kLv ? ` (Dapur Lv ${kLv}: +${kLv * 25}% kuat!)` : ''}: ${meal.desc}` });
    io.to('room-' + code).emit('camp:updated', s.campBuff);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    cb && cb({ ok: true, campBuff: s.campBuff });
  });

  socket.on('dm:travel-event', ({ code }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    const ev = TRAVEL_EVENTS[Math.floor(Math.random() * TRAVEL_EVENTS.length)];
    if (ev.weather && s.atmosphere) {
      s.atmosphere.weather = ev.weather;
      io.to('room-' + code).emit('atmosphere:updated', s.atmosphere);
    }
    if (ev.stashGold) {
      s.stash.gold = (parseFloat(s.stash.gold) || 0) + ev.stashGold;
      io.to('room-' + code).emit('stash:updated', s.stash);
    }
    if (ev.healParty) {
      Object.values(s.players || {}).forEach(p => {
        p.sheet.current_hp = (parseFloat(p.sheet.current_hp) || 0) + ev.healParty;
        p.sheet.mp_current = (parseFloat(p.sheet.mp_current) || 0) + ev.healParty;
        syncPlayerToBattle(s, code, p);
        if (p.socketId) io.to(p.socketId).emit('player:updated', p);
      });
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
    }
    if (ev.rewardItem) {
      const id = genId('sti');
      s.stash.items[id] = Object.assign({ id, by: 'Pedagang Keliling' }, ev.rewardItem);
      io.to('room-' + code).emit('stash:updated', s.stash);
    }
    pushLog(s, code, { from: '🧭 Perjalanan', type: 'narrative', text: `${ev.title} — ${ev.desc}` });
    scheduleSave(code);
    cb && cb({ ok: true, event: ev });
  });

  // --- C20) TUNGGANGAN (MOUNT) & KENDARAAN PARTY ---
  socket.on('dm:vehicle-save', ({ code, preset, vehicle }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    if (preset === 'none') {
      s.partyVehicle = null;
    } else if (preset && MOUNT_PRESETS[preset]) {
      const p = MOUNT_PRESETS[preset];
      s.partyVehicle = Object.assign({ hp_current: p.hp_max }, p);
    } else if (vehicle && vehicle.name) {
      const mx = Math.max(10, parseInt(vehicle.hp_max, 10) || 80);
      s.partyVehicle = {
        name: str(vehicle.name, 50),
        icon: str(vehicle.icon || '🐎', 6),
        hp_max: mx,
        hp_current: Math.min(mx, parseInt(vehicle.hp_current, 10) || mx),
        ac: Math.max(8, parseInt(vehicle.ac, 10) || 14),
        speed: str(vehicle.speed || '60 ft', 25),
        cargo: Math.max(0, parseInt(vehicle.cargo, 10) || 10),
        initBonus: Math.max(0, Math.min(5, parseInt(vehicle.initBonus, 10) || 0)),
        desc: str(vehicle.desc || '', 160)
      };
    }
    Object.values(s.players || {}).forEach(p => syncPlayerToBattle(s, code, p));
    io.to('room-' + code).emit('vehicle:updated', s.partyVehicle);
    scheduleSave(code);
    cb && cb({ ok: true, vehicle: s.partyVehicle });
  });

  socket.on('party:vehicle-hp', ({ code, delta }, cb) => {
    const s = sessions[code]; if (!s || !s.partyVehicle) return cb && cb({ ok: false });
    const mx = parseInt(s.partyVehicle.hp_max, 10) || 80;
    s.partyVehicle.hp_current = Math.max(0, Math.min(mx, (parseInt(s.partyVehicle.hp_current, 10) || 0) + (parseInt(delta, 10) || 0)));
    io.to('room-' + code).emit('vehicle:updated', s.partyVehicle);
    scheduleSave(code);
    cb && cb({ ok: true, hp_current: s.partyVehicle.hp_current });
  });

  // --- D22) MARKAS GUILD PARTY (UPGRADEABLE) ---
  socket.on('guild:upgrade', ({ code, facility, playerId }, cb) => {
    const s = sessions[code];
    const fac = GUILD_FACILITIES[facility];
    if (!s || !fac) return cb && cb({ ok: false, error: 'Fasilitas tidak dikenal.' });
    if (!s.guildBase) s.guildBase = { name: 'Benteng Aetheria', blacksmith: 0, library: 0, clinic: 0, kitchen: 0 };
    const curLv = Math.max(0, parseInt(s.guildBase[facility], 10) || 0);
    if (curLv >= 3) return cb && cb({ ok: false, error: `${fac.name} sudah Level Maksimal (Lv 3)!` });
    const cost = fac.costs[curLv] || 200;
    // Bayar dari Tas Party dulu; jika kurang, bayar dari Gold pemain pengaju!
    const pid = playerId || socket.data.playerId;
    const pl = pid && s.players[pid];
    if ((parseFloat(s.stash?.gold) || 0) >= cost) {
      s.stash.gold = Math.round(((parseFloat(s.stash.gold) || 0) - cost) * 100) / 100;
      io.to('room-' + code).emit('stash:updated', s.stash);
    } else if (pl && (parseFloat(pl.sheet.gold) || 0) >= cost) {
      pl.sheet.gold = Math.round(((parseFloat(pl.sheet.gold) || 0) - cost) * 100) / 100;
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
      io.to('room-' + code).emit('players:updated', publicPlayers(s));
    } else {
      return cb && cb({ ok: false, error: `Gold di Tas Party maupun kantongmu tidak cukup (butuh ${cost} Gold).` });
    }
    s.guildBase[facility] = curLv + 1;
    pushLog(s, code, { from: '🏰 Markas Guild', type: 'heal', text: `🏰 ${fac.name} ditingkatkan ke Level ${curLv + 1}! (${fac.desc})` });
    io.to('room-' + code).emit('guild:updated', s.guildBase);
    scheduleSave(code);
    cb && cb({ ok: true, guildBase: s.guildBase, level: curLv + 1 });
  });

  // --- D23) PAPAN MISI GUILD (BOUNTY BOARD RANK E-S) ---
  socket.on('dm:bounty-save', ({ code, bounty }, cb) => {
    const s = dmGuard(code); if (!s || !bounty?.title) return cb && cb({ ok: false });
    if (!s.bountyBoard) s.bountyBoard = {};
    const id = bounty.id || genId('bnt');
    s.bountyBoard[id] = {
      id,
      title: str(bounty.title, 70),
      rank: ['E', 'D', 'C', 'B', 'A', 'S'].includes(bounty.rank) ? bounty.rank : 'C',
      gold: Math.max(0, parseInt(bounty.gold, 10) || 80),
      xp: Math.max(0, parseInt(bounty.xp, 10) || 150),
      desc: str(bounty.desc || '', 220),
      status: bounty.status || 'terbuka',
      acceptedBy: bounty.acceptedBy || ''
    };
    scheduleSave(code);
    io.to('room-' + code).emit('bounty:updated', s.bountyBoard);
    cb && cb({ ok: true, id, bounty: s.bountyBoard[id] });
  });

  socket.on('dm:bounty-delete', ({ code, bountyId }, cb) => {
    const s = dmGuard(code); if (!s || !s.bountyBoard) return cb && cb({ ok: false });
    delete s.bountyBoard[bountyId];
    scheduleSave(code);
    io.to('room-' + code).emit('bounty:updated', s.bountyBoard);
    cb && cb({ ok: true });
  });

  socket.on('player:bounty-accept', ({ code, bountyId, playerId }, cb) => {
    const s = sessions[code]; const b = s && s.bountyBoard && s.bountyBoard[bountyId];
    if (!b || b.status !== 'terbuka') return cb && cb({ ok: false, error: 'Kontrak tidak tersedia.' });
    const pid = playerId || socket.data.playerId;
    const pl = pid && s.players[pid];
    b.status = 'diambil';
    b.acceptedBy = (pl && (pl.sheet.nama_karakter || pl.name)) || 'Party';
    pushLog(s, code, { from: '📋 Papan Guild', type: 'narrative', text: `📋 ${b.acceptedBy} mengambil Kontrak [Rank ${b.rank}] "${b.title}" (Hadiah: 🪙 ${b.gold} Gold & ⭐ ${b.xp} XP)!` });
    io.to('room-' + code).emit('bounty:updated', s.bountyBoard);
    scheduleSave(code);
    cb && cb({ ok: true, bounty: b });
  });

  socket.on('dm:bounty-complete', ({ code, bountyId }, cb) => {
    const s = dmGuard(code); const b = s && s.bountyBoard && s.bountyBoard[bountyId];
    if (!b || b.status === 'selesai') return cb && cb({ ok: false });
    b.status = 'selesai';
    const plist = Object.values(s.players || {});
    plist.forEach(pl => {
      pl.sheet.gold = Math.round(((parseFloat(pl.sheet.gold) || 0) + b.gold) * 100) / 100;
      pl.sheet.exp = (parseInt(pl.sheet.exp, 10) || 0) + b.xp;
      if ((parseFloat(pl.sheet.gold) || 0) >= 500) unlockTitle(s, code, pl, 'guild_tycoon');
      if (pl.socketId) io.to(pl.socketId).emit('player:updated', pl);
    });
    pushLog(s, code, { from: '🏆 Kontrak Selesai', type: 'heal', text: `🏆 Kontrak [Rank ${b.rank}] "${b.title}" TUNTAS! Tiap pemain menerima +${b.gold} Gold & +${b.xp} XP!` });
    io.to('room-' + code).emit('bounty:updated', s.bountyBoard);
    io.to('room-' + code).emit('players:updated', publicPlayers(s));
    scheduleSave(code);
    cb && cb({ ok: true, bounty: b });
  });

  // --- D24) REPUTASI PARTY & WANTED LEVEL (★-★★★★★) ---
  socket.on('dm:fame-set', ({ code, fame, wanted, label }, cb) => {
    const s = dmGuard(code); if (!s) return cb && cb({ ok: false });
    if (!s.partyFame) s.partyFame = { fame: 0, wanted: 0, label: 'Petualang' };
    if (fame !== undefined) s.partyFame.fame = Math.max(-100, Math.min(100, parseInt(fame, 10) || 0));
    if (wanted !== undefined) s.partyFame.wanted = Math.max(0, Math.min(5, parseInt(wanted, 10) || 0));
    if (label !== undefined) {
      s.partyFame.label = str(label, 50);
    } else {
      const f = s.partyFame.fame, w = s.partyFame.wanted;
      s.partyFame.label = w >= 4 ? 'Buronan Paling Dicari' : w >= 2 ? 'Buronan Kerajaan' : f >= 60 ? 'Pahlawan Legendaris' : f >= 25 ? 'Pahlawan Kota' : f <= -30 ? 'Outlaw Terkenal' : 'Petualang';
    }
    pushLog(s, code, { from: '⚖️ Reputasi', type: 'system', text: `⚖️ Status Party diperbarui: ${s.partyFame.label} (Fame ${s.partyFame.fame >= 0 ? '+' : ''}${s.partyFame.fame}${s.partyFame.wanted > 0 ? ` · Wanted ${'★'.repeat(s.partyFame.wanted)}` : ''})` });
    io.to('room-' + code).emit('fame:updated', s.partyFame);
    scheduleSave(code);
    cb && cb({ ok: true, partyFame: s.partyFame });
  });
}

module.exports = { registerWorldFeatures };
