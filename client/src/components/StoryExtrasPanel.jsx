import React, { useState } from 'react';
import { socket } from '../lib/socket';
import DataTablePanel from './DataTablePanel';

/**
 * B11 (Shared Party Journal) + B12 (Secret Objective) + B14 (DM 1-Click Scene Macros)
 */
export default function StoryExtrasPanel({ code, role = 'player', senderName = 'Petualang', state }) {
  const isDM = role === 'dm';
  const [jForm, setJForm] = useState({ title: '', body: '' });
  const [secForm, setSecForm] = useState({ playerId: '', title: 'Misi Rahasia', text: '', reward: '+100 Gold' });
  const [macForm, setMacForm] = useState({ name: '', mapId: state.activeMapId || 'main', bgmTrack: 'boss', weather: 'storm', tint: 'crimson', sceneTitle: '', sceneDesc: '', showBoss: true });

  const journal = [...(state.partyJournal || [])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.ts || 0) - (a.ts || 0));
  const players = state.players || [];
  const maps = state.maps || [];

  return (
    <div className="col" style={{ gap: 10 }}>
      {/* B12) KARTU MISI RAHASIA PRIBADI */}
      {!isDM && state.mySecret && (
        <div className="card col" style={{ borderColor: '#c084fc', background: 'linear-gradient(135deg, rgba(88,28,135,0.28), rgba(15,23,42,0.92))' }}>
          <div className="between">
            <b style={{ color: '#e9d5ff' }}>🤫 KARTU MISI RAHASIA PRIBADIMU (Hanya Kamu &amp; DM yang Bisa Melihat!)</b>
            {state.mySecret.reward && <span className="pill gold">🎁 {state.mySecret.reward}</span>}
          </div>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>{state.mySecret.title}</div>
          <p style={{ margin: 0, fontSize: 13 }}>{state.mySecret.text}</p>
        </div>
      )}

      {isDM && (
        <div className="card col">
          <div className="card-head">🤫 Kirim Kartu Misi Rahasia Pribadi (Hanya Pemain Target yang Bisa Baca!)</div>
          <div className="grid-3">
            <select value={secForm.playerId} onChange={e => setSecForm({ ...secForm, playerId: e.target.value })}>
              <option value="">— Pilih Pemain Target —</option>
              {players.map(p => <option key={p.id} value={p.id}>{p.nama_karakter}</option>)}
            </select>
            <input placeholder="Judul Misi Rahasia" value={secForm.title} onChange={e => setSecForm({ ...secForm, title: e.target.value })} />
            <input placeholder="Hadiah (opsional)" value={secForm.reward} onChange={e => setSecForm({ ...secForm, reward: e.target.value })} />
          </div>
          <div className="row">
            <input style={{ flex: 1 }} placeholder="Isi rahasia (cth. Jangan biarkan Captain Vance mati, atau curi artefak!)" value={secForm.text} onChange={e => setSecForm({ ...secForm, text: e.target.value })} />
            <button className="sm" onClick={() => {
              if (!secForm.playerId || !secForm.text.trim()) return alert('Pilih pemain dan isi teks rahasia.');
              socket.emit('dm:secret-send', { code, ...secForm });
              setSecForm({ ...secForm, text: '' });
            }}>🤫 Kirim Rahasia</button>
          </div>
          {Object.values(state.secretObjectives || {}).length > 0 && (
            <div className="row-wrap" style={{ gap: 6 }}>
              {Object.values(state.secretObjectives).map(sc => {
                const nm = players.find(p => p.id === sc.playerId)?.nama_karakter || sc.playerId;
                return (
                  <div key={sc.playerId} className="between" style={{ padding: '5px 8px', borderRadius: 8, background: 'rgba(168,85,247,0.14)', border: '1px solid rgba(192,132,252,0.4)', gap: 8, fontSize: 12 }}>
                    <span><b>🤫 {nm}:</b> {sc.title} — {sc.text}</span>
                    <button className="sm danger" onClick={() => socket.emit('dm:secret-delete', { code, playerId: sc.playerId })}>✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* B14) PAKET ADEGAN 1-KLIK DM (SCENE MACRO) */}
      {isDM && (
        <div className="card col">
          <div className="card-head">🎬 Paket Adegan 1-Klik DM (Scene Macro: Peta + BGM + Cuaca + Boss!)</div>
          <div className="grid-3">
            <input placeholder="Nama Macro (cth. Masuk Ruang Boss!)" value={macForm.name} onChange={e => setMacForm({ ...macForm, name: e.target.value })} />
            <select value={macForm.mapId} onChange={e => setMacForm({ ...macForm, mapId: e.target.value })}>
              {maps.map(m => <option key={m.id} value={m.id}>🗺 {m.name}</option>)}
            </select>
            <select value={macForm.bgmTrack} onChange={e => setMacForm({ ...macForm, bgmTrack: e.target.value })}>
              <option value="">— Tanpa ubah BGM —</option>
              <option value="tavern">🎵 Tavern</option>
              <option value="dungeon">🎵 Dungeon</option>
              <option value="battle">🎵 Battle</option>
              <option value="boss">🎵 Boss</option>
              <option value="victory">🎵 Victory</option>
            </select>
          </div>
          <div className="grid-3">
            <select value={macForm.weather} onChange={e => setMacForm({ ...macForm, weather: e.target.value })}>
              <option value="none">☀️ Cerah</option>
              <option value="rain">🌧 Hujan</option>
              <option value="storm">⛈ Badai</option>
              <option value="embers">🔥 Bara Api</option>
              <option value="snow">❄ Salju</option>
              <option value="fog">🌫 Kabut</option>
            </select>
            <select value={macForm.tint} onChange={e => setMacForm({ ...macForm, tint: e.target.value })}>
              <option value="none">Tint Normal</option>
              <option value="dusk">🌆 Senja</option>
              <option value="night">🌙 Malam</option>
              <option value="crimson">🔴 Merah Boss</option>
            </select>
            <input placeholder="Judul Scene Banner (opsional)" value={macForm.sceneTitle} onChange={e => setMacForm({ ...macForm, sceneTitle: e.target.value })} />
          </div>
          <div className="row">
            <label className="row" style={{ width: 'auto', gap: 5, fontSize: 12 }}>
              <input type="checkbox" style={{ width: 15, height: 15 }} checked={macForm.showBoss} onChange={e => setMacForm({ ...macForm, showBoss: e.target.checked })} /> Munculkan Boss Bar
            </label>
            <button className="sm" style={{ marginLeft: 'auto' }} onClick={() => {
              if (!macForm.name.trim()) return alert('Isi nama Paket Adegan.');
              socket.emit('dm:macro-save', { code, macro: macForm });
              setMacForm({ ...macForm, name: '', sceneTitle: '' });
            }}>💾 Simpan Macro</button>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            {(state.sceneMacros || []).map(mc => (
              <div key={mc.id} className="row" style={{ gap: 3 }}>
                <button className="sm" onClick={() => socket.emit('dm:macro-run', { code, macroId: mc.id })}>▶ {mc.name}</button>
                <button className="sm danger" onClick={() => socket.emit('dm:macro-delete', { code, macroId: mc.id })}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* B11) JURNAL & PAPAN PETUNJUK PARTY (KOLABORATIF) */}
      <DataTablePanel
        title="📓 Jurnal & Papan Petunjuk Party (Catatan Bersama)"
        headerExtra={(
          <div className="row-wrap" style={{ gap: 6 }}>
            <input style={{ maxWidth: 180 }} placeholder="Judul Petunjuk…" value={jForm.title} onChange={e => setJForm({ ...jForm, title: e.target.value })} />
            <input style={{ flex: 1, minWidth: 160 }} placeholder="Tulis petunjuk, kode pintu, atau teori party…" value={jForm.body} onChange={e => setJForm({ ...jForm, body: e.target.value })} />
            <button className="sm" onClick={() => {
              if (!jForm.body.trim() && !jForm.title.trim()) return;
              socket.emit('journal:add', { code, author: senderName, ...jForm });
              setJForm({ title: '', body: '' });
            }}>+ Catat</button>
          </div>
        )}
        items={journal}
        maxHeight={240}
        searchPlaceholder="Cari petunjuk di jurnal…"
        searchText={j => `${j.title} ${j.body} ${j.author}`}
        emptyText="Belum ada catatan bersama. Semua pemain & DM bisa menulis petunjuk di sini!"
        columns={[
          {
            label: 'Petunjuk',
            render: j => (
              <div>
                <b>{j.pinned ? '📌 ' : ''}{j.title}</b> <span className="hint" style={{ fontSize: 11 }}>oleh {j.author}</span>
                <div className="hint" style={{ fontSize: 12, marginTop: 2 }}>{j.body}</div>
              </div>
            )
          },
          {
            label: '',
            width: 72,
            align: 'right',
            render: j => (
              <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                <button className="sm sec" title="Pin / Lepas Pin" onClick={() => socket.emit('journal:toggle-pin', { code, id: j.id })}>📌</button>
                <button className="sm danger" onClick={() => socket.emit('journal:delete', { code, id: j.id })}>✕</button>
              </div>
            )
          }
        ]}
      />
    </div>
  );
}
