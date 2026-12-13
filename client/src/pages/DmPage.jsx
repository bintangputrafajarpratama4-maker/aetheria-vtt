import React, { useState } from 'react';
import { socket } from '../lib/socket';
import { ELEMENTS, ELEM_MAP, EFFECT_TYPES, TARGET_SCOPES, ITEM_TYPES } from '../lib/rules';
import { isSfxEnabled, setSfxEnabled, unlockAudio } from '../lib/audio';
import BattleMap from '../components/BattleMap';
import BossBar from '../components/BossBar';
import TurnOrderBar from '../components/TurnOrderBar';
import WorldClockBar from '../components/WorldClockBar';
import WorldMapPanel from '../components/WorldMapPanel';
import GuildHallPanel from '../components/GuildHallPanel';
import StoryExtrasPanel from '../components/StoryExtrasPanel';
import DiceOverlay from '../components/DiceOverlay';
import ChatDrawer from '../components/ChatDrawer';
import BattleFeedChat from '../components/BattleFeedChat';
import SkillCheckUI, { CheckLauncherModal } from '../components/SkillCheckUI';
import TableToolsUI, { AtmoModal, DmTableToolsModal } from '../components/TableToolsUI';
import DmGeneratorModal from '../components/DmGeneratorModal';
import DemoTutorialModal from '../components/DemoTutorialModal';
import DataTablePanel from '../components/DataTablePanel';

export default function DmPage({ code, state, theme, onToggleTheme, diceRolls, onDismissDice, pings, combatFx, aoeFx, mvp, onDismissMvp, splash, onExit }) {
  const [tab, setTab] = useState('map'); // map | battle | players | npcs | classes | story | shop
  const [sfxOn, setSfxOn] = useState(isSfxEnabled());
  const [showCheck, setShowCheck] = useState(false);
  const [showAtmo, setShowAtmo] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [showBossModal, setShowBossModal] = useState(false);
  const [showGen, setShowGen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [loreForm, setLoreForm] = useState({ name: '', role: '', faction: 'Guild Petualang', rep: 0, notes: '' });
  const [recForm, setRecForm] = useState({ name: '', gold: 15, ingName: 'Healing Herb', ingQty: 2, outType: 'heal', outFormula: '3d6+4', desc: '' });

  // Forms
  const [bossForm, setBossForm] = useState({ entryId: '', title: 'Ignis, Ash Sovereign', subtitle: 'Penguasa Kawah Kuno', phase: 1, maxPhase: 2, color: 'crimson', hp_max: 240 });
  const [npcForm, setNpcForm] = useState({ name: '', cr: '1', hp_max: 35, ac: 13, element: '', skillName: 'Slash', skillFormula: '1d8+2' });
  const [clsForm, setClsForm] = useState({ nama: '', tier: 1, parent_id: '', lv_req: 0, exp_req: 0, hp: 10, mp: 5, sp: 5, ac: 0, deskripsi: '', skillName: '', skillFormula: '' });
  const [shopForm, setShopForm] = useState({ name: '', price: 50, type: 'heal', formula: '2d4+2', desc: '' });
  const [sceneForm, setSceneForm] = useState({ title: '', desc: '' });
  const [dlgForm, setDlgForm] = useState({ npcName: '', text: '' });
  const [questForm, setQuestForm] = useState({ title: '', desc: '' });
  const [notes, setNotes] = useState(state.notes || '');

  // Battle action form (DM acts for NPC/Enemy)
  const [dmAct, setDmAct] = useState({ actorId: '', targetId: '', actionType: 'damage', targetScope: 'single', formula: '1d8+2', element: '', effectType: '', effectRounds: 3 });
  const [effModal, setEffModal] = useState(null); // { entryId, entryName }
  const [effForm, setEffForm] = useState({ effectType: 'hot', name: '', formula: '1d6+2', rounds: 3 });

  const rules = state.rules || { sheetLocked: false, skillApproval: false };
  const pendingSkills = state.pendingSkills || [];

  const players = state.players || [];
  const npcs = Object.values(state.npcs || {});
  const classes = Object.values(state.classes || {}).sort((a, b) => (a.tier || 1) - (b.tier || 1) || (a.lv_req || 0) - (b.lv_req || 0));
  const battleOrder = Object.values(state.battle?.entries || {}).sort((a, b) => (b.roll || 0) - (a.roll || 0));

  const toggleSfx = () => { const n = !sfxOn; setSfxOn(n); setSfxEnabled(n); };

  const copyCode = () => {
    try { navigator.clipboard.writeText(code); } catch (_) {}
  };

  const exportSessionRecap = () => {
    const lines = [
      `# Ringkasan Sesi Aetheria VTT — ${code}`,
      `Tanggal: ${new Date().toLocaleString()}`,
      `DM: ${state.dmName || 'DM'}`,
      '',
      '## Party Petualang',
      ...(players || []).map(p => `- **${p.nama_karakter}** (LV ${p.lv} ${p.kelas || '-'}) · HP ${p.hp_current}/${p.hp_max} · Gold ${p.gold}`),
      '',
      '## Daftar Quest',
      ...Object.values(state.story?.quests || {}).map(q => `- [${q.status === 'selesai' ? 'x' : ' '}] **${q.title}** — ${q.desc || ''}`),
      '',
      '## Buku Dunia (NPC & Reputasi)',
      ...Object.values(state.world?.npcs || {}).map(n => `- **${n.name}** (${n.role} · ${n.faction}) — Reputasi: ${n.rep}`),
      '',
      '## Catatan DM',
      notes || '(kosong)',
      '',
      '## Riwayat Aksi & Cerita Terakhir',
      ...(state.log || []).slice(-100).map(l => `- **${l.from}**: ${l.text}`)
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `recap_${code}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const renderTree = (parentId = '', depth = 0) => {
    if (depth > 5) return null;
    const kids = classes.filter(c => (c.parent_id || '') === parentId);
    if (!kids.length) return null;
    return (
      <div className="col" style={{ marginLeft: depth ? 20 : 0, paddingLeft: depth ? 12 : 0, borderLeft: depth ? '2px dashed var(--line)' : 'none', gap: 6 }}>
        {kids.map(c => (
          <div key={c.id} className="col" style={{ gap: 6 }}>
            <div className="between" style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
              <div>
                <span className="pill gold">T{c.tier || 1}</span> <b>{c.nama}</b>
                <span className="hint" style={{ marginLeft: 8 }}>
                  {c.lv_req ? `LV ${c.lv_req}` : ''}{c.lv_req && c.exp_req ? ' · ' : ''}{c.exp_req ? `${c.exp_req} EXP Kelas` : ''}{!c.lv_req && !c.exp_req ? 'Kelas Dasar' : ''}
                </span>
              </div>
              <button className="sm danger" onClick={() => socket.emit('dm:class-delete', { code, classId: c.id })}>🗑</button>
            </div>
            {renderTree(c.id, depth + 1)}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="app-shell" onClick={unlockAudio}>
      <header className="topbar">
        <div className="topbar-brand">
          🐉 DM Command Center
          <span className="code-pill" onClick={copyCode} title="Klik untuk salin kode" style={{ cursor: 'pointer' }}>{code}</span>
        </div>
        <div className="row-wrap">
          <button className="sm" onClick={() => setShowCheck(true)}>🎯 Minta Roll</button>
          <button className="sm sec" onClick={() => setShowGen(true)}>🎲 Generator</button>
          <button className="sm sec" onClick={() => socket.emit('dm:party-rest', { code, kind: 'short' })} title="Pulihkan 1d8+CON HP, SP penuh & reset cooldown">☕ Short Rest</button>
          <button className="sm sec" onClick={() => confirm('Mulai Long Rest (Api Unggun)? Semua HP, MP, SP party pulih 100% & debuff bersih.') && socket.emit('dm:party-rest', { code, kind: 'long' })}>🌙 Long Rest</button>
          <button className="sm sec" onClick={() => setShowBossModal(true)}>👑 Boss Bar</button>
          <button className="sm sec" onClick={() => setShowAtmo(true)}>🎵 BGM &amp; Cuaca</button>
          <button className="sm sec" onClick={() => setShowTools(true)}>🧰 Alat Meja</button>
          <button className="sm sec" onClick={exportSessionRecap} title="Unduh Ringkasan Sesi (.md)">📜 Recap</button>
          <button className="sm sec" onClick={() => setShowGuide(true)}>📖 Panduan</button>
          <a className="btn sm sec" href={`/tv?code=${code}`} target="_blank" rel="noreferrer">📺 TV</a>
          <button className="sm sec" onClick={toggleSfx}>{sfxOn ? '🔔' : '🔕'}</button>
          <button className="sm sec" onClick={onToggleTheme}>{theme === 'dark' ? '☀' : '🌙'}</button>
          <button className="sm sec" onClick={onExit}>Keluar</button>
        </div>
      </header>

      <div className="dm-layout">
        <aside className="dm-rail">
          <div className="rail-group">
            <div className="rail-lbl">Meja Utama</div>
            <button className={`rail-btn ${tab === 'map' ? 'active' : ''}`} onClick={() => setTab('map')}>🗺 Peta &amp; Token</button>
            <button className={`rail-btn ${tab === 'battle' ? 'active' : ''}`} onClick={() => setTab('battle')}>⚔ Battle ({battleOrder.length})</button>
          </div>
          <div className="rail-group">
            <div className="rail-lbl">Aktor &amp; Progres</div>
            <button className={`rail-btn ${tab === 'players' ? 'active' : ''}`} onClick={() => setTab('players')}>
              🧑 Pemain ({players.length}){pendingSkills.length > 0 && <span className="pill gold" style={{ marginLeft: 4 }}>⏳{pendingSkills.length}</span>}
            </button>
            <button className={`rail-btn ${tab === 'npcs' ? 'active' : ''}`} onClick={() => setTab('npcs')}>👹 NPC ({npcs.length})</button>
            <button className={`rail-btn ${tab === 'classes' ? 'active' : ''}`} onClick={() => setTab('classes')}>🎓 Pohon Kelas ({classes.length})</button>
          </div>
          <div className="rail-group">
            <div className="rail-lbl">Dunia &amp; Ekonomi</div>
            <button className={`rail-btn ${tab === 'guild' ? 'active' : ''}`} onClick={() => setTab('guild')}>🏰 Guild &amp; Peta Dunia</button>
            <button className={`rail-btn ${tab === 'story' ? 'active' : ''}`} onClick={() => setTab('story')}>📖 Cerita, Jurnal &amp; Macro</button>
            <button className={`rail-btn ${tab === 'shop' ? 'active' : ''}`} onClick={() => setTab('shop')}>🛒 Shop &amp; Tas Party</button>
          </div>
        </aside>

        <main className="col" style={{ minWidth: 0 }}>
          <WorldClockBar code={code} role="dm" worldClock={state.worldClock} partyFame={state.partyFame} campBuff={state.campBuff} pvpMode={state.pvpMode} partyVehicle={state.partyVehicle} />
          <BossBar
            boss={state.bossBar}
            isDM={true}
            code={code}
            onEdit={() => setShowBossModal(true)}
            onHide={() => socket.emit('dm:boss-set', { code, boss: null })}
            onNextPhase={() => {
              const sub = prompt('Kalimat dramatis untuk fase berikutnya:', state.bossBar?.subtitle || '');
              if (sub === null) return;
              const hpPct = prompt('Pulihkan HP Boss ke % berapa? (0 = tidak dipulihkan):', '100');
              socket.emit('dm:boss-phase', { code, phase: (state.bossBar?.phase || 1) + 1, subtitle: sub, healPct: Number(hpPct) || 0 });
            }}
          />

          {/* TAB: MAP */}
          {tab === 'map' && (
            <div className="card">
              <BattleMap
                code={code} role="dm" map={state.map} maps={state.maps} activeMapId={state.activeMapId}
                battle={state.battle} players={players} atmosphere={state.atmosphere} pings={pings} combatFx={combatFx} aoeFx={aoeFx}
                onOpenAtmo={() => setShowAtmo(true)}
              />
            </div>
          )}

          {/* TAB: BATTLE */}
          {tab === 'battle' && (
            <div className="col">
              <TurnOrderBar battle={state.battle} />
              <div className="card">
                <div className="card-head">
                  <span>⚔ Pertempuran · Ronde {state.battle?.round || 1} {state.battle?.combo?.n >= 2 && <span className="pill gold">🔥 Combo ×{state.battle.combo.n}</span>}</span>
                  <div className="row-wrap">
                    <button className={`sm ${state.pvpMode?.active ? 'danger' : 'sec'}`} onClick={() => socket.emit('dm:pvp-toggle', { code })} title="Aktifkan Duel PvP (HP/MP/SP pulih 100% saat selesai!)">
                      ⚔ Duel PvP: {state.pvpMode?.active ? 'ON' : 'OFF'}
                    </button>
                    <button className="sm sec" onClick={() => socket.emit('dm:battle-mode', { code, mode: state.battle?.mode === 'rpg' ? 'dnd' : 'rpg' })}>
                      🎮 Mode: {state.battle?.mode === 'rpg' ? 'JRPG Elemen' : 'D&D d20'}
                    </button>
                    <button className="sm sec" onClick={() => socket.emit('dm:battle-flags', { code, autoEnemy: !state.battle?.autoEnemy })}>
                      🤖 Auto-Musuh: {state.battle?.autoEnemy ? 'ON' : 'OFF'}
                    </button>
                    <button className="sm" onClick={() => socket.emit('dm:battle-roll-init', { code })}>🎲 Roll Init</button>
                    <button className="sm" onClick={() => socket.emit('dm:battle-next', { code })}>⏭ Giliran Berikut</button>
                    <button className="sm sec" onClick={() => socket.emit('dm:battle-auto-enemy', { code })}>🤖 Aksi Musuh</button>
                    <button className="sm" onClick={() => socket.emit('dm:battle-award', { code }, r => r?.ok && alert(`🏆 +${r.each} XP & +${r.classEach} EXP Kelas ke tiap PC!`))}>🏆 Bagi XP</button>
                    <button className="sm sec" onClick={() => socket.emit('dm:battle-mvp', { code })}>👑 MVP</button>
                    <button className="sm danger" onClick={() => confirm('Bersihkan battle?') && socket.emit('dm:battle-clear', { code })}>🗑</button>
                  </div>
                </div>

                {/* Quick Add PCs & NPCs */}
                <div className="row-wrap" style={{ marginBottom: 10 }}>
                  {players.map(p => (
                    <button key={p.id} className="sm sec" onClick={() => socket.emit('dm:battle-add', { code, entry: { name: p.nama_karakter, type: 'pc', refType: 'player', refId: p.id } })}>
                      + PC: {p.nama_karakter}
                    </button>
                  ))}
                  {npcs.map(n => (
                    <button key={n.id} className="sm sec" onClick={() => socket.emit('dm:battle-add', { code, entry: { name: n.name, type: 'enemy', refType: 'npc', refId: n.id, hp_max: n.hp_max, ac: n.ac, element: n.element } })}>
                      + Enemy: {n.name}
                    </button>
                  ))}
                </div>

                <table className="tbl">
                  <thead><tr><th>Init</th><th>Nama &amp; Status</th><th>Tipe</th><th>HP</th><th>AC</th><th>Elemen / Aura</th><th>Aksi</th></tr></thead>
                  <tbody>
                    {battleOrder.length === 0 && <tr><td colSpan={7} className="hint">Tambahkan PC &amp; Enemy di atas lalu klik Roll Init.</td></tr>}
                    {battleOrder.map(e => (
                      <tr key={e.id} style={{ background: state.battle?.activeId === e.id ? 'rgba(244,214,140,0.12)' : undefined }}>
                        <td><b>{e.roll}</b></td>
                        <td>
                          <b>{state.battle?.activeId === e.id ? '▶ ' : ''}{e.isSummon ? '🐾 ' : ''}{e.name}</b>
                          {e.isSummon && (
                            <span className="pill gold" style={{ marginLeft: 5, fontSize: 10 }}>
                              {e.summonRounds > 0 ? `⏳${e.summonRounds}r` : '∞ Pet'} · {e.ownerName}
                            </span>
                          )}
                          {(e.effects || []).length > 0 && (
                            <div className="row-wrap" style={{ gap: 4, marginTop: 4 }}>
                              {e.effects.map(ef => (
                                <button key={ef.id} className={`pill ${ef.kind === 'debuff' ? 'bad' : 'ok'}`}
                                  style={{ fontSize: 10.5, cursor: 'pointer', padding: '1px 6px' }}
                                  title={`${ef.name} (${ef.formula}, sisa ${ef.rounds} ronde) — klik untuk hapus`}
                                  onClick={() => socket.emit('dm:battle-effect', { code, entryId: e.id, removeId: ef.id })}>
                                  {ef.icon} {ef.name} ({ef.rounds}r) ✕
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                        <td><span className={`pill ${e.type === 'enemy' ? 'bad' : 'ok'}`}>{e.type.toUpperCase()}</span></td>
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            <input type="number" style={{ width: 62, padding: '3px 6px' }} value={e.hp_current} onChange={ev => socket.emit('dm:battle-update', { code, id: e.id, patch: { hp_current: Number(ev.target.value) } })} />
                            <span className="hint">/ {e.hp_max}</span>
                            {(e.shield || 0) > 0 && <span className="pill" style={{ borderColor: '#38bdf8', color: '#7dd3fc', fontSize: 11 }}>🔵 +{e.shield}</span>}
                            {(parseFloat(e.hp_current) || 0) <= 0 && e.type !== 'enemy' && (
                              <span className="pill bad" style={{ fontSize: 10.5 }}>
                                💀 {e.deathSaves ? (e.deathSaves.status === 'dead' ? 'GUGUR' : e.deathSaves.status === 'stabilized' ? 'STABIL' : `${e.deathSaves.ok}✓/${e.deathSaves.fail}✕`) : 'SEKARAT'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{e.ac}</td>
                        <td>{e.element ? `${ELEM_MAP[e.element]?.icon || ''} ${e.element}` : '-'}{e.aura ? ` · ✨${e.aura}` : ''}</td>
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            <button className="sm sec" title="Pasang Buff / Debuff / HoT / DoT" onClick={() => { setEffForm({ effectType: 'hot', name: '', formula: '1d6+2', rounds: 3 }); setEffModal({ entryId: e.id, entryName: e.name }); }}>+Status</button>
                            <button className="sm danger" onClick={() => socket.emit('dm:battle-remove', { code, id: e.id })}>✕</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* DM Combat Action Box + Live Battle Chat Side-by-Side */}
              <div className="grid-2" style={{ alignItems: 'start' }}>
                {battleOrder.length > 0 ? (
                  <div className="card col">
                    <div className="card-head">🎯 Aksi Roll DM (NPC / Musuh)</div>
                    <div className="grid-2">
                      <select value={dmAct.actorId} onChange={e => setDmAct({ ...dmAct, actorId: e.target.value })}>
                        <option value="">— Pilih Aktor —</option>
                        {battleOrder.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                      <select value={dmAct.targetId} onChange={e => setDmAct({ ...dmAct, targetId: e.target.value })}>
                        <option value="">— Pilih Target —</option>
                        {battleOrder.map(x => <option key={x.id} value={x.id}>{x.name} (HP {x.hp_current})</option>)}
                      </select>
                    </div>
                    <div className="grid-2">
                      <select value={dmAct.actionType} onChange={e => setDmAct({ ...dmAct, actionType: e.target.value })}>
                        <option value="damage">⚔ Damage</option>
                        <option value="lifesteal">🩸 Lifesteal</option>
                        <option value="shield">🔵 Shield</option>
                        <option value="heal">💚 Heal</option>
                        <option value="buff">✨ Buff (HoT / Haste / Evade / Loaded / Phase)</option>
                        <option value="debuff">☠ Debuff (DoT / Slow / Time Bomb / Sleep / Confuse / Bounty)</option>
                        <option value="gamble">🎰 Jackpot Roulette (1d6 Takdir)</option>
                        <option value="detonate_dots">⚗️ Plague Detonate</option>
                        <option value="spread_debuffs">🦠 Pandemic Spread</option>
                        <option value="encore">🎵 Encore! (Reset CD)</option>
                        <option value="coin_barrage">🪙 Coin Barrage (Gold → True DMG)</option>
                        <option value="steal_buffs">🌌 Void Devour (Curi Buff)</option>
                        <option value="pull_tokens">🌀 Singularity Pull (Tarik Token)</option>
                        <option value="swap_debuffs">🔄 Fate Swap</option>
                        <option value="transfusion">🩸 Crimson Transfusion</option>
                        <option value="execution">☠️ Guillotine Execution</option>
                        <option value="copy_shield_dmg">🛡 Aegis Slam (Shield + AC DMG)</option>
                        <option value="pierce_strike">🔱 Pierce Strike (Tembus Invuln/DEF)</option>
                        <option value="charge_limit">⚡ Aether Battery (+MP &amp; +SP)</option>
                        <option value="overdrive">🌟 Heroic Overdrive (+MP/SP &amp; Crit↑)</option>
                        <option value="np_drain">🌑 Aether Drain (Kuras MP/SP &amp; +1 CD)</option>
                        <option value="rewind">⏪ Time Rewind (Putar Balik HP)</option>
                        <option value="gravity">🌀 Gravity Crush (% HP)</option>
                        <option value="hp_equalize">⚖️ Soul Equalize</option>
                        <option value="blood_sacrifice">🩸 Blood Sacrifice</option>
                        <option value="mimic">🪞 Arcane Mimic</option>
                        <option value="cleanse">🌿 Cleanse</option>
                        <option value="dispel">💥 Dispel/Break</option>
                        <option value="ultimate">🔥 Ultimate</option>
                      </select>
                      <select value={dmAct.targetScope} onChange={e => setDmAct({ ...dmAct, targetScope: e.target.value })}>
                        {TARGET_SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </div>
                    <div className="grid-2">
                      <select value={dmAct.element} onChange={e => setDmAct({ ...dmAct, element: e.target.value })}>
                        {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                      </select>
                      <input value={dmAct.formula} onChange={e => setDmAct({ ...dmAct, formula: e.target.value })} placeholder="Formula: 1d8+2" />
                    </div>
                    <div className="row">
                      <select style={{ flex: 1 }} value={dmAct.effectType} onChange={e => setDmAct({ ...dmAct, effectType: e.target.value })}>
                        {EFFECT_TYPES.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                      </select>
                      {dmAct.effectType && <input type="number" min="1" max="15" style={{ width: 68 }} value={dmAct.effectRounds} onChange={e => setDmAct({ ...dmAct, effectRounds: Number(e.target.value) })} title="Durasi Ronde" />}
                    </div>
                    <button onClick={() => {
                      if (!dmAct.actorId || (dmAct.targetScope === 'single' && !dmAct.targetId)) return alert('Pilih Aktor dan Target.');
                      socket.emit('battle:action', {
                        code, actorEntryId: dmAct.actorId, targetId: dmAct.targetId,
                        actionType: dmAct.actionType, targetScope: dmAct.targetScope, formula: dmAct.formula, element: dmAct.element,
                        effectType: dmAct.effectType, effectRounds: dmAct.effectRounds, effectFormula: dmAct.formula,
                        label: 'Aksi DM'
                      });
                    }}>🎲 Roll &amp; Terapkan Aksi</button>
                  </div>
                ) : (
                  <div className="card"><p className="hint">Tambahkan peserta battle di atas untuk membuka Aksi Roll DM.</p></div>
                )}

                <BattleFeedChat
                  code={code}
                  role="dm"
                  senderName="DM"
                  log={state.log}
                  battle={state.battle}
                  players={players}
                  height={320}
                />
              </div>
            </div>
          )}

          {/* TAB: PLAYERS */}
          {tab === 'players' && (
            <div className="col">
              {/* Kontrol Aturan DM (Anti-Curang & ACC Skill) */}
              <div className="card col">
                <div className="card-head">
                  <span>🛡 Kontrol Aturan DM (Balance &amp; Anti-Curang)</span>
                  <div className="row-wrap">
                    <button className={`sm ${rules.skillApproval ? '' : 'sec'}`} onClick={() => socket.emit('dm:session-rules', { code, skillApproval: !rules.skillApproval })}>
                      📋 Wajib ACC Skill: {rules.skillApproval ? 'ON' : 'OFF'}
                    </button>
                    <button className={`sm ${rules.sheetLocked ? 'danger' : 'sec'}`} onClick={() => socket.emit('dm:session-rules', { code, sheetLocked: !rules.sheetLocked })}>
                      🔒 Kunci Sheet Player: {rules.sheetLocked ? 'ON' : 'OFF'}
                    </button>
                    <select style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }} value={rules.maxSummons || 2}
                      onChange={e => socket.emit('dm:session-rules', { code, maxSummons: Number(e.target.value) })} title="Batas Summon Aktif per Pemain">
                      {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>🐾 Maks {n} Summon/Player</option>)}
                    </select>
                  </div>
                </div>
                <p className="hint" style={{ fontSize: 12 }}>
                  Aktifkan <b>Wajib ACC Skill</b> agar skill buatan player terkunci sampai kamu setujui/revisi. Aktifkan <b>Kunci Sheet</b> saat Battle agar pemain tidak bisa mengubah stat/gold/gear manual.
                </p>

                {pendingSkills.length > 0 && (
                  <div className="col" style={{ marginTop: 6, gap: 6 }}>
                    <div className="gold" style={{ fontSize: 12, fontWeight: 700 }}>⏳ ANTREAN ACC SKILL PEMAIN ({pendingSkills.length})</div>
                    {pendingSkills.map(({ playerId: pid, playerName, skill: sk }) => (
                      <div key={`${pid}_${sk.id || sk.nama}`} className="between" style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(244,214,140,0.1)', border: '1px solid var(--gold-bright)', gap: 8 }}>
                        <div>
                          <b>{playerName}</b> mengajukan <b className="gold">{sk.nama}</b>{' '}
                          <span className="pill">{sk.action}</span>{' '}
                          {sk.targetScope && sk.targetScope !== 'single' && <span className="pill">{sk.targetScope}</span>}{' '}
                          <span className="pill gold">{sk.formula}</span>{' '}
                          {sk.mp_cost ? <span className="pill">💧{sk.mp_cost}</span> : null}
                          {sk.sp_cost ? <span className="pill">⚡{sk.sp_cost}</span> : null}
                          {sk.cooldown ? <span className="pill">⏳CD {sk.cooldown}r</span> : null}
                          {sk.effectType && <span className="pill ok">{sk.effectType} ({sk.effectFormula}, {sk.effectRounds}r)</span>}
                          {sk.desc && <div className="hint" style={{ marginTop: 2 }}>{sk.desc}</div>}
                        </div>
                        <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                          <button className="sm" onClick={() => socket.emit('dm:skill-review', { code, playerId: pid, skillId: sk.id || sk.nama, decision: 'approve' })}>✅ ACC</button>
                          <button className="sm sec" onClick={() => {
                            const f = prompt(`Revisi Formula untuk "${sk.nama}":`, sk.formula || '1d8');
                            if (f === null) return;
                            const mp = prompt('Revisi Cost MP:', String(sk.mp_cost || 0));
                            const cd = prompt('Revisi Cooldown (ronde):', String(sk.cooldown || 0));
                            socket.emit('dm:skill-review', {
                              code, playerId: pid, skillId: sk.id || sk.nama, decision: 'approve',
                              patch: { formula: f.trim() || sk.formula, mp_cost: Number(mp) || 0, cooldown: Math.max(0, Number(cd) || 0) }
                            });
                          }}>✎ Revisi &amp; ACC</button>
                          <button className="sm danger" onClick={() => {
                            const reason = prompt(`Alasan menolak "${sk.nama}" (opsional):`, 'Terlalu OP untuk level saat ini');
                            if (reason === null) return;
                            socket.emit('dm:skill-review', { code, playerId: pid, skillId: sk.id || sk.nama, decision: 'reject', reason });
                          }}>✕ Tolak</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-head">🧑‍🤝‍🧑 Pemain Sesi ({players.length})</div>
              {players.length === 0 ? <p className="hint">Bagikan kode <b>{code}</b> ke pemain untuk bergabung.</p> : (
                <div className="grid-auto">
                  {players.map(p => (
                    <div key={p.id} className="card" style={{ background: 'var(--surface-2)' }}>
                      <div className="between">
                        <b>{p.online ? '🟢' : '⚪'} {p.nama_karakter}</b>
                        <span className="pill gold">LV {p.lv}</span>
                      </div>
                      <div className="hint" style={{ margin: '2px 0 8px' }}>{p.kelas || 'Tanpa Kelas'} · XP {p.exp} · EXP Kelas {p.kelas_exp} · 🪙 {p.gold}</div>
                      <div className="between hint" style={{ fontSize: 12 }}><span>❤ HP {p.hp_current}/{p.hp_max}</span><span>💧 MP {p.mp_current}/{p.mp_max}</span><span>🛡 AC {p.ac}</span></div>
                      <div className="row-wrap" style={{ marginTop: 10 }}>
                        <button className="sm" onClick={() => { const a = prompt(`Beri XP untuk ${p.nama_karakter}:`, '300'); if (a) socket.emit('dm:give-xp', { code, playerId: p.id, amount: Number(a) }); }}>+ XP</button>
                        <button className="sm sec" onClick={() => { const a = prompt(`Beri EXP Kelas untuk ${p.nama_karakter}:`, '200'); if (a) socket.emit('dm:give-class-xp', { code, playerId: p.id, amount: Number(a) }); }}>+ EXP Kelas</button>
                        <button className="sm sec" onClick={() => { const a = prompt(`Tambah/kurangi Gold untuk ${p.nama_karakter}:`, '50'); if (a) socket.emit('dm:give-gold', { code, playerId: p.id, amount: Number(a) }); }}>+ Gold</button>
                        <button className="sm sec" onClick={() => {
                          const lv = prompt('Set Level:', p.lv);
                          if (lv !== null) socket.emit('dm:set-progress', { code, playerId: p.id, lv: Number(lv) });
                        }}>Set LV</button>
                      </div>
                      {classes.length > 0 && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--line-soft)' }}>
                          <div className="hint" style={{ fontSize: 11, marginBottom: 4 }}>🔓 Buka Kelas Manual:</div>
                          <div className="row-wrap" style={{ gap: 4 }}>
                            {classes.map(c => {
                              const on = (p.unlockedClasses || []).includes(c.id);
                              return (
                                <button key={c.id} className={`chip ${on ? 'active' : ''}`} style={{ fontSize: 11, padding: '2px 7px' }} onClick={() => {
                                  const next = on ? p.unlockedClasses.filter(x => x !== c.id) : [...(p.unlockedClasses || []), c.id];
                                  socket.emit('dm:set-unlocked-classes', { code, playerId: p.id, classIds: next });
                                }}>{on ? '✓ ' : ''}{c.nama}</button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          )}

          {/* TAB: NPCS */}
          {tab === 'npcs' && (
            <div className="col">
              <div className="card">
                <div className="card-head">👹 Tambah NPC / Monster</div>
                <div className="grid-3">
                  <div><label className="lbl">Nama</label><input value={npcForm.name} onChange={e => setNpcForm({ ...npcForm, name: e.target.value })} placeholder="cth. Shadow Wolf" /></div>
                  <div><label className="lbl">Max HP</label><input type="number" value={npcForm.hp_max} onChange={e => setNpcForm({ ...npcForm, hp_max: Number(e.target.value) })} /></div>
                  <div><label className="lbl">AC</label><input type="number" value={npcForm.ac} onChange={e => setNpcForm({ ...npcForm, ac: Number(e.target.value) })} /></div>
                  <div>
                    <label className="lbl">Elemen</label>
                    <select value={npcForm.element} onChange={e => setNpcForm({ ...npcForm, element: e.target.value })}>
                      {ELEMENTS.map(([k, l, ic]) => <option key={k} value={k}>{ic} {l}</option>)}
                    </select>
                  </div>
                  <div><label className="lbl">Nama Serangan</label><input value={npcForm.skillName} onChange={e => setNpcForm({ ...npcForm, skillName: e.target.value })} /></div>
                  <div><label className="lbl">Formula Damage</label><input value={npcForm.skillFormula} onChange={e => setNpcForm({ ...npcForm, skillFormula: e.target.value })} /></div>
                </div>
                <button className="sm" style={{ marginTop: 10 }} onClick={() => {
                  if (!npcForm.name.trim()) return;
                  socket.emit('dm:npc-save', { code, npc: { ...npcForm, skills: [{ nama: npcForm.skillName || 'Attack', action: 'damage', formula: npcForm.skillFormula || '1d8+2', element: npcForm.element }] } });
                  setNpcForm({ ...npcForm, name: '' });
                }}>💾 Simpan NPC</button>
              </div>
              <DataTablePanel
                title="👹 Daftar NPC / Bestiary"
                items={npcs}
                maxHeight={300}
                searchPlaceholder="Cari monster atau elemen…"
                searchText={n => `${n.name} ${n.element || ''} ${n.cr || ''}`}
                emptyText="Belum ada NPC di Bestiary. Tambah di atas atau pakai 🎲 Generator!"
                columns={[
                  {
                    label: 'Nama Monster / NPC',
                    render: n => (
                      <div>
                        <b>{n.name}</b> {n.element ? <span className="pill">{ELEM_MAP[n.element]?.icon} {n.element}</span> : null}
                        {n.skills?.length > 0 && <div className="hint" style={{ fontSize: 11.5 }}>{n.skills.map(s => `${s.nama} (${s.formula})`).join(' · ')}</div>}
                      </div>
                    )
                  },
                  { label: 'HP / AC', width: 108, render: n => <span className="hint">❤ {n.hp_max} · 🛡 {n.ac}</span> },
                  {
                    label: 'Aksi',
                    width: 82,
                    align: 'right',
                    render: n => (
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <button className="sm" title="Masukkan ke Battle" onClick={() => socket.emit('dm:battle-add', { code, entry: { name: n.name, type: 'enemy', refType: 'npc', refId: n.id, hp_max: n.hp_max, ac: n.ac, element: n.element } })}>⚔</button>
                        <button className="sm danger" title="Hapus NPC" onClick={() => socket.emit('dm:npc-delete', { code, npcId: n.id })}>🗑</button>
                      </div>
                    )
                  }
                ]}
              />
            </div>
          )}

          {/* TAB: CLASSES */}
          {tab === 'classes' && (
            <div className="col">
              <div className="card">
                <div className="card-head">
                  <span>🎓 Pohon Evolusi Kelas</span>
                  <button className="sm" onClick={() => socket.emit('dm:class-preset-load', { code }, r => r?.ok && alert(`🌳 ${r.count} kelas fantasi unik siap pakai!`))}>🌳 Muat Preset 43 Kelas Unik (1-Klik)</button>
                </div>
                <div className="grid-3">
                  <div><label className="lbl">Nama Kelas</label><input value={clsForm.nama} onChange={e => setClsForm({ ...clsForm, nama: e.target.value })} placeholder="cth. Fire Knight" /></div>
                  <div>
                    <label className="lbl">Tier</label>
                    <select value={clsForm.tier} onChange={e => setClsForm({ ...clsForm, tier: Number(e.target.value) })}>
                      <option value={1}>Tier 1 — Dasar</option><option value={2}>Tier 2 — Lanjutan</option><option value={3}>Tier 3 — Master</option><option value={4}>Tier 4 — Mythic</option>
                    </select>
                  </div>
                  <div>
                    <label className="lbl">Evolusi Dari</label>
                    <select value={clsForm.parent_id} onChange={e => setClsForm({ ...clsForm, parent_id: e.target.value })}>
                      <option value="">— Bebas / Dasar —</option>
                      {classes.map(c => <option key={c.id} value={c.id}>[T{c.tier}] {c.nama}</option>)}
                    </select>
                  </div>
                  <div><label className="lbl">Syarat LV</label><input type="number" value={clsForm.lv_req} onChange={e => setClsForm({ ...clsForm, lv_req: Number(e.target.value) })} /></div>
                  <div><label className="lbl">Syarat EXP Kelas</label><input type="number" value={clsForm.exp_req} onChange={e => setClsForm({ ...clsForm, exp_req: Number(e.target.value) })} /></div>
                  <div><label className="lbl">Bonus +HP / +MP / +SP / +AC</label>
                    <div className="row" style={{ gap: 4 }}>
                      <input type="number" value={clsForm.hp} onChange={e => setClsForm({ ...clsForm, hp: Number(e.target.value) })} title="+HP" />
                      <input type="number" value={clsForm.mp} onChange={e => setClsForm({ ...clsForm, mp: Number(e.target.value) })} title="+MP" />
                      <input type="number" value={clsForm.sp} onChange={e => setClsForm({ ...clsForm, sp: Number(e.target.value) })} title="+SP" />
                      <input type="number" value={clsForm.ac} onChange={e => setClsForm({ ...clsForm, ac: Number(e.target.value) })} title="+AC" />
                    </div>
                  </div>
                </div>
                <div className="grid-2" style={{ marginTop: 8 }}>
                  <div><label className="lbl">Skill Bonus Kelas (opsional)</label><input value={clsForm.skillName} onChange={e => setClsForm({ ...clsForm, skillName: e.target.value })} placeholder="cth. Flame Slash" /></div>
                  <div><label className="lbl">Formula Skill</label><input value={clsForm.skillFormula} onChange={e => setClsForm({ ...clsForm, skillFormula: e.target.value })} placeholder="cth. 2d8+4" /></div>
                </div>
                <button className="sm" style={{ marginTop: 10 }} onClick={() => {
                  if (!clsForm.nama.trim()) return;
                  socket.emit('dm:class-save', {
                    code,
                    kelas: {
                      nama: clsForm.nama, tier: clsForm.tier, parent_id: clsForm.parent_id,
                      lv_req: clsForm.lv_req, exp_req: clsForm.exp_req, auto_unlock: true,
                      bonus: { hp: clsForm.hp, mp: clsForm.mp, sp: clsForm.sp, ac: clsForm.ac },
                      deskripsi: clsForm.deskripsi,
                      skills: clsForm.skillName ? [{ nama: clsForm.skillName, cat: 'active', action: 'damage', formula: clsForm.skillFormula || '2d6', mp_cost: 4 }] : []
                    }
                  });
                  setClsForm({ ...clsForm, nama: '', skillName: '', skillFormula: '' });
                }}>💾 Simpan Kelas</button>
              </div>
              <div className="card">
                <div className="card-head">🌳 Visual Pohon Evolusi</div>
                {classes.length === 0 ? <p className="hint">Belum ada kelas — klik "Muat Preset 43 Kelas Unik" di atas untuk contoh siap pakai!</p> : renderTree('', 0)}
              </div>
            </div>
          )}

          {/* TAB: GUILD & WORLD MAP */}
          {tab === 'guild' && (
            <div className="col">
              <GuildHallPanel code={code} role="dm" state={state} />
              <WorldMapPanel code={code} role="dm" worldMap={state.worldMap} maps={state.maps} />
            </div>
          )}

          {/* TAB: STORY */}
          {tab === 'story' && (
            <div className="col">
              <StoryExtrasPanel code={code} role="dm" senderName="DM" state={state} />
              <div className="grid-2">
              <div className="card col">
                <div className="card-head">🎬 Scene Banner &amp; 💬 Dialog NPC</div>
                <input placeholder="Judul Scene" value={sceneForm.title} onChange={e => setSceneForm({ ...sceneForm, title: e.target.value })} />
                <textarea rows={2} placeholder="Deskripsi suasana…" value={sceneForm.desc} onChange={e => setSceneForm({ ...sceneForm, desc: e.target.value })} />
                <div className="row">
                  <button className="sm" onClick={() => socket.emit('dm:scene-set', { code, scene: { active: true, ...sceneForm } })}>📢 Tampilkan Scene</button>
                  <button className="sm sec" onClick={() => socket.emit('dm:scene-set', { code, scene: { active: false } })}>Sembunyikan</button>
                </div>
                <hr style={{ border: '0', borderTop: '1px solid var(--line-soft)', width: '100%' }} />
                <input placeholder="Nama Pembicara / NPC" value={dlgForm.npcName} onChange={e => setDlgForm({ ...dlgForm, npcName: e.target.value })} />
                <textarea rows={2} placeholder="Kalimat dialog…" value={dlgForm.text} onChange={e => setDlgForm({ ...dlgForm, text: e.target.value })} />
                <div className="row">
                  <button className="sm" onClick={() => socket.emit('dm:dialogue-say', { code, dialogue: { active: true, ...dlgForm } })}>🗣 Katakan</button>
                  <button className="sm sec" onClick={() => socket.emit('dm:dialogue-say', { code, dialogue: { active: false } })}>Tutup Dialog</button>
                </div>
              </div>
              <div className="card col">
                <div className="card-head">📜 Quest &amp; 📝 Catatan DM</div>
                <div className="row">
                  <input placeholder="Judul Quest" value={questForm.title} onChange={e => setQuestForm({ ...questForm, title: e.target.value })} />
                  <button className="sm" onClick={() => { if (questForm.title) { socket.emit('dm:quest-save', { code, quest: { ...questForm, status: 'aktif' } }); setQuestForm({ title: '', desc: '' }); } }}>+ Quest</button>
                </div>
                {Object.values(state.story?.quests || {}).map(q => (
                  <div key={q.id} className="between" style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--surface-2)' }}>
                    <span><b>{q.title}</b> <span className="pill">{q.status}</span></span>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="sm sec" onClick={() => socket.emit('dm:quest-save', { code, quest: { ...q, status: q.status === 'aktif' ? 'selesai' : 'aktif' } })}>✓</button>
                      <button className="sm danger" onClick={() => socket.emit('dm:quest-delete', { code, questId: q.id })}>✕</button>
                    </div>
                  </div>
                ))}
                <label className="lbl" style={{ marginTop: 6 }}>📝 Catatan Rahasia DM</label>
                <textarea rows={5} value={notes} onChange={e => { setNotes(e.target.value); socket.emit('dm:notes-save', { code, notes: e.target.value }); }} placeholder="Plot hook, rahasia NPC, dll…" />
              </div>

              {/* 🎭 BUKU DUNIA: NPC & REPUTASI FRAKSI */}
              <DataTablePanel
                title="🎭 Buku Dunia — NPC & Reputasi Fraksi"
                style={{ gridColumn: '1 / -1' }}
                headerExtra={(
                  <div className="col" style={{ gap: 6 }}>
                    <div className="grid-3">
                      <input placeholder="Nama NPC (cth. Master Kenji)" value={loreForm.name} onChange={e => setLoreForm({ ...loreForm, name: e.target.value })} />
                      <input placeholder="Peran (cth. Blacksmith)" value={loreForm.role} onChange={e => setLoreForm({ ...loreForm, role: e.target.value })} />
                      <input placeholder="Fraksi" value={loreForm.faction} onChange={e => setLoreForm({ ...loreForm, faction: e.target.value })} />
                    </div>
                    <div className="row">
                      <input style={{ flex: 1 }} placeholder="Catatan singkat untuk pemain…" value={loreForm.notes} onChange={e => setLoreForm({ ...loreForm, notes: e.target.value })} />
                      <input type="number" style={{ width: 82 }} value={loreForm.rep} onChange={e => setLoreForm({ ...loreForm, rep: Number(e.target.value) })} title="Reputasi (-100 s/d +100)" />
                      <button className="sm" onClick={() => {
                        if (!loreForm.name.trim()) return;
                        socket.emit('dm:lore-npc-save', { code, npc: loreForm });
                        setLoreForm({ name: '', role: '', faction: 'Guild Petualang', rep: 0, notes: '' });
                      }}>+ Tambah NPC</button>
                    </div>
                  </div>
                )}
                items={Object.values(state.world?.npcs || {})}
                maxHeight={240}
                searchPlaceholder="Cari NPC dunia atau fraksi…"
                searchText={n => `${n.name} ${n.role || ''} ${n.faction || ''} ${n.notes || ''}`}
                emptyText="Belum ada catatan NPC dunia."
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
                    width: 82,
                    align: 'center',
                    render: n => <b className="gold">{n.rep >= 0 ? `+${n.rep}` : n.rep}</b>
                  },
                  {
                    label: 'Ubah',
                    width: 120,
                    align: 'right',
                    render: n => (
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <button className="sm sec" onClick={() => socket.emit('dm:lore-npc-rep', { code, npcId: n.id, delta: -10 })}>−10</button>
                        <button className="sm" onClick={() => socket.emit('dm:lore-npc-rep', { code, npcId: n.id, delta: 10 })}>+10</button>
                        <button className="sm danger" onClick={() => socket.emit('dm:lore-npc-delete', { code, npcId: n.id })}>✕</button>
                      </div>
                    )
                  }
                ]}
              />
            </div>
            </div>
          )}

          {/* TAB: SHOP & STASH */}
          {tab === 'shop' && (
            <div className="grid-2">
              <DataTablePanel
                title="🛒 Katalog Toko"
                headerExtra={(
                  <div className="col" style={{ gap: 6 }}>
                    <div className="grid-2">
                      <input placeholder="Nama Item" value={shopForm.name} onChange={e => setShopForm({ ...shopForm, name: e.target.value })} />
                      <input type="number" placeholder="Harga Gold" value={shopForm.price} onChange={e => setShopForm({ ...shopForm, price: Number(e.target.value) })} />
                    </div>
                    <div className="row">
                      <select style={{ maxWidth: 155 }} value={shopForm.type} onChange={e => setShopForm({ ...shopForm, type: e.target.value })}>
                        {ITEM_TYPES.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </select>
                      <input placeholder="Formula efek (mis. 2d4+2)" value={shopForm.formula} onChange={e => setShopForm({ ...shopForm, formula: e.target.value })} />
                      <button className="sm" onClick={() => { if (shopForm.name) { socket.emit('dm:shop-save', { code, item: shopForm }); setShopForm({ ...shopForm, name: '' }); } }}>+ Tambah</button>
                    </div>
                  </div>
                )}
                items={Object.values(state.shop?.items || {})}
                maxHeight={240}
                searchPlaceholder="Cari barang toko…"
                emptyText="Belum ada item di katalog toko."
                columns={[
                  { label: 'Barang', render: it => <div><b>{it.name}</b> <span className="pill">{it.type || 'misc'}</span></div> },
                  { label: 'Harga', width: 76, align: 'right', render: it => <span className="gold">🪙 {it.price}</span> },
                  { label: '', width: 38, align: 'right', render: it => <button className="sm danger" onClick={() => socket.emit('dm:shop-delete', { code, itemId: it.id })}>✕</button> }
                ]}
              />

              <DataTablePanel
                title="🎒 Tas Party"
                actions={(
                  <>
                    <span className="pill gold">🪙 {state.stash?.gold || 0}</span>
                    <button className="sm sec" onClick={() => { const g = prompt('Tambah/kurangi Gold Tas Party:', '100'); if (g) socket.emit('stash:gold', { code, amount: Number(g) }); }}>± Gold</button>
                    <button className="sm" onClick={() => { const n = prompt('Nama item untuk Tas Party:'); if (n) socket.emit('stash:add', { code, name: n, qty: 1 }); }}>+ Item</button>
                  </>
                )}
                items={Object.values(state.stash?.items || {})}
                maxHeight={240}
                searchPlaceholder="Cari isi tas party…"
                emptyText="Tas Party kosong."
                columns={[
                  { label: 'Item', render: it => <b>{it.name}</b> },
                  { label: 'Qty', width: 52, align: 'center', render: it => <span className="pill gold">×{it.qty}</span> },
                  { label: 'Oleh', width: 80, align: 'right', render: it => <span className="hint">{it.by || 'DM'}</span> }
                ]}
              />

              {/* ⚗️ KELOLA RESEP CRAFTING */}
              <DataTablePanel
                title="⚗️ Kelola Resep Crafting & Alkimia"
                style={{ gridColumn: '1 / -1' }}
                headerExtra={(
                  <div className="col" style={{ gap: 6 }}>
                    <div className="grid-3">
                      <input placeholder="Nama Hasil Racikan" value={recForm.name} onChange={e => setRecForm({ ...recForm, name: e.target.value })} />
                      <input placeholder="Bahan (cth. Ember Core)" value={recForm.ingName} onChange={e => setRecForm({ ...recForm, ingName: e.target.value })} />
                      <div className="row" style={{ gap: 4 }}>
                        <input type="number" min="1" value={recForm.ingQty} onChange={e => setRecForm({ ...recForm, ingQty: Number(e.target.value) })} title="Qty Bahan" />
                        <input type="number" min="0" value={recForm.gold} onChange={e => setRecForm({ ...recForm, gold: Number(e.target.value) })} title="Biaya Gold" />
                      </div>
                    </div>
                    <div className="row">
                      <select style={{ maxWidth: 145 }} value={recForm.outType} onChange={e => setRecForm({ ...recForm, outType: e.target.value })}>
                        {ITEM_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                      <input style={{ maxWidth: 130 }} placeholder="Formula (3d6+4)" value={recForm.outFormula} onChange={e => setRecForm({ ...recForm, outFormula: e.target.value })} />
                      <input style={{ flex: 1 }} placeholder="Deskripsi singkat…" value={recForm.desc} onChange={e => setRecForm({ ...recForm, desc: e.target.value })} />
                      <button className="sm" onClick={() => {
                        if (!recForm.name.trim()) return;
                        socket.emit('dm:recipe-save', {
                          code,
                          recipe: {
                            name: recForm.name.trim(), gold: recForm.gold,
                            ingredients: [{ name: recForm.ingName.trim() || 'Healing Herb', qty: Math.max(1, recForm.ingQty) }],
                            output: { name: recForm.name.trim(), type: recForm.outType, formula: recForm.outFormula || '2d6', qty: 1, desc: recForm.desc }
                          }
                        });
                        setRecForm({ ...recForm, name: '', desc: '' });
                      }}>+ Resep</button>
                    </div>
                  </div>
                )}
                items={Object.values(state.crafting?.recipes || {})}
                maxHeight={220}
                searchPlaceholder="Cari resep crafting…"
                searchText={r => `${r.name} ${(r.ingredients || []).map(i => i.name).join(' ')}`}
                emptyText="Belum ada resep crafting."
                columns={[
                  { label: 'Hasil Racikan', render: r => <b>⚗️ {r.name}</b> },
                  { label: 'Bahan & Biaya', render: r => <span className="hint">{(r.ingredients || []).map(i => `${i.name} ×${i.qty}`).join(' + ')}{r.gold ? ` + 🪙${r.gold}` : ''}</span> },
                  { label: '', width: 38, align: 'right', render: r => <button className="sm danger" onClick={() => socket.emit('dm:recipe-delete', { code, recipeId: r.id })}>✕</button> }
                ]}
              />
            </div>
          )}
        </main>
      </div>

      {/* Boss Modal */}
      {showBossModal && (
        <div className="modal-bg" onClick={() => setShowBossModal(false)}>
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">👑 Atur Boss HP Bar Sinematik</div>
            <div className="col">
              <div>
                <label className="lbl">Link ke Peserta Battle</label>
                <select value={bossForm.entryId} onChange={e => {
                  const en = battleOrder.find(x => x.id === e.target.value);
                  setBossForm({ ...bossForm, entryId: e.target.value, title: en ? en.name : bossForm.title });
                }}>
                  <option value="">— Manual (tanpa link) —</option>
                  {battleOrder.map(e => <option key={e.id} value={e.id}>{e.name} (HP {e.hp_current}/{e.hp_max})</option>)}
                </select>
              </div>
              <div className="grid-2">
                <div><label className="lbl">Nama Boss</label><input value={bossForm.title} onChange={e => setBossForm({ ...bossForm, title: e.target.value })} /></div>
                <div><label className="lbl">Gelar / Subtitle</label><input value={bossForm.subtitle} onChange={e => setBossForm({ ...bossForm, subtitle: e.target.value })} /></div>
                <div><label className="lbl">Total Fase</label><input type="number" min="1" max="5" value={bossForm.maxPhase} onChange={e => setBossForm({ ...bossForm, maxPhase: Number(e.target.value) })} /></div>
                <div>
                  <label className="lbl">Warna</label>
                  <select value={bossForm.color} onChange={e => setBossForm({ ...bossForm, color: e.target.value })}>
                    <option value="crimson">🔴 Crimson</option><option value="arcane">🟣 Arcane</option><option value="ember">🟠 Ember</option><option value="emerald">🟢 Emerald</option><option value="gold">🟡 Gold</option>
                  </select>
                </div>
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <button style={{ flex: 1 }} onClick={() => { socket.emit('dm:boss-set', { code, boss: { visible: true, ...bossForm, hp_current: bossForm.hp_max } }); setShowBossModal(false); }}>👑 Tampilkan Boss Bar</button>
                <button className="sec" onClick={() => setShowBossModal(false)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DM Status Effect Modal */}
      {effModal && (
        <div className="modal-bg" onClick={() => setEffModal(null)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">✨ Pasang Status ke {effModal.entryName}</div>
            <div className="col">
              <div>
                <label className="lbl">Tipe Efek Status</label>
                <select value={effForm.effectType} onChange={e => {
                  const t = e.target.value;
                  const defFormula = t.startsWith('atk') ? '25' : (t.startsWith('def') ? '3' : (t === 'stun' ? '1' : '1d6+2'));
                  setEffForm({ ...effForm, effectType: t, formula: defFormula });
                }}>
                  {EFFECT_TYPES.filter(([k]) => k).map(([k, lbl, ic]) => <option key={k} value={k}>{ic} {lbl}</option>)}
                </select>
              </div>
              <div><label className="lbl">Nama Label (opsional)</label><input value={effForm.name} onChange={e => setEffForm({ ...effForm, name: e.target.value })} placeholder="cth. Regen Suci / Racun Kobra / Berserk" /></div>
              <div className="grid-2">
                <div><label className="lbl">Formula / Nilai</label><input value={effForm.formula} onChange={e => setEffForm({ ...effForm, formula: e.target.value })} placeholder="1d6+2 / 25 / 3" /></div>
                <div><label className="lbl">Durasi (Ronde)</label><input type="number" min="1" max="15" value={effForm.rounds} onChange={e => setEffForm({ ...effForm, rounds: Number(e.target.value) })} /></div>
              </div>
              <div className="row" style={{ marginTop: 6 }}>
                <button style={{ flex: 1 }} onClick={() => {
                  socket.emit('dm:battle-effect', { code, entryId: effModal.entryId, effect: effForm });
                  setEffModal(null);
                }}>✨ Pasang Status</button>
                <button className="sec" onClick={() => setEffModal(null)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCheck && <CheckLauncherModal code={code} players={players} onClose={() => setShowCheck(false)} />}
      {showAtmo && <AtmoModal code={code} atmosphere={state.atmosphere} ambience={state.ambience} bgm={state.bgm} customBgm={state.customBgm} onClose={() => setShowAtmo(false)} />}
      {showTools && <DmTableToolsModal code={code} players={players} turnTimerSec={state.turnTimerSec} onClose={() => setShowTools(false)} />}
      {showGen && <DmGeneratorModal code={code} players={players} onClose={() => setShowGen(false)} />}
      {showGuide && <DemoTutorialModal onClose={() => setShowGuide(false)} />}

      <DiceOverlay rolls={diceRolls} onDismiss={onDismissDice} />
      <SkillCheckUI code={code} role="dm" check={state.activeCheck} />
      <TableToolsUI code={code} role="dm" timer={state.timer} poll={state.poll} chest={state.activeChest} lockpick={state.activeLockpick} mvp={mvp} onDismissMvp={onDismissMvp} />
      <ChatDrawer code={code} role="dm" senderName="DM" log={state.log} players={players} onOpenCheck={() => setShowCheck(true)} />
      {splash && (
        <div className="splash-bg"><div className="splash-inner"><div className="gold">{splash.kicker}</div><h1 className="hero-title">{splash.title}</h1>{splash.sub && <p className="hint">{splash.sub}</p>}</div></div>
      )}
    </div>
  );
}
