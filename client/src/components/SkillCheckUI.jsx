import React, { useState } from 'react';
import { socket } from '../lib/socket';
import { SKILLS_5E, modOf, fmtMod } from '../lib/rules';

const SAVES = [
  ['STR Save', 'str', 'save'], ['DEX Save', 'dex', 'save'], ['CON Save', 'con', 'save'],
  ['INT Save', 'int', 'save'], ['WIS Save', 'wis', 'save'], ['CHA Save', 'cha', 'save']
];

export function CheckLauncherModal({ code, players, onClose }) {
  const [label, setLabel] = useState('Perception (WIS)');
  const [ability, setAbility] = useState('wis');
  const [kind, setKind] = useState('skill');
  const [dc, setDc] = useState('15');
  const [dcSecret, setDcSecret] = useState(true);
  const [note, setNote] = useState('');

  const launch = () => {
    socket.emit('dm:check-start', { code, label, ability, kind, dc: dc === '' ? null : Number(dc), dcSecret, note, targetIds: [] }, (r) => {
      if (r?.ok) onClose();
      else alert(r?.error || 'Gagal kirim check.');
    });
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="card-head">🎯 Minta Roll — Group Skill Check / Save</div>
        <label className="lbl">Saving Throw</label>
        <div className="row-wrap" style={{ marginBottom: 8 }}>
          {SAVES.map(([l, a, k]) => (
            <button key={l} className={`chip ${label === l ? 'active' : ''}`} onClick={() => { setLabel(l); setAbility(a); setKind(k); }}>{l}</button>
          ))}
        </div>
        <label className="lbl">Skill 5e</label>
        <div className="row-wrap" style={{ marginBottom: 10 }}>
          {SKILLS_5E.map(([l, a, k]) => (
            <button key={l} className={`chip ${label === l ? 'active' : ''}`} onClick={() => { setLabel(l); setAbility(a); setKind(k); }}>{l}</button>
          ))}
        </div>
        <div className="grid-2">
          <div><label className="lbl">Nama Check</label><input value={label} onChange={e => setLabel(e.target.value)} /></div>
          <div>
            <label className="lbl">Atribut Acuan</label>
            <select value={ability} onChange={e => setAbility(e.target.value)}>
              <option value="">Polos (d20)</option>
              {['str', 'dex', 'con', 'int', 'wis', 'cha'].map(k => <option key={k} value={k}>{k.toUpperCase()}</option>)}
            </select>
          </div>
          <div><label className="lbl">DC (kosong = terbuka)</label><input type="number" value={dc} onChange={e => setDc(e.target.value)} /></div>
          <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }}>
            <label className="row" style={{ cursor: 'pointer', width: 'auto' }}>
              <input type="checkbox" style={{ width: 'auto' }} checked={dcSecret} onChange={e => setDcSecret(e.target.checked)} /> 🔒 DC Rahasia
            </label>
          </div>
        </div>
        <div style={{ marginTop: 8 }}>
          <label className="lbl">Konteks / Pesan (opsional)</label>
          <input value={note} onChange={e => setNote(e.target.value)} placeholder="mis. Apakah kalian melihat jebakan di lantai?" />
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button style={{ flex: 1 }} onClick={launch}>🎯 Kirim ke {(players || []).length} Player</button>
          <button className="sec" onClick={onClose}>Batal</button>
        </div>
      </div>
    </div>
  );
}

export default function SkillCheckUI({ code, role, playerId, sheet, check }) {
  const [adv, setAdv] = useState('');
  const [bonus, setBonus] = useState(0);
  const [minimizedId, setMinimizedId] = useState(null);

  if (!check) return null;
  const targets = check.targets || [];
  const results = check.results || {};
  const done = Object.keys(results).length;

  // DM Live Dock
  if (role === 'dm') {
    return (
      <div className="check-dock">
        <div className="between" style={{ marginBottom: 6 }}>
          <div><b className="gold">🎯 {check.label}</b> <span className="pill">{check.dc != null ? `DC ${check.dc}${check.dcSecret && !check.revealed ? ' 🔒' : ''}` : 'Terbuka'}</span></div>
          <span className="hint">{done}/{targets.length}</span>
        </div>
        <div className="col" style={{ gap: 5 }}>
          {targets.map(t => {
            const r = results[t.id];
            return (
              <div key={t.id} className="between" style={{ padding: '5px 8px', borderRadius: 8, background: 'var(--surface-2)' }}>
                <span><b>{t.name}</b>{r?.nat20 ? ' 🌟' : r?.nat1 ? ' 💀' : ''}</span>
                {r ? (
                  <span className="row" style={{ gap: 6 }}>
                    <b>{r.total}</b>
                    {r.pass === true && <span className="pill ok">✅ LULUS</span>}
                    {r.pass === false && <span className="pill bad">❌ GAGAL</span>}
                  </span>
                ) : <span className="hint">⏳ Menunggu…</span>}
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          {check.dc != null && !check.revealed && <button className="sm" style={{ flex: 1 }} onClick={() => socket.emit('dm:check-reveal', { code })}>👁 Buka DC &amp; Hasil</button>}
          <button className="sm sec" style={{ flex: 1 }} onClick={() => socket.emit('dm:check-close', { code })}>Tutup Check</button>
        </div>
      </div>
    );
  }

  // TV Banner
  if (role === 'tv') {
    return (
      <div style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 42, minWidth: 'min(520px, 88vw)', padding: '12px 18px', borderRadius: 14, background: '#0e1528', border: '2px solid #f4d68c', color: '#eef3ff' }}>
        <div className="between">
          <b className="gold" style={{ fontSize: 17 }}>🎯 {check.label}{check.dc != null ? ` · DC ${check.dc}` : (check.dcSecret ? ' · 🔒 DC Rahasia' : '')}</b>
          <span className="hint">{done}/{targets.length}</span>
        </div>
        <div className="row-wrap" style={{ marginTop: 8 }}>
          {targets.map(t => {
            const r = results[t.id];
            return (
              <span key={t.id} className={`pill ${r?.pass === true ? 'ok' : r?.pass === false ? 'bad' : ''}`}>
                {r ? `${t.name}: ${r.total}${r.pass === true ? ' ✅' : r.pass === false ? ' ❌' : ''}` : `⏳ ${t.name}`}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  // Player Popup
  const myRes = playerId ? results[playerId] : null;
  if (minimizedId === check.id) {
    return (
      <button className="sm" style={{ position: 'fixed', left: 16, bottom: 64, zIndex: 83, borderRadius: 999 }} onClick={() => setMinimizedId(null)}>
        🎯 {check.label}{myRes ? ` (${myRes.total})` : ' — Roll!'}
      </button>
    );
  }

  const baseMod = check.ability ? modOf(sheet?.ability?.[check.ability]?.score) : 0;
  return (
    <div className="modal-bg">
      <div className="modal-card" style={{ maxWidth: 450, textAlign: 'center' }}>
        <div className="hint" style={{ letterSpacing: '0.16em', textTransform: 'uppercase' }}>🎯 Permintaan DM</div>
        <h2 className="gold" style={{ fontSize: 24, margin: '4px 0 8px' }}>{check.label}</h2>
        <span className="pill gold">{check.dc != null ? `Target DC ${check.dc}` : (check.dcSecret ? '🔒 DC Rahasia' : 'Roll Terbuka')}</span>
        {check.note && <p className="hint" style={{ fontStyle: 'italic', marginTop: 8 }}>"{check.note}"</p>}

        {!myRes ? (
          <div className="col" style={{ marginTop: 12 }}>
            <div className="between" style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--surface-2)' }}>
              <span>Mod {check.ability ? check.ability.toUpperCase() : 'd20'}: <b>{fmtMod(baseMod)}</b></span>
              <span className="row" style={{ gap: 5 }}>
                Bonus/Prof:
                <button className="sm sec" onClick={() => setBonus(b => b - 1)}>−</button>
                <b>{fmtMod(bonus)}</b>
                <button className="sm sec" onClick={() => setBonus(b => b + 1)}>+</button>
              </span>
              <b className="gold">Total {fmtMod(baseMod + bonus)}</b>
            </div>
            <div className="row" style={{ justifyContent: 'center' }}>
              {[['', 'Normal'], ['adv', '⬆ Advantage'], ['dis', '⬇ Disadvantage']].map(([v, l]) => (
                <button key={v} className={`chip ${adv === v ? 'active' : ''}`} onClick={() => setAdv(v)}>{l}</button>
              ))}
            </div>
            <button style={{ width: '100%', padding: '12px' }} onClick={() => socket.emit('player:check-roll', { code, playerId, checkId: check.id, adv, bonusMod: bonus })}>
              🎲 ROLL SEKARANG!
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 12, padding: 14, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--gold-bright)' }}>
            <div style={{ fontFamily: 'var(--font-title)', fontSize: 38, fontWeight: 900, color: 'var(--gold-bright)' }}>{myRes.total}</div>
            <div className="hint">d20({myRes.raw}) {fmtMod(myRes.mod)}{myRes.nat20 ? ' 🌟 NAT 20!' : myRes.nat1 ? ' 💀 NAT 1!' : ''}</div>
            {myRes.pass === true && <div className="pill ok" style={{ marginTop: 6 }}>✅ LULUS!</div>}
            {myRes.pass === false && <div className="pill bad" style={{ marginTop: 6 }}>❌ GAGAL</div>}
          </div>
        )}

        <button className="sm sec" style={{ width: '100%', marginTop: 12 }} onClick={() => setMinimizedId(check.id)}>
          {myRes ? 'Tutup' : 'Perkecil dulu'}
        </button>
      </div>
    </div>
  );
}
