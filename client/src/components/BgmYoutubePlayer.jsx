import React, { useEffect, useRef, useState } from 'react';
import { isSfxEnabled } from '../lib/audio';

/**
 * Floating YouTube BGM Player — syncs across DM, Player, and TV View!
 * Minimized by default into a compact pill so it never blocks the Battle Map,
 * while still allowing 1-click expand if the browser needs a click to play/unmute.
 */
export default function BgmYoutubePlayer({ bgm }) {
  const [expanded, setExpanded] = useState(false);
  const [localMuted, setLocalMuted] = useState(false);
  const iframeRef = useRef(null);

  const active = !!(bgm && bgm.track === 'youtube' && bgm.youtubeId && isSfxEnabled());
  const volPct = Math.round(Math.max(5, Math.min(100, (bgm?.volume ?? 0.45) * 100)));

  // Sinkronkan volume YouTube IFrame saat DM menggeser slider Volume
  useEffect(() => {
    if (!active || !iframeRef.current) return;
    const sendCmd = (func, args = []) => {
      try {
        iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      } catch (_) {}
    };
    const t = setTimeout(() => {
      sendCmd('setVolume', [localMuted ? 0 : volPct]);
    }, 600);
    return () => clearTimeout(t);
  }, [active, volPct, localMuted, bgm?.youtubeId]);

  if (!active) return null;

  const ytId = bgm.youtubeId;
  const embedSrc = `https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&playlist=${ytId}&enablejsapi=1&rel=0`;

  return (
    <div style={{
      position: 'fixed', left: 12, bottom: 56, zIndex: 72,
      background: 'var(--surface)', border: '1px solid var(--gold-bright)', borderRadius: 12,
      boxShadow: 'var(--shadow)', padding: '6px 10px', width: expanded ? 286 : 'auto', maxWidth: '92vw'
    }}>
      <div className="between" style={{ gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-bright)', maxWidth: 165, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          ▶️ {bgm.label || 'YouTube BGM'}
        </span>
        <div className="row" style={{ gap: 4 }}>
          <button className="sm sec" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setLocalMuted(m => !m)} title="Mute/Unmute YouTube di perangkat ini">
            {localMuted ? '🔇' : '🔊'}
          </button>
          <button className="sm sec" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setExpanded(e => !e)} title="Tampilkan / Sembunyikan pemutar YouTube">
            {expanded ? '▾' : '▴'}
          </button>
        </div>
      </div>

      {/* Keep iframe mounted (small when collapsed so audio keeps playing smoothly!) */}
      <div style={{
        marginTop: expanded ? 6 : 0,
        height: expanded ? 150 : 1,
        width: expanded ? '100%' : 1,
        opacity: expanded ? 1 : 0.01,
        overflow: 'hidden',
        borderRadius: 8
      }}>
        <iframe
          ref={iframeRef}
          key={ytId}
          title="Aetheria YouTube BGM"
          src={embedSrc}
          width="264"
          height="148"
          frameBorder="0"
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      </div>
    </div>
  );
}
