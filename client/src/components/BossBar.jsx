import React from 'react';
import { socket } from '../lib/socket';

export default function BossBar({ boss, isDM, code = '', playerId = '', onNextPhase, onEdit, onHide }) {
  if (!boss || !boss.visible) return null;
  const cur = Math.max(0, parseFloat(boss.hp_current) || 0);
  const mx = Math.max(1, parseFloat(boss.hp_max) || 1);
  const pct = Math.max(0, Math.min(100, (cur / mx) * 100));
  const phase = boss.phase || 1;
  const maxPhase = boss.maxPhase || 1;
  const parts = Array.isArray(boss.parts) ? boss.parts : [];

  const addPart = () => {
    const name = prompt('Nama Bagian Tubuh Boss (cth. Sayap Bara / Perisai Lengan):');
    if (!name || !name.trim()) return;
    const hp = prompt('HP Bagian Tubuh:', '40');
    const dropItem = prompt('Material Langka saat hancur (cth. Dragon Wing):', 'Dragon Core');
    socket.emit('dm:boss-part-add', { code, part: { name: name.trim(), hp_max: Number(hp) || 40, debuffType: 'def_down', dropItem: dropItem || 'Boss Core' } });
  };

  return (
    <div className="boss-bar" data-color={boss.color || 'crimson'}>
      <div className="between">
        <div>
          <div className="boss-title">👑 {boss.title}{cur <= 0 ? ' — ⚔ DIKALAHKAN' : ''}</div>
          {boss.subtitle && <div className="hint" style={{ fontStyle: 'italic' }}>{boss.subtitle}</div>}
        </div>
        <div className="row-wrap">
          {maxPhase > 1 && <span className="pill gold">FASE {phase}/{maxPhase}</span>}
          <b style={{ fontFamily: 'var(--font-display)' }}>{Math.round(cur)} / {Math.round(mx)} HP</b>
          {isDM && (
            <>
              {code && <button className="sm sec" onClick={addPart} title="Tambah bagian tubuh Boss yang bisa dihancurkan">+ Bagian</button>}
              {phase < maxPhase && <button className="sm" onClick={onNextPhase}>⚡ Fase {phase + 1}</button>}
              <button className="sm sec" onClick={onEdit}>⚙</button>
              <button className="sm danger" onClick={onHide}>✕</button>
            </>
          )}
        </div>
      </div>
      <div className="boss-track">
        <div className="boss-fill" style={{ width: `${pct.toFixed(1)}%` }} />
      </div>

      {/* A3) Boss Multi-Bagian (Breakable Parts!) */}
      {parts.length > 0 && (
        <div className="row-wrap" style={{ gap: 6, marginTop: 8 }}>
          {parts.map(pt => {
            const pCur = Math.max(0, parseFloat(pt.hp_current) || 0);
            const pMx = Math.max(1, parseFloat(pt.hp_max) || 1);
            const pPct = Math.round((pCur / pMx) * 100);
            return (
              <div key={pt.id} style={{
                flex: '1 1 170px', padding: '5px 8px', borderRadius: 8,
                background: pt.broken ? 'rgba(15,23,42,0.55)' : 'rgba(7,11,24,0.68)',
                border: `1px solid ${pt.broken ? 'rgba(148,163,184,0.25)' : 'rgba(251,146,60,0.45)'}`,
                opacity: pt.broken ? 0.6 : 1
              }}>
                <div className="between" style={{ fontSize: 11.5, gap: 4 }}>
                  <span><b>{pt.broken ? '💥 ' : '🎯 '}{pt.name}</b></span>
                  <div className="row" style={{ gap: 4 }}>
                    <span className="hint">{pt.broken ? 'HANCUR' : `${pCur}/${pMx}`}</span>
                    {!pt.broken && code && !isDM && playerId && (
                      <button className="sm" style={{ padding: '1px 6px', fontSize: 10.5 }} onClick={() => {
                        socket.emit('battle:attack-part', { code, playerId, partId: pt.id, formula: '2d8+3' }, r => { if (r && !r.ok) alert(r.error); });
                      }}>⚔ Incar</button>
                    )}
                    {isDM && code && (
                      <button className="sm danger" style={{ padding: '1px 5px', fontSize: 10 }} onClick={() => socket.emit('dm:boss-part-delete', { code, partId: pt.id })}>✕</button>
                    )}
                  </div>
                </div>
                <div className="bar-track" style={{ height: 4, marginTop: 4 }}>
                  <div className="bar-fill" style={{ width: `${pPct}%`, background: '#fb923c' }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
