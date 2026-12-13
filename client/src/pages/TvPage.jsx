import React, { useEffect, useState } from 'react';
import { socket } from '../lib/socket';
import { isSfxEnabled, setSfxEnabled, unlockAudio } from '../lib/audio';
import BattleMap from '../components/BattleMap';
import BossBar from '../components/BossBar';
import TurnOrderBar from '../components/TurnOrderBar';
import WorldClockBar from '../components/WorldClockBar';
import DiceOverlay from '../components/DiceOverlay';
import SkillCheckUI from '../components/SkillCheckUI';
import TableToolsUI from '../components/TableToolsUI';

export default function TvPage({ initialCode, state, onJoined, diceRolls, onDismissDice, pings, combatFx, aoeFx, mvp, onDismissMvp, splash, onExit }) {
  const [codeInput, setCodeInput] = useState(initialCode || localStorage.getItem('aetheria_tv_code') || '');
  const [err, setErr] = useState('');
  const [showSide, setShowSide] = useState(true);

  const joinTv = (c = codeInput) => {
    const clean = c.trim().toUpperCase();
    if (clean.length < 4) return setErr('Masukkan kode sesi 5 karakter.');
    unlockAudio();
    socket.emit('tv:join', { code: clean }, (res) => {
      if (!res?.ok) return setErr(res?.error || 'Sesi tidak ditemukan.');
      localStorage.setItem('aetheria_tv_code', clean);
      onJoined(clean, res.state);
    });
  };

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('code');
    if (q && !state) joinTv(q);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
      } else if (e.key.toLowerCase() === 's') setShowSide(s => !s);
      else if (e.key.toLowerCase() === 'm') setSfxEnabled(!isSfxEnabled());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!state) {
    return (
      <div className="landing-wrap">
        <div className="landing-card" style={{ maxWidth: 380 }}>
          <h2 className="gold">📺 Layar TV — Aetheria VTT</h2>
          <p className="hint" style={{ margin: '6px 0 12px' }}>Masukkan kode sesi dari DM untuk tampilan bersama baca-saja.</p>
          <input value={codeInput} maxLength={5} style={{ textAlign: 'center', fontSize: 22, letterSpacing: '0.28em', textTransform: 'uppercase' }}
            onChange={e => setCodeInput(e.target.value.toUpperCase())} onKeyDown={e => e.key === 'Enter' && joinTv()} placeholder="KODE" />
          <button style={{ width: '100%', marginTop: 10 }} onClick={() => joinTv()}>Tampilkan Layar TV</button>
          {err && <p style={{ color: '#fb7185', marginTop: 8 }}>{err}</p>}
          <button className="ghost sm" style={{ marginTop: 10 }} onClick={onExit}>← Kembali</button>
        </div>
      </div>
    );
  }

  const order = Object.values(state.battle?.entries || {}).sort((a, b) => (b.roll || 0) - (a.roll || 0));
  const sc = state.story?.scene;
  const dlg = state.story?.dialogue;

  return (
    <div className="tv-root" onClick={unlockAudio}>
      <div className="tv-main">
        <div style={{ position: 'fixed', left: 14, top: 12, zIndex: 40 }} className="row">
          <span className="pill gold">📺 TV · {state.code}</span>
          <span className="hint">F=Fullscreen · S=Sidebar · M=Suara</span>
        </div>

        <div style={{ width: '100%', maxWidth: 1320 }}>
          <WorldClockBar code={state.code} role="tv" worldClock={state.worldClock} partyFame={state.partyFame} campBuff={state.campBuff} pvpMode={state.pvpMode} partyVehicle={state.partyVehicle} />
          <TurnOrderBar battle={state.battle} compact />
          <BossBar boss={state.bossBar} isDM={false} />
          <BattleMap
            code={state.code} role="tv" map={state.map} maps={state.maps} activeMapId={state.activeMapId}
            battle={state.battle} players={state.players} atmosphere={state.atmosphere} pings={pings} combatFx={combatFx} aoeFx={aoeFx}
          />
        </div>

        {sc?.active && (
          <div className="modal-bg" style={{ zIndex: 60 }}>
            <div style={{ maxWidth: 860, textAlign: 'center', padding: 24 }}>
              {sc.imageUrl && <img src={sc.imageUrl} alt="" style={{ maxWidth: '80vw', maxHeight: '48vh', borderRadius: 12, marginBottom: 14 }} />}
              <h1 className="hero-title">{sc.title}</h1>
              <p style={{ fontSize: 22, marginTop: 8, color: '#eef3ff' }}>{sc.desc}</p>
            </div>
          </div>
        )}

        {dlg?.active && (
          <div style={{ position: 'fixed', left: '50%', bottom: 26, transform: 'translateX(-50%)', width: 'min(900px, 90vw)', padding: '14px 20px', borderRadius: 14, background: '#0e1528', border: '2px solid #f4d68c', zIndex: 55, display: 'flex', gap: 14, alignItems: 'center' }}>
            {dlg.portrait && <img src={dlg.portrait} alt="" style={{ width: 76, height: 76, borderRadius: 10, objectFit: 'cover' }} />}
            <div>
              <div className="gold" style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800 }}>{dlg.npcName}</div>
              <div style={{ fontSize: 20, marginTop: 2 }}>{dlg.text}</div>
            </div>
          </div>
        )}
      </div>

      {showSide && (
        <aside className="tv-side">
          <h3 className="gold">⚔ Urutan Giliran (Ronde {state.battle?.round || 1})</h3>
          {order.length === 0 && <p className="hint">Belum ada battle aktif.</p>}
          {order.map(e => {
            const pct = Math.max(0, Math.min(100, ((parseFloat(e.hp_current) || 0) / Math.max(1, parseFloat(e.hp_max) || 1)) * 100));
            return (
              <div key={e.id} className={`tv-entry ${state.battle?.activeId === e.id ? 'active' : ''}`}>
                <div className="between">
                  <b>{state.battle?.activeId === e.id ? '▶ ' : ''}{e.isSummon ? '🐾 ' : ''}{e.name}</b>
                  <span className="pill">{e.isSummon && e.summonRounds > 0 ? `⏳${e.summonRounds}r` : e.roll}</span>
                </div>
                <div className="bar-track" style={{ marginTop: 6, height: 7 }}><div className="bar-fill hp" style={{ width: `${pct}%` }} /></div>
                <div className="between hint" style={{ marginTop: 3, fontSize: 12 }}>
                  <span>
                    HP {e.hp_current}/{e.hp_max}{(e.shield || 0) > 0 ? ` · 🔵+${e.shield}` : ''}
                    {(parseFloat(e.hp_current) || 0) <= 0 && e.type !== 'enemy' && (
                      <b style={{ color: '#fb7185', marginLeft: 5 }}>
                        💀 {e.deathSaves ? (e.deathSaves.status === 'dead' ? 'GUGUR' : e.deathSaves.status === 'stabilized' ? 'STABIL' : `${e.deathSaves.ok}✓/${e.deathSaves.fail}✕`) : 'SEKARAT'}
                      </b>
                    )}
                  </span>
                  <span>{e.aura ? `✨ ${e.aura}` : ''}</span>
                </div>
                {(e.effects || []).length > 0 && (
                  <div className="row-wrap" style={{ gap: 4, marginTop: 5 }}>
                    {e.effects.map(ef => (
                      <span key={ef.id} className={`pill ${ef.kind === 'debuff' ? 'bad' : 'ok'}`} style={{ fontSize: 10.5 }}>
                        {ef.icon} {ef.name} ({ef.rounds}r)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </aside>
      )}

      <DiceOverlay rolls={diceRolls} onDismiss={onDismissDice} />
      <SkillCheckUI code={state.code} role="tv" check={state.activeCheck} />
      <TableToolsUI code={state.code} role="tv" timer={state.timer} poll={state.poll} chest={state.activeChest} lockpick={state.activeLockpick} mvp={mvp} onDismissMvp={onDismissMvp} />
      {splash && (
        <div className="splash-bg">
          <div className="splash-inner">
            <div className="gold" style={{ letterSpacing: '0.2em', fontSize: 13 }}>{splash.kicker}</div>
            <h1 className="hero-title" style={{ marginTop: 4 }}>{splash.title}</h1>
            {splash.sub && <p className="hint" style={{ fontSize: 18, marginTop: 4 }}>{splash.sub}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
