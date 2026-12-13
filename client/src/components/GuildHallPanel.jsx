import React, { useState } from 'react';
import { socket } from '../lib/socket';
import { CAMP_MEALS, GUILD_FACILITIES, MOUNT_PRESETS } from '../lib/rules';
import DataTablePanel from './DataTablePanel';

/**
 * C19 (Camp Meals & Travel Events) + C20 (Party Mount/Vehicle) + D22 (Guild Base) + D23 (Bounty Board) + D24 (Party Fame/Wanted)
 */
export default function GuildHallPanel({ code, role = 'player', playerId = '', state }) {
  const isDM = role === 'dm';
  const [sub, setSub] = useState('bounty'); // bounty | base | camp | mount | fame
  const [bForm, setBForm] = useState({ title: '', rank: 'C', gold: 80, xp: 150, desc: '' });
  const [fameForm, setFameForm] = useState({ fame: state.partyFame?.fame || 0, wanted: state.partyFame?.wanted || 0 });

  const guild = state.guildBase || { name: 'Benteng Aetheria', blacksmith: 0, library: 0, clinic: 0, kitchen: 0 };
  const bounties = Object.values(state.bountyBoard || {});
  const veh = state.partyVehicle || null;
  const fm = state.partyFame || { fame: 0, wanted: 0, label: 'Petualang' };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="card" style={{ padding: '10px 12px' }}>
        <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
          <b className="gold">🏰 Balai Guild, Misi &amp; Ekspedisi</b>
          <div className="row-wrap" style={{ gap: 5 }}>
            <button className={`chip ${sub === 'bounty' ? 'active' : ''}`} onClick={() => setSub('bounty')}>📋 Papan Misi ({bounties.length})</button>
            <button className={`chip ${sub === 'base' ? 'active' : ''}`} onClick={() => setSub('base')}>🏰 Markas Guild</button>
            <button className={`chip ${sub === 'camp' ? 'active' : ''}`} onClick={() => setSub('camp')}>🍲 Api Unggun &amp; Travel</button>
            <button className={`chip ${sub === 'mount' ? 'active' : ''}`} onClick={() => setSub('mount')}>🐎 Tunggangan</button>
            <button className={`chip ${sub === 'fame' ? 'active' : ''}`} onClick={() => setSub('fame')}>⚖️ Reputasi &amp; Wanted</button>
          </div>
        </div>
      </div>

      {/* D23) PAPAN MISI GUILD (BOUNTY BOARD RANK E-S) */}
      {sub === 'bounty' && (
        <DataTablePanel
          title="📋 Papan Misi & Kontrak Guild (Rank E–S)"
          headerExtra={isDM ? (
            <div className="col" style={{ gap: 6 }}>
              <div className="grid-3">
                <input placeholder="Judul Kontrak (cth. Buru Wyvern Utara)" value={bForm.title} onChange={e => setBForm({ ...bForm, title: e.target.value })} />
                <select value={bForm.rank} onChange={e => setBForm({ ...bForm, rank: e.target.value })}>
                  {['E', 'D', 'C', 'B', 'A', 'S'].map(r => <option key={r} value={r}>Rank {r}</option>)}
                </select>
                <div className="row" style={{ gap: 4 }}>
                  <input type="number" value={bForm.gold} onChange={e => setBForm({ ...bForm, gold: Number(e.target.value) })} title="Hadiah Gold" placeholder="Gold" />
                  <input type="number" value={bForm.xp} onChange={e => setBForm({ ...bForm, xp: Number(e.target.value) })} title="Hadiah XP" placeholder="XP" />
                </div>
              </div>
              <div className="row">
                <input style={{ flex: 1 }} placeholder="Deskripsi kontrak misi…" value={bForm.desc} onChange={e => setBForm({ ...bForm, desc: e.target.value })} />
                <button className="sm" onClick={() => {
                  if (!bForm.title.trim()) return;
                  socket.emit('dm:bounty-save', { code, bounty: bForm });
                  setBForm({ title: '', rank: 'C', gold: 80, xp: 150, desc: '' });
                }}>+ Pasang Kontrak</button>
              </div>
            </div>
          ) : null}
          items={bounties}
          maxHeight={280}
          searchPlaceholder="Cari kontrak atau rank…"
          searchText={b => `${b.title} ${b.rank} ${b.desc || ''} ${b.status}`}
          filters={[
            { key: 'all', label: 'Semua', test: () => true },
            { key: 'open', label: '📌 Terbuka', test: b => b.status === 'terbuka' },
            { key: 'taken', label: '⚔ Diambil', test: b => b.status === 'diambil' },
            { key: 'done', label: '✅ Selesai', test: b => b.status === 'selesai' }
          ]}
          emptyText="Belum ada kontrak di Papan Misi Guild."
          columns={[
            {
              label: 'Rank',
              width: 58,
              align: 'center',
              render: b => <span className={`pill ${b.rank === 'S' || b.rank === 'A' ? 'bad' : 'gold'}`}>{b.rank}</span>
            },
            {
              label: 'Kontrak',
              render: b => (
                <div>
                  <b>{b.title}</b> <span className="pill">{b.status}{b.acceptedBy ? ` · ${b.acceptedBy}` : ''}</span>
                  {b.desc && <div className="hint" style={{ fontSize: 11.5 }}>{b.desc}</div>}
                </div>
              )
            },
            {
              label: 'Hadiah',
              width: 115,
              render: b => <span className="gold" style={{ fontSize: 12 }}>🪙 {b.gold} · ⭐ {b.xp}</span>
            },
            {
              label: 'Aksi',
              width: 120,
              align: 'right',
              render: b => (
                <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                  {!isDM && b.status === 'terbuka' && (
                    <button className="sm" onClick={() => socket.emit('player:bounty-accept', { code, bountyId: b.id, playerId })}>Ambil</button>
                  )}
                  {isDM && b.status !== 'selesai' && (
                    <button className="sm" title="Tuntaskan & bagi Gold + XP ke semua pemain!" onClick={() => socket.emit('dm:bounty-complete', { code, bountyId: b.id })}>🏆 Tuntas</button>
                  )}
                  {isDM && (
                    <button className="sm danger" onClick={() => socket.emit('dm:bounty-delete', { code, bountyId: b.id })}>✕</button>
                  )}
                </div>
              )
            }
          ]}
        />
      )}

      {/* D22) MARKAS GUILD PARTY (UPGRADEABLE) */}
      {sub === 'base' && (
        <div className="card col">
          <div className="card-head">
            <span>🏰 {guild.name || 'Benteng Aetheria'} (Upgrade Fasilitas Party)</span>
            <span className="pill gold">🪙 Tas Party: {state.stash?.gold || 0}</span>
          </div>
          <p className="hint" style={{ fontSize: 12 }}>Patungan Gold dari Tas Party (atau kantongmu) untuk meng-upgrade markas — bonusnya langsung aktif otomatis!</p>
          <div className="grid-2">
            {Object.values(GUILD_FACILITIES).map(f => {
              const lv = Math.max(0, parseInt(guild[f.id], 10) || 0);
              const cost = f.costs[lv];
              return (
                <div key={f.id} className="col" style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', gap: 6 }}>
                  <div className="between">
                    <b>{f.name}</b>
                    <span className="pill gold">Lv {lv} / 3</span>
                  </div>
                  <div className="bar-track" style={{ height: 6 }}><div className="bar-fill xp" style={{ width: `${Math.round((lv / 3) * 100)}%` }} /></div>
                  <div className="hint" style={{ fontSize: 12 }}>{f.desc}</div>
                  <button className="sm" disabled={lv >= 3} onClick={() => socket.emit('guild:upgrade', { code, facility: f.id, playerId }, r => r && !r.ok && alert(r.error))}>
                    {lv >= 3 ? '✓ LEVEL MAKSIMAL' : `⬆ Upgrade Lv ${lv + 1} (🪙 ${cost})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* C19) MASAK API UNGGUN (CAMP BUFF) & EVENT PERJALANAN */}
      {sub === 'camp' && (
        <div className="card col">
          <div className="card-head">
            <span>🍲 Masak Api Unggun (Camp Buff Party)</span>
            <div className="row" style={{ gap: 6 }}>
              {state.campBuff && <span className="pill ok">Aktif: {state.campBuff.icon} {state.campBuff.name}</span>}
              {isDM && (
                <button className="sm" onClick={() => socket.emit('dm:travel-event', { code }, r => r?.ok && alert(`${r.event.title}\n\n${r.event.desc}`))}>
                  🧭 Roll Event Perjalanan!
                </button>
              )}
            </div>
          </div>
          <p className="hint" style={{ fontSize: 12 }}>
            Masak hidangan hangat untuk memberi buff ke seluruh party sampai Long Rest berikutnya! (Dapur Guild Lv {guild.kitchen || 0}: +{(guild.kitchen || 0) * 25}% kuat!)
          </p>
          <div className="grid-2">
            {Object.values(CAMP_MEALS).map(m => (
              <div key={m.id} className="between" style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', gap: 8 }}>
                <div>
                  <b>{m.icon} {m.name}</b>
                  <div className="hint" style={{ fontSize: 11.5 }}>{m.desc}</div>
                </div>
                <button className="sm" onClick={() => socket.emit('party:cook-meal', { code, playerId, mealId: m.id }, r => r && !r.ok && alert(r.error))}>
                  🍲 🪙{m.gold}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* C20) TUNGGANGAN (MOUNT) & KENDARAAN PARTY */}
      {sub === 'mount' && (
        <div className="card col">
          <div className="card-head">
            <span>🐎 Tunggangan &amp; Kendaraan Party</span>
            {isDM && (
              <div className="row-wrap" style={{ gap: 4 }}>
                {Object.entries(MOUNT_PRESETS).map(([k, mp]) => (
                  <button key={k} className="sm sec" onClick={() => socket.emit('dm:vehicle-save', { code, preset: k })}>{mp.icon} {mp.name.split(' ')[0]}</button>
                ))}
                {veh && <button className="sm danger" onClick={() => socket.emit('dm:vehicle-save', { code, preset: 'none' })}>✕</button>}
              </div>
            )}
          </div>
          {!veh ? (
            <p className="hint">Party saat ini berjalan kaki. DM dapat memilih preset tunggangan / kapal udara di atas!</p>
          ) : (
            <div className="col" style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', gap: 8 }}>
              <div className="between">
                <b style={{ fontSize: 16 }}>{veh.icon} {veh.name}</b>
                <div className="row" style={{ gap: 6 }}>
                  <span className="pill">🛡 AC {veh.ac}</span>
                  <span className="pill gold">💨 {veh.speed}</span>
                  <span className="pill ok">📦 Bagasi {veh.cargo} slot</span>
                  {veh.initBonus > 0 && <span className="pill gold">⚡ +{veh.initBonus} Init</span>}
                </div>
              </div>
              {veh.desc && <div className="hint">{veh.desc}</div>}
              <div>
                <div className="between" style={{ fontSize: 12, marginBottom: 4 }}>
                  <b>❤ HP Kendaraan</b>
                  <span>{veh.hp_current} / {veh.hp_max}</span>
                </div>
                <div className="bar-track" style={{ height: 8 }}><div className="bar-fill hp" style={{ width: `${Math.round((veh.hp_current / Math.max(1, veh.hp_max)) * 100)}%` }} /></div>
                <div className="row" style={{ gap: 5, marginTop: 6 }}>
                  {[-10, -5, 5, 10].map(d => (
                    <button key={d} className="sm sec" onClick={() => socket.emit('party:vehicle-hp', { code, delta: d })}>{d > 0 ? `+${d} Perbaiki` : `${d} DMG`}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* D24) REPUTASI PARTY & WANTED LEVEL */}
      {sub === 'fame' && (
        <div className="card col">
          <div className="card-head">
            <span>⚖️ Reputasi Party &amp; Wanted Level</span>
            <span className={`pill ${fm.wanted >= 2 ? 'bad' : 'gold'}`}>{fm.label}</span>
          </div>
          {fm.wanted >= 2 && (
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(225,29,72,0.16)', border: '1.5px solid #fb7185', textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-title)', fontSize: 18, color: '#fda4af', letterSpacing: '0.1em' }}>🚨 POSTER BURONAN KERAJAAN 🚨</div>
              <div style={{ fontSize: 20, margin: '4px 0' }}>{'★'.repeat(fm.wanted)}{'☆'.repeat(5 - fm.wanted)}</div>
              <div className="hint">Harga toko naik +{fm.wanted * 5}% dan penjaga kota waspada terhadap party!</div>
            </div>
          )}
          <div className="between" style={{ fontSize: 13 }}>
            <span>Skor Reputasi: <b className="gold">{fm.fame >= 0 ? `+${fm.fame}` : fm.fame}</b> (-100 s/d +100)</span>
            <span>Wanted: <b>{fm.wanted > 0 ? '★'.repeat(fm.wanted) : 'Aman (0★)'}</b></span>
          </div>
          <div className="bar-track" style={{ height: 8 }}>
            <div className="bar-fill" style={{ width: `${Math.round((fm.fame + 100) / 2)}%`, background: fm.fame >= 25 ? '#4ade80' : (fm.fame <= -20 ? '#fb7185' : '#facc15') }} />
          </div>
          <p className="hint" style={{ fontSize: 12 }}>Reputasi ≥ +25 memberi diskon toko otomatis +10%! Wanted ≥ 2★ menaikkan harga toko &amp; memunculkan Poster Buronan!</p>
          {isDM && (
            <div className="row-wrap" style={{ gap: 6, marginTop: 4 }}>
              <button className="sm" onClick={() => socket.emit('dm:fame-set', { code, fame: (fm.fame || 0) + 15, wanted: Math.max(0, (fm.wanted || 0) - 1) })}>✨ +15 Heroik</button>
              <button className="sm danger" onClick={() => socket.emit('dm:fame-set', { code, fame: (fm.fame || 0) - 15, wanted: Math.min(5, (fm.wanted || 0) + 1) })}>🚨 Buat Onar (+1★ Wanted)</button>
              <button className="sm sec" onClick={() => socket.emit('dm:fame-set', { code, fame: 0, wanted: 0 })}>Reset Netral</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
