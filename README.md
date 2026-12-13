# Aetheria VTT 2.0 (`dnd-vtt-v2`)

Rombak total arsitektur **DnD VTT** menjadi aplikasi modular **React 18 + Vite + Node.js + Socket.IO** dengan aturan **Hybrid JRPG × D&D Ringan**, performa **60 FPS**, dan penyimpanan **per-sesi** (`data/sessions/<KODE>.json`).

## Cara Menjalankan
```bash
npm install
npm run build
npm start
```
Buka `http://localhost:3000` (atau IP LAN untuk perangkat lain di WiFi yang sama). Layar TV tersedia di `http://localhost:3000/tv`.

## Fitur Utama
- **Hybrid JRPG × D&D Rules & Auto Stat Scaling**: 6 Ability (`STR/DEX/CON/INT/WIS/CHA`) otomatis menambah Max HP, Max MP, Max SP, AC, Initiative, Damage Fisik/Sihir, DEF, Bonus Heal, Passive Perception, dan Diskon Shop CHA.
- **Pohon Evolusi Kelas + Preset 12 Kelas 1-Klik**: Tier 1–4, Kelas Asal, syarat LV + EXP Kelas (auto-unlock + auto EXP Kelas dari battle), bonus stat permanen anti-dobel, dan skill lama tetap aman.
- **Battle Map 60 FPS**: Multi-map, Grid & Snap, Fog of War kuas, Token Pro (garis jarak gerak `ft` saat drag, Aura lingkaran spell, Badge Ketinggian `✈`), Pings, dan Cuaca + Filter Waktu.
- **Mode Battle Ganda (JRPG Elemen / D&D d20)**: Reaksi Elemen, Combo, Limit Break 100%, AI Auto-Musuh, Boss HP Bar Sinematik + Transisi Fase, dan Battle MVP Awards.
- **Alat Meja Lengkap**: Animasi Dadu (Nat 20/Nat 1), Floating Chat & Macro Hotbar, Group Skill Check (18 Skill 5e + Save + DC Rahasia), Turn Timer, Jam Pasir Countdown, Voting Party, Animasi Peti Harta, Minigame Lockpicking berskala DEX, dan 5-Layer Ambient Soundboard + 8 SFX WebAudio Offline (0 MB).
- **Layar TV Cinema (`/tv`)**: Full-bleed baca-saja dengan shortcut `F` (Fullscreen), `S` (Sidebar), dan `M` (Mute).
