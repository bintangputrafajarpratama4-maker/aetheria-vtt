import React from 'react';

function DieSvg({ sides = 20, accent }) {
  const fill = accent === 'nat20' ? '#5c3c09' : accent === 'nat1' ? '#5a131d' : '#1b2646';
  const stroke = accent === 'nat20' ? '#ffe074' : accent === 'nat1' ? '#fb7185' : '#f4d68c';
  if (sides === 4) return <svg width="56" height="56" viewBox="0 0 64 64"><polygon points="32,6 60,54 4,54" fill={fill} stroke={stroke} strokeWidth="2.5" /></svg>;
  if (sides === 6) return <svg width="56" height="56" viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="8" fill={fill} stroke={stroke} strokeWidth="2.5" /></svg>;
  if (sides === 8) return <svg width="56" height="56" viewBox="0 0 64 64"><polygon points="32,4 58,32 32,60 6,32" fill={fill} stroke={stroke} strokeWidth="2.5" /></svg>;
  if (sides === 12) return <svg width="56" height="56" viewBox="0 0 64 64"><polygon points="32,4 56,21 47,50 17,50 8,21" fill={fill} stroke={stroke} strokeWidth="2.5" /></svg>;
  return (
    <svg width="56" height="56" viewBox="0 0 64 64">
      <polygon points="32,3 57,17 57,47 32,61 7,47 7,17" fill={fill} stroke={stroke} strokeWidth="2.5" />
      <polygon points="32,12 50,43 14,43" fill="none" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.2" />
    </svg>
  );
}

export default function DiceOverlay({ rolls, onDismiss }) {
  if (!rolls || !rolls.length) return null;
  return (
    <div className="dice-stage">
      {rolls.map(r => {
        const accent = r.nat20 ? 'nat20' : r.nat1 ? 'nat1' : '';
        return (
          <div key={r._key} className={`dice-card ${accent}`} onClick={() => onDismiss(r._key)}>
            <div style={{ position: 'relative', width: 56, height: 56, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DieSvg sides={r.sides} accent={accent} />
              <span style={{ position: 'absolute', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 20, color: '#fff8e6' }}>
                {r.rawDie ?? r.total}
              </span>
            </div>
            <div>
              <div className="row-wrap" style={{ gap: 6 }}>
                <b className="gold" style={{ fontSize: 13 }}>{r.from}</b>
                {r.label && <span className="pill gold">{r.label}</span>}
                {r.secret && <span className="pill">🔒 Rahasia</span>}
              </div>
              <div className="row" style={{ alignItems: 'baseline', gap: 8, marginTop: 2 }}>
                <span style={{ fontFamily: 'var(--font-title)', fontSize: 28, fontWeight: 900, lineHeight: 1 }}>{r.total}</span>
                <span className="hint">{r.formula} ({r.detail})</span>
              </div>
              {r.nat20 && <div className="pill gold" style={{ marginTop: 4 }}>🌟 NATURAL 20!</div>}
              {r.nat1 && <div className="pill bad" style={{ marginTop: 4 }}>💀 NATURAL 1!</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
