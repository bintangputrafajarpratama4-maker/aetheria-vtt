import React from 'react';
import { ELEM_MAP } from '../lib/rules';

/**
 * A1) Visual Turn Order Strip — compact portrait/icon cards across top of Battle & TV!
 */
export default function TurnOrderBar({ battle, onSelectTarget = null, compact = false }) {
  const entries = Object.values(battle?.entries || {}).sort((a, b) => (b.roll || 0) - (a.roll || 0));
  if (!entries.length) return null;

  return (
    <div style={{
      display: 'flex',
      gap: 7,
      overflowX: 'auto',
      padding: compact ? '6px 8px' : '8px 10px',
      borderRadius: 12,
      background: 'var(--surface-2)',
      border: '1px solid var(--line-soft)',
      marginBottom: 10,
      WebkitOverflowScrolling: 'touch'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingRight: 8, borderRight: '1px solid var(--line-soft)', flexShrink: 0 }}>
        <span style={{ fontSize: 10, fontFamily: 'var(--font-display)', letterSpacing: '0.08em', color: 'var(--gold-bright)' }}>RONDE {battle?.round || 1}</span>
        <span className="hint" style={{ fontSize: 10.5 }}>Urutan</span>
      </div>
      {entries.map(e => {
        const active = battle?.activeId === e.id;
        const hp = Math.max(0, parseFloat(e.hp_current) || 0);
        const mx = Math.max(1, parseFloat(e.hp_max) || 1);
        const pct = Math.min(100, Math.round((hp / mx) * 100));
        const dead = hp <= 0;
        const isEnemy = e.type === 'enemy';
        return (
          <div
            key={e.id}
            onClick={() => onSelectTarget && onSelectTarget(e.id)}
            title={`${e.name} · Init ${e.roll} · HP ${hp}/${mx}${e.shield ? ` · Shield +${e.shield}` : ''}`}
            style={{
              flex: '0 0 auto',
              minWidth: compact ? 104 : 118,
              padding: '6px 8px',
              borderRadius: 10,
              cursor: onSelectTarget ? 'pointer' : 'default',
              opacity: dead ? 0.45 : 1,
              background: active ? 'linear-gradient(135deg, rgba(244,214,140,0.22), rgba(168,85,247,0.16))' : 'var(--surface-3)',
              border: active ? '1.5px solid var(--gold-bright)' : `1px solid ${isEnemy ? 'rgba(251,113,133,0.35)' : 'rgba(56,189,248,0.35)'}`,
              transform: active ? 'translateY(-1px)' : 'none',
              transition: 'transform 0.16s ease'
            }}
          >
            <div className="row" style={{ gap: 6, marginBottom: 4 }}>
              <div style={{
                width: 24, height: 24, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
                display: 'grid', placeItems: 'center', fontSize: 12,
                background: isEnemy ? 'rgba(225,29,72,0.3)' : 'rgba(56,189,248,0.25)',
                border: `1px solid ${isEnemy ? '#fb7185' : '#38bdf8'}`
              }}>
                {e.portrait ? <img src={e.portrait} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (e.isSummon ? '🐾' : (isEnemy ? '👹' : '🛡'))}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: active ? 'var(--gold-bright)' : 'inherit' }}>
                  {active ? '▶ ' : ''}{e.name}
                </div>
                <div className="hint" style={{ fontSize: 10 }}>
                  Init {e.roll}{e.element ? ` · ${ELEM_MAP[e.element]?.icon || ''}` : ''}{(e.shield || 0) > 0 ? ` · 🔵${e.shield}` : ''}
                </div>
              </div>
            </div>
            <div className="bar-track" style={{ height: 5 }}>
              <div className="bar-fill" style={{ width: `${pct}%`, background: isEnemy ? '#fb7185' : '#4ade80' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
