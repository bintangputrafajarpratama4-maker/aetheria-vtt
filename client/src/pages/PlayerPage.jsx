import React, { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';
import { ABILITIES, ELEMENTS, ELEM_MAP, EFFECT_TYPES, EFFECT_MAP, PASSIVE_TYPES, PASSIVE_MAP, TARGET_SCOPES, ICONIC_SKILL_TEMPLATES, ICONIC_PASSIVE_TEMPLATES, SUMMON_PRESETS, ITEM_TYPES, GEAR_STATS, TITLE_CATALOG, XP_THRESHOLDS, effectiveStats, fmtMod, modOf, compressImageFile } from '../lib/rules';
import { isSfxEnabled, setSfxEnabled, unlockAudio } from '../lib/audio';
import BattleMap from '../components/BattleMap';
import BossBar from '../components/BossBar';
import TurnOrderBar from '../components/TurnOrderBar';
import WorldClockBar from '../components/WorldClockBar';
import WorldMapPanel from '../components/WorldMapPanel';
import GuildHallPanel from '../components/GuildHallPanel';
import CharacterGrowthPanel from '../components/CharacterGrowthPanel';
import StoryExtrasPanel from '../components/StoryExtrasPanel';
import DiceOverlay from '../components/DiceOverlay';
import ChatDrawer from '../components/ChatDrawer';
import BattleFeedChat from '../components/BattleFeedChat';
import SkillCheckUI from '../components/SkillCheckUI';
import TableToolsUI from '../components/TableToolsUI';
import DemoTutorialModal from '../components/DemoTutorialModal';
import DataTablePanel from '../components/DataTablePanel';

export default function PlayerPage({ code, playerId, state, theme, onToggleTheme, diceRolls, onDismissDice, pings, combatFx, aoeFx, mvp, onDismissMvp, splash, onExit }) {
  const [tab, setTab] = useState('sheet'); // sheet | map | story | shop
  const [sfxOn, setSfxOn] = useState(isSfxEnabled());
  const [sheet, setSheet] = useState(state.me?.sheet || {});
  const [cmdTarget, setCmdTarget] = useState('');
  const [cmdElem, setCmdElem] = useState('');
  const [cmdTab, setCmdTab] = useState('weapon'); // weapon | skill | item | summon
  const [activeActorId, setActiveActorId] = useState(''); // '' = diri sendiri, atau entryId summon milik sendiri
  const [mapAoe, setMapAoe] = useState(null); // { zone, entryIds, names }
  const [useMapAoe, setUseMapAoe] = useState(true);
  const [cmpModal, setCmpModal] = useState(false);
  const [cmpForm, setCmpForm] = useState({ name: '', hp_max: 28, ac: 13, element: 'fire', mp_cost: 5, sp_cost: 0, duration: 4, color: '#fb923c', desc: '', sk1Name: 'Claw Strike', sk1Action: 'damage', sk1Formula: '1d8+2', sk1Effect: '', sk2Name: '', sk2Action: 'buff', sk2Formula: '1', sk2Effect: '' });
  const [lvModal, setLvModal] = useState(false);
  const [lvDie, setLvDie] = useState(8);
  const [lvMode, setLvMode] = useState('avg');
  const [lvAsi, setLvAsi] = useState(['str', 'con']);
  const [wpModal, setWpModal] = useState(false);
  const [wpForm, setWpForm] = useState({ nama: '', damage: '1d8+2', atk_bonus: 2, element: '', desc: '' });
  const [skModal, setSkModal] = useState(false);
  const [skEditId, setSkEditId] = useState('');
  const [skForm, setSkForm] = useState({ nama: '', cat: 'active', action: 'damage', targetScope: 'single', formula: '2d6+2', mp_cost: 3, sp_cost: 0, cooldown: 0, element: '', effectType: '', effectFormula: '1d6+2', effectRounds: 3, passiveType: '', passiveVal: 20, desc: '' });
  const [itModal, setItModal] = useState(false);
  const [itForm, setItForm] = useState({ name: '', qty: 2, type: 'heal', formula: '2d4+2', element: '', effectType: '', effectRounds: 3, desc: '' });
  const [tradeForm, setTradeForm] = useState({ toPlayerId: '', gold: 0, itemId: '', qty: 1 });
  const [teamPartner, setTeamPartner] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const saveTimer = useRef(null);

  // Sync sheet when DM updates XP / HP / Class / Gold from server
  useEffect(() => {
    if (state.me?.sheet) setSheet(state.me.sheet);
  }, [state.me]);

  const rules = state.rules || { sheetLocked: false, skillApproval: false };

  const commitSheet = (next) => {
    if (rules.sheetLocked) {
      alert('🔒 Sheet sedang dikunci oleh DM!');
      return;
    }
    setSheet(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      socket.emit('player:update-sheet', { code, playerId, sheet: next }, r => {
        if (r && !r.ok && r.error) alert(r.error);
      });
    }, 220);
  };

  const eff = effectiveStats(sheet, state);
  const sc = eff.sc;
  const unlocked = state.me?.unlockedClasses || [];
  const allClasses = Object.values(state.classes || {});
  const curClsId = sheet.kelas_id || (allClasses.find(c => c.nama === sheet.kelas)?.id || '');
  const evoChoices = allClasses.filter(c => {
    if (c.id === curClsId) return false;
    if (unlocked.includes(c.id)) return true;
    if (curClsId && c.parent_id === curClsId) return true;
    if (!curClsId && !c.parent_id && (c.tier || 1) === 1) return true;
    return false;
  });

  const battleOrder = Object.values(state.battle?.entries || {}).sort((a, b) => (b.roll || 0) - (a.roll || 0));
  const myEntry = battleOrder.find(e => e.refType === 'player' && e.refId === playerId);
  const mySummons = battleOrder.filter(e => e.isSummon && e.ownerPlayerId === playerId);
  const teamPartners = battleOrder.filter(e => e.type === 'pc' && !e.isSummon && e.id !== myEntry?.id && (parseFloat(e.hp_current) || 0) > 0 && !(e.cooldowns && e.cooldowns.teamup_cd > 0) && ((parseFloat(e.sp_current) || 0) >= 5 || (parseFloat(e.mp_current) || 0) >= 5));
  const controlledSummon = mySummons.find(e => e.id === activeActorId) || null;
  const actingEntry = controlledSummon || myEntry;
  const isMyTurn = !!((myEntry && state.battle?.activeId === myEntry.id) || mySummons.some(s => state.battle?.activeId === s.id));

  const stepVal = (field, delta, maxVal) => {
    const cur = parseFloat(sheet[field]) || 0;
    const nxt = Math.max(0, maxVal != null ? Math.min(maxVal, cur + delta) : cur + delta);
    commitSheet({ ...sheet, [field]: nxt });
  };

  const exportCharacterJson = () => {
    const blob = new Blob([JSON.stringify(sheet, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(sheet.nama_karakter || 'karakter').replace(/[^a-z0-9_-]/gi, '_')}_aetheria.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importCharacterJson = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        socket.emit('player:import-sheet', { code, playerId, sheet: parsed }, r => {
          if (r && !r.ok) alert(r.error);
          else alert('💾 Karakter berhasil diimpor!');
        });
      } catch (_) { alert('File JSON karakter tidak valid.'); }
      e.target.value = '';
    };
    reader.readAsText(f);
  };

  const uploadPortrait = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await compressImageFile(f, 320, 0.85);
    commitSheet({ ...sheet, portrait: url });
    e.target.value = '';
  };

  const rollAbility = (key, label) => {
    const m = modOf(sheet.ability?.[key]?.score);
    socket.emit('chat:send', { code, from: sheet.nama_karakter || 'Player', type: 'roll', formula: `1d20${m >= 0 ? '+' + m : m}`, label: `${label} Check` });
  };

  const defaultTargetFor = (actionType) => {
    if (cmdTarget && battleOrder.some(e => e.id === cmdTarget)) return cmdTarget;
    const isFriendly = ['heal', 'mana_regen', 'sp_regen', 'buff', 'shield', 'cleanse', 'cure', 'revive', 'rewind', 'hp_equalize', 'encore', 'transfusion', 'charge_limit', 'overdrive'].includes(actionType);
    return battleOrder.find(e => (isFriendly ? e.id === actingEntry?.id : e.type === 'enemy'))?.id || battleOrder[0]?.id || '';
  };

  const doAction = (actionType, formula, label, mpCost = 0, spCost = 0, elemOverride, extra = {}) => {
    const scope = extra.targetScope || 'single';
    const isZoneBlast = !!(mapAoe && mapAoe.entryIds?.length > 0 && (scope !== 'single' || useMapAoe));
    const targetIds = isZoneBlast ? mapAoe.entryIds : undefined;
    const aoeOrigin = isZoneBlast ? mapAoe.zone : undefined;
    const target = (!isZoneBlast && scope === 'single') ? defaultTargetFor(actionType) : '';
    if (!isZoneBlast && scope === 'single' && !target) return alert('Belum ada target di Battle.');
    socket.emit('battle:action', {
      code, actorEntryId: actingEntry?.id, actorPlayerId: playerId, targetId: target, targetIds, aoeOrigin,
      actionType, formula, element: elemOverride !== undefined ? elemOverride : cmdElem,
      label, mpCost, spCost,
      skillId: extra.skillId || '',
      cooldown: extra.cooldown || 0,
      targetScope: scope,
      atkBonus: extra.atkBonus || 0,
      effectType: extra.effectType || '',
      effectRounds: extra.effectRounds || 3,
      effectFormula: extra.effectFormula || ''
    }, r => { if (r && !r.ok) alert(r.error); });
  };

  const useBattleItem = (it) => {
    const target = defaultTargetFor(it.type || 'heal');
    if (!target) return alert('Belum ada target di Battle. Masuk battle dulu bersama DM!');
    socket.emit('battle:use-item', { code, playerId, itemId: it.id, targetId: target }, r => {
      if (r && !r.ok) alert(r.error);
    });
  };

  const defaultGears = [
    { key: 'helm', label: 'Helmet', item: '', stat: 'ac', amount: 0, equipped: false },
    { key: 'armor', label: 'Armor', item: '', stat: 'ac', amount: 0, equipped: false },
    { key: 'gloves', label: 'Gloves', item: '', stat: 'atk', amount: 0, equipped: false },
    { key: 'boots', label: 'Boots', item: '', stat: 'ac', amount: 0, equipped: false },
    { key: 'acc1', label: 'Accessory I', item: '', stat: 'hp_max', amount: 0, equipped: false },
    { key: 'acc2', label: 'Accessory II', item: '', stat: 'mp_max', amount: 0, equipped: false }
  ];
  const gearList = (Array.isArray(sheet.gears) && sheet.gears.length > 0) ? sheet.gears : defaultGears;
  const updateGear = (idx, patch) => {
    const next = gearList.map((g, i) => (i === idx ? { ...g, ...patch } : g));
    commitSheet({ ...sheet, gears: next });
  };

  const openSkillModal = (sk = null, defaultCat = 'active') => {
    if (sk) {
      setSkEditId(sk.id || sk.nama);
      setSkForm({
        nama: sk.nama || '',
        cat: sk.cat || 'active',
        action: sk.action || 'damage',
        targetScope: sk.targetScope || 'single',
        formula: sk.formula || '1d8',
        mp_cost: sk.mp_cost || 0,
        sp_cost: sk.sp_cost || 0,
        cooldown: sk.cooldown || 0,
        element: sk.element || '',
        effectType: sk.effectType || '',
        effectFormula: sk.effectFormula || '1d6+2',
        effectRounds: sk.effectRounds || 3,
        passiveType: sk.passiveType || '',
        passiveVal: sk.passiveVal ?? 20,
        desc: sk.desc || ''
      });
    } else {
      setSkEditId('');
      setSkForm({
        nama: '', cat: defaultCat, action: 'damage', targetScope: 'single', formula: '2d6+2',
        mp_cost: defaultCat === 'passive' ? 0 : 3, sp_cost: 0, cooldown: 0,
        element: sheet.element || '', effectType: '', effectFormula: '1d6+2', effectRounds: 3,
        passiveType: defaultCat === 'passive' ? 'elem_amp' : '', passiveVal: 25, desc: ''
      });
    }
    setSkModal(true);
  };

  const saveSkillModal = () => {
    if (!skForm.nama.trim()) return alert('Isi nama skill dulu.');
    const isP = skForm.cat === 'passive';
    const payload = {
      id: skEditId || ('sk_' + Date.now()),
      nama: skForm.nama.trim(),
      cat: skForm.cat,
      action: isP ? 'passive' : skForm.action,
      targetScope: isP ? 'single' : (skForm.targetScope || 'single'),
      formula: isP ? String(skForm.passiveVal || 0) : (skForm.formula.trim() || '1d8'),
      mp_cost: isP ? 0 : (Number(skForm.mp_cost) || 0),
      sp_cost: isP ? 0 : (Number(skForm.sp_cost) || 0),
      cooldown: isP ? 0 : Math.max(0, Number(skForm.cooldown) || 0),
      element: skForm.element,
      effectType: isP ? '' : skForm.effectType,
      effectFormula: (!isP && skForm.effectType) ? (skForm.effectFormula.trim() || skForm.formula.trim() || '1d6') : '',
      effectRounds: (!isP && skForm.effectType) ? Math.max(1, Number(skForm.effectRounds) || 3) : 0,
      passiveType: isP ? skForm.passiveType : '',
      passiveVal: isP ? (Number(skForm.passiveVal) || 0) : 0,
      approved: rules.skillApproval ? false : true,
      desc: skForm.desc.trim()
    };
    const prev = sheet.skills || [];
    const next = skEditId
      ? prev.map(x => ((x.id || x.nama) === skEditId ? payload : x))
      : [...prev, payload];
    commitSheet({ ...sheet, skills: next });
    setSkModal(false);
  };

  const lv = parseInt(sheet.lv, 10) || 1;
  const curExp = parseInt(sheet.exp, 10) || 0;
  const nextLvExp = XP_THRESHOLDS[Math.min(20, lv + 1)] || 355000;
  const xpPct = Math.min(100, Math.round((curExp / Math.max(1, nextLvExp)) * 100));

  return (
    <div className="app-shell" onClick={unlockAudio}>
      <header className="topbar">
        <div className="topbar-brand">
          🛡 Aetheria Hero
          <span className="code-pill">{code}</span>
        </div>
        <div className="row-wrap">
          <button className="sm" onClick={() => setShowGuide(true)}>📖 Panduan</button>
          <button className="sm sec" onClick={() => { const n = !sfxOn; setSfxOn(n); setSfxEnabled(n); }}>{sfxOn ? '🔔' : '🔕'}</button>
          <button className="sm sec" onClick={onToggleTheme}>{theme === 'dark' ? '☀' : '🌙'}</button>
          <button className="sm sec" onClick={onExit}>Keluar</button>
        </div>
      </header>

      {/* JRPG HERO STATUS BANNER (Permanent across all tabs!) */}
      <section className="hero-banner">
        <label className="hero-avatar" title="Klik untuk ganti potret">
          {sheet.portrait ? <img src={sheet.portrait} alt="Hero" /> : <span>🛡</span>}
          <span className="hero-lv">LV {lv}</span>
          <input type="file" accept="image/*" onChange={uploadPortrait} style={{ display: 'none' }} />
        </label>

        <div style={{ minWidth: 0 }}>
          <div className="row-wrap" style={{ alignItems: 'baseline' }}>
            <span style={{ fontFamily: 'var(--font-title)', fontSize: 22, fontWeight: 900, color: '#fff6dc' }}>{sheet.nama_karakter || 'Petualang'}</span>
            {sheet.activeTitle && TITLE_CATALOG[sheet.activeTitle] && (
              <span className="pill gold">{TITLE_CATALOG[sheet.activeTitle].icon} {TITLE_CATALOG[sheet.activeTitle].name}</span>
            )}
            <span className="hint" style={{ color: '#b7c8eb' }}>{[sheet.kelas || 'Tanpa Kelas', sheet.ras].filter(Boolean).join(' · ')}</span>
            {isMyTurn && <span className="pill gold">⚡ GILIRANMU!</span>}
            {state.me?.levelup && <button className="sm" onClick={() => setLvModal(true)}>🎉 LEVEL UP → LV {state.me.levelup.to}!</button>}
          </div>

          <div className="hero-bars">
            {[
              ['❤ HP', 'current_hp', eff.hp_max, 'hp'],
              ['💧 MP', 'mp_current', eff.mp_max, 'mp'],
              ['⚡ SP', 'sp_current', eff.sp_max, 'sp']
            ].map(([lbl, field, mx, cls]) => {
              const cur = parseFloat(sheet[field]) || 0;
              const pct = Math.max(0, Math.min(100, Math.round((cur / Math.max(1, mx)) * 100)));
              return (
                <div key={field} className="hbar">
                  <div className="between" style={{ fontSize: 12, marginBottom: 4 }}><b>{lbl}</b><span>{cur} / {mx}</span></div>
                  <div className="bar-track" style={{ height: 7 }}><div className={`bar-fill ${cls}`} style={{ width: `${pct}%` }} /></div>
                  <div className="step-row">
                    {[-5, -1, 1, 5].map(d => (
                      <button key={d} className="step-btn" onClick={() => stepVal(field, d, mx)}>{d > 0 ? `+${d}` : d}</button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="col" style={{ gap: 6, minWidth: 112 }}>
          <div className="between" style={{ padding: '4px 10px', borderRadius: 8, background: 'rgba(7,11,24,0.6)', border: '1px solid rgba(244,214,140,0.35)' }}><span>🛡 AC</span><b className="gold">{eff.ac}</b></div>
          <div className="between" style={{ padding: '4px 10px', borderRadius: 8, background: 'rgba(7,11,24,0.6)', border: '1px solid rgba(244,214,140,0.35)' }}><span>👁 Perc</span><b className="gold">{eff.passive_perception}</b></div>
          <div className="between" style={{ padding: '4px 10px', borderRadius: 8, background: 'rgba(7,11,24,0.6)', border: '1px solid rgba(244,214,140,0.35)' }}><span>🪙 Gold</span><b className="gold">{sheet.gold || 0}</b></div>
        </div>
      </section>

      {/* DM Rules Banner (Sheet Lock / Skill Approval) */}
      {(rules.sheetLocked || rules.skillApproval) && (
        <div className="row-wrap" style={{ marginBottom: 10 }}>
          {rules.sheetLocked && <span className="pill bad">🔒 Sheet Dikunci DM (Edit manual dinonaktifkan)</span>}
          {rules.skillApproval && <span className="pill gold">📋 Mode ACC DM Aktif (Skill baru wajib disetujui DM dulu)</span>}
        </div>
      )}

      {/* Scene & Dialogue Overlays */}
      {state.story?.scene?.active && (
        <div className="card" style={{ marginBottom: 10, borderColor: 'var(--gold-bright)' }}>
          <h3 className="gold">🎬 {state.story.scene.title}</h3>
          <p className="hint" style={{ marginTop: 4 }}>{state.story.scene.desc}</p>
        </div>
      )}
      {state.story?.dialogue?.active && (
        <div className="card" style={{ marginBottom: 10, borderColor: '#38bdf8' }}>
          <b className="gold">💬 {state.story.dialogue.npcName}:</b> <span>"{state.story.dialogue.text}"</span>
        </div>
      )}

      <WorldClockBar code={code} role="player" worldClock={state.worldClock} partyFame={state.partyFame} campBuff={state.campBuff} pvpMode={state.pvpMode} partyVehicle={state.partyVehicle} />

      {/* Navigation Tabs */}
      <nav className="tab-bar">
        <button className={`tab-btn ${tab === 'sheet' ? 'active' : ''}`} onClick={() => setTab('sheet')}>📜 Character Sheet</button>
        <button className={`tab-btn ${tab === 'map' ? 'active' : ''}`} onClick={() => setTab('map')}>🗺 Peta &amp; Battle</button>
        <button className={`tab-btn ${tab === 'guild' ? 'active' : ''}`} onClick={() => setTab('guild')}>🏰 Guild &amp; Dunia</button>
        <button className={`tab-btn ${tab === 'story' ? 'active' : ''}`} onClick={() => setTab('story')}>📖 Cerita &amp; Jurnal{state.mySecret ? ' 🤫' : ''}</button>
        <button className={`tab-btn ${tab === 'shop' ? 'active' : ''}`} onClick={() => setTab('shop')}>🛒 Shop, ⚒️ Tempa &amp; 🤝 Trade</button>
      </nav>

      {/* TAB: SHEET */}
      {tab === 'sheet' && (
        <div className="col">
          <div className="grid-2">
            {/* Identity + Abilities + Auto Stat Scaling */}
            <div className="card col">
              <div className="card-head">
                <span>🧭 Identitas &amp; 6 Ability Scores</span>
                <div className="row" style={{ gap: 4 }}>
                  <button className="sm sec" onClick={exportCharacterJson} title="Simpan karakter ke file JSON">⬇ Ekspor</button>
                  <label className="btn sm sec" style={{ cursor: 'pointer' }} title="Muat karakter dari file JSON">
                    ⬆ Impor
                    <input type="file" accept=".json,application/json" onChange={importCharacterJson} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>
              <div className="grid-3">
                <div><label className="lbl">Nama Karakter</label><input value={sheet.nama_karakter || ''} onChange={e => commitSheet({ ...sheet, nama_karakter: e.target.value })} /></div>
                <div><label className="lbl">Ras</label><input value={sheet.ras || ''} onChange={e => commitSheet({ ...sheet, ras: e.target.value })} /></div>
                <div>
                  <label className="lbl">Elemen Bawaan</label>
                  <select value={sheet.element || ''} onChange={e => commitSheet({ ...sheet, element: e.target.value })}>
                    {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <div className="between hint" style={{ fontSize: 12, marginBottom: 3 }}>
                  <span>EXP Karakter: <b>{curExp} / {nextLvExp}</b> (LV {lv})</span>
                  <span>EXP Kelas: <b className="gold">{sheet.kelas_exp || 0}</b></span>
                </div>
                <div className="bar-track"><div className="bar-fill xp" style={{ width: `${xpPct}%` }} /></div>
              </div>

              <div className="ab-grid">
                {ABILITIES.map(([key, short, full, ico]) => {
                  const score = sheet.ability?.[key]?.score ?? 10;
                  const mod = modOf(score);
                  return (
                    <div key={key} className="ab-card">
                      <div className="between" style={{ marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{ico} {short}</span>
                        <button className="sm sec" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => rollAbility(key, full)}>🎲</button>
                      </div>
                      <div className="ab-mod">{fmtMod(mod)}</div>
                      <input type="number" style={{ marginTop: 6, textAlign: 'center', padding: 4 }} value={score}
                        onChange={e => commitSheet({ ...sheet, ability: { ...(sheet.ability || {}), [key]: { score: Number(e.target.value) } } })} />
                    </div>
                  );
                })}
              </div>

              {/* Live Auto Stat Scaling Summary */}
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-3)', border: '1px solid var(--line-soft)', fontSize: 12.5 }}>
                <div className="gold" style={{ fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>📊 EFEK STAT OTOMATIS (LIVE · LV {sc.lv})</div>
                <div>💪 STR ({fmtMod(sc.mods.str)}): Max SP {fmtMod(sc.sp_max)} · DMG Fisik {fmtMod(sc.atk_phys)}</div>
                <div>🏃 DEX ({fmtMod(sc.mods.dex)}): AC {fmtMod(sc.ac)} · Initiative {fmtMod(sc.initiative)}</div>
                <div>❤️ CON ({fmtMod(sc.mods.con)}): Max HP {fmtMod(sc.hp_max)} · DEF {fmtMod(sc.def)}</div>
                <div>🧠 INT ({fmtMod(sc.mods.int)}): Max MP {fmtMod(sc.mods.int * 5)} · DMG Sihir {fmtMod(sc.atk_magic)}</div>
                <div>👁 WIS ({fmtMod(sc.mods.wis)}): Max MP {fmtMod(sc.mods.wis * 3)} · Bonus Heal {fmtMod(Math.max(0, sc.heal))} · Passive Perc {sc.passive_perception}</div>
                <div>✨ CHA ({fmtMod(sc.mods.cha)}): Diskon Shop {sc.shop_discount_pct}% · Regen SP {fmtMod(sc.sp_regen)}</div>
                <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px dashed var(--line-soft)' }}>
                  🛡 Total Equipment Aktif: <b>AC {eff.ac}</b> · <b>Bonus ATK {fmtMod(eff.atk)}</b> · <b>DEF {eff.def}</b>
                </div>
              </div>

              {/* ⚔ Senjata (Weapons) */}
              <div style={{ marginTop: 4, paddingTop: 10, borderTop: '1px solid var(--line-soft)' }} className="col">
                <div className="between">
                  <b className="gold">⚔ Senjata (Weapons)</b>
                  <button className="sm" onClick={() => { setWpForm({ nama: '', damage: '1d8+2', atk_bonus: 2, element: sheet.element || '', desc: '' }); setWpModal(true); }}>+ Senjata</button>
                </div>
                {(sheet.weapons || []).length === 0 ? (
                  <p className="hint">Belum ada senjata. Tambahkan senjata agar bisa 1-klik serang di Battle!</p>
                ) : (sheet.weapons || []).map((w, wi) => (
                  <div key={w.id || wi} className="between" style={{ padding: '7px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                    <div>
                      <b>⚔ {w.nama}</b>{' '}
                      <span className="pill gold">{w.damage || '1d8'}</span>{' '}
                      {w.atk_bonus ? <span className="pill ok">ATK {fmtMod(w.atk_bonus)}</span> : null}{' '}
                      {w.element ? <span className="pill">{ELEM_MAP[w.element]?.icon} {ELEM_MAP[w.element]?.label}</span> : null}
                      {w.desc && <div className="hint" style={{ marginTop: 2 }}>{w.desc}</div>}
                    </div>
                    <button className="sm danger" onClick={() => commitSheet({ ...sheet, weapons: (sheet.weapons || []).filter(x => x !== w) })}>✕</button>
                  </div>
                ))}
              </div>

              {/* 🛡 Equipment Gear (6 Slot) */}
              <div style={{ marginTop: 4, paddingTop: 10, borderTop: '1px solid var(--line-soft)' }} className="col">
                <div className="between">
                  <b className="gold">🛡 Equipment Gear (6 Slot)</b>
                  <span className="hint" style={{ fontSize: 11 }}>Centang untuk langsung menambah stat!</span>
                </div>
                <div className="col" style={{ gap: 6 }}>
                  {gearList.map((g, gi) => (
                    <div key={g.key || gi} className="row" style={{ gap: 6, padding: '6px 8px', borderRadius: 9, background: g.equipped ? 'rgba(244,214,140,0.09)' : 'var(--surface-2)', border: `1px solid ${g.equipped ? 'var(--gold-bright)' : 'transparent'}` }}>
                      <input type="checkbox" style={{ width: 16, height: 16, flex: '0 0 auto' }} checked={!!g.equipped} onChange={e => updateGear(gi, { equipped: e.target.checked })} title="Equip / Lepas" />
                      <span className="hint" style={{ minWidth: 68, fontSize: 11.5 }}>{g.label}</span>
                      <input style={{ flex: 1, minWidth: 80, padding: '4px 7px', fontSize: 12 }} placeholder={`Nama ${g.label}…`} value={g.item || ''} onChange={e => updateGear(gi, { item: e.target.value })} />
                      <select style={{ maxWidth: 112, padding: '4px 6px', fontSize: 12 }} value={g.stat || 'ac'} onChange={e => updateGear(gi, { stat: e.target.value })}>
                        {GEAR_STATS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </select>
                      <input type="number" style={{ width: 58, padding: '4px 6px', fontSize: 12, textAlign: 'center' }} value={g.amount ?? 0} onChange={e => updateGear(gi, { amount: Number(e.target.value) })} title="Bonus Stat" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Class Evolution + Base Stats + Skills */}
            <div className="col">
              <div className="card col">
                <div className="card-head">🎓 Kelas &amp; Jalur Evolusi ({sheet.kelas || 'Belum dipilih'})</div>
                {evoChoices.length === 0 ? (
                  <p className="hint">Belum ada cabang kelas yang tersedia. DM bisa membuka kelas atau memuat Preset 12 Kelas di tab Kelas.</p>
                ) : (
                  <div className="col" style={{ gap: 8 }}>
                    {evoChoices.map(c => {
                      const isOpen = unlocked.includes(c.id);
                      const lvOk = !c.lv_req || lv >= c.lv_req;
                      const expOk = !c.exp_req || (parseInt(sheet.kelas_exp, 10) || 0) >= c.exp_req;
                      const expPct = c.exp_req ? Math.min(100, Math.round(((parseInt(sheet.kelas_exp, 10) || 0) / c.exp_req) * 100)) : 100;
                      const bon = [c.bonus?.hp && `+${c.bonus.hp} HP`, c.bonus?.mp && `+${c.bonus.mp} MP`, c.bonus?.sp && `+${c.bonus.sp} SP`, c.bonus?.ac && `+${c.bonus.ac} AC`].filter(Boolean).join(' · ');
                      return (
                        <div key={c.id} style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: `1px solid ${isOpen ? 'var(--gold-bright)' : 'var(--line-soft)'}` }}>
                          <div className="between">
                            <div><span className="pill gold">T{c.tier || 1}</span> <b>{c.nama}</b></div>
                            <span className="pill">{isOpen ? '🔓 Terbuka' : '🔒 Terkunci'}</span>
                          </div>
                          {c.deskripsi && <p className="hint" style={{ marginTop: 3 }}>{c.deskripsi}</p>}
                          <div className="row-wrap" style={{ marginTop: 6 }}>
                            {c.lv_req > 0 && <span className={`pill ${lvOk ? 'ok' : ''}`}>{lvOk ? '✅' : '⏳'} LV {lv}/{c.lv_req}</span>}
                            {c.exp_req > 0 && <span className={`pill ${expOk ? 'ok' : ''}`}>{expOk ? '✅' : '⏳'} EXP Kelas {sheet.kelas_exp || 0}/{c.exp_req}</span>}
                            {bon && <span className="pill gold">📈 {bon}</span>}
                          </div>
                          {c.exp_req > 0 && <div className="bar-track" style={{ marginTop: 6, height: 6 }}><div className="bar-fill xp" style={{ width: `${expPct}%` }} /></div>}
                          {isOpen && (
                            <button className="sm" style={{ marginTop: 8, width: '100%' }} onClick={() => {
                              if (confirm(`Evolusi ke "${c.nama}"? Skill lamamu tetap aman dan bonus stat langsung ditambahkan!`)) {
                                socket.emit('player:change-class', { code, playerId, classId: c.id });
                              }
                            }}>⚡ Evolusi ke {c.nama}</button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <DataTablePanel
                title="⚡ Skill & ★ Passive Aktif"
                actions={(
                  <>
                    <button className="sm sec" onClick={() => openSkillModal(null, 'passive')}>+ ★ Passive</button>
                    <button className="sm" onClick={() => openSkillModal(null, 'active')}>+ Skill Baru</button>
                  </>
                )}
                items={sheet.skills || []}
                maxHeight={260}
                searchPlaceholder="Cari nama, tipe, atau efek skill…"
                searchText={sk => `${sk.nama} ${sk.action || ''} ${sk.effectType || ''} ${sk.passiveType || ''} ${sk.desc || ''}`}
                filters={[
                  { key: 'all', label: 'Semua', test: () => true },
                  { key: 'active', label: '⚡ Active', test: sk => sk.cat !== 'passive' },
                  { key: 'passive', label: '★ Passive', test: sk => sk.cat === 'passive' }
                ]}
                emptyText="Belum ada skill. Buat skill Active atau Passive yang otomatis aktif di Battle!"
                rowKey={(sk, i) => sk.id || `${sk.nama}_${i}`}
                columns={[
                  {
                    label: 'Skill / Efek',
                    render: sk => {
                      const ef = sk.effectType ? EFFECT_MAP[sk.effectType] : null;
                      const pm = sk.cat === 'passive' && sk.passiveType ? PASSIVE_MAP[sk.passiveType] : null;
                      const pending = sk.approved === false;
                      return (
                        <div>
                          <div>
                            <b>{sk.cat === 'passive' ? '★ ' : ''}{sk.nama}</b>{' '}
                            {pending && <span className="pill gold">⏳ ACC DM</span>}{' '}
                            {sk.cat === 'passive' ? (
                              <span className="pill gold">{pm ? `${pm.icon} ${sk.passiveType}: ${sk.passiveVal || sk.formula}` : '★ PASSIVE'}</span>
                            ) : (
                              <>
                                <span className="pill">{sk.action || 'damage'}</span>{' '}
                                {sk.targetScope === 'all_enemies' && <span className="pill bad">🔥 AoE</span>}
                                {sk.targetScope === 'all_allies' && <span className="pill ok">✨ Party</span>}{' '}
                                {sk.formula && <span className="pill gold">{sk.formula}</span>}
                              </>
                            )}
                            {sk.element ? <span className="pill" style={{ marginLeft: 3 }}>{ELEM_MAP[sk.element]?.icon}</span> : null}
                            {ef && <span className={`pill ${ef.kind === 'debuff' ? 'bad' : 'ok'}`} style={{ marginLeft: 3 }}>{ef.icon} {sk.effectType.toUpperCase()} ({sk.effectRounds || 3}r)</span>}
                          </div>
                          {sk.desc && <div className="hint" style={{ fontSize: 11.5, marginTop: 2 }}>{sk.desc}</div>}
                        </div>
                      );
                    }
                  },
                  {
                    label: 'Biaya',
                    width: 82,
                    render: sk => sk.cat === 'passive'
                      ? <span className="hint">Auto</span>
                      : <div className="hint" style={{ fontSize: 11.5 }}>{[sk.mp_cost ? `💧${sk.mp_cost}` : '', sk.sp_cost ? `⚡${sk.sp_cost}` : '', sk.cooldown ? `⏳${sk.cooldown}r` : ''].filter(Boolean).join(' · ') || 'Gratis'}</div>
                  },
                  {
                    label: '',
                    width: 68,
                    align: 'right',
                    render: sk => (
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <button className="sm sec" onClick={() => openSkillModal(sk)} title="Edit Skill">✎</button>
                        <button className="sm danger" onClick={() => commitSheet({ ...sheet, skills: (sheet.skills || []).filter(x => x !== sk) })}>✕</button>
                      </div>
                    )
                  }
                ]}
              />

              <DataTablePanel
                title="🐾 Companion & Summon"
                actions={(
                  <button className="sm" onClick={() => {
                    setCmpForm({ name: '', hp_max: 28, ac: 13, element: sheet.element || 'fire', mp_cost: 5, sp_cost: 0, duration: 4, color: '#fb923c', desc: '', sk1Name: 'Claw Strike', sk1Action: 'damage', sk1Formula: '1d8+2', sk1Effect: '', sk2Name: '', sk2Action: 'buff', sk2Formula: '1', sk2Effect: '' });
                    setCmpModal(true);
                  }}>+ Summon</button>
                )}
                items={sheet.companions || []}
                maxHeight={185}
                searchPlaceholder="Cari nama summon…"
                emptyText="Belum ada pet/summon. Cocok untuk Summoner, Necromancer, atau Beastmaster!"
                rowKey={(c, i) => c.id || `${c.name}_${i}`}
                columns={[
                  {
                    label: 'Summon',
                    render: c => (
                      <div>
                        <b>🐾 {c.name}</b> {c.element ? ELEM_MAP[c.element]?.icon : ''}
                        <div className="hint" style={{ fontSize: 11.5 }}>
                          {(c.skills || []).map(s => `${s.nama} (${s.formula})`).join(' · ') || 'Serangan Dasar'}
                        </div>
                      </div>
                    )
                  },
                  {
                    label: 'Stat',
                    width: 120,
                    render: c => (
                      <div style={{ fontSize: 11.5 }}>
                        <span className="pill ok">❤{c.hp_max}</span> <span className="pill">🛡{c.ac}</span>{' '}
                        <span className="pill gold">{c.duration > 0 ? `${c.duration}r` : '∞'}</span>
                      </div>
                    )
                  },
                  {
                    label: '',
                    width: 40,
                    align: 'right',
                    render: c => <button className="sm danger" onClick={() => commitSheet({ ...sheet, companions: (sheet.companions || []).filter(x => x !== c) })}>✕</button>
                  }
                ]}
              />

              <DataTablePanel
                title="🎒 Inventory & Item Battle"
                actions={(
                  <button className="sm" onClick={() => { setItForm({ name: '', qty: 2, type: 'heal', formula: '2d4+2', element: '', effectType: '', effectRounds: 3, desc: '' }); setItModal(true); }}>+ Item Baru</button>
                )}
                items={sheet.inventory || []}
                maxHeight={255}
                searchPlaceholder="Cari potion, scroll, atau material…"
                searchText={it => `${it.name} ${it.type || ''} ${it.formula || ''} ${it.desc || ''}`}
                filters={[
                  { key: 'all', label: 'Semua', test: () => true },
                  { key: 'usable', label: '🧪 Pakai', test: it => it.type && it.type !== 'misc' },
                  { key: 'misc', label: '📦 Bahan', test: it => !it.type || it.type === 'misc' }
                ]}
                emptyText="Tas masih kosong."
                rowKey={(it, i) => it.id || `${it.name}_${i}`}
                columns={[
                  {
                    label: 'Item',
                    render: it => (
                      <div>
                        <b>{it.name}</b> <span className="pill">{it.type || 'misc'}</span>{' '}
                        {it.formula && <span className="hint" style={{ fontSize: 11.5 }}>{it.formula}</span>}
                        {it.desc && <div className="hint" style={{ fontSize: 11.5 }}>{it.desc}</div>}
                      </div>
                    )
                  },
                  {
                    label: 'Qty',
                    width: 52,
                    align: 'center',
                    render: it => <span className="pill gold">×{it.qty || 1}</span>
                  },
                  {
                    label: 'Aksi',
                    width: 95,
                    align: 'right',
                    render: it => (
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        {(it.type && it.type !== 'misc') && <button className="sm" onClick={() => useBattleItem(it)}>Pakai</button>}
                        <button className="sm danger" onClick={() => commitSheet({ ...sheet, inventory: (sheet.inventory || []).filter(x => x !== it) })}>✕</button>
                      </div>
                    )
                  }
                ]}
              />
            </div>
          </div>

          <CharacterGrowthPanel code={code} playerId={playerId} sheet={sheet} players={state.players} bonds={state.bonds} />
        </div>
      )}

      {/* TAB: MAP & BATTLE */}
      {tab === 'map' && (
        <div className="col">
          <TurnOrderBar battle={state.battle} onSelectTarget={setCmdTarget} />
          <BossBar boss={state.bossBar} isDM={false} code={code} playerId={playerId} />
          <div className="card">
            <BattleMap
              code={code} role="player" playerId={playerId} map={state.map} maps={state.maps} activeMapId={state.activeMapId}
              battle={state.battle} players={state.players} atmosphere={state.atmosphere} pings={pings} combatFx={combatFx} aoeFx={aoeFx}
              onAoeTargets={setMapAoe}
            />
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="col">
              {/* Menu Perintah Battle (Senjata / Skill / Item) */}
              <div className="card col">
                <div className="card-head">
                  <span>⚔ Menu Perintah Battle ({state.battle?.mode === 'rpg' ? 'JRPG Elemen' : 'D&D d20'})</span>
                  {myEntry && <span className="pill">💧 {myEntry.mp_current}/{myEntry.mp_max} · ⚡ {myEntry.sp_current}/{myEntry.sp_max}</span>}
                </div>
                <div className="row-wrap">
                  <select style={{ flex: 1 }} value={cmdTarget} onChange={e => setCmdTarget(e.target.value)}>
                    <option value="">— Auto Target (Musuh / Diri Sendiri) —</option>
                    {battleOrder.map(e => <option key={e.id} value={e.id}>{e.name} ({e.type.toUpperCase()} · HP {e.hp_current}/{e.hp_max})</option>)}
                  </select>
                  <select style={{ maxWidth: 135 }} value={cmdElem} onChange={e => setCmdElem(e.target.value)}>
                    {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                  </select>
                </div>

                {/* Banner Zona AoE Peta (jika aktif di BattleMap!) */}
                {mapAoe && (
                  <div className="between" style={{ padding: '6px 10px', borderRadius: 9, background: 'rgba(251,146,60,0.14)', border: '1px solid #fb923c', fontSize: 12 }}>
                    <div>
                      <b>📐 Zona AoE ({mapAoe.zone.radiusFt}ft):</b>{' '}
                      {mapAoe.names.length > 0 ? <span className="gold">{mapAoe.names.join(', ')}</span> : <span className="hint">Belum ada token di dalam lingkaran</span>}
                    </div>
                    <label className="row" style={{ gap: 5, width: 'auto', cursor: 'pointer', fontSize: 11.5 }}>
                      <input type="checkbox" style={{ width: 15, height: 15 }} checked={useMapAoe} onChange={e => setUseMapAoe(e.target.checked)} />
                      🎯 Hantam Zona Ini
                    </label>
                  </div>
                )}

                {/* DEATH SAVING THROWS PANEL (Muncul otomatis saat HP 0!) */}
                {myEntry && (parseFloat(myEntry.hp_current) || 0) <= 0 && (() => {
                  const ds = myEntry.deathSaves || { ok: 0, fail: 0, status: 'dying' };
                  return (
                    <div style={{ padding: 12, borderRadius: 10, background: 'rgba(225, 29, 72, 0.16)', border: '1.5px solid #fb7185' }} className="col">
                      <div className="between">
                        <b style={{ color: '#fda4af', fontFamily: 'var(--font-display)' }}>💀 SEKARAT — DEATH SAVING THROWS</b>
                        <span className={`pill ${ds.status === 'stabilized' ? 'ok' : 'bad'}`}>
                          {ds.status === 'dead' ? '💀 GUGUR' : ds.status === 'stabilized' ? '💚 STABIL' : '⏳ MENUNGGU ROLL'}
                        </span>
                      </div>
                      <div className="between" style={{ fontSize: 13 }}>
                        <span>💚 Sukses: {'🟢'.repeat(ds.ok)}{'⚪'.repeat(Math.max(0, 3 - ds.ok))}</span>
                        <span>🩸 Gagal: {'🔴'.repeat(ds.fail)}{'⚪'.repeat(Math.max(0, 3 - ds.fail))}</span>
                      </div>
                      <p className="hint" style={{ fontSize: 11.5 }}>Roll d20: ≥10 Sukses · &lt;10 Gagal · Nat 20 langsung Bangkit 1 HP · Nat 1 = 2 Gagal!</p>
                      {ds.status !== 'dead' && ds.status !== 'stabilized' && (
                        <button className="danger" onClick={() => socket.emit('battle:death-save', { code, playerId, entryId: myEntry.id }, r => { if (r && !r.ok) alert(r.error); })}>
                          🎲 Roll Death Save (1d20)
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Actor Switcher: Kendalikan Diri Sendiri atau Summon Milikmu! */}
                {mySummons.length > 0 && (
                  <div className="row-wrap" style={{ padding: '6px 8px', borderRadius: 9, background: 'var(--surface-3)', border: '1px solid var(--line-soft)', gap: 6 }}>
                    <span className="hint" style={{ fontSize: 11.5 }}>🎭 Aktor:</span>
                    <button className={`sm ${!controlledSummon ? '' : 'sec'}`} onClick={() => setActiveActorId('')}>
                      🛡 {sheet.nama_karakter || 'Hero'}
                    </button>
                    {mySummons.map(sm => (
                      <button key={sm.id} className={`sm ${controlledSummon?.id === sm.id ? '' : 'sec'}`}
                        onClick={() => { setActiveActorId(sm.id); setCmdTab('skill'); }}>
                        🐾 {sm.name} ({sm.hp_current}/{sm.hp_max}{sm.summonRounds > 0 ? ` · ${sm.summonRounds}r` : ''})
                      </button>
                    ))}
                  </div>
                )}

                {/* COMBO TEAM-UP DUET (5 SP/MP masing-masing · Cooldown 3 ronde) */}
                {myEntry && !controlledSummon && !(myEntry.cooldowns && myEntry.cooldowns.teamup_cd > 0) && ((parseFloat(myEntry.sp_current) || 0) >= 5 || (parseFloat(myEntry.mp_current) || 0) >= 5) && teamPartners.length > 0 && (
                  <div className="row" style={{ padding: '6px 8px', borderRadius: 9, background: 'linear-gradient(90deg, rgba(244,214,140,0.18), rgba(168,85,247,0.18))', border: '1px solid var(--gold-bright)', gap: 6 }}>
                    <select style={{ maxWidth: 155, padding: '4px 6px', fontSize: 12 }} value={teamPartner || teamPartners[0].id} onChange={e => setTeamPartner(e.target.value)}>
                      {teamPartners.map(p => <option key={p.id} value={p.id}>Partner: {p.name}</option>)}
                    </select>
                    <button className="sm" style={{ flex: 1 }} onClick={() => {
                      const pid2 = teamPartner || teamPartners[0].id;
                      const tgt = defaultTargetFor('damage');
                      socket.emit('battle:team-up', { code, actorEntryId: myEntry.id, partnerEntryId: pid2, targetId: tgt }, r => { if (r && !r.ok) alert(r.error); });
                    }}>🌟 TEAM-UP DUET (5 SP/MP)</button>
                  </div>
                )}

                {/* Sub-Tab Selector: Senjata | Skill | Item | Summon */}
                <div className="row" style={{ gap: 5 }}>
                  {!controlledSummon && (
                    <button className={`sm ${cmdTab === 'weapon' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setCmdTab('weapon')}>⚔ Senjata ({(sheet.weapons || []).length})</button>
                  )}
                  <button className={`sm ${cmdTab === 'skill' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setCmdTab('skill')}>
                    ✨ Skill ({controlledSummon ? (controlledSummon.skills || []).length : (sheet.skills || []).filter(s => s.cat !== 'passive').length})
                  </button>
                  {!controlledSummon && (
                    <button className={`sm ${cmdTab === 'item' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setCmdTab('item')}>🎒 Item ({(sheet.inventory || []).filter(i => i.type && i.type !== 'misc').length})</button>
                  )}
                  <button className={`sm ${cmdTab === 'summon' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setCmdTab('summon')}>🐾 Summon ({(sheet.companions || []).length})</button>
                </div>

                {cmdTab === 'weapon' && !controlledSummon && (
                  <div className="col" style={{ gap: 6 }}>
                    <div className="row-wrap">
                      {(sheet.weapons || []).map((w, wi) => (
                        <button key={w.id || wi} onClick={() => doAction('damage', w.damage || '1d8', `⚔ ${w.nama}`, 0, 0, w.element || cmdElem, { atkBonus: w.atk_bonus || 0 })}>
                          ⚔ {w.nama} ({w.damage || '1d8'}{w.atk_bonus ? ` · +${w.atk_bonus} ATK` : ''}{w.element ? ` ${ELEM_MAP[w.element]?.icon}` : ''})
                        </button>
                      ))}
                      <button className="sec" onClick={() => doAction('damage', '1d6+1', 'Serangan Dasar')}>👊 Serang Dasar (1d6+1)</button>
                      <button className="sec" onClick={() => doAction('heal', '2d4+2', 'Heal Cepat')}>💚 Heal Cepat</button>
                    </div>
                    <div className="hint" style={{ fontSize: 11.5 }}>
                      Bonus Gear Aktif: <b>ATK {fmtMod(eff.atk)}</b> · <b>AC {eff.ac}</b> · <b>DEF {eff.def}</b> (otomatis masuk hitungan!)
                    </div>
                  </div>
                )}

                {cmdTab === 'skill' && (
                  <div className="row-wrap">
                    {controlledSummon ? (
                      <>
                        {(controlledSummon.skills || []).map(sk => {
                          const ef = sk.effectType ? EFFECT_MAP[sk.effectType] : null;
                          const skKey = sk.id || sk.nama;
                          const cdLeft = (controlledSummon.cooldowns && controlledSummon.cooldowns[skKey]) || 0;
                          return (
                            <button key={skKey} className="sm" disabled={cdLeft > 0}
                              onClick={() => doAction(sk.action || 'damage', sk.formula || '1d8+2', `🐾 ${sk.nama}`, 0, 0, sk.element || controlledSummon.element || cmdElem, {
                                skillId: skKey, cooldown: sk.cooldown || 0, targetScope: sk.targetScope || 'single',
                                effectType: sk.effectType || '', effectRounds: sk.effectRounds || 2, effectFormula: sk.effectFormula || ''
                              })}>
                              🐾 <b>{sk.nama}</b>{sk.targetScope === 'all_enemies' ? ' [AoE]' : (sk.targetScope === 'all_allies' ? ' [Party]' : '')} ({sk.formula})
                              {sk.element ? ` ${ELEM_MAP[sk.element]?.icon}` : ''}
                              {ef ? ` · ${ef.icon}${sk.effectRounds || 2}r` : ''}
                              {cdLeft > 0 ? ` · ⏳CD ${cdLeft}r` : ''}
                            </button>
                          );
                        })}
                        <button className="sm sec" onClick={() => doAction('damage', '1d6+2', `🐾 Serangan ${controlledSummon.name}`, 0, 0, controlledSummon.element || '')}>
                          🐾 Serang Dasar (1d6+2)
                        </button>
                      </>
                    ) : (
                      (sheet.skills || []).filter(s => s.cat !== 'passive').length === 0 ? (
                        <p className="hint">Belum ada skill aktif. Buat skill di tab Character Sheet → Skill &amp; Jurus!</p>
                      ) : (sheet.skills || []).filter(s => s.cat !== 'passive').map(sk => {
                        const ef = sk.effectType ? EFFECT_MAP[sk.effectType] : null;
                        const skKey = sk.id || sk.nama;
                        const cdLeft = (myEntry?.cooldowns && myEntry.cooldowns[skKey]) || 0;
                        const pending = sk.approved === false;
                        return (
                          <button key={skKey} className="sm sec" disabled={pending || cdLeft > 0}
                            style={{ textAlign: 'left', opacity: (pending || cdLeft > 0) ? 0.55 : 1 }}
                            onClick={() => doAction(sk.action || 'damage', sk.formula || '1d8', sk.nama, sk.mp_cost, sk.sp_cost, sk.element || cmdElem, {
                              skillId: skKey, cooldown: sk.cooldown || 0, targetScope: sk.targetScope || 'single',
                              effectType: sk.effectType || '', effectRounds: sk.effectRounds || 3, effectFormula: sk.effectFormula || ''
                            })}>
                            ✨ <b>{sk.nama}</b>
                            {sk.targetScope === 'all_enemies' ? ' [AoE]' : (sk.targetScope === 'all_allies' ? ' [Party]' : '')}
                            {' '}({sk.formula || sk.action})
                            {sk.mp_cost ? ` · 💧${sk.mp_cost}` : ''}{sk.sp_cost ? ` · ⚡${sk.sp_cost}` : ''}
                            {sk.element ? ` ${ELEM_MAP[sk.element]?.icon}` : ''}
                            {ef ? ` · ${ef.icon}${sk.effectRounds || 3}r` : ''}
                            {cdLeft > 0 ? ` · ⏳CD ${cdLeft}r` : ''}
                            {pending ? ' · ⏳ACC DM' : ''}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {cmdTab === 'item' && !controlledSummon && (
                  <div className="row-wrap">
                    {(sheet.inventory || []).filter(i => i.type && i.type !== 'misc').length === 0 ? (
                      <p className="hint">Tidak ada item pakai (potion/scroll/herbal) di tas. Beli di Shop atau tambah di Character Sheet!</p>
                    ) : (sheet.inventory || []).filter(i => i.type && i.type !== 'misc').map(it => (
                      <button key={it.id || it.name} className="sm sec" onClick={() => useBattleItem(it)}>
                        🎒 {it.name} <b>×{it.qty || 1}</b> {it.formula ? `(${it.formula})` : `(${it.type})`}
                      </button>
                    ))}
                  </div>
                )}

                {cmdTab === 'summon' && (
                  <div className="col" style={{ gap: 6 }}>
                    {(sheet.companions || []).length === 0 ? (
                      <p className="hint">Belum ada Companion/Summon. Tambahkan dulu di tab Character Sheet → 🐾 Companion &amp; Summon!</p>
                    ) : (sheet.companions || []).map(c => {
                      const active = mySummons.find(sm => sm.companionId === c.id);
                      return (
                        <div key={c.id} className="between" style={{ padding: '7px 10px', borderRadius: 9, background: active ? 'rgba(192,132,252,0.14)' : 'var(--surface-2)', border: active ? '1px solid #c084fc' : '1px solid transparent' }}>
                          <div>
                            <b>🐾 {c.name}</b> <span className="hint">HP {c.hp_max} · AC {c.ac} {c.duration > 0 ? `· ⏳${c.duration}r` : '· ∞'}</span>
                            {c.mp_cost ? <span className="pill" style={{ marginLeft: 4 }}>💧{c.mp_cost}</span> : null}
                            {c.sp_cost ? <span className="pill" style={{ marginLeft: 4 }}>⚡{c.sp_cost}</span> : null}
                          </div>
                          {active ? (
                            <div className="row" style={{ gap: 4 }}>
                              <button className="sm" onClick={() => { setActiveActorId(active.id); setCmdTab('skill'); }}>🎮 Kendalikan</button>
                              <button className="sm danger" onClick={() => {
                                if (activeActorId === active.id) setActiveActorId('');
                                socket.emit('battle:dismiss-summon', { code, playerId, entryId: active.id });
                              }}>💨 Tarik</button>
                            </div>
                          ) : (
                            <button className="sm" onClick={() => socket.emit('battle:summon', { code, playerId, companionId: c.id }, r => { if (r && !r.ok) alert(r.error); })}>
                              ✨ Panggil
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <div className="hint" style={{ fontSize: 11 }}>Aktif: {mySummons.length} / {rules.maxSummons || 2} Summon (token muncul otomatis di peta &amp; bisa digeser!).</div>
                  </div>
                )}
              </div>

              {/* Initiative List + Live Status Effects */}
              <div className="card col">
                <div className="card-head">📋 Urutan Giliran · Ronde {state.battle?.round || 1}</div>
                {battleOrder.length === 0 ? <p className="hint">Belum ada battle berjalan.</p> : battleOrder.map(e => (
                  <div key={e.id} style={{ padding: '7px 10px', borderRadius: 9, background: state.battle?.activeId === e.id ? 'rgba(244,214,140,0.16)' : 'var(--surface-2)', border: state.battle?.activeId === e.id ? '1px solid var(--gold-bright)' : '1px solid transparent' }}>
                    <div className="between">
                      <span>
                        <b>{state.battle?.activeId === e.id ? '▶ ' : ''}{e.isSummon ? '🐾 ' : ''}{e.name}</b>
                        {e.isSummon && <span className="pill gold" style={{ marginLeft: 5, fontSize: 10 }}>{e.summonRounds > 0 ? `⏳${e.summonRounds}r` : '∞ Pet'}</span>}
                        {e.aura && <span className="pill gold" style={{ marginLeft: 4 }}>✨ {e.aura}</span>}
                      </span>
                      <span>HP <b>{e.hp_current}/{e.hp_max}</b>{(e.shield || 0) > 0 && <span className="pill" style={{ marginLeft: 5, borderColor: '#38bdf8', color: '#7dd3fc' }}>🔵 +{e.shield}</span>}</span>
                    </div>
                    {(e.effects || []).length > 0 && (
                      <div className="row-wrap" style={{ gap: 4, marginTop: 5 }}>
                        {e.effects.map(ef => (
                          <span key={ef.id} className={`pill ${ef.kind === 'debuff' ? 'bad' : 'ok'}`} style={{ fontSize: 11 }} title={`${ef.name} (${ef.formula}) — sisa ${ef.rounds} ronde`}>
                            {ef.icon} {ef.name} ({ef.rounds}r)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Live Battle Chat Feed */}
            <BattleFeedChat
              code={code}
              role="player"
              senderName={sheet.nama_karakter || 'Player'}
              log={state.log}
              battle={state.battle}
              height={420}
            />
          </div>
        </div>
      )}

      {/* TAB: GUILD & WORLD MAP */}
      {tab === 'guild' && (
        <div className="col">
          <GuildHallPanel code={code} role="player" playerId={playerId} state={state} />
          <WorldMapPanel code={code} role="player" worldMap={state.worldMap} maps={state.maps} />
        </div>
      )}

      {/* TAB: STORY & WORLD LORE */}
      {tab === 'story' && (
        <div className="col">
          <StoryExtrasPanel code={code} role="player" senderName={sheet.nama_karakter || 'Player'} state={state} />
          <div className="grid-2">
          <DataTablePanel
            title="📜 Daftar Quest Party"
            items={Object.values(state.story?.quests || {})}
            maxHeight={320}
            searchPlaceholder="Cari judul quest…"
            searchText={q => `${q.title} ${q.desc || ''} ${q.status || ''}`}
            emptyText="Belum ada quest aktif dari DM."
            columns={[
              {
                label: 'Quest',
                render: q => (
                  <div>
                    <b>{q.title}</b>
                    {q.desc && <div className="hint" style={{ fontSize: 11.5 }}>{q.desc}</div>}
                  </div>
                )
              },
              {
                label: 'Status',
                width: 82,
                align: 'right',
                render: q => <span className={`pill ${q.status === 'selesai' ? 'ok' : 'gold'}`}>{q.status}</span>
              }
            ]}
          />

          <DataTablePanel
            title="🎭 Buku Dunia — NPC & Reputasi"
            items={Object.values(state.world?.npcs || {})}
            maxHeight={320}
            searchPlaceholder="Cari NPC atau fraksi…"
            searchText={n => `${n.name} ${n.role || ''} ${n.faction || ''} ${n.notes || ''}`}
            emptyText="Belum ada catatan NPC dunia dari DM."
            columns={[
              {
                label: 'NPC & Fraksi',
                render: n => (
                  <div>
                    <b>{n.name}</b> <span className="hint" style={{ fontSize: 11.5 }}>({n.role} · {n.faction})</span>
                    {n.notes && <div className="hint" style={{ fontSize: 11.5 }}>{n.notes}</div>}
                  </div>
                )
              },
              {
                label: 'Reputasi',
                width: 118,
                align: 'right',
                render: n => {
                  const rep = parseInt(n.rep, 10) || 0;
                  const lbl = rep >= 50 ? '💚 Sahabat' : rep >= 15 ? '🙂 Ramah' : rep <= -50 ? '💀 Musuh' : rep <= -15 ? '😠 Curiga' : '⚪ Netral';
                  return <span className={`pill ${rep >= 15 ? 'ok' : rep <= -15 ? 'bad' : ''}`}>{lbl} ({rep >= 0 ? `+${rep}` : rep})</span>;
                }
              }
            ]}
          />
        </div>
        </div>
      )}

      {/* TAB: SHOP, BLACKSMITH, TRADE & STASH */}
      {tab === 'shop' && (
        <div className="col">
          <div className="grid-2">
            <DataTablePanel
              title="🛒 Katalog Toko"
              actions={eff.shop_discount_pct !== 0 ? <span className="pill gold">✨ CHA {eff.shop_discount_pct > 0 ? `Diskon ${eff.shop_discount_pct}%` : `Markup +${Math.abs(eff.shop_discount_pct)}%`}</span> : null}
              items={Object.values(state.shop?.items || {})}
              maxHeight={260}
              searchPlaceholder="Cari barang toko…"
              searchText={it => `${it.name} ${it.desc || ''} ${it.formula || ''} ${it.type || ''}`}
              emptyText="Toko sedang kosong."
              columns={[
                {
                  label: 'Barang',
                  render: it => (
                    <div>
                      <b>{it.name}</b> <span className="pill">{it.type || 'misc'}</span>
                      <div className="hint" style={{ fontSize: 11.5 }}>{it.desc || it.formula}</div>
                    </div>
                  )
                },
                {
                  label: 'Harga',
                  width: 82,
                  align: 'right',
                  render: it => {
                    const price = Math.round(it.price * Math.max(0.5, 1 - (eff.shop_discount_pct || 0) / 100) * 100) / 100;
                    return <b className="gold">{price !== it.price && <s className="hint">{it.price} </s>}🪙 {price}</b>;
                  }
                },
                {
                  label: '',
                  width: 58,
                  align: 'right',
                  render: it => <button className="sm" onClick={() => socket.emit('player:buy-item', { code, playerId, itemId: it.id, qty: 1 }, r => { if (r && !r.ok) alert(r.error); })}>Beli</button>
                }
              ]}
            />

            <DataTablePanel
              title="🎒 Tas Party"
              actions={<span className="pill gold">🪙 {state.stash?.gold || 0}</span>}
              items={Object.values(state.stash?.items || {})}
              maxHeight={260}
              searchPlaceholder="Cari isi tas party…"
              emptyText="Tas Party kosong."
              columns={[
                { label: 'Item', render: it => <b>{it.name}</b> },
                { label: 'Qty', width: 52, align: 'center', render: it => <span className="pill gold">×{it.qty}</span> },
                { label: '', width: 68, align: 'right', render: it => <button className="sm" onClick={() => socket.emit('stash:take', { code, playerId, itemId: it.id })}>Ambil</button> }
              ]}
            />
          </div>

          <div className="grid-2">
            {/* ⚒️ BLACKSMITH UPGRADE (+1 s/d +5) */}
            <DataTablePanel
              title="⚒️ Blacksmith — Tempa Senjata & Gear"
              actions={<span className="pill gold">🪙 {sheet.gold || 0}</span>}
              headerExtra={<p className="hint" style={{ fontSize: 11.5 }}>Tempa hingga <b>+5</b>! Level +1 &amp; +2 dijamin sukses 100%. Level +3..+5 roll d20 + CHA (gagal tidak menghancurkan item).</p>}
              items={[
                ...(sheet.weapons || []).map((w, wi) => ({ key: `w_${w.id || wi}`, kind: 'weapon', index: wi, name: `⚔ ${w.nama}`, stat: `${w.damage} · ATK ${fmtMod(w.atk_bonus)}`, tier: parseInt(w.upgrade, 10) || 0 })),
                ...gearList.map((g, gi) => (String(g.item || '').trim() ? { key: `g_${g.key || gi}`, kind: 'gear', index: gi, name: `🛡 ${g.item}`, stat: `${g.stat.toUpperCase()} +${g.amount}`, tier: parseInt(g.upgrade, 10) || 0 } : null)).filter(Boolean)
              ]}
              maxHeight={240}
              searchPlaceholder="Cari senjata atau gear…"
              emptyText="Belum ada senjata atau gear untuk ditempa."
              rowKey={row => row.key}
              columns={[
                { label: 'Item', render: row => <div><b>{row.name}</b> <span className="pill gold">{row.stat}</span></div> },
                {
                  label: 'Tempa',
                  width: 120,
                  align: 'right',
                  render: row => {
                    const cost = Math.max(10, Math.round(40 * (row.tier + 1) * Math.max(0.5, 1 - (eff.shop_discount_pct || 0) / 100)));
                    return (
                      <button className={`sm ${row.kind === 'gear' ? 'sec' : ''}`} disabled={row.tier >= 5} onClick={() => socket.emit('player:blacksmith-upgrade', { code, playerId, kind: row.kind, index: row.index }, r => { if (r && !r.ok) alert(r.error); else if (r) alert(r.success ? `🔥 TEMPA SUKSES! ${r.name}` : `💨 Tempa gagal (item tetap aman)!`); })}>
                        {row.tier >= 5 ? 'MAX +5' : `⚒️ +${row.tier + 1} (🪙${cost})`}
                      </button>
                    );
                  }
                }
              ]}
            />

            {/* 🤝 KIRIM GOLD / ITEM ANTAR PEMAIN */}
            <div className="card col">
              <div className="card-head">🤝 Kirim Gold &amp; Item ke Teman Party</div>
              {(state.players || []).filter(p => p.id !== playerId).length === 0 ? (
                <p className="hint">Belum ada pemain lain di sesi ini. Begitu teman bergabung, kamu bisa langsung kirim Gold atau Potion ke mereka!</p>
              ) : (
                <div className="col" style={{ gap: 8 }}>
                  <div>
                    <label className="lbl">Penerima</label>
                    <select value={tradeForm.toPlayerId} onChange={e => setTradeForm({ ...tradeForm, toPlayerId: e.target.value })}>
                      <option value="">— Pilih Teman Party —</option>
                      {(state.players || []).filter(p => p.id !== playerId).map(p => (
                        <option key={p.id} value={p.id}>{p.nama_karakter} (LV {p.lv})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid-3">
                    <div>
                      <label className="lbl">🪙 Jumlah Gold</label>
                      <input type="number" min="0" max={sheet.gold || 0} value={tradeForm.gold} onChange={e => setTradeForm({ ...tradeForm, gold: Number(e.target.value) })} />
                    </div>
                    <div>
                      <label className="lbl">🎒 Pilih Item (opsional)</label>
                      <select value={tradeForm.itemId} onChange={e => setTradeForm({ ...tradeForm, itemId: e.target.value })}>
                        <option value="">— Tanpa Item —</option>
                        {(sheet.inventory || []).map(it => <option key={it.id} value={it.id}>{it.name} (×{it.qty || 1})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="lbl">Qty</label>
                      <input type="number" min="1" value={tradeForm.qty} onChange={e => setTradeForm({ ...tradeForm, qty: Number(e.target.value) })} />
                    </div>
                  </div>
                  <button onClick={() => {
                    if (!tradeForm.toPlayerId) return alert('Pilih teman penerima dulu.');
                    socket.emit('player:trade', { code, fromPlayerId: playerId, ...tradeForm }, r => {
                      if (r && !r.ok) alert(r.error);
                      else { alert('🤝 Kiriman berhasil diterima temanmu!'); setTradeForm({ ...tradeForm, gold: 0, itemId: '', qty: 1 }); }
                    });
                  }}>🤝 Kirim Sekarang</button>
                </div>
              )}
            </div>
          </div>

          {/* ⚗️ CRAFTING & ALKIMIA */}
          <DataTablePanel
            title="⚗️ Meja Crafting & Alkimia (Racik Material Loot)"
            actions={<span className="pill gold">🪙 {sheet.gold || 0}</span>}
            items={Object.values(state.crafting?.recipes || {})}
            maxHeight={240}
            searchPlaceholder="Cari resep alkimia…"
            searchText={rec => `${rec.name} ${(rec.ingredients || []).map(i => i.name).join(' ')} ${rec.output?.desc || ''}`}
            emptyText="Belum ada resep crafting."
            columns={[
              {
                label: 'Resep',
                render: rec => (
                  <div>
                    <b>⚗️ {rec.name}</b> {rec.gold > 0 && <span className="pill gold">🪙 {rec.gold}</span>}
                    {rec.output?.desc && <div className="hint" style={{ fontSize: 11.5 }}>{rec.output.desc}</div>}
                  </div>
                )
              },
              {
                label: 'Bahan',
                render: rec => {
                  const inv = sheet.inventory || [];
                  return (
                    <div className="row-wrap" style={{ gap: 4 }}>
                      {(rec.ingredients || []).map((ing, ci) => {
                        const have = inv.filter(it => it && String(it.name || '').toLowerCase() === String(ing.name || '').toLowerCase()).reduce((a, b) => a + (parseInt(b.qty, 10) || 1), 0);
                        const ok = have >= (ing.qty || 1);
                        return <span key={ci} className={`pill ${ok ? 'ok' : 'bad'}`} style={{ fontSize: 11 }}>{ok ? '✓' : '✕'} {ing.name} ({have}/{ing.qty})</span>;
                      })}
                    </div>
                  );
                }
              },
              {
                label: '',
                width: 82,
                align: 'right',
                render: rec => {
                  const inv = sheet.inventory || [];
                  const canCraft = (rec.ingredients || []).every(ing => {
                    const have = inv.filter(it => it && String(it.name || '').toLowerCase() === String(ing.name || '').toLowerCase()).reduce((a, b) => a + (parseInt(b.qty, 10) || 1), 0);
                    return have >= (ing.qty || 1);
                  }) && (parseFloat(sheet.gold) || 0) >= (rec.gold || 0);
                  return (
                    <button className="sm" disabled={!canCraft} onClick={() => socket.emit('player:craft', { code, playerId, recipeId: rec.id }, r => { if (r && !r.ok) alert(r.error); else alert(`⚗️ Berhasil meracik ${r.crafted}!`); })}>
                      ⚗️ Racik
                    </button>
                  );
                }
              }
            ]}
          />
        </div>
      )}

      {/* LEVEL-UP WIZARD MODAL */}
      {lvModal && state.me?.levelup && (
        <div className="modal-bg" onClick={() => setLvModal(false)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">🎉 Level Up! LV {state.me.levelup.from} → LV {state.me.levelup.to}</div>
            <div className="col">
              <div className="grid-2">
                <div>
                  <label className="lbl">Hit Die</label>
                  <select value={lvDie} onChange={e => setLvDie(Number(e.target.value))}>
                    {[6, 8, 10, 12].map(d => <option key={d} value={d}>d{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="lbl">Mode HP</label>
                  <select value={lvMode} onChange={e => setLvMode(e.target.value)}>
                    <option value="avg">Rata-rata (+CON)</option>
                    <option value="roll">Roll Dadu (+CON)</option>
                  </select>
                </div>
              </div>
              {state.me.levelup.asi && (
                <div className="grid-2">
                  <div><label className="lbl">+1 Atribut Pertama</label><select value={lvAsi[0]} onChange={e => setLvAsi([e.target.value, lvAsi[1]])}>{ABILITIES.map(([k, s]) => <option key={k} value={k}>{s}</option>)}</select></div>
                  <div><label className="lbl">+1 Atribut Kedua</label><select value={lvAsi[1]} onChange={e => setLvAsi([lvAsi[0], e.target.value])}>{ABILITIES.map(([k, s]) => <option key={k} value={k}>{s}</option>)}</select></div>
                </div>
              )}
              <button onClick={() => { socket.emit('player:levelup-apply', { code, playerId, die: lvDie, hpMode: lvMode, asi: lvAsi }, () => setLvModal(false)); }}>⬆ Terapkan Level Up!</button>
            </div>
          </div>
        </div>
      )}

      {/* WEAPON MODAL */}
      {wpModal && (
        <div className="modal-bg" onClick={() => setWpModal(false)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">⚔ Tambah Senjata</div>
            <div className="col">
              <div><label className="lbl">Nama Senjata</label><input value={wpForm.nama} onChange={e => setWpForm({ ...wpForm, nama: e.target.value })} placeholder="cth. Flame Katana" /></div>
              <div className="grid-3">
                <div><label className="lbl">Damage</label><input value={wpForm.damage} onChange={e => setWpForm({ ...wpForm, damage: e.target.value })} placeholder="1d8+2" /></div>
                <div><label className="lbl">Bonus ATK</label><input type="number" value={wpForm.atk_bonus} onChange={e => setWpForm({ ...wpForm, atk_bonus: Number(e.target.value) })} /></div>
                <div>
                  <label className="lbl">Elemen</label>
                  <select value={wpForm.element} onChange={e => setWpForm({ ...wpForm, element: e.target.value })}>
                    {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                  </select>
                </div>
              </div>
              <div><label className="lbl">Catatan / Efek</label><input value={wpForm.desc} onChange={e => setWpForm({ ...wpForm, desc: e.target.value })} placeholder="opsional…" /></div>
              <div className="row" style={{ marginTop: 6 }}>
                <button style={{ flex: 1 }} onClick={() => {
                  if (!wpForm.nama.trim()) return alert('Isi nama senjata.');
                  commitSheet({ ...sheet, weapons: [...(sheet.weapons || []), { id: 'wp_' + Date.now(), ...wpForm, nama: wpForm.nama.trim() }] });
                  setWpModal(false);
                }}>💾 Simpan Senjata</button>
                <button className="sec" onClick={() => setWpModal(false)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SKILL & PASSIVE EDITOR MODAL */}
      {skModal && (
        <div className="modal-bg" onClick={() => setSkModal(false)}>
          <div className="modal-card" style={{ maxWidth: 540 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">✨ {skEditId ? 'Edit Skill / Passive' : (skForm.cat === 'passive' ? 'Buat ★ Passive Skill Baru' : 'Buat Skill Baru')}</div>
            <div className="col">
              <div className="row" style={{ gap: 6 }}>
                <button className={`sm ${skForm.cat !== 'passive' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setSkForm(p => ({ ...p, cat: 'active' }))}>⚡ Active / Ultimate Skill</button>
                <button className={`sm ${skForm.cat === 'passive' ? '' : 'sec'}`} style={{ flex: 1 }} onClick={() => setSkForm(p => ({ ...p, cat: 'passive', passiveType: p.passiveType || 'elem_amp' }))}>★ Passive Skill (Aktif Otomatis)</button>
              </div>

              {skForm.cat === 'passive' ? (
                <>
                  <div>
                    <label className="lbl">📚 Preset Passive Siap Pakai (1-Klik)</label>
                    <select defaultValue="" onChange={e => {
                      const t = ICONIC_PASSIVE_TEMPLATES[Number(e.target.value)];
                      if (!t) return;
                      setSkForm(prev => ({ ...prev, nama: t.nama, cat: 'passive', passiveType: t.passiveType, passiveVal: t.passiveVal, element: t.element, desc: t.desc }));
                    }}>
                      <option value="">— Pilih 1 dari 40 Preset Passive —</option>
                      {ICONIC_PASSIVE_TEMPLATES.map((t, ti) => <option key={ti} value={ti}>{t.label}</option>)}
                    </select>
                  </div>
                  <div className="grid-2">
                    <div><label className="lbl">Nama Passive</label><input value={skForm.nama} onChange={e => setSkForm({ ...skForm, nama: e.target.value })} placeholder="cth. Fire Amp / Endure / Arcane Siphon" /></div>
                    <div>
                      <label className="lbl">Tipe Efek Passive Otomatis</label>
                      <select value={skForm.passiveType} onChange={e => setSkForm({ ...skForm, passiveType: e.target.value })}>
                        {PASSIVE_TYPES.map(([k, lbl, ic]) => <option key={k} value={k}>{ic} {lbl}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="lbl">Nilai Efek (% / HP / MP / Shield)</label>
                      <input type="number" min="1" max="100" value={skForm.passiveVal} onChange={e => setSkForm({ ...skForm, passiveVal: Number(e.target.value) })} />
                    </div>
                    <div>
                      <label className="lbl">Elemen (khusus Elemental Amp)</label>
                      <select value={skForm.element} onChange={e => setSkForm({ ...skForm, element: e.target.value })}>
                        {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* 1-Klik Template Skill Taktis & Sihir Waktu */}
                  <div>
                    <label className="lbl">📚 Grimoire Preset Skill (Termasuk Sihir Waktu &amp; Taktis Kompleks)</label>
                    <select defaultValue="" onChange={e => {
                      const t = ICONIC_SKILL_TEMPLATES[Number(e.target.value)];
                      if (!t) return;
                      setSkForm(prev => ({
                        ...prev,
                        nama: t.nama, action: t.action, targetScope: t.targetScope, formula: t.formula,
                        mp_cost: t.mp_cost, sp_cost: t.sp_cost, cooldown: t.cooldown, element: t.element,
                        effectType: t.effectType, effectFormula: t.effectFormula || t.formula, effectRounds: t.effectRounds || 2, desc: t.desc
                      }));
                    }}>
                      <option value="">— Pilih Template Skill Siap Pakai (opsional) —</option>
                      {ICONIC_SKILL_TEMPLATES.map((t, ti) => <option key={ti} value={ti}>{t.label}</option>)}
                    </select>
                  </div>

                  <div className="grid-2">
                    <div><label className="lbl">Nama Skill</label><input value={skForm.nama} onChange={e => setSkForm({ ...skForm, nama: e.target.value })} placeholder="cth. Chronoshift Rewind / Aegis Barrier" /></div>
                    <div>
                      <label className="lbl">Jenis Aksi</label>
                      <select value={skForm.action} onChange={e => {
                        const act = e.target.value;
                        setSkForm(prev => ({
                          ...prev,
                          action: act,
                          effectType: (act === 'buff' && !prev.effectType) ? 'hot' : ((act === 'debuff' && !prev.effectType) ? 'dot' : prev.effectType)
                        }));
                      }}>
                        <option value="damage">⚔ Damage</option>
                        <option value="lifesteal">🩸 Lifesteal (Sedot 50% DMG jadi HP)</option>
                        <option value="shield">🔵 Shield / Barrier (Perisai HP)</option>
                        <option value="heal">💚 Heal (Instan / +HoT)</option>
                        <option value="buff">✨ Buff Status (HoT / Haste / Evade / Loaded / Phase / Counter)</option>
                        <option value="debuff">☠ Debuff Status (DoT / Slow / Time Bomb / Sleep / Confuse / Blood Link / Bounty)</option>
                        <option value="gamble">🎰 Jackpot Roulette (Gambler: Roll 1d6 Takdir)</option>
                        <option value="detonate_dots">⚗️ Plague Detonate (Ledakkan Semua DoT &amp; Debuff!)</option>
                        <option value="spread_debuffs">🦠 Pandemic Spread (Sebar Debuff ke Semua Musuh)</option>
                        <option value="encore">🎵 Encore! (Reset Semua Cooldown Kawan + MP/SP)</option>
                        <option value="coin_barrage">🪙 Coin Barrage (Lempar Gold = True DMG Tembus DEF)</option>
                        <option value="steal_buffs">🌌 Void Devour (Curi Shield &amp; Buff Musuh)</option>
                        <option value="pull_tokens">🌀 Singularity Pull (Tarik Token Musuh di Peta!)</option>
                        <option value="swap_debuffs">🔄 Fate Swap (Pindah Semua Debuff-mu ke Musuh)</option>
                        <option value="transfusion">🩸 Crimson Transfusion (Korban HP → Heal Kawan 2×)</option>
                        <option value="execution">☠️ Guillotine Execution (×2.5 DMG ke HP &lt;35% + Bonus Kill)</option>
                        <option value="copy_shield_dmg">🛡 Aegis Slam (Damage = Total Shield + AC)</option>
                        <option value="pierce_strike">🔱 Pierce Strike (Tembus Evade, Invincible, Phase, Shield &amp; DEF!)</option>
                        <option value="charge_limit">⚡ Aether Battery (Pulihkan +MP &amp; +SP Target/Party)</option>
                        <option value="overdrive">🌟 Heroic Overdrive (+MP/SP + Crit Mastery + −1 Semua CD)</option>
                        <option value="np_drain">🌑 Aether Drain (Kuras MP/SP &amp; Tambah +1 CD Musuh)</option>
                        <option value="rewind">⏪ Time Rewind (Putar Balik HP + Hapus Debuff)</option>
                        <option value="gravity">🌀 Gravity Crush (% HP Musuh Saat Ini, mis. 25)</option>
                        <option value="hp_equalize">⚖️ Soul Equalize (Ratakan % HP Seluruh Party + Bonus Heal)</option>
                        <option value="blood_sacrifice">🩸 Blood Sacrifice (Korb. 25% HP → ×1.8 DMG &amp; +6 SP)</option>
                        <option value="mimic">🪞 Arcane Mimic (Tiru &amp; Eksekusi Aksi Terakhir di Battle!)</option>
                        <option value="cleanse">🌿 Cleanse (Hapus Debuff)</option>
                        <option value="dispel">💥 Dispel / Shield Break (Pecah Perisai &amp; Buff)</option>
                        <option value="mana_regen">💧 Pulihkan MP</option>
                        <option value="sp_regen">⚡ Pulihkan SP</option>
                        <option value="ultimate">🔥 Ultimate</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid-3">
                    <div><label className="lbl">Formula Utama</label><input value={skForm.formula} onChange={e => setSkForm({ ...skForm, formula: e.target.value })} placeholder="2d6+3" /></div>
                    <div>
                      <label className="lbl">Jangkauan Target</label>
                      <select value={skForm.targetScope} onChange={e => setSkForm({ ...skForm, targetScope: e.target.value })}>
                        {TARGET_SCOPES.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </select>
                    </div>
                    <div><label className="lbl">Cooldown (Ronde)</label><input type="number" min="0" max="10" value={skForm.cooldown} onChange={e => setSkForm({ ...skForm, cooldown: Number(e.target.value) })} /></div>
                  </div>
                  <div className="grid-3">
                    <div><label className="lbl">Cost MP</label><input type="number" min="0" value={skForm.mp_cost} onChange={e => setSkForm({ ...skForm, mp_cost: Number(e.target.value) })} /></div>
                    <div><label className="lbl">Cost SP</label><input type="number" min="0" value={skForm.sp_cost} onChange={e => setSkForm({ ...skForm, sp_cost: Number(e.target.value) })} /></div>
                    <div>
                      <label className="lbl">Elemen</label>
                      <select value={skForm.element} onChange={e => setSkForm({ ...skForm, element: e.target.value })}>
                        {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Status Effect Over-Time / Buff / Debuff */}
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line-soft)' }} className="col">
                    <div className="gold" style={{ fontSize: 11.5, fontWeight: 700 }}>⏱ EFEK STATUS BERDURASI (HOT / DOT / TAUNT / COUNTER / REFLECT / VULN)</div>
                    <div>
                      <label className="lbl">Tipe Efek Status</label>
                      <select value={skForm.effectType} onChange={e => setSkForm({ ...skForm, effectType: e.target.value })}>
                        {EFFECT_TYPES.map(([k, lbl, ic]) => <option key={k} value={k}>{ic} {lbl}</option>)}
                      </select>
                    </div>
                    {skForm.effectType && (
                      <div className="grid-2">
                        <div>
                          <label className="lbl">
                            {(skForm.effectType.startsWith('atk') || skForm.effectType === 'reflect' || skForm.effectType === 'vulnerable') ? 'Persen (%)' : (skForm.effectType.startsWith('def') ? 'Nilai DEF/AC' : 'Formula (HoT / DoT / Counter)')}
                          </label>
                          <input value={skForm.effectFormula} onChange={e => setSkForm({ ...skForm, effectFormula: e.target.value })}
                            placeholder={(skForm.effectType.startsWith('atk') || skForm.effectType === 'reflect' || skForm.effectType === 'vulnerable') ? '35' : (skForm.effectType.startsWith('def') ? '3' : '1d6+2')} />
                        </div>
                        <div>
                          <label className="lbl">Durasi (Ronde)</label>
                          <input type="number" min="1" max="15" value={skForm.effectRounds} onChange={e => setSkForm({ ...skForm, effectRounds: Number(e.target.value) })} />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div><label className="lbl">Deskripsi</label><input value={skForm.desc} onChange={e => setSkForm({ ...skForm, desc: e.target.value })} placeholder="cth. Beri perisai seluruh party + DEF↑" /></div>
              {rules.skillApproval && <div className="hint" style={{ color: 'var(--gold-bright)' }}>📋 Mode ACC DM aktif: skill ini akan masuk antrean persetujuan DM terlebih dahulu.</div>}
              <div className="row" style={{ marginTop: 6 }}>
                <button style={{ flex: 1 }} onClick={saveSkillModal}>💾 Simpan {skForm.cat === 'passive' ? 'Passive' : 'Skill'}</button>
                <button className="sec" onClick={() => setSkModal(false)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ITEM MODAL */}
      {itModal && (
        <div className="modal-bg" onClick={() => setItModal(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">🎒 Tambah Item / Consumable</div>
            <div className="col">
              <div className="grid-2">
                <div><label className="lbl">Nama Item</label><input value={itForm.name} onChange={e => setItForm({ ...itForm, name: e.target.value })} placeholder="cth. Elixir Regen" /></div>
                <div><label className="lbl">Jumlah (Qty)</label><input type="number" min="1" value={itForm.qty} onChange={e => setItForm({ ...itForm, qty: Number(e.target.value) })} /></div>
              </div>
              <div className="grid-2">
                <div>
                  <label className="lbl">Tipe Item</label>
                  <select value={itForm.type} onChange={e => {
                    const t = e.target.value;
                    setItForm(prev => ({ ...prev, type: t, effectType: t === 'buff' ? (prev.effectType || 'hot') : (t === 'debuff' ? (prev.effectType || 'dot') : '') }));
                  }}>
                    {ITEM_TYPES.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                  </select>
                </div>
                <div><label className="lbl">Formula / Nilai</label><input value={itForm.formula} onChange={e => setItForm({ ...itForm, formula: e.target.value })} placeholder="2d4+2 / 25 / 3" /></div>
              </div>
              {(itForm.type === 'buff' || itForm.type === 'debuff') && (
                <div className="grid-2">
                  <div>
                    <label className="lbl">Efek Status</label>
                    <select value={itForm.effectType} onChange={e => setItForm({ ...itForm, effectType: e.target.value })}>
                      {EFFECT_TYPES.filter(([k]) => k).map(([k, lbl, ic]) => <option key={k} value={k}>{ic} {lbl}</option>)}
                    </select>
                  </div>
                  <div><label className="lbl">Durasi (Ronde)</label><input type="number" min="1" max="15" value={itForm.effectRounds} onChange={e => setItForm({ ...itForm, effectRounds: Number(e.target.value) })} /></div>
                </div>
              )}
              <div><label className="lbl">Deskripsi</label><input value={itForm.desc} onChange={e => setItForm({ ...itForm, desc: e.target.value })} placeholder="cth. Hapus semua racun/debuff" /></div>
              <div className="row" style={{ marginTop: 6 }}>
                <button style={{ flex: 1 }} onClick={() => {
                  if (!itForm.name.trim()) return alert('Isi nama item.');
                  commitSheet({ ...sheet, inventory: [...(sheet.inventory || []), { id: 'it_' + Date.now(), ...itForm, name: itForm.name.trim() }] });
                  setItModal(false);
                }}>💾 Simpan Item</button>
                <button className="sec" onClick={() => setItModal(false)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPANION / SUMMON CREATOR MODAL */}
      {cmpModal && (
        <div className="modal-bg" onClick={() => setCmpModal(false)}>
          <div className="modal-card" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">🐾 Tambah Companion / Summon</div>
            <div className="col">
              <div>
                <label className="lbl">📚 Preset Summon Ikonik (1-Klik)</label>
                <select defaultValue="" onChange={e => {
                  const p = SUMMON_PRESETS[Number(e.target.value)];
                  if (!p) return;
                  const s1 = p.skills[0] || {};
                  const s2 = p.skills[1] || {};
                  setCmpForm({
                    name: p.name, hp_max: p.hp_max, ac: p.ac, element: p.element, mp_cost: p.mp_cost, sp_cost: p.sp_cost,
                    duration: p.duration, color: p.color, desc: p.desc,
                    sk1Name: s1.nama || '', sk1Action: s1.action || 'damage', sk1Formula: s1.formula || '1d8+2', sk1Effect: s1.effectType || '',
                    sk2Name: s2.nama || '', sk2Action: s2.action || 'buff', sk2Formula: s2.formula || '1', sk2Effect: s2.effectType || '',
                    _presetSkills: p.skills
                  });
                }}>
                  <option value="">— Pilih Preset Summon (opsional) —</option>
                  {SUMMON_PRESETS.map((p, i) => <option key={i} value={i}>{p.label}</option>)}
                </select>
              </div>
              <div className="grid-2">
                <div><label className="lbl">Nama Companion / Summon</label><input value={cmpForm.name} onChange={e => setCmpForm({ ...cmpForm, name: e.target.value })} placeholder="cth. Ifrit Spirit / Frost Wolf" /></div>
                <div>
                  <label className="lbl">Elemen</label>
                  <select value={cmpForm.element} onChange={e => setCmpForm({ ...cmpForm, element: e.target.value })}>
                    {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid-3">
                <div><label className="lbl">Max HP</label><input type="number" min="5" value={cmpForm.hp_max} onChange={e => setCmpForm({ ...cmpForm, hp_max: Number(e.target.value) })} /></div>
                <div><label className="lbl">AC</label><input type="number" min="5" value={cmpForm.ac} onChange={e => setCmpForm({ ...cmpForm, ac: Number(e.target.value) })} /></div>
                <div><label className="lbl">Durasi (0=Permanen)</label><input type="number" min="0" max="20" value={cmpForm.duration} onChange={e => setCmpForm({ ...cmpForm, duration: Number(e.target.value) })} /></div>
              </div>
              <div className="grid-3">
                <div><label className="lbl">Cost MP Panggil</label><input type="number" min="0" value={cmpForm.mp_cost} onChange={e => setCmpForm({ ...cmpForm, mp_cost: Number(e.target.value) })} /></div>
                <div><label className="lbl">Cost SP Panggil</label><input type="number" min="0" value={cmpForm.sp_cost} onChange={e => setCmpForm({ ...cmpForm, sp_cost: Number(e.target.value) })} /></div>
                <div><label className="lbl">Warna Token</label><input type="color" style={{ height: 36, padding: 2 }} value={cmpForm.color} onChange={e => setCmpForm({ ...cmpForm, color: e.target.value })} /></div>
              </div>
              <div className="grid-3">
                <div><label className="lbl">Skill 1 Summon</label><input value={cmpForm.sk1Name} onChange={e => setCmpForm({ ...cmpForm, sk1Name: e.target.value, _presetSkills: null })} placeholder="Claw Strike" /></div>
                <div>
                  <label className="lbl">Aksi Skill 1</label>
                  <select value={cmpForm.sk1Action} onChange={e => setCmpForm({ ...cmpForm, sk1Action: e.target.value, _presetSkills: null })}>
                    <option value="damage">⚔ Damage</option><option value="lifesteal">🩸 Lifesteal</option><option value="heal">💚 Heal</option><option value="shield">🔵 Shield</option><option value="buff">✨ Buff</option><option value="debuff">☠ Debuff</option>
                  </select>
                </div>
                <div><label className="lbl">Formula Skill 1</label><input value={cmpForm.sk1Formula} onChange={e => setCmpForm({ ...cmpForm, sk1Formula: e.target.value, _presetSkills: null })} placeholder="1d8+2" /></div>
              </div>
              <div className="row" style={{ marginTop: 6 }}>
                <button style={{ flex: 1 }} onClick={() => {
                  if (!cmpForm.name.trim()) return alert('Isi nama summon dulu.');
                  const skills = cmpForm._presetSkills || [
                    cmpForm.sk1Name && { id: 'csk_' + Date.now(), nama: cmpForm.sk1Name.trim(), action: cmpForm.sk1Action || 'damage', targetScope: 'single', formula: cmpForm.sk1Formula || '1d8+2', element: cmpForm.element, effectType: cmpForm.sk1Effect || '' }
                  ].filter(Boolean);
                  commitSheet({
                    ...sheet,
                    companions: [...(sheet.companions || []), {
                      id: 'cmp_' + Date.now(), name: cmpForm.name.trim(), hp_max: cmpForm.hp_max, ac: cmpForm.ac,
                      element: cmpForm.element, mp_cost: cmpForm.mp_cost, sp_cost: cmpForm.sp_cost,
                      duration: cmpForm.duration, color: cmpForm.color, desc: cmpForm.desc, skills
                    }]
                  });
                  setCmpModal(false);
                }}>💾 Simpan Summon</button>
                <button className="sec" onClick={() => setCmpModal(false)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showGuide && <DemoTutorialModal onClose={() => setShowGuide(false)} />}
      <DiceOverlay rolls={diceRolls} onDismiss={onDismissDice} />
      <SkillCheckUI code={code} role="player" playerId={playerId} sheet={sheet} check={state.activeCheck} />
      <TableToolsUI code={code} role="player" playerId={playerId} timer={state.timer} poll={state.poll} chest={state.activeChest} lockpick={state.activeLockpick} mvp={mvp} onDismissMvp={onDismissMvp} />
      <ChatDrawer code={code} role="player" senderName={sheet.nama_karakter || 'Player'} log={state.log} sheet={sheet} />
      {splash && (
        <div className="splash-bg"><div className="splash-inner"><div className="gold">{splash.kicker}</div><h1 className="hero-title">{splash.title}</h1>{splash.sub && <p className="hint">{splash.sub}</p>}</div></div>
      )}
    </div>
  );
}
