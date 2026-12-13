import React, { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';
import { playSfx, unlockAudio } from '../lib/audio';

const PRESETS = [
  { name: '☀ Cerah', atmo: { weather: 'none', intensity: 50, tint: 'none' }, layers: { rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 } },
  { name: '🌧 Hujan Senja', atmo: { weather: 'rain', intensity: 65, tint: 'sunset' }, layers: { rain: 0.55, fire: 0, wind: 0.15, cave: 0, tavern: 0 } },
  { name: '⛈ Badai Malam', atmo: { weather: 'storm', intensity: 85, tint: 'night' }, layers: { rain: 0.85, fire: 0, wind: 0.5, cave: 0, tavern: 0 } },
  { name: '❄ Salju', atmo: { weather: 'snow', intensity: 75, tint: 'night' }, layers: { rain: 0, fire: 0, wind: 0.65, cave: 0, tavern: 0 } },
  { name: '🔥 Api Unggun', atmo: { weather: 'embers', intensity: 45, tint: 'night' }, layers: { rain: 0, fire: 0.75, wind: 0.18, cave: 0, tavern: 0 } },
  { name: '🌋 Boss / Naga', atmo: { weather: 'embers', intensity: 90, tint: 'crimson' }, layers: { rain: 0, fire: 0.6, wind: 0.2, cave: 0.35, tavern: 0 } },
  { name: '🕳 Gua Gelap', atmo: { weather: 'fog', intensity: 70, tint: 'arcane' }, layers: { rain: 0, fire: 0, wind: 0.15, cave: 0.75, tavern: 0 } },
  { name: '🍺 Tavern', atmo: { weather: 'none', intensity: 50, tint: 'sunset' }, layers: { rain: 0, fire: 0.35, wind: 0, cave: 0, tavern: 0.7 } }
];

export function AtmoModal({ code, atmosphere, ambience, bgm, customBgm = [], onClose }) {
  const [atmo, setAtmo] = useState(atmosphere || { weather: 'none', intensity: 60, tint: 'none' });
  const [amb, setAmb] = useState(ambience || { layers: { rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 }, master: 0.7 });
  const [music, setMusic] = useState(bgm || { track: 'none', volume: 0.45, customUrl: '', youtubeId: '', label: '' });
  const [ytName, setYtName] = useState('');
  const [ytUrl, setYtUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const pushAtmo = (next) => { setAtmo(next); socket.emit('dm:atmosphere-set', { code, atmosphere: next }); };
  const pushAmb = (next) => { unlockAudio(); setAmb(next); socket.emit('dm:ambience-set', { code, layers: next.layers, master: next.master }); };
  const pushBgm = (next) => {
    unlockAudio();
    setMusic(next);
    socket.emit('dm:bgm-set', { code, ...next }, r => { if (r && !r.ok && r.error) alert(r.error); });
  };

  const uploadAudioFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 17 * 1024 * 1024) { alert('File audio terlalu besar (maksimal 17 MB).'); e.target.value = ''; return; }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/upload-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: f.name, dataUrl: reader.result })
        });
        const data = await res.json();
        if (!data.ok) return alert(data.error || 'Upload gagal.');
        const cleanName = f.name.replace(/\.[^.]+$/, '');
        socket.emit('dm:bgm-library-save', { code, name: cleanName, kind: 'upload', url: data.url });
        pushBgm({ track: 'upload', volume: music.volume ?? 0.45, customUrl: data.url, youtubeId: '', label: cleanName });
      } catch (err) {
        alert('Gagal mengunggah audio: ' + err.message);
      } finally {
        setUploading(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(f);
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
        <div className="card-head">🌦 Atmosfer Peta &amp; Soundboard Offline (0 MB)</div>
        <label className="lbl">⚡ Preset Suasana 1-Klik</label>
        <div className="row-wrap" style={{ marginBottom: 10 }}>
          {PRESETS.map(p => (
            <button key={p.name} className="chip" onClick={() => { pushAtmo(p.atmo); pushAmb({ layers: p.layers, master: amb.master }); }}>{p.name}</button>
          ))}
        </div>

        <label className="lbl">🌧 Cuaca Peta &amp; Filter Suasana</label>
        <div className="row-wrap" style={{ marginBottom: 8 }}>
          {[['none', '☀ Cerah'], ['rain', '🌧 Hujan'], ['storm', '⛈ Badai'], ['snow', '❄ Salju'], ['embers', '🔥 Bara'], ['fog', '🌫 Kabut'], ['petals', '🍂 Daun']].map(([k, l]) => (
            <button key={k} className={`chip ${atmo.weather === k ? 'active' : ''}`} onClick={() => pushAtmo({ ...atmo, weather: k })}>{l}</button>
          ))}
        </div>
        <div className="row-wrap" style={{ marginBottom: 10 }}>
          {[['none', 'Normal'], ['sunset', '🌅 Senja'], ['night', '🌙 Malam'], ['crimson', '🩸 Boss'], ['arcane', '🔮 Arcane'], ['toxic', '☠ Rawa']].map(([k, l]) => (
            <button key={k} className={`chip ${atmo.tint === k ? 'active' : ''}`} onClick={() => pushAtmo({ ...atmo, tint: k })}>{l}</button>
          ))}
        </div>

        <div className="between" style={{ marginTop: 8, marginBottom: 6 }}>
          <label className="lbl" style={{ margin: 0 }}>🔊 Ambient Mixer (WebAudio Offline)</label>
          <button className="sm sec" onClick={() => pushAmb({ layers: { rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 }, master: amb.master })}>🔇 Matikan Semua</button>
        </div>
        <div className="col" style={{ gap: 5 }}>
          {[['rain', '🌧 Hujan'], ['fire', '🔥 Api Unggun'], ['wind', '💨 Angin'], ['cave', '💧 Gua'], ['tavern', '🍺 Tavern']].map(([k, l]) => (
            <div key={k} className="row">
              <span style={{ width: 115, fontSize: 13 }}>{l}</span>
              <input type="range" min="0" max="100" value={Math.round((amb.layers?.[k] || 0) * 100)} onChange={e => pushAmb({ ...amb, layers: { ...amb.layers, [k]: Number(e.target.value) / 100 } })} />
              <b className="gold" style={{ width: 40, textAlign: 'right', fontSize: 12 }}>{Math.round((amb.layers?.[k] || 0) * 100)}%</b>
            </div>
          ))}
        </div>

        <div className="between" style={{ marginTop: 12, marginBottom: 6 }}>
          <label className="lbl" style={{ margin: 0 }}>🎵 Musik Latar / BGM Orkestra CC0 (Lokal · Bunyi di Player &amp; TV)</label>
          <span className="hint" style={{ fontSize: 11.5 }}>Vol: {Math.round((music.volume ?? 0.45) * 100)}%</span>
        </div>
        <div className="row-wrap" style={{ marginBottom: 6 }}>
          {[['none', '🔇 Mati'], ['town', '🏰 Kota / Santai'], ['dungeon', '🕯 Dungeon'], ['battle', '⚔ Battle'], ['boss', '👑 Boss Fight'], ['victory', '🏆 Kemenangan']].map(([k, l]) => (
            <button key={k} className={`chip ${music.track === k ? 'active' : ''}`} onClick={() => pushBgm({ track: k, volume: music.volume ?? 0.45, customUrl: '', youtubeId: '', label: l })}>{l}</button>
          ))}
        </div>
        <input type="range" min="10" max="100" value={Math.round((music.volume ?? 0.45) * 100)} onChange={e => pushBgm({ ...music, volume: Number(e.target.value) / 100 })} />

        {/* YouTube Link & Upload MP3/OGG Custom */}
        <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line-soft)' }} className="col">
          <div className="between">
            <b className="gold" style={{ fontSize: 12 }}>▶️ Link YouTube / 📂 Upload Musik MP3</b>
            <label className="btn sm sec" style={{ cursor: 'pointer', opacity: uploading ? 0.6 : 1 }}>
              {uploading ? '⏳ Mengunggah…' : '📂 Upload MP3/OGG'}
              <input type="file" accept="audio/*" disabled={uploading} onChange={uploadAudioFile} style={{ display: 'none' }} />
            </label>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <input style={{ maxWidth: 150, padding: '6px 8px', fontSize: 12.5 }} placeholder="Label (cth. Tavern)" value={ytName} onChange={e => setYtName(e.target.value)} />
            <input style={{ flex: 1, padding: '6px 8px', fontSize: 12.5 }} placeholder="Tempel link YouTube (https://youtu.be/…)" value={ytUrl} onChange={e => setYtUrl(e.target.value)} />
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="sm" style={{ flex: 1 }} onClick={() => {
              if (!ytUrl.trim()) return alert('Tempel link YouTube dulu.');
              pushBgm({ track: 'youtube', volume: music.volume ?? 0.45, youtubeUrl: ytUrl.trim(), label: ytName.trim() || 'YouTube BGM' });
            }}>▶ Putar Link YouTube</button>
            <button className="sm sec" onClick={() => {
              if (!ytUrl.trim()) return alert('Tempel link YouTube dulu.');
              socket.emit('dm:bgm-library-save', { code, name: ytName.trim() || 'YouTube BGM', kind: 'youtube', url: ytUrl.trim() }, r => {
                if (r && !r.ok) alert(r.error);
                else { setYtName(''); setYtUrl(''); }
              });
            }}>💾 Simpan ke Playlist</button>
          </div>

          {(customBgm || []).length > 0 && (
            <div className="col" style={{ gap: 4, marginTop: 4 }}>
              <span className="hint" style={{ fontSize: 11 }}>📜 Playlist Custom Sesi ({customBgm.length}):</span>
              {customBgm.map(item => {
                const isPlaying = (item.kind === 'youtube' && music.track === 'youtube' && music.youtubeId === item.youtubeId)
                  || (item.kind === 'upload' && music.track === 'upload' && music.customUrl === item.customUrl);
                return (
                  <div key={item.id} className="between" style={{ padding: '5px 8px', borderRadius: 8, background: isPlaying ? 'rgba(244,214,140,0.16)' : 'var(--surface-3)', border: isPlaying ? '1px solid var(--gold-bright)' : '1px solid transparent' }}>
                    <span style={{ fontSize: 12.5 }}>{item.kind === 'youtube' ? '▶️' : '🎵'} <b>{item.name}</b></span>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="sm" style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => {
                        if (item.kind === 'youtube') pushBgm({ track: 'youtube', volume: music.volume ?? 0.45, youtubeId: item.youtubeId, label: item.name });
                        else pushBgm({ track: 'upload', volume: music.volume ?? 0.45, customUrl: item.customUrl, label: item.name });
                      }}>{isPlaying ? '🔊 Aktif' : '▶ Putar'}</button>
                      <button className="sm danger" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => socket.emit('dm:bgm-library-delete', { code, id: item.id })}>✕</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <label className="lbl" style={{ marginTop: 12 }}>🎭 13 Soundboard Drama DM (bunyi di semua Player &amp; TV)</label>
        <div className="row-wrap">
          {[['thunder', '⚡ Guntur'], ['sword', '⚔ Pedang'], ['door', '🚪 Pintu'], ['dragon', '🐉 Naga'], ['magic', '💥 Sihir'], ['coins', '🪙 Koin'], ['horror', '👻 Horor'], ['horn', '🎺 Terompet'], ['evil_laugh', '😈 Tawa Jahat'], ['explosion', '💣 Ledakan'], ['fanfare', '🏆 Fanfare'], ['heartbeat', '💓 Detak Jantung'], ['anvil', '⚒️ Tempa']].map(([k, l]) => (
            <button key={k} className="sm sec" onClick={() => { unlockAudio(); socket.emit('dm:sfx-play', { code, sfx: k }); }}>{l}</button>
          ))}
        </div>
        <button className="sec" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}

export function DmTableToolsModal({ code, players, turnTimerSec, onClose }) {
  const [tab, setTab] = useState('timer');
  const [cdLbl, setCdLbl] = useState('⏳ Ruangan Runtuh!');
  const [cdSec, setCdSec] = useState(60);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('Masuk gua gelap\nBerkemah & Rest');
  const [ch, setCh] = useState({ title: 'Peti Harta Kuno', rarity: 'rare', target: '', gold: 100, items: 'Potion of Healing x2' });
  const [lp, setLp] = useState({ playerId: players?.[0]?.id || '', kind: 'lock', title: 'Peti Besi Terkunci', difficulty: 'medium', trapDmg: '2d6', rewardNote: 'Kunci terbuka!' });

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="card-head">🧰 Alat Meja DM</div>
        <div className="row-wrap" style={{ marginBottom: 12 }}>
          <button className={`chip ${tab === 'timer' ? 'active' : ''}`} onClick={() => setTab('timer')}>⏱ Timer &amp; Voting</button>
          <button className={`chip ${tab === 'chest' ? 'active' : ''}`} onClick={() => setTab('chest')}>🧰 Peti Harta</button>
          <button className={`chip ${tab === 'lockpick' ? 'active' : ''}`} onClick={() => setTab('lockpick')}>🔓 Lockpick / Jebakan</button>
        </div>

        {tab === 'timer' && (
          <div className="col">
            <div>
              <label className="lbl">⏱ Auto Turn Timer Battle</label>
              <div className="row-wrap">
                {[0, 30, 45, 60, 90, 120].map(s => (
                  <button key={s} className={`chip ${turnTimerSec === s ? 'active' : ''}`} onClick={() => socket.emit('dm:turn-timer-config', { code, sec: s })}>
                    {s === 0 ? 'Mati' : `${s} dtk`}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="lbl">⏳ Jam Pasir Countdown</label>
              <div className="row">
                <input value={cdLbl} onChange={e => setCdLbl(e.target.value)} style={{ flex: 2 }} />
                <input type="number" value={cdSec} onChange={e => setCdSec(Number(e.target.value))} style={{ maxWidth: 85 }} />
                <button className="sm" onClick={() => { socket.emit('dm:timer-set', { code, timer: { kind: 'countdown', label: cdLbl, durationSec: cdSec } }); onClose(); }}>Mulai</button>
              </div>
            </div>
            <div>
              <label className="lbl">🗳 Voting Party Cepat</label>
              <input value={pollQ} onChange={e => setPollQ(e.target.value)} placeholder="Pertanyaan voting…" style={{ marginBottom: 6 }} />
              <textarea rows={3} value={pollOpts} onChange={e => setPollOpts(e.target.value)} />
              <button className="sm" style={{ width: '100%', marginTop: 6 }} onClick={() => {
                socket.emit('dm:poll-start', { code, question: pollQ, options: pollOpts.split('\n') }, r => { if (r?.ok) onClose(); else alert(r?.error); });
              }}>🗳 Kirim Voting</button>
            </div>
          </div>
        )}

        {tab === 'chest' && (
          <div className="col">
            <div className="grid-2">
              <div><label className="lbl">Nama Peti</label><input value={ch.title} onChange={e => setCh({ ...ch, title: e.target.value })} /></div>
              <div>
                <label className="lbl">Rarity</label>
                <select value={ch.rarity} onChange={e => setCh({ ...ch, rarity: e.target.value })}>
                  <option value="common">⚪ Common</option><option value="rare">🔵 Rare</option><option value="epic">🟣 Epic</option><option value="legendary">🟡 Legendary</option>
                </select>
              </div>
              <div>
                <label className="lbl">Penerima</label>
                <select value={ch.target} onChange={e => setCh({ ...ch, target: e.target.value })}>
                  <option value="">🎒 Tas Party</option>
                  {(players || []).map(p => <option key={p.id} value={p.id}>{p.nama_karakter}</option>)}
                </select>
              </div>
              <div><label className="lbl">🪙 Gold</label><input type="number" value={ch.gold} onChange={e => setCh({ ...ch, gold: Number(e.target.value) })} /></div>
            </div>
            <div><label className="lbl">🎁 Item (satu per baris)</label><textarea rows={3} value={ch.items} onChange={e => setCh({ ...ch, items: e.target.value })} /></div>
            <button onClick={() => {
              const items = ch.items.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
                const m = l.match(/^(.*?)\s*[x×]\s*(\d+)$/i);
                return m ? { name: m[1].trim(), qty: Number(m[2]) } : { name: l, qty: 1 };
              });
              socket.emit('dm:chest-send', { code, targetPlayerId: ch.target, title: ch.title, rarity: ch.rarity, gold: ch.gold, items, toStash: !ch.target }, r => { if (r?.ok) onClose(); });
            }}>🧰 Kirim Peti Harta!</button>
          </div>
        )}

        {tab === 'lockpick' && (
          <div className="col">
            <div className="grid-2">
              <div>
                <label className="lbl">Pilih Player</label>
                <select value={lp.playerId} onChange={e => setLp({ ...lp, playerId: e.target.value })}>
                  {(players || []).map(p => <option key={p.id} value={p.id}>{p.nama_karakter}</option>)}
                </select>
              </div>
              <div>
                <label className="lbl">Jenis</label>
                <select value={lp.kind} onChange={e => setLp({ ...lp, kind: e.target.value })}>
                  <option value="lock">🔐 Bobol Kunci</option><option value="trap">💣 Jinakkan Jebakan</option>
                </select>
              </div>
              <div><label className="lbl">Judul</label><input value={lp.title} onChange={e => setLp({ ...lp, title: e.target.value })} /></div>
              <div>
                <label className="lbl">Kesulitan</label>
                <select value={lp.difficulty} onChange={e => setLp({ ...lp, difficulty: e.target.value })}>
                  <option value="easy">Easy (2 pin)</option><option value="medium">Medium (3 pin)</option><option value="hard">Hard (4 pin)</option><option value="master">Master (5 pin)</option>
                </select>
              </div>
              <div><label className="lbl">Damage Jebakan (gagal)</label><input value={lp.trapDmg} onChange={e => setLp({ ...lp, trapDmg: e.target.value })} /></div>
              <div><label className="lbl">Catatan Berhasil</label><input value={lp.rewardNote} onChange={e => setLp({ ...lp, rewardNote: e.target.value })} /></div>
            </div>
            <button onClick={() => socket.emit('dm:lockpick-start', { code, ...lp }, r => { if (r?.ok) onClose(); else alert(r?.error); })}>🔓 Mulai Minigame!</button>
          </div>
        )}

        <button className="sec sm" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}

function LockpickOverlay({ code, role, playerId, lp }) {
  const isTarget = role === 'player' && lp.playerId === playerId && lp.status === 'active';
  const [hits, setHits] = useState(0);
  const [fails, setFails] = useState(0);
  const posRef = useRef(10);
  const dirRef = useRef(1);
  const needleRef = useRef(null);
  const baseW = lp.difficulty === 'easy' ? 24 : lp.difficulty === 'medium' ? 18 : lp.difficulty === 'hard' ? 13 : 10;
  const zoneW = Math.max(8, Math.min(36, baseW + (lp.dexMod || 0) * 2.5));
  const [zoneStart, setZoneStart] = useState(() => 20 + Math.random() * (60 - zoneW));

  useEffect(() => {
    if (!isTarget) return;
    let raf = 0, last = performance.now();
    const spd = (lp.difficulty === 'easy' ? 1 : lp.difficulty === 'medium' ? 1.3 : lp.difficulty === 'hard' ? 1.65 : 2) * (1 + hits * 0.12);
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      posRef.current += dirRef.current * spd * 58 * dt;
      if (posRef.current >= 98) { posRef.current = 98; dirRef.current = -1; }
      else if (posRef.current <= 2) { posRef.current = 2; dirRef.current = 1; }
      if (needleRef.current) needleRef.current.style.left = `${posRef.current.toFixed(1)}%`;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isTarget, hits, lp.difficulty]);

  const strike = () => {
    if (!isTarget) return;
    const p = posRef.current;
    if (p >= zoneStart && p <= zoneStart + zoneW) {
      playSfx('ping');
      const nh = hits + 1; setHits(nh);
      if (nh >= lp.pinsNeeded) {
        socket.emit('player:lockpick-result', { code, playerId, challengeId: lp.id, success: true, hits: nh });
      } else setZoneStart(12 + Math.random() * (76 - zoneW));
    } else {
      playSfx('nat1');
      const nf = fails + 1; setFails(nf);
      if (nf >= lp.maxFails) {
        socket.emit('player:lockpick-result', { code, playerId, challengeId: lp.id, success: false, hits });
      }
    }
  };

  return (
    <div className="modal-bg">
      <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
        <h2 className="gold">{lp.kind === 'trap' ? '💣' : '🔐'} {lp.title}</h2>
        {lp.status !== 'active' ? (
          <div className="col" style={{ marginTop: 10 }}>
            <b style={{ fontSize: 18, color: lp.status === 'success' ? '#4ade80' : '#fb7185' }}>
              {lp.status === 'success' ? '✅ BERHASIL!' : '❌ GAGAL!'}
            </b>
            {lp.status === 'success' && lp.rewardNote && <p className="hint">{lp.rewardNote}</p>}
            {lp.dmgReport && <b style={{ color: '#fb7185' }}>{lp.dmgReport}</b>}
            {role === 'dm' && <button className="sm" onClick={() => socket.emit('dm:lockpick-close', { code })}>Tutup Semua Layar</button>}
          </div>
        ) : isTarget ? (
          <div className="col" style={{ marginTop: 10 }}>
            <p className="hint">Klik pas jarum di zona emas! (DEX {lp.dexMod >= 0 ? `+${lp.dexMod}` : lp.dexMod} → lebar {Math.round(zoneW)}%)</p>
            <div className="between"><span>Pin: <b style={{ color: '#4ade80' }}>{hits}/{lp.pinsNeeded}</b></span><span>Gagal: <b style={{ color: '#fb7185' }}>{fails}/{lp.maxFails}</b></span></div>
            <div className="lp-track">
              <div className="lp-zone" style={{ left: `${zoneStart}%`, width: `${zoneW}%` }} />
              <div className="lp-needle" ref={needleRef} style={{ left: '10%' }} />
            </div>
            <button style={{ padding: 12 }} onClick={strike}>⚡ TEKAN SEKARANG!</button>
          </div>
        ) : (
          <div className="col" style={{ marginTop: 10 }}>
            <p><b>{lp.playerName}</b> sedang beraksi…</p>
            {role === 'dm' && <button className="sm sec" onClick={() => socket.emit('dm:lockpick-close', { code })}>Batalkan</button>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TableToolsUI({ code, role, playerId, timer, poll, chest, lockpick, mvp, onDismissMvp }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!timer || timer.paused) return;
    const id = setInterval(() => setNow(Date.now()), 300);
    return () => clearInterval(id);
  }, [timer]);

  const remSec = timer ? (timer.paused ? timer.remainingSec : Math.max(0, Math.ceil((timer.endsAt - now) / 1000))) : 0;
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <>
      {/* Timer HUD */}
      {timer && (
        <div className={`timer-hud ${remSec <= 10 ? 'urgent' : ''}`}>
          <div className="between">
            <b className="gold">{timer.label}</b>
            <b style={{ fontFamily: 'var(--font-title)', fontSize: 20 }}>{remSec <= 0 ? 'HABIS!' : fmt(remSec)}</b>
            {role === 'dm' && (
              <div className="row" style={{ gap: 4 }}>
                <button className="sm sec" onClick={() => socket.emit('dm:timer-set', { code, timer: { action: timer.paused ? 'resume' : 'pause' } })}>{timer.paused ? '▶' : '⏸'}</button>
                <button className="sm danger" onClick={() => socket.emit('dm:timer-set', { code, timer: { action: 'stop' } })}>✕</button>
              </div>
            )}
          </div>
          <div className="bar-track" style={{ marginTop: 5, height: 6 }}>
            <div className="bar-fill xp" style={{ width: `${Math.min(100, (remSec / Math.max(1, timer.durationSec)) * 100)}%` }} />
          </div>
        </div>
      )}

      {/* Party Poll */}
      {poll && (
        <div className="poll-dock">
          <div className="between" style={{ marginBottom: 8 }}>
            <b>🗳 {poll.question}</b>
            <span className="pill">{poll.closed ? 'Selesai' : `${Object.keys(poll.votes || {}).length} suara`}</span>
          </div>
          <div className="col" style={{ gap: 5 }}>
            {poll.options.map(o => {
              const allV = Object.values(poll.votes || {});
              const cnt = allV.filter(v => v.optionId === o.id).length;
              const pct = allV.length ? Math.round((cnt / allV.length) * 100) : 0;
              const picked = playerId && poll.votes?.[playerId]?.optionId === o.id;
              return (
                <button key={o.id} className={`sec ${picked ? '' : ''}`} style={{ justifyContent: 'space-between', borderColor: picked ? 'var(--gold-bright)' : undefined }}
                  disabled={role !== 'player' || poll.closed}
                  onClick={() => socket.emit('player:poll-vote', { code, playerId, optionId: o.id })}>
                  <span>{picked ? '✓ ' : ''}{o.text}</span>
                  <span className="hint">{cnt} ({pct}%)</span>
                </button>
              );
            })}
          </div>
          {role === 'dm' && (
            <div className="row" style={{ marginTop: 8 }}>
              {!poll.closed && <button className="sm" style={{ flex: 1 }} onClick={() => socket.emit('dm:poll-close', { code, clear: false })}>Tutup</button>}
              <button className="sm sec" style={{ flex: 1 }} onClick={() => socket.emit('dm:poll-close', { code, clear: true })}>Hapus</button>
            </div>
          )}
        </div>
      )}

      {/* Loot Chest */}
      {chest && (
        <div className="modal-bg">
          <div className="modal-card" style={{ maxWidth: 420, textAlign: 'center' }}>
            <span className="pill gold">✦ {String(chest.rarity || 'rare').toUpperCase()} LOOT ✦</span>
            <div style={{ fontSize: 56, margin: '8px 0' }}>{chest.claimedBy ? '✨🧰✨' : '🧰'}</div>
            <h2 className="gold">{chest.title}</h2>
            <p className="hint" style={{ marginBottom: 10 }}>Untuk: <b>{chest.targetName}</b></p>
            {!chest.claimedBy && role === 'player' && (!chest.targetPlayerId || chest.targetPlayerId === playerId) && (
              <button style={{ width: '100%', padding: 12 }} onClick={() => socket.emit('player:chest-claim', { code, playerId, chestId: chest.id })}>🔓 BUKA PETI HARTA!</button>
            )}
            {chest.claimedBy && (
              <div className="col" style={{ textAlign: 'left', padding: 10, borderRadius: 10, background: 'var(--surface-2)', marginTop: 8 }}>
                {chest.gold > 0 && <div>🪙 <b>{chest.gold} Gold</b></div>}
                {(chest.items || []).map((it, i) => <div key={i}>🎁 <b>{it.name}</b>{it.qty > 1 ? ` ×${it.qty}` : ''}</div>)}
                <div className="hint">Dibuka oleh {chest.claimedBy} ({chest.toStash ? 'masuk Tas Party' : 'masuk Inventory'})</div>
              </div>
            )}
            {role === 'dm' && <button className="sm sec" style={{ width: '100%', marginTop: 10 }} onClick={() => socket.emit('dm:chest-clear', { code })}>Tutup Semua Layar</button>}
          </div>
        </div>
      )}

      {/* Lockpicking Minigame */}
      {lockpick && <LockpickOverlay code={code} role={role} playerId={playerId} lp={lockpick} />}

      {/* Battle MVP Awards */}
      {mvp && (
        <div className="modal-bg" onClick={onDismissMvp}>
          <div className="modal-card" style={{ maxWidth: 600, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <div className="hint">🏆 RINGKASAN PERTEMPURAN · {mvp.rounds} RONDE</div>
            <h2 className="gold" style={{ fontSize: 26, margin: '4px 0 12px' }}>👑 BATTLE MVP AWARDS</h2>
            <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
              {mvp.topDmg && <div className="card"><div>⚔</div><div className="hint">Top Damage</div><b className="gold">{mvp.topDmg.name}</b><div>{mvp.topDmg.val} DMG</div></div>}
              {mvp.topHeal && <div className="card"><div>💚</div><div className="hint">Top Healer</div><b className="gold">{mvp.topHeal.name}</b><div>{mvp.topHeal.val} HP</div></div>}
              {mvp.topCrits && <div className="card"><div>💢</div><div className="hint">Most Crits</div><b className="gold">{mvp.topCrits.name}</b><div>{mvp.topCrits.val}×</div></div>}
              {mvp.topTank && <div className="card"><div>🛡</div><div className="hint">Iron Tank</div><b className="gold">{mvp.topTank.name}</b><div>{mvp.topTank.val} ditahan</div></div>}
            </div>
            <button className="sec" style={{ width: '100%', marginTop: 14 }} onClick={onDismissMvp}>Tutup</button>
          </div>
        </div>
      )}
    </>
  );
}
