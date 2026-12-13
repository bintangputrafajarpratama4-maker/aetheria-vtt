import React, { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';

function fmtTime(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch (_) { return ''; }
}

function classifyMsg(e) {
  const t = e.type || 'chat';
  const txt = String(e.text || '');
  if (t === 'damage') return { kind: 'damage', icon: txt.includes('COUNTER') ? '⚡' : (txt.includes('SHIELD BREAK') || txt.includes('HANCUR') ? '💥' : (txt.includes('Reflect') ? '🪞' : '⚔')) };
  if (t === 'heal') return { kind: txt.includes('Shield') || txt.includes('Barrier') ? 'shield' : 'heal', icon: txt.includes('Shield') || txt.includes('Barrier') ? '🔵' : '💚' };
  if (t === 'roll') return { kind: 'roll', icon: '🎲' };
  if (t === 'system' || t === 'narrative') return { kind: 'system', icon: '📜' };
  if (t === 'whisper') return { kind: 'whisper', icon: '🔒' };
  return { kind: 'chat', icon: '💬' };
}

/**
 * Live Battle Log + Chat Feed (ala Foundry VTT / Roll20 / RPG Chat)
 * Embedded directly inside the Battle tab for both Player and DM!
 */
export default function BattleFeedChat({ code, role, senderName, log = [], battle, players = [], height = 340 }) {
  const isDM = role === 'dm';
  const [filter, setFilter] = useState('all'); // all | combat | chat
  const [text, setText] = useState('');
  const [whisperTo, setWhisperTo] = useState('');
  const listRef = useRef(null);

  const activeEntry = battle?.activeId ? battle?.entries?.[battle.activeId] : null;

  const filtered = (log || []).filter(e => {
    if (filter === 'combat') return ['damage', 'heal', 'roll', 'system'].includes(e.type);
    if (filter === 'chat') return ['chat', 'whisper', 'narrative'].includes(e.type || 'chat');
    return true;
  }).slice(-70);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [filtered.length, filter]);

  const sendQuickRoll = (formula) => {
    socket.emit('chat:send', { code, from: senderName, type: 'roll', formula });
  };

  const sendMsg = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    if (/^\/r(oll)?\b/i.test(t)) return sendQuickRoll(t.replace(/^\/r(oll)?\s*/i, '') || '1d20');
    if (/^\d*d\d+([+-]\d+)?$/i.test(t)) return sendQuickRoll(t);
    if (isDM && whisperTo) {
      socket.emit('dm:whisper', { code, playerId: whisperTo, text: t });
    } else {
      socket.emit('chat:send', { code, from: senderName, type: 'chat', text: t });
    }
  };

  return (
    <div className="card bf-card">
      <div className="card-head" style={{ marginBottom: 8, paddingBottom: 8 }}>
        <div className="row-wrap" style={{ gap: 6 }}>
          <span>💬 Live Battle Chat</span>
          {activeEntry && <span className="pill gold" style={{ fontSize: 11 }}>▶ {activeEntry.name} · R{battle?.round || 1}</span>}
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className={`sm ${filter === 'all' ? '' : 'sec'}`} style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setFilter('all')}>Semua</button>
          <button className={`sm ${filter === 'combat' ? '' : 'sec'}`} style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setFilter('combat')}>⚔ Aksi</button>
          <button className={`sm ${filter === 'chat' ? '' : 'sec'}`} style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setFilter('chat')}>💬 Chat</button>
          {isDM && <button className="sm sec" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => socket.emit('chat:clear', { code })} title="Bersihkan chat">🗑</button>}
        </div>
      </div>

      {/* Chat Stream */}
      <div className="bf-stream" ref={listRef} style={{ height }}>
        {filtered.length === 0 ? (
          <div className="hint" style={{ textAlign: 'center', marginTop: 40 }}>
            ⚔ Belum ada aksi atau pesan. Serang musuh, pakai skill, atau ketik obrolan RP di bawah!
          </div>
        ) : filtered.map((e, i) => {
          const { kind, icon } = classifyMsg(e);
          const isMine = kind === 'chat' && String(e.from || '').toLowerCase() === String(senderName || '').toLowerCase();
          if (kind === 'system') {
            return (
              <div key={e.id || i} className="bf-msg bf-system">
                <span className="bf-sys-pill"><b>{e.from}:</b> {e.text}</span>
              </div>
            );
          }
          if (kind === 'chat' || kind === 'whisper') {
            return (
              <div key={e.id || i} className={`bf-msg bf-bubble-row ${isMine ? 'mine' : 'other'}`}>
                <div className={`bf-bubble ${kind} ${isMine ? 'mine' : ''}`}>
                  <div className="bf-meta">
                    <b>{icon} {e.from}</b>
                    <span>{fmtTime(e.ts)}</span>
                  </div>
                  <div className="bf-text">{e.text}</div>
                </div>
              </div>
            );
          }
          return (
            <div key={e.id || i} className={`bf-msg bf-combat ${kind}`}>
              <div className="bf-meta">
                <b>{icon} {e.from}</b>
                <span>{fmtTime(e.ts)}</span>
              </div>
              <div className="bf-text">{e.text}</div>
            </div>
          );
        })}
      </div>

      {/* Quick Dice & Chat Input Composer */}
      <div className="bf-composer">
        <div className="row-wrap" style={{ gap: 4 }}>
          {['1d20', '2d6', '1d8', '1d100'].map(f => (
            <button key={f} className="sm sec" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => sendQuickRoll(f)}>🎲 {f}</button>
          ))}
          {isDM && players.length > 0 && (
            <select style={{ width: 'auto', marginLeft: 'auto', padding: '3px 6px', fontSize: 11.5 }} value={whisperTo} onChange={e => setWhisperTo(e.target.value)}>
              <option value="">📢 Semua</option>
              {players.map(p => <option key={p.id} value={p.id}>🔒 Bisik: {p.nama_karakter}</option>)}
            </select>
          )}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendMsg()}
            placeholder="Ketik chat RP, teriakan jurus, atau dadu (cth. /r 1d20+3)…"
            style={{ padding: '7px 10px', fontSize: 13.5 }}
          />
          <button className="sm" onClick={sendMsg}>Kirim ➤</button>
        </div>
      </div>
    </div>
  );
}
