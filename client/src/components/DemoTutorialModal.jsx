import React, { useState } from 'react';

export default function DemoTutorialModal({ onClose }) {
  const [step, setStep] = useState('start');

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
        <div className="card-head">📖 Panduan &amp; Tutorial Cepat Sesi Demo (DEMO1)</div>
        <div className="row-wrap" style={{ marginBottom: 10 }}>
          <button className={`chip ${step === 'start' ? 'active' : ''}`} onClick={() => setStep('start')}>1. Mulai Demo</button>
          <button className={`chip ${step === 'battle' ? 'active' : ''}`} onClick={() => setStep('battle')}>2. Battle &amp; AoE</button>
          <button className={`chip ${step === 'teamup' ? 'active' : ''}`} onClick={() => setStep('teamup')}>3. Team-Up &amp; Summon</button>
          <button className={`chip ${step === 'craft' ? 'active' : ''}`} onClick={() => setStep('craft')}>4. Craft, Tempa &amp; Trade</button>
          <button className={`chip ${step === 'dm' ? 'active' : ''}`} onClick={() => setStep('dm')}>5. Kontrol DM &amp; BGM</button>
        </div>

        <div className="col" style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', fontSize: 13.5, lineHeight: 1.55 }}>
          {step === 'start' && (
            <>
              <b className="gold">🔑 Cara Masuk Sesi Demo Siap Tempur (Kode: DEMO1)</b>
              <div>• <b>Tab Browser 1 (Player 1)</b>: Pilih <b>Player</b> → Kode <b>DEMO1</b> → Nama <b>Kurobane</b> (LV 5 Fire Knight + 2 Summon + 3 Passive Aktif).</div>
              <div>• <b>Tab Browser 2 (Player 2 — opsional buat coba Trade &amp; Team-Up)</b>: Pilih <b>Player</b> → Kode <b>DEMO1</b> → Nama <b>Lyra</b> (LV 5 Frost Archmage).</div>
              <div>• <b>Tab Browser 3 (DM)</b>: Pilih <b>Lanjutkan DM</b> → Kode <b>DEMO1</b> → Nama DM <b>DM</b>.</div>
              <div>• <b>Layar TV</b>: Buka <code>/tv?code=DEMO1</code> di layar besar/monitor kedua!</div>
            </>
          )}

          {step === 'battle' && (
            <>
              <b className="gold">⚔ Battle, Reaksi Elemen, Zona AoE &amp; Petak Medan</b>
              <div>1. Buka tab <b>🗺 Peta &amp; Battle</b>. Di kiri = Menu Perintah + Giliran, di kanan = <b>💬 Live Battle Chat</b>.</div>
              <div>2. <b>Reaksi Elemen</b>: Serang <i>Frost Sentinel</i> (aura ❄ Es) pakai <b>Muramasa (🔥 Api)</b> → memicu <b>🔥 MELT ×1.5</b> + Cut-In + Ledakan di atas token!</div>
              <div>3. <b>Shield Break</b>: Pakai skill <b>💥 Shield Breaker</b> ke Boss <i>Ignis</i> untuk langsung menghancurkan Perisai 🔵 +25-nya!</div>
              <div>4. <b>📐 Zona AoE Taktis</b>: Klik <b>📐 Area AoE</b> di atas Peta → klik posisi di antara musuh → lingkaran AoE muncul serentak di semua layar &amp; otomatis menyorot target di dalamnya → pakai <b>Flame Cleave</b>!</div>
              <div>5. <b>🌋 Petak Elemen Peta</b>: Coba geser token ke atas <b>💧 Petak Air</b> atau <b>🔥 Petak Api</b> di peta → langsung terkena aura Basah / damage api otomatis!</div>
            </>
          )}

          {step === 'teamup' && (
            <>
              <b className="gold">🌟 Team-Up Duet, ⏳ Sihir Waktu, 🐾 Summon &amp; ★ Passive</b>
              <div>1. <b>🌟 Team-Up Duet</b>: Gabungkan serangan Kurobane (🔥) &amp; Lyra (❄) pakai 5 SP/MP → langsung memicu Fusi <b>🔥 Melt Showtime!</b></div>
              <div>2. <b>⏳ Sihir Waktu &amp; Taktis</b>: Coba <b>⏪ Chronoshift Rewind</b> (putar balik waktu HP!), <b>💣 Chrono Time Bomb</b> (meledak setelah 2 ronde!), <b>🌀 Gravity Crush</b> (25% HP musuh!), <b>⚖️ Soul Equalize</b>, <b>🩸 Blood Pact</b>, atau <b>🎭 Arcane Mimic</b>!</div>
              <div>3. <b>🐾 Summon</b>: Buka sub-tab <b>🐾 Summon</b> → klik <b>✨ Panggil</b> <i>Shadow Wolf</i> atau <i>Ifrit Spirit</i> → geser tokennya &amp; klik <b>🎮 Kendalikan</b>!</div>
              <div>4. <b>★ 20 Passive Aktif</b>: Cek atau tambah di <b>Character Sheet → + ★ Passive</b>!</div>
            </>
          )}

          {step === 'craft' && (
            <>
              <b className="gold">⚒️ Blacksmith, ⚗️ Crafting, 🤝 Trade &amp; 💾 Ekspor</b>
              <div>1. Buka tab <b>🛒 Shop, ⚒️ Tempa &amp; 🤝 Trade</b>:</div>
              <div>• <b>⚗️ Meja Crafting</b>: Kurobane sudah membawa <i>Ember Core, Frost Shard, &amp; Healing Herb</i> — langsung klik <b>⚗️ Racik!</b> untuk bikin <i>Greater Healing Potion</i> atau <i>Elixir of Fury</i>!</div>
              <div>• <b>⚒️ Blacksmith</b>: Tempa <i>Muramasa</i> atau <i>Kurogane Haori</i> sampai <b>+5</b> pakai Gold!</div>
              <div>• <b>🤝 Kirim Gold/Item</b>: Kirim Potion atau Gold langsung ke <b>Lyra</b>!</div>
              <div>2. <b>🎭 Buku Dunia</b>: Cek tab <b>📖 Cerita &amp; Dunia</b> untuk melihat reputasi NPC (*Master Kenji +45 Sahabat* memberi diskon!).</div>
              <div>3. <b>💾 Ekspor/Impor Karakter</b>: Di tab Character Sheet ada tombol <b>⬇ Ekspor JSON</b> &amp; <b>⬆ Impor JSON</b> untuk simpan/pindah karakter antar sesi.</div>
            </>
          )}

          {step === 'dm' && (
            <>
              <b className="gold">🐉 Kontrol Super DM: Generator, Rest, BGM &amp; Anti-Curang</b>
              <div>• <b>⏭ Giliran Berikut</b> (tab Battle): otomatis menjalankan tick <b>HoT / DoT / Cooldown / Durasi Summon / Petak Elemen</b>!</div>
              <div>• <b>🎲 Generator</b> (bar atas DM): 1-klik acak <i>NPC Dadakan, Peti Loot, Encounter Acak (langsung spawn!), &amp; Tavern/Rumor</i>.</div>
              <div>• <b>☕ Short Rest / 🌙 Long Rest</b>: pulihkan party + animasi Api Unggun di TV!</div>
              <div>• <b>🎵 BGM &amp; Cuaca</b>: putar 5 musik orkestra CC0, 13 SFX Drama, <b>tempel Link YouTube</b>, atau <b>Upload MP3/OGG</b>!</div>
              <div>• <b>📜 Ekspor Recap</b>: unduh seluruh ringkasan cerita, quest, &amp; log tempur sesi jadi file <code>.md</code>!</div>
              <div>• <b>🛡 Anti-Curang</b> (tab Pemain): sakelar <b>📋 Wajib ACC Skill</b> &amp; <b>🔒 Kunci Sheet Player</b>.</div>
            </>
          )}
        </div>

        <button className="sec sm" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>Mengerti, Tutup Panduan</button>
      </div>
    </div>
  );
}
