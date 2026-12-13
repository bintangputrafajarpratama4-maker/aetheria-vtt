import React, { useState } from 'react';
import { socket } from '../lib/socket';
import { compressImageFile } from '../lib/rules';

const PIN_ICONS = { town: '🏘️', dungeon: '🏰', forest: '🌲', tower: '🗼', port: '⚓' };
const STATUS_COLOR = { belum: '#94a3b8', aktif: '#facc15', selesai: '#4ade80' };

/**
 * A6) Interactive World Map with clickable Location Pins & 1-Click Fast Travel!
 */
export default function WorldMapPanel({ code, role = 'player', worldMap, maps = [] }) {
  const isDM = role === 'dm';
  const wm = worldMap || { imageUrl: '', pins: {} };
  const pins = Object.values(wm.pins || {});
  const [selectedId, setSelectedId] = useState(pins[0]?.id || '');
  const [placing, setPlacing] = useState(false);
  const [form, setForm] = useState({ name: '', kind: 'town', mapId: maps[0]?.id || 'main', desc: '' });

  const selected = wm.pins?.[selectedId] || pins[0] || null;

  const uploadImg = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await compressImageFile(f, 1600, 0.82);
    socket.emit('dm:worldmap-update', { code, imageUrl: url });
    e.target.value = '';
  };

  const onCanvasClick = (e) => {
    if (!isDM || !placing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    if (!form.name.trim()) return alert('Isi nama lokasi dulu sebelum klik peta!');
    socket.emit('dm:worldmap-pin-save', { code, pin: { ...form, x, y, status: 'belum' } }, r => {
      if (r?.ok) { setSelectedId(r.id); setForm({ ...form, name: '', desc: '' }); setPlacing(false); }
    });
  };

  return (
    <div className="card col">
      <div className="card-head">
        <span>🌍 Peta Dunia &amp; Pin Lokasi</span>
        {isDM && (
          <div className="row-wrap" style={{ gap: 5 }}>
            <label className="btn sm sec" style={{ cursor: 'pointer' }}>
              🖼 Upload Peta Dunia
              <input type="file" accept="image/*" onChange={uploadImg} style={{ display: 'none' }} />
            </label>
            <button className={`sm ${placing ? '' : 'sec'}`} onClick={() => setPlacing(!placing)}>
              {placing ? '📍 Klik Peta untuk Taruh Pin…' : '+ Tambah Pin Lokasi'}
            </button>
          </div>
        )}
      </div>

      {isDM && placing && (
        <div className="grid-3" style={{ padding: 8, borderRadius: 10, background: 'var(--surface-2)', border: '1px dashed var(--gold-bright)' }}>
          <input placeholder="Nama Lokasi (cth. Menara Waktu)" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>
            <option value="town">🏘️ Kota / Desa</option>
            <option value="dungeon">🏰 Dungeon / Benteng</option>
            <option value="forest">🌲 Hutan / Rimba</option>
            <option value="tower">🗼 Menara / Kuil</option>
            <option value="port">⚓ Pelabuhan</option>
          </select>
          <select value={form.mapId} onChange={e => setForm({ ...form, mapId: e.target.value })}>
            <option value="">— Tanpa Link Battle Map —</option>
            {maps.map(m => <option key={m.id} value={m.id}>Link Peta: {m.name}</option>)}
          </select>
          <input style={{ gridColumn: '1 / -1' }} placeholder="Deskripsi singkat lore lokasi… lalu KLIK langsung di peta bawah!" value={form.desc} onChange={e => setForm({ ...form, desc: e.target.value })} />
        </div>
      )}

      <div
        onClick={onCanvasClick}
        style={{
          position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: 12, overflow: 'hidden',
          border: '1px solid var(--line)', cursor: placing ? 'crosshair' : 'default',
          background: wm.imageUrl
            ? `url(${wm.imageUrl}) center / cover no-repeat`
            : 'radial-gradient(circle at 30% 40%, #2a3a52 0%, #172133 55%, #0d1320 100%)'
        }}
      >
        {!wm.imageUrl && (
          <svg viewBox="0 0 160 90" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.32, pointerEvents: 'none' }}>
            <path d="M18,62 Q32,32 58,42 T108,35 Q134,25 144,54 Q130,78 96,72 T34,76 Z" fill="#c2a16b" stroke="#f4d68c" strokeWidth="0.6" />
            <path d="M26,58 Q50,48 74,34" fill="none" stroke="#f4d68c" strokeDasharray="2 2" strokeWidth="0.7" />
          </svg>
        )}

        {pins.map(p => {
          const isSel = selected?.id === p.id;
          const col = STATUS_COLOR[p.status] || '#94a3b8';
          return (
            <button
              key={p.id}
              onClick={(ev) => { ev.stopPropagation(); setSelectedId(p.id); }}
              style={{
                position: 'absolute', left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%, -50%)',
                padding: '4px 8px', borderRadius: 999, fontSize: 12, fontWeight: 700,
                background: isSel ? 'rgba(20, 26, 44, 0.96)' : 'rgba(13, 19, 32, 0.86)',
                border: `2px solid ${col}`, color: '#fff', boxShadow: isSel ? `0 0 12px ${col}` : '0 2px 6px rgba(0,0,0,0.5)'
              }}
            >
              {PIN_ICONS[p.kind] || '📍'} {p.name}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="between" style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 180, flex: 1 }}>
            <div>
              <b>{PIN_ICONS[selected.kind] || '📍'} {selected.name}</b>{' '}
              <span className={`pill ${selected.status === 'aktif' ? 'gold' : (selected.status === 'selesai' ? 'ok' : '')}`}>
                {selected.status === 'aktif' ? '📍 Sedang Di Sini' : (selected.status === 'selesai' ? '✅ Selesai' : '🔒 Belum Dikunjungi')}
              </span>
            </div>
            {selected.desc && <div className="hint" style={{ marginTop: 3 }}>{selected.desc}</div>}
          </div>
          {isDM && (
            <div className="row" style={{ gap: 5 }}>
              <button className="sm" onClick={() => socket.emit('dm:worldmap-travel', { code, pinId: selected.id })}>🧭 Berangkat ke Sini</button>
              <button className="sm danger" onClick={() => socket.emit('dm:worldmap-pin-delete', { code, pinId: selected.id })}>🗑</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
