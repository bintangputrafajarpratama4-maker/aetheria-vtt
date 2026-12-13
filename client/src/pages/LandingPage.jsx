import React, { useEffect, useState } from 'react';
import { socket } from '../lib/socket';
import { unlockAudio } from '../lib/audio';

export default function LandingPage({ theme, onToggleTheme, onEnter }) {
  const [mode, setMode] = useState('choose'); // choose | dm | player
  const [dmName, setDmName] = useState(() => localStorage.getItem('aetheria_dm_name') || '');
  const [dmCode, setDmCode] = useState(() => localStorage.getItem('aetheria_dm_code') || '');
  const [pName, setPName] = useState(() => localStorage.getItem('aetheria_pl_name') || '');
  const [pCode, setPCode] = useState(() => localStorage.getItem('aetheria_pl_code') || '');
  const [err, setErr] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('join');
    if (q) { setPCode(q.toUpperCase().slice(0, 5)); setMode('player'); }
  }, []);

  const createSession = () => {
    unlockAudio();
    const nm = dmName.trim() || 'Dungeon Master';
    socket.emit('dm:create-session', { dmName: nm }, (res) => {
      if (!res?.ok) return setErr(res?.error || 'Gagal membuat sesi.');
      localStorage.setItem('aetheria_dm_code', res.code);
      localStorage.setItem('aetheria_dm_name', nm);
      onEnter({ role: 'dm', code: res.code, state: res.state });
    });
  };

  const rejoinDM = (c = dmCode, n = dmName) => {
    unlockAudio();
    socket.emit('dm:rejoin-session', { code: c.trim().toUpperCase(), dmName: n.trim() }, (res) => {
      if (!res?.ok) return setErr(res?.error || 'Gagal lanjutkan sesi.');
      localStorage.setItem('aetheria_dm_code', res.code);
      localStorage.setItem('aetheria_dm_name', n.trim());
      onEnter({ role: 'dm', code: res.code, state: res.state });
    });
  };

  const joinPlayer = (c = pCode, n = pName) => {
    unlockAudio();
    const code = c.trim().toUpperCase(), name = n.trim();
    if (!code || !name) return setErr('Isi nama dan kode sesi dulu.');
    const savedPid = localStorage.getItem('aetheria_pid_' + code) || null;
    socket.emit('player:join-session', { code, name, playerId: savedPid }, (res) => {
      if (!res?.ok) return setErr(res?.error || 'Gagal gabung sesi.');
      localStorage.setItem('aetheria_pl_code', res.code);
      localStorage.setItem('aetheria_pl_name', name);
      localStorage.setItem('aetheria_pid_' + res.code, res.playerId);
      onEnter({ role: 'player', code: res.code, playerId: res.playerId, state: res.state });
    });
  };

  const savedDmCode = localStorage.getItem('aetheria_dm_code');
  const savedDmName = localStorage.getItem('aetheria_dm_name');
  const savedPlCode = localStorage.getItem('aetheria_pl_code');
  const savedPlName = localStorage.getItem('aetheria_pl_name');

  return (
    <div className="landing-wrap">
      <div className="landing-card">
        <div className="between" style={{ marginBottom: 8 }}>
          <span className="pill gold">✦ AETHERIA VTT 2.0 ✦</span>
          <button className="sm sec" onClick={onToggleTheme}>{theme === 'dark' ? '☀ Mode Siang' : '🌙 Mode Malam'}</button>
        </div>

        <div className="crest">⚔</div>
        <h1 className="hero-title">AETHERIA VTT</h1>
        <p className="hint" style={{ marginTop: 4 }}>Hybrid JRPG × D&amp;D Ringan · React + Socket.IO 60 FPS</p>

        <div className="row" style={{ justifyContent: 'center', margin: '12px 0 16px', fontSize: 17 }}>
          {['🔥', '❄', '💨', '⛰', '⚡', '🌊', '✨', '🌑'].map((e, i) => (
            <span key={i} className="pill" style={{ padding: '4px 7px' }}>{e}</span>
          ))}
        </div>

        {(savedDmCode || savedPlCode) && mode === 'choose' && (
          <div className="between" style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)', marginBottom: 14, textAlign: 'left' }}>
            <div>
              <b className="gold" style={{ fontSize: 13 }}>✨ Lanjutkan Sesi Terakhir</b>
              <div className="hint" style={{ fontSize: 12 }}>Masuk 1-klik tanpa ketik ulang.</div>
            </div>
            <div className="row-wrap">
              {savedDmCode && savedDmName && <button className="sm" onClick={() => rejoinDM(savedDmCode, savedDmName)}>🐉 DM: {savedDmCode}</button>}
              {savedPlCode && savedPlName && <button className="sm sec" onClick={() => joinPlayer(savedPlCode, savedPlName)}>🛡 {savedPlName} ({savedPlCode})</button>}
            </div>
          </div>
        )}

        {mode === 'choose' && (
          <>
            <div className="role-grid">
              <button className="role-tile" onClick={() => { setErr(''); setMode('dm'); }}>
                <span style={{ fontSize: 38 }}>🐉</span>
                <b className="gold" style={{ fontSize: 18 }}>Dungeon Master</b>
                <span className="hint">Peta, Boss Bar, Evolusi Kelas, Cuaca &amp; Soundboard</span>
              </button>
              <button className="role-tile" onClick={() => { setErr(''); setMode('player'); }}>
                <span style={{ fontSize: 38 }}>🛡</span>
                <b style={{ fontSize: 18, color: '#38bdf8' }}>Player</b>
                <span className="hint">Hero Sheet, Stat Scaling, Battle JRPG &amp; Dadu</span>
              </button>
            </div>
            <div style={{ marginTop: 14 }}>
              <button className="sm sec" onClick={() => onEnter({ role: 'tv', code: '' })}>📺 Buka Layar TV (Tampilan Proyektor / Monitor Besar)</button>
            </div>
          </>
        )}

        {mode === 'dm' && (
          <div className="col" style={{ textAlign: 'left', maxWidth: 420, margin: '8px auto 0' }}>
            <h3 className="gold">🐉 Masuk sebagai Dungeon Master</h3>
            <div><label className="lbl">Nama DM</label><input value={dmName} onChange={e => setDmName(e.target.value)} placeholder="cth. Kak Rio" /></div>
            <button onClick={createSession}>✨ Buat Sesi Baru</button>
            <div className="hint" style={{ textAlign: 'center' }}>— atau lanjutkan sesi lama —</div>
            <div><label className="lbl">Kode Sesi (5 huruf)</label><input value={dmCode} maxLength={5} style={{ textTransform: 'uppercase' }} onChange={e => setDmCode(e.target.value.toUpperCase())} placeholder="cth. K7X2P" /></div>
            <button className="sec" onClick={() => rejoinDM()}>Lanjutkan Sesi</button>
            {err && <p style={{ color: '#fb7185', fontSize: 13 }}>{err}</p>}
            <button className="ghost sm" onClick={() => setMode('choose')}>← Kembali</button>
          </div>
        )}

        {mode === 'player' && (
          <div className="col" style={{ textAlign: 'left', maxWidth: 420, margin: '8px auto 0' }}>
            <h3 style={{ color: '#38bdf8' }}>🛡 Gabung sebagai Player</h3>
            <div><label className="lbl">Nama Karakter / Kamu</label><input value={pName} onChange={e => setPName(e.target.value)} placeholder="cth. Arwen" /></div>
            <div><label className="lbl">Kode Sesi dari DM</label><input value={pCode} maxLength={5} style={{ textTransform: 'uppercase' }} onChange={e => setPCode(e.target.value.toUpperCase())} onKeyDown={e => e.key === 'Enter' && joinPlayer()} placeholder="cth. K7X2P" /></div>
            <button onClick={() => joinPlayer()}>⚔ Gabung Sesi</button>
            {err && <p style={{ color: '#fb7185', fontSize: 13 }}>{err}</p>}
            <button className="ghost sm" onClick={() => setMode('choose')}>← Kembali</button>
          </div>
        )}
      </div>
    </div>
  );
}
