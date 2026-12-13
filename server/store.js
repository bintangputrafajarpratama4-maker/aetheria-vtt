const fs = require('fs');
const path = require('path');

// Auto-load .env lokal (opsional, tidak menimpa environment variable dari Render/Railway/OS)
(function loadDotEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (_) {}
})();

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data', 'sessions');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DATABASE_URL = String(process.env.DATABASE_URL || '').trim();
const sessions = {};
const saveTimers = new Map();
const pendingDbWrites = new Map();
let pgPool = null;
let storageMode = 'local';

function getStorageMode() {
  return storageMode;
}

function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return sessions[code] ? genCode() : code;
}

function sessionFile(code) {
  const safe = String(code || '').replace(/[^A-Z0-9_-]/gi, '').toUpperCase();
  return path.join(DATA_DIR, `${safe}.json`);
}

function sanitizeSession(s) {
  const copy = Object.assign({}, s, { dmSocketId: null });
  const cleanPlayers = {};
  Object.keys(s.players || {}).forEach(pid => {
    cleanPlayers[pid] = Object.assign({}, s.players[pid], { socketId: null });
  });
  copy.players = cleanPlayers;
  return copy;
}

function loadLocalSessionsFromDisk() {
  let count = 0;
  try {
    const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json') && !f.endsWith('.bak.json'));
    for (const f of files) {
      const full = path.join(DATA_DIR, f);
      try {
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
        if (parsed && parsed.code) {
          parsed.dmSocketId = null;
          Object.values(parsed.players || {}).forEach(p => { p.socketId = null; });
          sessions[parsed.code] = parsed;
          count++;
        }
      } catch (_) {
        const bak = full.replace(/\.json$/, '.bak.json');
        if (fs.existsSync(bak)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(bak, 'utf8'));
            if (parsed && parsed.code) {
              parsed.dmSocketId = null;
              Object.values(parsed.players || {}).forEach(p => { p.socketId = null; });
              sessions[parsed.code] = parsed;
              count++;
            }
          } catch (_) {}
        }
      }
    }
  } catch (_) {}
  return count;
}

async function initPostgres() {
  const { Pool } = require('pg');
  const isLocalPg = /localhost|127\.0\.0\.1|sslmode=disable/i.test(DATABASE_URL);
  pgPool = new Pool({
    connectionString: DATABASE_URL,
    ssl: isLocalPg ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000
  });
  pgPool.on('error', err => {
    console.error('[PostgreSQL] Pool error:', err.message);
  });
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS vtt_sessions (
      code TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  storageMode = 'postgres';
}

async function loadAllSessions() {
  if (DATABASE_URL) {
    try {
      await initPostgres();
      const { rows } = await pgPool.query('SELECT code, data FROM vtt_sessions ORDER BY updated_at DESC');
      let count = 0;
      for (const row of rows) {
        const parsed = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
        if (parsed && parsed.code) {
          parsed.dmSocketId = null;
          Object.values(parsed.players || {}).forEach(p => { p.socketId = null; });
          sessions[parsed.code] = parsed;
          count++;
        }
      }
      // Jika database cloud masih kosong sama sekali, otomatis isi DEMO1 jika ada di disk
      if (count === 0) {
        const demoFile = sessionFile('DEMO1');
        if (fs.existsSync(demoFile)) {
          try {
            const demo = JSON.parse(fs.readFileSync(demoFile, 'utf8'));
            if (demo && demo.code) {
              demo.dmSocketId = null;
              Object.values(demo.players || {}).forEach(p => { p.socketId = null; });
              sessions[demo.code] = demo;
              await saveSessionNow(demo.code);
              count++;
            }
          } catch (_) {}
        }
      }
      return count;
    } catch (err) {
      console.error('[PostgreSQL] Gagal terhubung ke DATABASE_URL, fallback ke mode Lokal JSON:', err.message);
      pgPool = null;
      storageMode = 'local';
    }
  }
  storageMode = 'local';
  return loadLocalSessionsFromDisk();
}

function saveLocalNow(code, copy) {
  const file = sessionFile(code);
  const tmp = file + '.tmp';
  const bak = file.replace(/\.json$/, '.bak.json');
  try {
    fs.writeFileSync(tmp, JSON.stringify(copy), 'utf8');
    if (fs.existsSync(file)) {
      try { fs.copyFileSync(file, bak); } catch (_) {}
    }
    fs.renameSync(tmp, file);
  } catch (err) {
    console.error('Save session local error:', code, err.message);
  }
}

function saveSessionNow(code) {
  const s = sessions[code];
  if (!s) return Promise.resolve();
  const copy = sanitizeSession(s);

  if (pgPool && storageMode === 'postgres') {
    const prev = pendingDbWrites.get(code) || Promise.resolve();
    const payload = JSON.stringify(copy);
    const next = prev
      .catch(() => {})
      .then(() =>
        pgPool.query(
          `INSERT INTO vtt_sessions (code, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (code) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [code, payload]
        )
      )
      .catch(err => {
        console.error('[PostgreSQL] Save session error:', code, err.message);
      })
      .finally(() => {
        if (pendingDbWrites.get(code) === next) pendingDbWrites.delete(code);
      });
    pendingDbWrites.set(code, next);
    return next;
  }

  saveLocalNow(code, copy);
  return Promise.resolve();
}

function scheduleSave(code) {
  if (!code || !sessions[code]) return;
  if (saveTimers.has(code)) clearTimeout(saveTimers.get(code));
  const delayMs = storageMode === 'postgres' ? 450 : 280;
  saveTimers.set(code, setTimeout(() => {
    saveTimers.delete(code);
    saveSessionNow(code);
  }, delayMs));
}

async function flushAllSaves() {
  const codes = Array.from(saveTimers.keys());
  codes.forEach(code => {
    clearTimeout(saveTimers.get(code));
    saveTimers.delete(code);
    saveSessionNow(code);
  });
  const writes = Array.from(pendingDbWrites.values());
  if (writes.length) await Promise.allSettled(writes);
  if (pgPool) {
    try { await pgPool.end(); } catch (_) {}
    pgPool = null;
  }
}

module.exports = {
  DATA_DIR,
  sessions,
  genId,
  genCode,
  getStorageMode,
  loadAllSessions,
  saveSessionNow,
  scheduleSave,
  flushAllSaves
};
