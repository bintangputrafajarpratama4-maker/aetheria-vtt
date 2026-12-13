import React, { useState } from 'react';
import { socket } from '../lib/socket';

export default function DmGeneratorModal({ code, players, onClose }) {
  const [kind, setKind] = useState('encounter');
  const [useOnline, setUseOnline] = useState(true);
  const [query, setQuery] = useState('');
  const [biome, setBiome] = useState('hutan');
  const [tier, setTier] = useState(2);
  const [grantTo, setGrantTo] = useState(players?.[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const rollGen = (k = kind, qOverride = query) => {
    setKind(k);
    setLoading(true);
    socket.emit('dm:generate', { code, kind: k, biome, tier, query: qOverride, useOnline }, (r) => {
      setLoading(false);
      if (r?.ok) setResult(r);
    });
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
        <div className="card-head">
          <span>🎲 Generator DM (Online D&amp;D 5e + Offline)</span>
          <button className={`sm ${useOnline ? '' : 'sec'}`} onClick={() => setUseOnline(v => !v)} title="Ambil data asli dari Open5e D&D 5e API saat online (otomatis fallback offline bila tanpa internet)">
            {useOnline ? '🌐 Online: ON' : '📦 Offline Only'}
          </button>
        </div>

        <div className="row-wrap" style={{ marginBottom: 10 }}>
          <button className={`chip ${kind === 'encounter' ? 'active' : ''}`} onClick={() => rollGen('encounter', '')}>👹 Monster 5e</button>
          <button className={`chip ${kind === 'loot' ? 'active' : ''}`} onClick={() => rollGen('loot', '')}>💎 Magic Loot</button>
          <button className={`chip ${kind === 'spell' ? 'active' : ''}`} onClick={() => rollGen('spell', '')}>✨ Spell 5e</button>
          <button className={`chip ${kind === 'npc' ? 'active' : ''}`} onClick={() => rollGen('npc', '')}>🧑 NPC Dadakan</button>
          <button className={`chip ${kind === 'tavern' ? 'active' : ''}`} onClick={() => rollGen('tavern', '')}>🍺 Tavern &amp; Rumor</button>
        </div>

        {/* Search & Filter Row */}
        {(kind === 'encounter' || kind === 'loot' || kind === 'spell') && (
          <div className="row" style={{ marginBottom: 10, gap: 6 }}>
            <input
              style={{ flex: 1 }}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && rollGen(kind, query)}
              placeholder={kind === 'encounter' ? 'Cari monster (cth. dragon, goblin, lich) atau kosongkan = acak…' : (kind === 'loot' ? 'Cari item (cth. sword, cloak, potion) atau kosongkan = acak…' : 'Cari spell (cth. fireball, lightning, cure) atau kosongkan = acak…')}
            />
            {kind === 'encounter' && (
              <select style={{ width: 'auto', maxWidth: 130 }} value={tier} onChange={e => setTier(Number(e.target.value))}>
                <option value={1}>CR Rendah</option>
                <option value={2}>CR 2–3</option>
                <option value={3}>CR 4–6</option>
                <option value={4}>CR Boss (7+)</option>
              </select>
            )}
            <button className="sm" disabled={loading} onClick={() => rollGen(kind, query)}>
              {loading ? '⏳…' : (query.trim() ? '🔍 Cari' : '🎲 Acak')}
            </button>
          </div>
        )}
        {(kind === 'npc' || kind === 'tavern') && (
          <button className="sm" disabled={loading} style={{ marginBottom: 10, width: '100%' }} onClick={() => rollGen(kind, '')}>
            {loading ? '⏳ Mengambil data…' : '🎲 Acak Baru!'}
          </button>
        )}

        {!result ? (
          <p className="hint" style={{ textAlign: 'center', padding: 18 }}>
            Pilih kategori di atas untuk mengambil Monster, Magic Item, Spell D&amp;D 5e langsung dari internet (Open5e SRD) — atau otomatis offline bila tanpa koneksi!
          </p>
        ) : (
          <div className="card" style={{ background: 'var(--surface-2)', padding: 12 }}>
            <div className="between" style={{ marginBottom: 6 }}>
              <span className="hint" style={{ fontSize: 11 }}>Sumber: <b className="gold">{result.source || '📦 Offline'}</b></span>
            </div>

            {result.kind === 'encounter' && (
              <div className="col" style={{ gap: 8 }}>
                <b className="gold" style={{ fontSize: 15 }}>👹 Monster / Encounter ({result.data.biome})</b>
                {result.data.enemies.map((e, i) => (
                  <div key={i} className="col" style={{ padding: '7px 10px', borderRadius: 8, background: 'var(--surface-3)', gap: 3 }}>
                    <div className="between">
                      <b>{e.name} <span className="pill">CR {e.cr || '?'}</span></b>
                      <span className="hint">❤ HP {e.hp_max} · 🛡 AC {e.ac} {e.element ? `· ${e.element}` : ''}</span>
                    </div>
                    {e.skills?.length > 0 && (
                      <div className="hint" style={{ fontSize: 11.5 }}>
                        Serangan: {e.skills.map(s => `${s.nama} (${s.formula})`).join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
                <div className="row" style={{ gap: 6 }}>
                  <button className="sm" style={{ flex: 1 }} onClick={() => {
                    result.data.enemies.forEach(e => {
                      socket.emit('dm:battle-add', { code, entry: { name: e.name, type: 'enemy', hp_max: e.hp_max, ac: e.ac, element: e.element } });
                    });
                    alert(`⚔ ${result.data.enemies.length} monster langsung masuk ke Battle!`);
                    onClose();
                  }}>⚔ Spawn Semua ke Battle!</button>
                  <button className="sm sec" onClick={() => {
                    result.data.enemies.forEach(e => {
                      socket.emit('dm:npc-save', { code, npc: { name: e.name, cr: e.cr || '1', hp_max: e.hp_max, ac: e.ac, element: e.element, skills: e.skills || [] } });
                    });
                    alert(`💾 ${result.data.enemies.length} monster disimpan ke Bestiary (Tab NPC)!`);
                  }}>💾 Simpan ke Bestiary</button>
                </div>
              </div>
            )}

            {result.kind === 'loot' && (
              <div className="col" style={{ gap: 8 }}>
                <div className="between">
                  <b className="gold" style={{ fontSize: 15 }}>💎 {result.data.title}</b>
                  <span className="pill gold">{String(result.data.rarity || 'rare').toUpperCase()} · 🪙 {result.data.gold}</span>
                </div>
                {result.data.items.map((it, i) => (
                  <div key={i} style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--surface-3)' }}>
                    <b>{it.name}</b> ×{it.qty || 1} {it.rarity && <span className="pill">{it.rarity}</span>} {it.formula && <span className="pill gold">{it.formula}</span>}
                    {it.desc && <div className="hint" style={{ fontSize: 12, marginTop: 2 }}>{it.desc}</div>}
                  </div>
                ))}
                <div className="row" style={{ gap: 6 }}>
                  <button className="sm" style={{ flex: 1 }} onClick={() => {
                    socket.emit('dm:chest-send', {
                      code, targetPlayerId: players?.[0]?.id || '', title: result.data.title,
                      rarity: result.data.rarity, gold: result.data.gold, items: result.data.items, toStash: !players?.length
                    });
                    onClose();
                  }}>🧰 Kirim Jadi Peti Harta!</button>
                  <button className="sm sec" onClick={() => {
                    result.data.items.forEach(it => {
                      socket.emit('dm:shop-save', { code, item: { name: it.name, price: Math.max(40, Math.round((result.data.gold || 60) * 1.2)), type: it.type || 'misc', formula: it.formula || '', desc: it.desc || '' } });
                    });
                    alert('🛒 Item ditambahkan ke Katalog Toko!');
                  }}>🛒 Masukkan ke Toko</button>
                </div>
              </div>
            )}

            {result.kind === 'spell' && (
              <div className="col" style={{ gap: 8 }}>
                <div className="between">
                  <b className="gold" style={{ fontSize: 16 }}>✨ {result.data.nama}</b>
                  <span className="pill">{result.data.level} · {result.data.school}</span>
                </div>
                <div className="row-wrap" style={{ gap: 5 }}>
                  <span className="pill gold">{result.data.formula}</span>
                  <span className="pill">💧 {result.data.mp_cost} MP</span>
                  {result.data.targetScope !== 'single' && <span className="pill bad">🔥 AoE</span>}
                  {result.data.element && <span className="pill">{result.data.element}</span>}
                </div>
                <p className="hint" style={{ fontSize: 12.5 }}>{result.data.desc}</p>
                {players?.length > 0 && (
                  <div className="row" style={{ gap: 6, marginTop: 4 }}>
                    <select style={{ flex: 1 }} value={grantTo || players[0].id} onChange={e => setGrantTo(e.target.value)}>
                      {players.map(p => <option key={p.id} value={p.id}>Berikan ke: {p.nama_karakter}</option>)}
                    </select>
                    <button className="sm" onClick={() => {
                      socket.emit('dm:grant-skill', { code, playerId: grantTo || players[0].id, skill: result.data }, r => {
                        if (r?.ok) alert(`✨ Mantra "${result.data.nama}" langsung masuk ke daftar Skill pemain!`);
                      });
                    }}>🎁 Berikan ke Pemain!</button>
                  </div>
                )}
              </div>
            )}

            {result.kind === 'npc' && (
              <div className="col" style={{ gap: 6 }}>
                <div className="between">
                  <b className="gold" style={{ fontSize: 16 }}>🧑 {result.data.name}</b>
                  <span className="pill">{result.data.race} · {result.data.role}</span>
                </div>
                <div><b>Fraksi:</b> {result.data.faction}</div>
                <div><b>Ciri Khas:</b> {result.data.quirk}</div>
                <div className="hint"><b>🔒 Rahasia DM:</b> {result.data.secret}</div>
                <button className="sm" style={{ marginTop: 6 }} onClick={() => {
                  socket.emit('dm:lore-npc-save', {
                    code,
                    npc: { name: result.data.name, role: `${result.data.race} ${result.data.role}`, faction: result.data.faction, rep: 0, notes: `${result.data.quirk}.` }
                  });
                  alert(`🎭 ${result.data.name} disimpan ke Buku Dunia (Reputasi)!`);
                }}>🎭 Simpan ke Buku Dunia (Reputasi)</button>
              </div>
            )}

            {result.kind === 'tavern' && (
              <div className="col" style={{ gap: 6 }}>
                <b className="gold" style={{ fontSize: 16 }}>🍺 {result.data.name}</b>
                <div><b>Menu Andalan:</b> {result.data.drink}</div>
                <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-3)' }}>
                  <b>📜 Rumor Quest: {result.data.rumor.title}</b>
                  <p className="hint" style={{ marginTop: 2 }}>{result.data.rumor.desc}</p>
                </div>
                <button className="sm" style={{ marginTop: 6 }} onClick={() => {
                  socket.emit('dm:quest-save', { code, quest: { title: result.data.rumor.title, desc: result.data.rumor.desc, status: 'aktif' } });
                  alert('📜 Rumor ditambahkan ke Daftar Quest Party!');
                }}>📜 Jadikan Quest Aktif!</button>
              </div>
            )}
          </div>
        )}

        <button className="sec sm" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}
