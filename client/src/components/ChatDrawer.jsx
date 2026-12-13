import React, { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';
import { modOf } from '../lib/rules';

export default function ChatDrawer({ code, role, senderName, log, players, sheet, onOpenCheck }) {
  const isDM = role === 'dm';
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState('');
  const [adv, setAdv] = useState('');
  const [secret, setSecret] = useState(false);
  const [whisperTo, setWhisperTo] = useState('');
  const [hotbarOpen, setHotbarOpen] = useState(false);
  const logRef = useRef(null);
  const prevLen = useRef(log?.length || 0);

  const storageKey = `aetheria_macros_${role}_${code}`;
  const [macros, setMacros] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return isDM
      ? [
          { icon: '🎲', label: 'd20 Rahasia', kind: 'secret', value: '1d20' },
          { icon: '⚔', label: 'Hit +5', kind: 'roll', value: '1d20+5' },
          { icon: '💥', label: '2d6+3', kind: 'roll', value: '2d6+3' },
          { icon: '🌩', label: 'Guntur!', kind: 'sfx', value: 'thunder' }
        ]
      : [
          { icon: '⚔', label: 'Serang 1d8', kind: 'roll', value: '1d8+3' },
          { icon: '👁', label: 'Perception', kind: 'ability', value: 'wis' },
          { icon: '🥷', label: 'Stealth', kind: 'ability', value: 'dex' },
          { icon: '✨', label: 'Persuasion', kind: 'ability', value: 'cha' }
        ];
  });

  useEffect(() => {
    if ((log?.length || 0) > prevLen.current && !open) {
      setUnread(u => u + ((log?.length || 0) - prevLen.current));
    }
    prevLen.current = log?.length || 0;
    if (open && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log, open]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); setOpen(o => { if (!o) setUnread(0); return !o; }); }
      if (e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); setHotbarOpen(o => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const rollQuick = (formula, label = '', secFlag = secret) => {
    socket.emit('chat:send', { code, from: senderName, type: 'roll', formula, advMode: adv, label, secret: isDM && secFlag });
  };

  const sendInput = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    if (/^\/roll\b/i.test(t)) return rollQuick(t.replace(/^\/roll\s*/i, '') || '1d20');
    if (/^\d*d\d+([+-]\d+)?$/i.test(t)) return rollQuick(t);
    if (isDM && whisperTo) {
      socket.emit('dm:whisper', { code, playerId: whisperTo, text: t });
    } else {
      socket.emit('chat:send', { code, from: senderName, type: 'chat', text: t });
    }
  };

  const runMacro = (m) => {
    if (m.kind === 'sfx' && isDM) return socket.emit('dm:sfx-play', { code, sfx: m.value });
    if (m.kind === 'ability') {
      const mod = modOf(sheet?.ability?.[m.value]?.score);
      return rollQuick(`1d20${mod >= 0 ? '+' + mod : mod}`, m.label, false);
    }
    if (m.kind === 'secret') return rollQuick(m.value, m.label, true);
    rollQuick(m.value, m.label, false);
  };

  const addMacro = () => {
    const label = prompt('Nama tombol macro (cth. Fireball):');
    if (!label) return;
    const value = prompt('Formula dadu (cth. 3d6+4) atau ability (str/dex/con/int/wis/cha):', '1d20+2');
    if (!value) return;
    const isAb = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(value.toLowerCase());
    const next = [...macros, { icon: isAb ? '🧭' : '🎲', label, kind: isAb ? 'ability' : 'roll', value: value.trim() }].slice(0, 8);
    setMacros(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch (_) {}
  };

  return (
    <>
      {/* Quick Macro Hotbar (Bottom-Left) */}
      <div className="hotbar-wrap">
        <button className="sec sm" style={{ borderRadius: 999 }} onClick={() => setHotbarOpen(o => !o)} title="Alt+M">⚡ Macro</button>
        {hotbarOpen && (
          <div className="hotbar-slots">
            {macros.map((m, i) => (
              <button key={i} className="sec sm" onClick={() => runMacro(m)}>{m.icon} {m.label}</button>
            ))}
            {macros.length < 8 && <button className="sec sm" onClick={addMacro}>+ Tambah</button>}
          </div>
        )}
      </div>

      {/* Floating Chat & Dice FAB (Bottom-Right) */}
      <button className="chat-fab" onClick={() => { setOpen(o => !o); setUnread(0); }} title="Alt+C">
        💬 Chat &amp; Dadu {unread > 0 && !open && <span className="pill bad">{unread}</span>}
      </button>

      {open && (
        <div className="chat-drawer">
          <div className="between" style={{ padding: '10px 12px', background: 'var(--surface-2)', borderBottom: '1px solid var(--line)' }}>
            <b className="gold">🎲 Chat &amp; Dadu Cepat</b>
            <div className="row" style={{ gap: 5 }}>
              {isDM && onOpenCheck && <button className="sm" onClick={onOpenCheck}>🎯 Minta Roll</button>}
              {isDM && <button className="sm sec" onClick={() => socket.emit('chat:clear', { code })}>Bersihkan</button>}
              <button className="sm sec" onClick={() => setOpen(false)}>✕</button>
            </div>
          </div>

          <div className="chat-log" ref={logRef}>
            {(log || []).slice(-80).map(e => (
              <div key={e.id} className={`log-row ${e.type || 'chat'}`}>
                <b className="gold">{e.from}:</b> {e.text} {e.secret && e.type !== 'whisper' && <span className="hint">[🔒]</span>}
              </div>
            ))}
          </div>

          <div className="row-wrap" style={{ padding: '6px 10px', background: 'var(--surface-2)', borderTop: '1px solid var(--line-soft)' }}>
            {['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100'].map(f => (
              <button key={f} className="sm sec" onClick={() => rollQuick(f)}>{f.slice(1)}</button>
            ))}
            <select style={{ width: 'auto', marginLeft: 'auto', padding: '4px 6px', fontSize: 12 }} value={adv} onChange={e => setAdv(e.target.value)}>
              <option value="">Normal</option>
              <option value="adv">⬆ ADV</option>
              <option value="dis">⬇ DIS</option>
            </select>
          </div>

          <div className="col" style={{ padding: '8px 10px', gap: 6, borderTop: '1px solid var(--line-soft)' }}>
            {isDM && (
              <div className="row" style={{ fontSize: 12 }}>
                <select style={{ width: 'auto', flex: 1, padding: '4px 6px' }} value={whisperTo} onChange={e => setWhisperTo(e.target.value)}>
                  <option value="">📢 Ke Semua</option>
                  {(players || []).map(p => <option key={p.id} value={p.id}>🔒 Bisik: {p.nama_karakter}</option>)}
                </select>
                <label className="row" style={{ gap: 4, width: 'auto', cursor: 'pointer' }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={secret} onChange={e => setSecret(e.target.checked)} /> 🔒 Rahasia
                </label>
              </div>
            )}
            <div className="row">
              <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendInput()} placeholder="Pesan atau dadu (cth. 2d6+3)…" />
              <button className="sm" onClick={sendInput}>Kirim</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
