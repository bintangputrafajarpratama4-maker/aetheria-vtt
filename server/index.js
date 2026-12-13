const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { Server } = require('socket.io');
const {
  loadAllSessions,
  flushAllSaves,
  getStorageMode,
  sessions,
  DATA_DIR,
  genId
} = require('./store');
const { registerSockets } = require('./sockets');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 15 * 1024 * 1024 });

const UPLOAD_DIR = path.join(DATA_DIR, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use(express.json({ limit: '25mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

const SUPABASE_URL = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_SERVICE_KEY = String(process.env.SUPABASE_SERVICE_KEY || '').trim();
const SUPABASE_AUDIO_BUCKET = String(process.env.SUPABASE_AUDIO_BUCKET || 'vtt-audio').trim();
const hasSupabaseStorage = () => Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);

async function uploadToSupabaseStorage(fname, buf, mimeType) {
  const endpoint = `${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_AUDIO_BUCKET)}/${encodeURIComponent(fname)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      apikey: SUPABASE_SERVICE_KEY,
      'Content-Type': mimeType || 'audio/mpeg',
      'x-upsert': 'true'
    },
    body: buf
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Supabase Storage (${res.status}): ${txt.slice(0, 160)}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${encodeURIComponent(SUPABASE_AUDIO_BUCKET)}/${encodeURIComponent(fname)}`;
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    storage: getStorageMode(),
    audioStorage: hasSupabaseStorage() ? 'supabase' : 'local',
    sessions: Object.keys(sessions).length
  });
});

app.post('/api/upload-audio', async (req, res) => {
  try {
    const { name, dataUrl } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') return res.status(400).json({ ok: false, error: 'File audio kosong.' });
    const m = dataUrl.match(/^data:audio\/([a-z0-9.+-]+);base64,(.+)$/i);
    if (!m) return res.status(400).json({ ok: false, error: 'Format harus file audio (MP3/OGG/WAV/M4A/WEBM).' });
    const rawExt = path.extname(String(name || '')).toLowerCase();
    const ext = ['.mp3', '.ogg', '.wav', '.m4a', '.webm'].includes(rawExt)
      ? rawExt
      : (m[1].includes('ogg') ? '.ogg' : (m[1].includes('wav') ? '.wav' : '.mp3'));
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 18 * 1024 * 1024) return res.status(413).json({ ok: false, error: 'Ukuran audio maksimal 18 MB.' });
    const fname = `${genId('bgm')}${ext}`;
    const mimeType = `audio/${m[1]}`;

    if (hasSupabaseStorage()) {
      const publicUrl = await uploadToSupabaseStorage(fname, buf, mimeType);
      return res.json({ ok: true, url: publicUrl, storage: 'supabase', name: String(name || fname).slice(0, 80), size: buf.length });
    }

    fs.writeFileSync(path.join(UPLOAD_DIR, fname), buf);
    res.json({ ok: true, url: `/uploads/${fname}`, storage: 'local', name: String(name || fname).slice(0, 80), size: buf.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'Gagal menyimpan audio: ' + e.message });
  }
});

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  Object.values(nets).forEach(list => {
    (list || []).forEach(net => {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    });
  });
  return out;
}

app.get('/api/lan', (req, res) => {
  res.json({ ips: lanAddresses(), port: Number(process.env.PORT || 3000) });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send('<h1>Aetheria VTT 2.0</h1><p>Jalankan <code>npm run build</code> dulu untuk membuat bundle frontend.</p>');
  });
}

let shuttingDown = false;
async function shutdown(sig) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nMenerima ${sig}, menyimpan semua sesi sebelum berhenti...`);
  try {
    await flushAllSaves();
  } catch (_) {}
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

async function start() {
  const loaded = await loadAllSessions();
  registerSockets(io);

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    const modeLabel = getStorageMode() === 'postgres'
      ? 'Cloud PostgreSQL (Supabase / DATABASE_URL)'
      : `Lokal JSON Offline (${DATA_DIR})`;
    const audioLabel = hasSupabaseStorage()
      ? `Supabase Storage (bucket: ${SUPABASE_AUDIO_BUCKET})`
      : `Lokal (${UPLOAD_DIR})`;
    console.log('========================================');
    console.log(`  Aetheria VTT 2.0 siap dipakai (${loaded} sesi dimuat)`);
    console.log(`  Di komputer ini : http://localhost:${PORT}`);
    lanAddresses().forEach(ip => console.log(`  Pemain (WiFi sama): http://${ip}:${PORT}`));
    console.log(`  Penyimpanan Sesi: ${modeLabel}`);
    console.log(`  Upload Audio    : ${audioLabel}`);
    console.log('========================================');
  });
}

start().catch(err => {
  console.error('Gagal memulai server Aetheria VTT 2.0:', err);
  process.exit(1);
});
