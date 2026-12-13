import React, { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';
import { compressImageFile } from '../lib/rules';
import { TokenImpactVfx, fxThemeOf } from './CombatFxOverlay';

export default function BattleMap({
  code, role, playerId, map, maps, activeMapId, battle, players, atmosphere, pings, combatFx = [], aoeFx = [], onOpenAtmo, onAoeTargets
}) {
  const isDM = role === 'dm';
  const isTV = role === 'tv';
  const stageRef = useRef(null);
  const fogRef = useRef(null);
  const weatherRef = useRef(null);

  const [tool, setTool] = useState('move'); // move | fogReveal | fogHide | ping | aoe | hazard | trigger
  const [aoeRadius, setAoeRadius] = useState(20);
  const [aoeElem, setAoeElem] = useState('fire');
  const [hzKind, setHzKind] = useState('fire');
  const [hzRadius, setHzRadius] = useState(15);
  const [trgKind, setTrgKind] = useState('trap');
  const [trgLabel, setTrgLabel] = useState('Jebakan Lantai');
  const [trgHidden, setTrgHidden] = useState(true);
  const [dragging, setDragging] = useState(null); // { id, startX, startY, curX, curY, speed }
  const [editingTok, setEditingTok] = useState(null);
  const [newTok, setNewTok] = useState({ label: 'Hero', color: '#38bdf8', type: 'ally', ownerId: '' });

  const tokens = Object.values((map && map.tokens) || {});
  const gridCols = Math.max(4, parseInt(map?.gridCols, 10) || 20);
  const gridFt = Math.max(1, parseInt(map?.gridFt, 10) || 5);
  const entries = Object.values((battle && battle.entries) || {});

  const findBattleEntry = (tok) => {
    if (tok.summonEntryId) {
      return entries.find(e => e.id === tok.summonEntryId) || null;
    }
    if (tok.ownerId) {
      const m = entries.find(e => e.refType === 'player' && e.refId === tok.ownerId);
      if (m) return m;
    }
    const lb = String(tok.label || tok.name || '').toLowerCase();
    return entries.find(e => String(e.name || '').toLowerCase() === lb) || null;
  };

  const findTokenForEntry = (entryId, fallbackName) => {
    if (!entryId && !fallbackName) return null;
    if (entryId) {
      const bySummon = tokens.find(t => t.summonEntryId === entryId);
      if (bySummon) return bySummon;
    }
    const en = entryId ? entries.find(e => e.id === entryId) : null;
    if (en) {
      if (en.refType === 'player' && en.refId) {
        const byOwner = tokens.find(t => t.ownerId === en.refId && !t.summonEntryId);
        if (byOwner) return byOwner;
      }
      const nm = String(en.name || '').toLowerCase();
      const byName = tokens.find(t => String(t.label || t.name || '').toLowerCase() === nm);
      if (byName) return byName;
    }
    if (fallbackName) {
      const fn = String(fallbackName).toLowerCase();
      return tokens.find(t => String(t.label || t.name || '').toLowerCase() === fn) || null;
    }
    return null;
  };

  // Trigger map shake on Crit / Ultimate / Shield Break / heavy hit / AoE Blast!
  const shouldShake = (combatFx || []).some(fx => fx.crit || fx.isUltimate || fx.fxType === 'break' || (fx.amount <= -14 && fx.hit)) || (aoeFx || []).length > 0;

  // Hitung token & battle entry yang masuk dalam Zona AoE Peta (akurat sesuai rasio grid!)
  const aoeZone = map?.aoeZone || null;
  const stageW = stageRef.current?.clientWidth || 800;
  const stageH = stageRef.current?.clientHeight || 450;
  const cellPx = stageW / gridCols;
  const aoeRadiusPx = aoeZone ? Math.max(24, (aoeZone.radiusFt / gridFt) * cellPx) : 0;
  const inAoeEntryIds = [];
  const inAoeNames = [];
  if (aoeZone) {
    const zx = (aoeZone.x / 100) * stageW;
    const zy = (aoeZone.y / 100) * stageH;
    tokens.forEach(tok => {
      const tx = (tok.x / 100) * stageW;
      const ty = (tok.y / 100) * stageH;
      if (Math.hypot(tx - zx, ty - zy) <= aoeRadiusPx + 18) {
        const be = findBattleEntry(tok);
        if (be && !inAoeEntryIds.includes(be.id)) {
          inAoeEntryIds.push(be.id);
          inAoeNames.push(be.name);
        }
      }
    });
  }
  const aoeSig = aoeZone ? `${aoeZone.x.toFixed(1)},${aoeZone.y.toFixed(1)},${aoeZone.radiusFt},${inAoeEntryIds.join('|')}` : '';
  useEffect(() => {
    if (onAoeTargets) {
      onAoeTargets(aoeZone ? { zone: aoeZone, entryIds: inAoeEntryIds, names: inAoeNames } : null);
    }
  }, [aoeSig]);

  // Fog of War canvas paint
  useEffect(() => {
    const cv = fogRef.current;
    if (!cv || !stageRef.current) return;
    const w = stageRef.current.clientWidth || 800;
    const h = stageRef.current.clientHeight || 450;
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (!map?.fogEnabled) return;
    ctx.fillStyle = isDM ? 'rgba(6, 10, 22, 0.55)' : 'rgba(5, 8, 18, 0.96)';
    ctx.fillRect(0, 0, w, h);
    const cw = w / 30, ch = h / 20;
    ctx.globalCompositeOperation = 'destination-out';
    Object.keys(map.fogRevealed || {}).forEach(k => {
      const [c, r] = k.split(',').map(Number);
      ctx.fillRect(c * cw - 1, r * ch - 1, cw + 2, ch + 2);
    });
    ctx.globalCompositeOperation = 'source-over';
  }, [map?.fogEnabled, map?.fogRevealed, isDM]);

  // 30fps lightweight Weather particle canvas (stops when weather === 'none')
  useEffect(() => {
    const cv = weatherRef.current;
    const wType = atmosphere?.weather || 'none';
    if (!cv || !stageRef.current) return;
    const ctx = cv.getContext('2d');
    if (wType === 'none') {
      ctx.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    let raf = 0, last = 0;
    const W = cv.width = stageRef.current.clientWidth || 800;
    const H = cv.height = stageRef.current.clientHeight || 450;
    const count = Math.max(14, Math.round((wType === 'storm' ? 110 : wType === 'rain' ? 75 : wType === 'fog' ? 14 : 45) * ((atmosphere?.intensity || 60) / 65)));
    const ps = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: wType === 'rain' || wType === 'storm' ? -2.2 : wType === 'fog' ? 0.5 : (Math.random() - 0.5) * 0.8,
      vy: wType === 'rain' || wType === 'storm' ? 12 + Math.random() * 6 : wType === 'embers' ? -(0.8 + Math.random() * 1.4) : wType === 'fog' ? 0 : 1 + Math.random() * 1.4,
      r: wType === 'fog' ? 70 + Math.random() * 90 : 1.5 + Math.random() * 2.5,
      a: wType === 'fog' ? 0.08 : 0.45 + Math.random() * 0.4
    }));

    const tick = (t) => {
      if (document.hidden) { raf = requestAnimationFrame(tick); return; }
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return;
      last = t;
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.x += p.vx; p.y += p.vy;
        if (p.y > H + 15) { p.y = -15; p.x = Math.random() * W; }
        if (p.y < -15) { p.y = H + 15; p.x = Math.random() * W; }
        if (p.x > W + p.r) p.x = -p.r;
        if (p.x < -p.r) p.x = W + p.r;
        if (wType === 'rain' || wType === 'storm') {
          ctx.strokeStyle = `rgba(180,220,255,${p.a})`;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3, p.y + 14); ctx.stroke();
        } else if (wType === 'embers') {
          ctx.fillStyle = `rgba(255,165,65,${p.a})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
        } else if (wType === 'fog') {
          ctx.fillStyle = `rgba(215,225,240,${p.a})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
        } else {
          ctx.fillStyle = wType === 'petals' ? `rgba(242,164,182,${p.a})` : `rgba(245,250,255,${p.a})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [atmosphere?.weather, atmosphere?.intensity]);

  const toPct = (clientX, clientY) => {
    const r = stageRef.current.getBoundingClientRect();
    return {
      x: Math.max(1, Math.min(99, ((clientX - r.left) / r.width) * 100)),
      y: Math.max(1, Math.min(99, ((clientY - r.top) / r.height) * 100)),
      w: r.width,
      h: r.height
    };
  };

  const paintFogAt = (clientX, clientY, reveal) => {
    if (!isDM) return;
    const { x, y } = toPct(clientX, clientY);
    const col = Math.min(29, Math.max(0, Math.floor(x / 100 * 30)));
    const row = Math.min(19, Math.max(0, Math.floor(y / 100 * 20)));
    const cells = [];
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const c = col + dc, r = row + dr;
        if (c >= 0 && c < 30 && r >= 0 && r < 20) cells.push(`${c},${r}`);
      }
    }
    socket.emit('dm:fog-paint', { code, cells, reveal });
  };

  const handleStageDown = (e) => {
    if (isTV) return;
    if (tool === 'ping') {
      const { x, y } = toPct(e.clientX, e.clientY);
      socket.emit('map:ping', { code, x, y, color: '#f4d68c', from: isDM ? 'DM' : 'Player' });
      return;
    }
    if (tool === 'aoe') {
      const { x, y } = toPct(e.clientX, e.clientY);
      socket.emit('map:aoe-set', { code, aoe: { x, y, radiusFt: aoeRadius, element: aoeElem, by: isDM ? 'DM' : 'Player' } });
      return;
    }
    if (isDM && tool === 'hazard') {
      const { x, y } = toPct(e.clientX, e.clientY);
      socket.emit('dm:hazard-add', { code, hazard: { kind: hzKind, x, y, radiusFt: hzRadius } });
      return;
    }
    if (isDM && tool === 'trigger') {
      const { x, y } = toPct(e.clientX, e.clientY);
      socket.emit('dm:trigger-add', { code, trigger: { kind: trgKind, label: trgLabel || 'Objek', hidden: trgHidden, x, y, formula: '2d6', gold: 35 } });
      return;
    }
    if (isDM && (tool === 'fogReveal' || tool === 'fogHide')) {
      paintFogAt(e.clientX, e.clientY, tool === 'fogReveal');
    }
  };

  const handlePointerMove = (e) => {
    if (dragging) {
      const { x, y } = toPct(e.clientX, e.clientY);
      setDragging(d => d ? { ...d, curX: x, curY: y } : null);
    } else if (isDM && e.buttons === 1 && (tool === 'fogReveal' || tool === 'fogHide')) {
      paintFogAt(e.clientX, e.clientY, tool === 'fogReveal');
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    let fx = dragging.curX, fy = dragging.curY;
    if (map?.snap) {
      const rows = Math.round(gridCols * 9 / 16);
      fx = ((Math.floor(fx / 100 * gridCols) + 0.5) / gridCols) * 100;
      fy = ((Math.floor(fy / 100 * rows) + 0.5) / rows) * 100;
    }
    socket.emit('token:move', { code, tokenId: dragging.id, x: fx, y: fy });
    setDragging(null);
  };

  const uploadMapImg = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 1600, 0.82);
    socket.emit('dm:map-update', { code, patch: { imageUrl: dataUrl } });
    e.target.value = '';
  };

  // Drag distance calculation (in feet)
  let dragDistFt = 0, dragCls = 'ok';
  if (dragging && stageRef.current) {
    const rect = stageRef.current.getBoundingClientRect();
    const dx = ((dragging.curX - dragging.startX) / 100) * rect.width;
    const dy = ((dragging.curY - dragging.startY) / 100) * rect.height;
    const cellPx = rect.width / gridCols;
    dragDistFt = Math.round((Math.hypot(dx, dy) / cellPx) * gridFt);
    dragCls = dragDistFt <= dragging.speed ? 'ok' : dragDistFt <= dragging.speed * 2 ? 'dash' : 'over';
  }

  return (
    <div className="col" style={{ gap: 8 }}>
      {!isTV && (
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            {isDM && (maps || []).map(m => (
              <div key={m.id} className="row" style={{ gap: 2 }}>
                <button className={`sm ${m.id === activeMapId ? '' : 'sec'}`} onClick={() => socket.emit('dm:map-switch', { code, mapId: m.id })}>
                  🗺 {m.name}
                </button>
                {m.id === activeMapId && (
                  <button className="sm sec" style={{ padding: '4px 6px' }} title="Ganti nama peta" onClick={() => {
                    const nn = prompt('Ganti nama peta:', m.name);
                    if (nn && nn.trim()) socket.emit('dm:map-rename', { code, mapId: m.id, name: nn.trim() });
                  }}>✎</button>
                )}
                {(maps || []).length > 1 && (
                  <button className="sm danger" style={{ padding: '4px 6px' }} title={`Hapus peta "${m.name}"`} onClick={() => {
                    if (confirm(`Hapus peta "${m.name}" secara permanen?`)) {
                      socket.emit('dm:map-delete', { code, mapId: m.id }, r => { if (r && !r.ok && r.error) alert(r.error); });
                    }
                  }}>🗑</button>
                )}
              </div>
            ))}
            {isDM && (
              <button className="sm sec" onClick={() => { const n = prompt('Nama peta / lantai baru:', 'Lantai ' + ((maps?.length || 1) + 1)); if (n) socket.emit('dm:map-add', { code, name: n }); }}>
                + Peta
              </button>
            )}
          </div>
          <div className="row-wrap">
            <button className={`sm ${tool === 'move' ? '' : 'sec'}`} onClick={() => setTool('move')}>✋ Geser</button>
            <button className={`sm ${tool === 'ping' ? '' : 'sec'}`} onClick={() => setTool('ping')}>📍 Ping</button>
            <button className={`sm ${tool === 'aoe' ? '' : 'sec'}`} onClick={() => setTool(t => t === 'aoe' ? 'move' : 'aoe')}>📐 Area AoE</button>
            {tool === 'aoe' && (
              <>
                <select style={{ width: 'auto', padding: '4px 6px', fontSize: 11.5 }} value={aoeRadius} onChange={e => setAoeRadius(Number(e.target.value))}>
                  {[10, 15, 20, 30].map(r => <option key={r} value={r}>Radius {r}ft</option>)}
                </select>
                <select style={{ width: 'auto', padding: '4px 6px', fontSize: 11.5 }} value={aoeElem} onChange={e => setAoeElem(e.target.value)}>
                  <option value="fire">🔥 Api</option>
                  <option value="ice">❄ Es</option>
                  <option value="lightning">⚡ Petir</option>
                  <option value="light">✨ Cahaya/Heal</option>
                  <option value="dark">🌑 Gelap</option>
                  <option value="shield">🔵 Shield</option>
                </select>
              </>
            )}
            {aoeZone && (
              <button className="sm danger" onClick={() => socket.emit('map:aoe-set', { code, aoe: null })}>✕ Hapus AoE</button>
            )}
            {isDM && (
              <>
                <button className={`sm ${tool === 'hazard' ? '' : 'sec'}`} onClick={() => setTool(t => t === 'hazard' ? 'move' : 'hazard')}>🌋 Petak Elemen</button>
                {tool === 'hazard' && (
                  <>
                    <select style={{ width: 'auto', padding: '4px 6px', fontSize: 11.5 }} value={hzKind} onChange={e => setHzKind(e.target.value)}>
                      <option value="fire">🔥 Petak Api (-1d6)</option>
                      <option value="water">💧 Petak Air (Wet)</option>
                      <option value="ice">❄ Petak Es (DEF↓)</option>
                      <option value="poison">☠ Kabut Racun (DoT)</option>
                      <option value="heal">✨ Lingkaran Heal (+HP)</option>
                    </select>
                    <select style={{ width: 'auto', padding: '4px 6px', fontSize: 11.5 }} value={hzRadius} onChange={e => setHzRadius(Number(e.target.value))}>
                      {[10, 15, 20].map(r => <option key={r} value={r}>{r}ft</option>)}
                    </select>
                  </>
                )}
                {Object.keys(map?.hazards || {}).length > 0 && (
                  <button className="sm danger" onClick={() => socket.emit('dm:hazard-clear', { code })}>✕ Bersihkan Petak</button>
                )}
                <button className={`sm ${tool === 'trigger' ? '' : 'sec'}`} onClick={() => setTool(t => t === 'trigger' ? 'move' : 'trigger')}>🚪 Objek Peta</button>
                {tool === 'trigger' && (
                  <>
                    <select style={{ width: 'auto', padding: '4px 6px', fontSize: 11.5 }} value={trgKind} onChange={e => {
                      const k = e.target.value;
                      setTrgKind(k);
                      setTrgLabel(k === 'trap' ? 'Jebakan Lantai' : k === 'door' ? 'Pintu Terkunci' : k === 'lever' ? 'Tuas Rahasia' : 'Peti Tersembunyi');
                    }}>
                      <option value="trap">💥 Jebakan (-2d6)</option>
                      <option value="door">🚪 Pintu</option>
                      <option value="lever">⚙️ Tuas (Buka Fog)</option>
                      <option value="chest">🎁 Peti (+35 Gold)</option>
                    </select>
                    <input style={{ maxWidth: 115, padding: '4px 6px', fontSize: 11.5 }} value={trgLabel} onChange={e => setTrgLabel(e.target.value)} placeholder="Label…" />
                    <label className="row" style={{ gap: 4, width: 'auto', fontSize: 11, cursor: 'pointer' }}>
                      <input type="checkbox" style={{ width: 14, height: 14 }} checked={trgHidden} onChange={e => setTrgHidden(e.target.checked)} /> Sembunyi
                    </label>
                  </>
                )}
              </>
            )}
            {isDM && (
              <>
                <button className={`sm ${map?.gridVisible ? '' : 'sec'}`} onClick={() => socket.emit('dm:map-update', { code, patch: { gridVisible: !map?.gridVisible } })}># Grid</button>
                <button className={`sm ${map?.fogEnabled ? '' : 'sec'}`} onClick={() => socket.emit('dm:map-update', { code, patch: { fogEnabled: !map?.fogEnabled } })}>🌫 Fog</button>
                {map?.fogEnabled && (
                  <>
                    <button className={`sm ${map?.torchEnabled !== false ? '' : 'sec'}`} title="Token pemain otomatis membuka Fog saat melangkah"
                      onClick={() => socket.emit('dm:map-update', { code, patch: { torchEnabled: map?.torchEnabled === false } })}>
                      🔦 Obor: {map?.torchEnabled !== false ? 'ON' : 'OFF'}
                    </button>
                    <button className={`sm ${tool === 'fogReveal' ? '' : 'sec'}`} onClick={() => setTool('fogReveal')}>🖌 Buka Fog</button>
                    <button className={`sm ${tool === 'fogHide' ? '' : 'sec'}`} onClick={() => setTool('fogHide')}>🌑 Tutup Fog</button>
                    <button className="sm sec" onClick={() => socket.emit('dm:fog-reset', { code })}>Reset</button>
                  </>
                )}
                <label className="btn sm sec" style={{ cursor: 'pointer' }}>
                  🖼 Upload Map
                  <input type="file" accept="image/*" onChange={uploadMapImg} style={{ display: 'none' }} />
                </label>
                {onOpenAtmo && <button className="sm sec" onClick={onOpenAtmo}>🌦 Cuaca</button>}
              </>
            )}
          </div>
        </div>
      )}

      {isDM && (
        <div className="row-wrap" style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line-soft)' }}>
          <input style={{ maxWidth: 140 }} placeholder="Label token" value={newTok.label} onChange={e => setNewTok({ ...newTok, label: e.target.value })} />
          <select style={{ maxWidth: 110 }} value={newTok.type} onChange={e => setNewTok({ ...newTok, type: e.target.value })}>
            <option value="ally">Ally / PC</option>
            <option value="enemy">Enemy</option>
          </select>
          <select style={{ maxWidth: 145 }} value={newTok.ownerId} onChange={e => {
            const p = (players || []).find(x => x.id === e.target.value);
            setNewTok({ ...newTok, ownerId: e.target.value, label: p ? p.nama_karakter : newTok.label });
          }}>
            <option value="">Milik DM</option>
            {(players || []).map(p => <option key={p.id} value={p.id}>Assign: {p.nama_karakter}</option>)}
          </select>
          <input type="color" style={{ width: 42, padding: 2, height: 34 }} value={newTok.color} onChange={e => setNewTok({ ...newTok, color: e.target.value })} />
          <button className="sm" onClick={() => {
            const p = (players || []).find(x => x.id === newTok.ownerId);
            socket.emit('token:add', { code, token: { ...newTok, imageUrl: p?.portrait || '' } });
          }}>+ Token</button>
          <span className="hint" style={{ marginLeft: 'auto', fontSize: 12 }}>Tip: Double-click token untuk Aura &amp; Terbang</span>
        </div>
      )}

      <div className={`map-stage-wrap ${shouldShake ? 'map-shake' : ''}`} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp}>
        <div className="map-inner" ref={stageRef} onPointerDown={handleStageDown}>
          {map?.imageUrl ? (
            <img className="map-img" src={map.imageUrl} alt="Battle Map" />
          ) : (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-soft)', fontFamily: 'var(--font-display)' }}>
              {isDM ? '🗺 Upload gambar peta atau taruh token untuk memulai' : '🗺 Menunggu DM mengunggah peta…'}
            </div>
          )}

          {map?.gridVisible && (
            <svg className="map-grid-svg" viewBox="0 0 100 56.25" preserveAspectRatio="none">
              <defs>
                <pattern id="aethGrid" width={100 / gridCols} height={100 / gridCols} patternUnits="userSpaceOnUse">
                  <path d={`M ${100 / gridCols} 0 L 0 0 0 ${100 / gridCols}`} fill="none" stroke="rgba(244,214,140,0.22)" strokeWidth="0.16" />
                </pattern>
              </defs>
              <rect width="100" height="56.25" fill="url(#aethGrid)" />
            </svg>
          )}

          <canvas className="map-fog-cv" ref={fogRef} />
          <div className="map-tint" data-tint={atmosphere?.tint || 'none'} />
          <canvas className="map-weather-cv" ref={weatherRef} />

          {/* Movement Ruler SVG */}
          {dragging && (
            <>
              <svg className="map-ruler-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                <line x1={dragging.startX} y1={dragging.startY} x2={dragging.curX} y2={dragging.curY}
                  stroke={dragCls === 'ok' ? '#4ade80' : dragCls === 'dash' ? '#fbbf24' : '#fb7185'}
                  strokeWidth="0.6" strokeDasharray="1.6 1.2" />
              </svg>
              <div className={`move-pill ${dragCls}`} style={{ left: `${(dragging.startX + dragging.curX) / 2}%`, top: `${(dragging.startY + dragging.curY) / 2}%` }}>
                {dragDistFt} / {dragging.speed} ft{dragCls === 'dash' ? ' (Dash)' : dragCls === 'over' ? ' ⚠' : ''}
              </div>
            </>
          )}

          {/* Elemental Terrain Hazards (Fire / Water / Ice / Poison / Heal Zones) */}
          {Object.values(map?.hazards || {}).map(hz => {
            const hzMeta = {
              fire: { c: '#fb923c', bg: 'rgba(239,68,68,0.34)', lbl: '🔥 Api' },
              water: { c: '#38bdf8', bg: 'rgba(14,165,233,0.32)', lbl: '💧 Air' },
              ice: { c: '#bae6fd', bg: 'rgba(125,211,252,0.32)', lbl: '❄ Es' },
              poison: { c: '#a855f7', bg: 'rgba(147,51,234,0.32)', lbl: '☠ Racun' },
              heal: { c: '#4ade80', bg: 'rgba(34,197,94,0.3)', lbl: '✨ Heal' }
            }[hz.kind] || { c: '#fb923c', bg: 'rgba(239,68,68,0.3)', lbl: '🌋 Medan' };
            const rPx = Math.max(24, ((hz.radiusFt || 15) / gridFt) * cellPx);
            return (
              <div key={hz.id} className="map-hazard" style={{
                left: `${hz.x}%`, top: `${hz.y}%`,
                width: `${rPx * 2}px`, height: `${rPx * 2}px`,
                '--hz-c': hzMeta.c, '--hz-bg': hzMeta.bg
              }}>
                <span className="map-hazard-tag">{hzMeta.lbl}</span>
              </div>
            );
          })}

          {/* Interactive Tactical AoE Zone Circle (Synced to DM, Player & TV!) */}
          {aoeZone && (() => {
            const th = fxThemeOf(aoeZone.element, aoeZone.element);
            return (
              <div className="aoe-zone-circle" style={{
                left: `${aoeZone.x}%`, top: `${aoeZone.y}%`,
                width: `${aoeRadiusPx * 2}px`, height: `${aoeRadiusPx * 2}px`,
                '--aoe-c': th.color, '--aoe-bg': th.glow + '38'
              }}>
                <div className="aoe-zone-label">
                  {th.icon} AoE {aoeZone.radiusFt}ft · {inAoeEntryIds.length} Target
                </div>
              </div>
            );
          })()}

          {/* Expanding AoE Shockwave Blasts */}
          {(aoeFx || []).map(ax => {
            const th = fxThemeOf(ax.fxType, ax.element);
            const rPx = Math.max(44, ((ax.radiusFt || 20) / gridFt) * cellPx);
            return (
              <div key={ax._key} className="aoe-blast-ring" style={{
                left: `${ax.x}%`, top: `${ax.y}%`,
                width: `${rPx * 2}px`, height: `${rPx * 2}px`,
                '--fx-c': th.color, '--fx-g': th.glow
              }} />
            );
          })}

          {/* A4) Interactive Map Triggers (Doors, Levers, Traps, Chests!) */}
          {Object.values(map?.triggers || {}).map(tr => {
            const ic = tr.kind === 'door' ? '🚪' : tr.kind === 'lever' ? '⚙️' : tr.kind === 'chest' ? '🎁' : '⚠️';
            return (
              <div
                key={tr.id}
                onPointerDown={e => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isTV) return;
                  if (isDM && e.shiftKey) {
                    socket.emit('dm:trigger-delete', { code, triggerId: tr.id });
                  } else {
                    socket.emit('map:trigger-activate', { code, triggerId: tr.id, playerId });
                  }
                }}
                title={`${tr.label} (${tr.triggered ? 'Sudah Aktif' : 'Klik untuk aktifkan'})${isDM ? ' · Shift+Klik hapus' : ''}`}
                style={{
                  position: 'absolute', left: `${tr.x}%`, top: `${tr.y}%`, transform: 'translate(-50%, -50%)',
                  zIndex: 8, padding: '3px 7px', borderRadius: 8, cursor: isTV ? 'default' : 'pointer',
                  fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap',
                  opacity: tr.triggered ? 0.55 : (tr.hidden ? 0.72 : 1),
                  background: tr.kind === 'trap' ? 'rgba(225,29,72,0.85)' : 'rgba(15,23,42,0.88)',
                  border: `1.5px ${tr.hidden ? 'dashed' : 'solid'} ${tr.triggered ? '#94a3b8' : '#facc15'}`,
                  color: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,0.45)'
                }}
              >
                {ic} {tr.label}{tr.triggered ? ' ✓' : ''}
              </div>
            );
          })}

          {/* Pings */}
          {(pings || []).map(pg => (
            <div key={pg.id} className="map-ping" style={{ left: `${pg.x}%`, top: `${pg.y}%`, borderColor: pg.color }} />
          ))}

          {/* Combat Projectile / Slash Beam Trails (Attacker Token -> Target Token) */}
          {(combatFx || []).length > 0 && (
            <svg className="map-fx-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
              {combatFx.map(fx => {
                const aTok = findTokenForEntry(fx.actorId, fx.actorName);
                const tTok = findTokenForEntry(fx.targetId, fx.targetName);
                if (!aTok || !tTok || aTok.id === tTok.id) return null;
                const th = fxThemeOf(fx.fxType, fx.element);
                return (
                  <line key={`bm_${fx._key}`} className="fx-beam-line"
                    x1={aTok.x} y1={aTok.y} x2={tTok.x} y2={tTok.y}
                    stroke={th.color} strokeWidth={fx.crit || fx.isUltimate ? 1.5 : 0.95} strokeLinecap="round" />
                );
              })}
            </svg>
          )}

          {/* Direct-on-Token Elemental Bursts & Floating Damage/Heal/Shield Numbers */}
          {(combatFx || []).map(fx => {
            const tTok = findTokenForEntry(fx.targetId, fx.targetName);
            const x = tTok ? tTok.x : 50;
            const y = tTok ? tTok.y : 50;
            return (
              <div key={fx._key} className="tok-vfx-layer" style={{ left: `${x}%`, top: `${y}%` }}>
                <TokenImpactVfx fx={fx} />
              </div>
            );
          })}

          {/* Tokens */}
          {tokens.map(tok => {
            const isDrag = dragging && dragging.id === tok.id;
            const x = isDrag ? dragging.curX : tok.x;
            const y = isDrag ? dragging.curY : tok.y;
            const canDrag = !isTV && tool === 'move' && (isDM || (tok.ownerId && tok.ownerId === playerId));
            const be = findBattleEntry(tok);
            const activeTurn = !!(be && battle?.activeId === be.id);
            const tokFx = be ? (combatFx || []).filter(fx => fx.targetId === be.id) : [];
            const lastFx = tokFx[tokFx.length - 1];
            const fxAnimCls = lastFx
              ? (lastFx.fxType === 'shield' ? 'tok-shield' : (lastFx.fxType === 'heal' || lastFx.amount > 0 ? 'tok-heal' : (lastFx.hit ? 'tok-hit' : '')))
              : '';
            const hpPct = be ? Math.max(0, Math.min(100, ((parseFloat(be.hp_current) || 0) / Math.max(1, parseFloat(be.hp_max) || 1)) * 100)) : null;
            const auraPx = tok.auraRadius > 0 && stageRef.current
              ? Math.round(42 + (tok.auraRadius / gridFt) * 2 * (stageRef.current.clientWidth / gridCols))
              : 0;

            const isInAoe = !!(be && inAoeEntryIds.includes(be.id));
            return (
              <div
                key={tok.id}
                className="map-token"
                style={{ left: `${x}%`, top: `${y}%`, cursor: canDrag ? 'grab' : 'default' }}
                onPointerDown={(e) => {
                  if (!canDrag || e.button === 2) return;
                  e.stopPropagation();
                  setDragging({ id: tok.id, startX: tok.x, startY: tok.y, curX: tok.x, curY: tok.y, speed: tok.speed || 30 });
                }}
                onDoubleClick={(e) => {
                  if (isTV || (!isDM && tok.ownerId !== playerId)) return;
                  e.stopPropagation();
                  setEditingTok({ ...tok });
                }}
                onContextMenu={(e) => {
                  if (!isDM) return;
                  e.preventDefault();
                  if (confirm(`Hapus token "${tok.label}"?`)) socket.emit('token:remove', { code, tokenId: tok.id });
                }}
              >
                {auraPx > 0 && (
                  <div className="tok-aura" style={{ width: auraPx, height: auraPx, borderColor: tok.auraColor || '#f4d68c', background: (tok.auraColor || '#f4d68c') + '22' }} />
                )}
                <div className={`tok-circle ${activeTurn ? 'active-turn' : ''} ${fxAnimCls} ${isInAoe ? 'in-aoe' : ''}`} style={{ background: tok.imageUrl ? 'transparent' : tok.color, borderColor: tok.type === 'enemy' ? '#fb7185' : '#4ade80' }}>
                  {tok.imageUrl ? <img src={tok.imageUrl} alt="" /> : (tok.label || tok.name || '?').slice(0, 2).toUpperCase()}
                </div>
                {tok.elevation !== 0 && tok.elevation != null && (
                  <div className="tok-elev">{tok.elevation > 0 ? `✈ +${tok.elevation}ft` : `⬇ ${tok.elevation}ft`}</div>
                )}
                {hpPct !== null && <div className="tok-hp-mini"><i style={{ width: `${hpPct}%`, background: hpPct <= 25 ? '#f43f5e' : hpPct <= 55 ? '#fbbf24' : '#4ade80' }} /></div>}
                <div className="tok-tag">{tok.label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Token Pro Modal (Aura, Elevation, Speed) */}
      {editingTok && (
        <div className="modal-bg" onClick={() => setEditingTok(null)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">✨ Token Pro — {editingTok.label}</div>
            <div className="grid-2">
              <div><label className="lbl">Aura Radius (ft)</label><input type="number" step="5" min="0" value={editingTok.auraRadius || 0} onChange={e => setEditingTok({ ...editingTok, auraRadius: Number(e.target.value) })} /></div>
              <div>
                <label className="lbl">Warna Aura</label>
                <select value={editingTok.auraColor || '#f4d68c'} onChange={e => setEditingTok({ ...editingTok, auraColor: e.target.value })}>
                  <option value="#f4d68c">🟡 Emas</option>
                  <option value="#fb7185">🔴 Crimson</option>
                  <option value="#38bdf8">🔵 Biru</option>
                  <option value="#4ade80">🟢 Hijau</option>
                  <option value="#c084fc">🟣 Arcane</option>
                </select>
              </div>
              <div><label className="lbl">Ketinggian / Terbang (ft)</label><input type="number" step="5" value={editingTok.elevation || 0} onChange={e => setEditingTok({ ...editingTok, elevation: Number(e.target.value) })} /></div>
              <div><label className="lbl">Speed Gerak (ft)</label><input type="number" step="5" min="5" value={editingTok.speed || 30} onChange={e => setEditingTok({ ...editingTok, speed: Number(e.target.value) })} /></div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button style={{ flex: 1 }} onClick={() => {
                socket.emit('token:update', { code, tokenId: editingTok.id, patch: { auraRadius: editingTok.auraRadius, auraColor: editingTok.auraColor, elevation: editingTok.elevation, speed: editingTok.speed } });
                setEditingTok(null);
              }}>💾 Terapkan</button>
              {isDM && <button className="danger" onClick={() => { socket.emit('token:remove', { code, tokenId: editingTok.id }); setEditingTok(null); }}>Hapus</button>}
              <button className="sec" onClick={() => setEditingTok(null)}>Batal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
