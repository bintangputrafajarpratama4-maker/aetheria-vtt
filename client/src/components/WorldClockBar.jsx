import React from 'react';
import { socket } from '../lib/socket';

const PHASE_ICON = { pagi: '🌅 Pagi', siang: '☀️ Siang', senja: '🌆 Senja', malam: '🌙 Malam' };
const MOON_ICON = { sabit: '🌙 Sabit', purnama: '🌕 Purnama', gerhana: '🌑 Gerhana' };
const PHASES = ['pagi', 'siang', 'senja', 'malam'];

/**
 * B10 + D24 + A5 + C19) Compact World Clock, Party Fame/Wanted, Camp Buff & PvP Strip
 */
export default function WorldClockBar({ code, role = 'player', worldClock, partyFame, campBuff, pvpMode, partyVehicle }) {
  const clk = worldClock || { day: 1, phase: 'siang', moon: 'sabit', note: '' };
  const fm = partyFame || { fame: 0, wanted: 0, label: 'Petualang' };
  const isDM = role === 'dm';

  const stepPhase = () => {
    const idx = PHASES.indexOf(clk.phase);
    const nextIdx = (idx + 1) % PHASES.length;
    const nextDay = nextIdx === 0 ? (clk.day || 1) + 1 : (clk.day || 1);
    socket.emit('dm:clock-set', { code, day: nextDay, phase: PHASES[nextIdx] });
  };

  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
      gap: 6, padding: '6px 10px', marginBottom: 10, borderRadius: 10,
      background: 'var(--surface-2)', border: '1px solid var(--line-soft)', fontSize: 12
    }}>
      <div className="row-wrap" style={{ gap: 6 }}>
        <span className="pill gold">📅 Hari {clk.day || 1} · {PHASE_ICON[clk.phase] || '☀️ Siang'}</span>
        <span className="pill">{MOON_ICON[clk.moon] || '🌙 Sabit'}</span>
        {clk.note && <span className="hint" style={{ fontSize: 11.5 }}>· {clk.note}</span>}
        {isDM && (
          <>
            <button className="sm sec" style={{ padding: '2px 7px', fontSize: 11 }} onClick={stepPhase} title="Majukan waktu (otomatis ubah pencahayaan peta)">⏭ Waktu</button>
            <select style={{ width: 'auto', padding: '2px 6px', fontSize: 11 }} value={clk.moon || 'sabit'}
              onChange={e => socket.emit('dm:clock-set', { code, moon: e.target.value })}>
              <option value="sabit">🌙 Sabit</option>
              <option value="purnama">🌕 Purnama</option>
              <option value="gerhana">🌑 Gerhana</option>
            </select>
          </>
        )}
      </div>

      <div className="row-wrap" style={{ gap: 6 }}>
        {pvpMode?.active && <span className="pill bad">⚔ MODE DUEL PvP AKTIF</span>}
        {campBuff && <span className="pill ok" title={campBuff.desc}>{campBuff.icon} {campBuff.name}</span>}
        {partyVehicle && <span className="pill" title={`${partyVehicle.name} (${partyVehicle.speed})`}>{partyVehicle.icon} {partyVehicle.name} (HP {partyVehicle.hp_current}/{partyVehicle.hp_max})</span>}
        <span className={`pill ${fm.wanted >= 2 ? 'bad' : (fm.fame >= 25 ? 'ok' : '')}`}>
          {fm.wanted > 0 ? `🚨 WANTED ${'★'.repeat(fm.wanted)}` : `⚖️ ${fm.label} (${fm.fame >= 0 ? '+' : ''}${fm.fame})`}
        </span>
      </div>
    </div>
  );
}
