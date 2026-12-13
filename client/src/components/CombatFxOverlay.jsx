import React from 'react';

const FX_THEME = {
  fire: { color: '#fb923c', glow: '#ef4444', icon: '🔥' },
  ice: { color: '#7dd3fc', glow: '#38bdf8', icon: '❄' },
  lightning: { color: '#fde047', glow: '#f59e0b', icon: '⚡' },
  water: { color: '#38bdf8', glow: '#0284c7', icon: '🌊' },
  wind: { color: '#6ee7b7', glow: '#10b981', icon: '💨' },
  earth: { color: '#fcd34d', glow: '#b45309', icon: '⛰' },
  light: { color: '#fef08a', glow: '#facc15', icon: '✨' },
  dark: { color: '#d8b4fe', glow: '#9333ea', icon: '🌑' },
  heal: { color: '#4ade80', glow: '#16a34a', icon: '💚' },
  shield: { color: '#38bdf8', glow: '#0ea5e9', icon: '🔵' },
  break: { color: '#fb7185', glow: '#38bdf8', icon: '💥' },
  buff: { color: '#fde047', glow: '#22c55e', icon: '✨' },
  debuff: { color: '#f472b6', glow: '#9333ea', icon: '☠' },
  slash: { color: '#f8fafc', glow: '#fb7185', icon: '⚔' }
};

export function fxThemeOf(fxType, element) {
  return FX_THEME[fxType] || FX_THEME[element] || FX_THEME.slash;
}

/**
 * Reusable Elemental Impact SVG rendered directly over a Battle Map token!
 * Pure CSS transform/opacity animations = locked 60 FPS, zero idle cost.
 */
export function TokenImpactVfx({ fx }) {
  const th = fxThemeOf(fx.fxType, fx.element);
  const t = fx.fxType || 'slash';
  const isCrit = !!fx.crit || !!fx.isUltimate;
  const isHeal = t === 'heal' || (fx.amount > 0 && t !== 'shield' && t !== 'buff');
  const numTxt = !fx.hit
    ? 'MISS!'
    : (t === 'shield' ? `+${Math.abs(fx.amount || 0)} SHIELD`
      : (t === 'buff' || t === 'debuff' ? (fx.badge || fx.label || '')
        : (fx.amount < 0 ? `${fx.amount}` : `+${fx.amount}`)));

  return (
    <div className={`tok-vfx-anchor ${isCrit ? 'is-crit' : ''}`} style={{ '--fx-c': th.color, '--fx-g': th.glow }}>
      {/* Elemental / Tactical SVG Burst */}
      <svg className={`vfx-svg vfx-${t}`} viewBox="-60 -60 120 120">
        {/* Expanding shockwave ring */}
        <circle className="vfx-ring" cx="0" cy="0" r="18" fill="none" stroke={th.color} strokeWidth={isCrit ? 4 : 2.5} />

        {/* Physical / Slash / Counter: Anime diagonal katana arc */}
        {(t === 'slash' || t === 'break') && (
          <>
            <path className="vfx-slash-arc" d="M -46 34 Q -6 -10 46 -38" fill="none" stroke={th.color} strokeWidth={isCrit ? 8 : 5.5} strokeLinecap="round" />
            <path className="vfx-slash-arc2" d="M -34 -34 Q 4 2 38 36" fill="none" stroke={th.glow} strokeWidth={isCrit ? 5 : 3} strokeLinecap="round" />
          </>
        )}

        {/* Fire: Flame burst petals */}
        {t === 'fire' && (
          <g className="vfx-burst">
            {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
              <path key={deg} transform={`rotate(${deg})`} d="M 0 -10 L 6 -36 L 0 -48 L -6 -36 Z" fill={deg % 90 === 0 ? '#fb923c' : '#ef4444'} />
            ))}
          </g>
        )}

        {/* Ice: 6-point crystalline frost shatter */}
        {t === 'ice' && (
          <g className="vfx-burst">
            {[0, 60, 120, 180, 240, 300].map(deg => (
              <polygon key={deg} transform={`rotate(${deg})`} points="0,-12 5,-32 0,-50 -5,-32" fill="#bae6fd" stroke="#38bdf8" strokeWidth="1.5" />
            ))}
          </g>
        )}

        {/* Lightning: Jagged thunderbolt strike */}
        {t === 'lightning' && (
          <polyline className="vfx-bolt" points="6,-56 -12,-14 6,-12 -14,26 8,24 -4,52" fill="none" stroke="#fef08a" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round" />
        )}

        {/* Water / Wind: Swirling arcs */}
        {(t === 'water' || t === 'wind') && (
          <g className="vfx-spin">
            <path d="M -34 0 A 34 34 0 0 1 18 -29" fill="none" stroke={th.color} strokeWidth="5" strokeLinecap="round" />
            <path d="M 34 0 A 34 34 0 0 1 -18 29" fill="none" stroke={th.glow} strokeWidth="5" strokeLinecap="round" />
          </g>
        )}

        {/* Shield: Glowing Hexagonal Barrier Dome */}
        {t === 'shield' && (
          <polygon className="vfx-hex" points="0,-42 36,-21 36,21 0,42 -36,21 -36,-21" fill="rgba(56,189,248,0.22)" stroke="#7dd3fc" strokeWidth="3.5" />
        )}

        {/* Heal / Light: Divine Cross + Rising Sparkles */}
        {(t === 'heal' || t === 'light' || t === 'buff') && (
          <g className="vfx-rise">
            <rect x="-4" y="-38" width="8" height="76" rx="4" fill={th.color} opacity="0.85" />
            <rect x="-26" y="-4" width="52" height="8" rx="4" fill={th.color} opacity="0.85" />
            <circle cx="-24" cy="-22" r="4" fill="#fff" />
            <circle cx="26" cy="-16" r="3.5" fill={th.color} />
            <circle cx="18" cy="22" r="3" fill="#fff" />
          </g>
        )}

        {/* Dark / Debuff: Shadow Vortex */}
        {(t === 'dark' || t === 'debuff') && (
          <g className="vfx-spin">
            <circle cx="0" cy="0" r="26" fill="none" stroke="#c084fc" strokeWidth="4" strokeDasharray="14 10" />
            <circle cx="0" cy="0" r="14" fill="rgba(147,51,234,0.35)" stroke="#f43f5e" strokeWidth="2.5" />
          </g>
        )}
      </svg>

      {/* Floating Damage / Heal / Shield / Status Number */}
      <div className={`vfx-float-num ${!fx.hit ? 'miss' : (t === 'shield' ? 'shield' : (isHeal ? 'heal' : (isCrit ? 'crit' : 'dmg')))}`}>
        {isCrit && fx.hit && <span className="vfx-crit-tag">💢 CRIT!</span>}
        <span>{numTxt}</span>
        {fx.badge && t !== 'buff' && t !== 'debuff' && t !== 'shield' && (
          <span className="vfx-sub-badge">{fx.badge}</span>
        )}
      </div>
    </div>
  );
}

/**
 * Persona 5 / Honkai: Star Rail style Skill Cut-In Ribbon Overlay!
 * Renders cleanly at top-center for ~1.15s on Skills, Crits, Ultimates, Reactions, Counter, Reflect, Shield Break.
 */
export default function CombatFxOverlay({ banner }) {
  if (!banner) return null;
  const th = fxThemeOf(banner.fxType, banner.element);
  const isBig = !!banner.isUltimate || !!banner.crit || banner.fxType === 'break';

  return (
    <div className={`fx-cutin-wrap ${isBig ? 'big' : ''}`} style={{ '--fx-c': th.color, '--fx-g': th.glow }} key={banner._key}>
      {isBig && <div className="fx-screen-flash" />}
      <div className="fx-cutin-ribbon">
        <div className="fx-cutin-stripe" />
        <div className="fx-cutin-body">
          <div className="fx-cutin-kicker">
            <span>{th.icon} {banner.actorName}</span>
            {banner.targetName && <span className="fx-cutin-arrow">▸ {banner.targetName}</span>}
          </div>
          <div className="fx-cutin-title">
            <span>{banner.label || 'SERANGAN'}</span>
            {banner.badge && <span className="fx-cutin-pill">{banner.badge}</span>}
            {banner.crit && !String(banner.badge || '').includes('CRIT') && <span className="fx-cutin-pill crit">💢 CRITICAL!</span>}
          </div>
        </div>
        {banner.hit && banner.amount !== 0 && banner.fxType !== 'buff' && banner.fxType !== 'debuff' && (
          <div className={`fx-cutin-val ${banner.fxType === 'shield' ? 'shield' : (banner.amount > 0 ? 'heal' : 'dmg')}`}>
            {banner.fxType === 'shield' ? `+${Math.abs(banner.amount)}` : (banner.amount > 0 ? `+${banner.amount}` : banner.amount)}
          </div>
        )}
      </div>
    </div>
  );
}
