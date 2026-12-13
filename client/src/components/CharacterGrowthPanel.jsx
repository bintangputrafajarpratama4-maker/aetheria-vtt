import React, { useState } from 'react';
import { socket } from '../lib/socket';
import { RUNE_CATALOG, TALENT_TREE, TITLE_CATALOG } from '../lib/rules';

/**
 * C15 (Socket Rune) + C16 (Talent Tree) + C17 (Titles) + C18 (Party Bonds)
 */
export default function CharacterGrowthPanel({ code, playerId, sheet, players = [], bonds = {} }) {
  const [sub, setSub] = useState('rune'); // rune | talent | title | bond
  const lv = parseInt(sheet?.lv, 10) || 1;
  const maxPts = Math.floor(lv / 2);
  const myTalents = sheet?.talents || [];
  const myTitles = sheet?.titles || [];
  const branches = [...new Set(TALENT_TREE.map(t => t.branch))];
  const runes = Object.values(RUNE_CATALOG);

  const myBonds = Object.values(bonds || {}).filter(b => b.a === playerId || b.b === playerId);
  const nameOf = (pid) => (players.find(p => p.id === pid)?.nama_karakter || 'Rekan');

  return (
    <div className="card col">
      <div className="card-head">
        <span>✨ Pengembangan Karakter (Rune, Bakat, Gelar &amp; Bond)</span>
        <div className="row-wrap" style={{ gap: 4 }}>
          <button className={`chip ${sub === 'rune' ? 'active' : ''}`} onClick={() => setSub('rune')}>💎 Rune</button>
          <button className={`chip ${sub === 'talent' ? 'active' : ''}`} onClick={() => setSub('talent')}>🌿 Bakat ({myTalents.length}/{maxPts})</button>
          <button className={`chip ${sub === 'title' ? 'active' : ''}`} onClick={() => setSub('title')}>🏅 Gelar ({myTitles.length})</button>
          <button className={`chip ${sub === 'bond' ? 'active' : ''}`} onClick={() => setSub('bond')}>💞 Bond ({myBonds.length})</button>
        </div>
      </div>

      {/* C15) SOCKET RUNE PADA SENJATA & GEAR */}
      {sub === 'rune' && (
        <div className="col" style={{ gap: 6 }}>
          <p className="hint" style={{ fontSize: 12 }}>Pasang atau copot Permata/Rune ke senjata &amp; gear aktif — efek langsung aktif di Battle!</p>
          <div className="dt-scroll" style={{ maxHeight: 230 }}>
            <table className="dt-table">
              <thead><tr><th>Slot Senjata / Gear</th><th>Socket Rune</th></tr></thead>
              <tbody>
                {(sheet?.weapons || []).map((w, wi) => (
                  <tr key={`rw_${w.id || wi}`}>
                    <td><b>⚔ {w.nama}</b><div className="hint" style={{ fontSize: 11 }}>{w.rune && RUNE_CATALOG[w.rune] ? RUNE_CATALOG[w.rune].desc : 'Slot kosong'}</div></td>
                    <td style={{ width: 175 }}>
                      <select style={{ padding: '4px 6px', fontSize: 12 }} value={w.rune || ''} onChange={e => socket.emit('player:socket-rune', { code, playerId, kind: 'weapon', index: wi, runeId: e.target.value }, r => r && !r.ok && alert(r.error))}>
                        <option value="">— Tanpa Rune —</option>
                        {runes.map(r => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
                {(sheet?.gears || []).map((g, gi) => (String(g.item || '').trim() ? (
                  <tr key={`rg_${g.key || gi}`}>
                    <td><b>🛡 {g.item}</b> <span className="hint">({g.label})</span><div className="hint" style={{ fontSize: 11 }}>{g.rune && RUNE_CATALOG[g.rune] ? RUNE_CATALOG[g.rune].desc : 'Slot kosong'}</div></td>
                    <td style={{ width: 175 }}>
                      <select style={{ padding: '4px 6px', fontSize: 12 }} value={g.rune || ''} onChange={e => socket.emit('player:socket-rune', { code, playerId, kind: 'gear', index: gi, runeId: e.target.value }, r => r && !r.ok && alert(r.error))}>
                        <option value="">— Tanpa Rune —</option>
                        {runes.map(r => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
                      </select>
                    </td>
                  </tr>
                ) : null))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* C16) POHON BAKAT (TALENT POINTS TIAP 2 LEVEL) */}
      {sub === 'talent' && (
        <div className="col" style={{ gap: 8 }}>
          <div className="between hint" style={{ fontSize: 12 }}>
            <span>Tiap 2 Level membuka 1 Poin Bakat (Klik bakat untuk pasang/lepas bebas!).</span>
            <span className="pill gold">Poin: {myTalents.length} / {maxPts}</span>
          </div>
          <div className="grid-2">
            {branches.map(br => (
              <div key={br} className="col" style={{ padding: 8, borderRadius: 10, background: 'var(--surface-2)', gap: 5 }}>
                <b className="gold" style={{ fontSize: 12 }}>{br}</b>
                {TALENT_TREE.filter(t => t.branch === br).map(nd => {
                  const on = myTalents.includes(nd.id);
                  return (
                    <button key={nd.id} className={`sm ${on ? '' : 'sec'}`} style={{ textAlign: 'left', justifyContent: 'space-between' }}
                      onClick={() => socket.emit('player:toggle-talent', { code, playerId, talentId: nd.id }, r => r && !r.ok && alert(r.error))}>
                      <span>{on ? '✅ ' : '○ '}<b>{nd.name}</b> <span style={{ opacity: 0.85, fontWeight: 400 }}>— {nd.desc}</span></span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* C17) GELAR (TITLES) & ACHIEVEMENT */}
      {sub === 'title' && (
        <div className="col" style={{ gap: 6 }}>
          <div className="between hint" style={{ fontSize: 12 }}>
            <span>Gelar terbuka otomatis dari pencapaianmu di sesi! Pasang 1 gelar aktif untuk bonus ekstra.</span>
            {sheet?.activeTitle && <button className="sm sec" onClick={() => socket.emit('player:equip-title', { code, playerId, titleId: '' })}>Lepas Gelar</button>}
          </div>
          <div className="grid-2">
            {Object.values(TITLE_CATALOG).map(t => {
              const unlocked = myTitles.includes(t.id);
              const equipped = sheet?.activeTitle === t.id;
              return (
                <div key={t.id} className="between" style={{
                  padding: '8px 10px', borderRadius: 9, opacity: unlocked ? 1 : 0.52,
                  background: equipped ? 'rgba(244,214,140,0.14)' : 'var(--surface-2)',
                  border: `1px solid ${equipped ? 'var(--gold-bright)' : 'transparent'}`
                }}>
                  <div>
                    <b>{t.icon} {t.name}</b> {!unlocked && <span className="pill">🔒</span>}
                    <div className="hint" style={{ fontSize: 11 }}>{t.desc}</div>
                  </div>
                  {unlocked && (
                    <button className={`sm ${equipped ? 'sec' : ''}`} onClick={() => socket.emit('player:equip-title', { code, playerId, titleId: equipped ? '' : t.id })}>
                      {equipped ? '✓ Aktif' : 'Pasang'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* C18) BOND / AFFINITY ANTAR PEMAIN */}
      {sub === 'bond' && (
        <div className="col" style={{ gap: 6 }}>
          <p className="hint" style={{ fontSize: 12 }}>Sering Heal, Trade, atau pakai 🌟 Team-Up Duet bersama rekan untuk menaikkan Bond Lv 1–5 (+10% s/d +40% Damage Duet!).</p>
          {myBonds.length === 0 ? (
            <p className="hint">Belum ada ikatan Bond tercatat. Coba Heal, kirim item, atau lakukan Team-Up Duet bersama teman party!</p>
          ) : myBonds.map((b, i) => {
            const otherId = b.a === playerId ? b.b : b.a;
            const lvB = b.lv || 1;
            return (
              <div key={i} className="between" style={{ padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                <div>
                  <b>💞 {nameOf(otherId)}</b> <span className="pill gold">Bond Lv {lvB}</span>
                  <div className="hint" style={{ fontSize: 11.5 }}>Bonus Damage Team-Up Duet: <b>+{(lvB - 1) * 10}%</b> ({b.pts} poin interaksi)</div>
                </div>
                <span style={{ fontSize: 14 }}>{'💖'.repeat(lvB)}{'🤍'.repeat(Math.max(0, 5 - lvB))}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
