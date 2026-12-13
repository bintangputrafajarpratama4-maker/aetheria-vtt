# Panduan Deploy Gratis: Render.com (Singapore) + Supabase

Aetheria VTT 2.0 mendukung **Dual-Mode Penyimpanan Otomatis**:
- **Mode Lokal / Offline (tanpa `.env`):** langsung jalankan `npm start` di laptop, semua save tersimpan di `data/sessions/*.json` tanpa internet.
- **Mode Cloud Online (Render + Supabase):** isi `DATABASE_URL`, semua sesi otomatis tersimpan aman di PostgreSQL Supabase dan tidak hilang saat server tidur atau update!

---

## Langkah 1 — Buat Database Gratis di Supabase
1. Buka https://supabase.com lalu buat **New Project** (pilih Region **Southeast Asia (Singapore)** agar ping rendah dari Indonesia).
2. Setelah project aktif, klik tombol **Connect** di bagian atas dashboard → tab **Connection String** → pilih **Session pooler** *(penting: pakai **Session pooler** karena mendukung IPv4 di Render Free Tier!)*.
3. Salin link `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` dan ganti `[YOUR-PASSWORD]` dengan password database project-mu.
4. **Tidak perlu buat tabel manual!** Tabel `vtt_sessions` akan otomatis dibuat saat server Render menyala pertama kali (plus sesi contoh `DEMO1` otomatis dimuat jika database masih kosong).

*(Opsional — hanya jika ingin fitur Upload MP3 lokal permanen di cloud)*:
- Di Supabase → **Storage** → buat bucket baru bernama **`vtt-audio`** dan centang **Public bucket**.
- Ambil **Project URL** (`SUPABASE_URL`) dan **service_role key** (`SUPABASE_SERVICE_KEY`) dari **Project Settings → API**.
- *(Kalau tidak mau repot setting Storage, fitur **Link YouTube BGM** dan **BGM Bawaan** tetap berjalan 100% tanpa ini!)*

---

## Langkah 2 — Upload Proyek ke GitHub
1. Buat repository baru di https://github.com (boleh **Private**).
2. Dari folder `dnd-vtt-v2`, jalankan:
   ```bash
   git init
   git add .
   git commit -m "Aetheria VTT 2.0"
   git branch -M main
   git remote add origin https://github.com/USERNAME_KAMU/aetheria-vtt.git
   git push -u origin main
   ```

---

## Langkah 3 — Deploy Gratis di Render.com
1. Buka https://render.com dan login pakai akun **GitHub**.
2. Klik **New +** → **Blueprint** (akan membaca `render.yaml` otomatis) **ATAU** klik **New +** → **Web Service** dan pilih repo GitHub kamu:
   - **Region:** `Singapore (Southeast Asia)`
   - **Instance Type:** `Free`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
3. Di menu **Environment Variables**, tambahkan:
   - `DATABASE_URL` = *(paste link Session Pooler dari Supabase Langkah 1)*
   - *(Opsional untuk Upload MP3 permanen)*: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_AUDIO_BUCKET=vtt-audio`
4. Klik **Deploy Web Service** — tunggu ~2 menit sampai muncul status **Live**!
5. Cek `https://nama-app-kamu.onrender.com/api/health` → pastikan tampil `"storage": "postgres"`.

---

## Cara Update Web di Masa Depan
Setiap kali ada perubahan fitur di laptop:
```bash
git add .
git commit -m "Update fitur baru"
git push
```
Render otomatis mendeteksi `git push`, build ulang, dan menayangkan versi terbaru dalam ~1–2 menit. **Data sesi di Supabase tetap aman 100%!**

---

## Tips Pemakaian Gratis
- **Render Free Tier** tidur setelah 15 menit tanpa pengunjung; sebelum mulai sesi main bareng teman, DM cukup buka link web ~1 menit lebih awal supaya server bangun. Selama ada pemain di room, server tidak akan tidur.
- **Supabase Free Tier** akan auto-pause jika 7 hari berturut-turut tidak ada akses; cukup buka web VTT minimal 1× seminggu (atau klik **Restore** di dashboard Supabase — data tidak hilang).
- **Kembali Main Offline di Laptop:** cukup jalankan `npm start` tanpa mengisi `DATABASE_URL`!
