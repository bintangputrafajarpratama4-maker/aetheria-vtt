// Pure WebAudio Offline SFX + 5-Layer Procedural Ambient Soundboard (0 MB assets)
let ctx = null;
let masterGain = null;
let pinkBuf = null;
const layers = {};
let muted = false;
let currentAmb = { layers: { rain: 0, fire: 0, wind: 0, cave: 0, tavern: 0 }, master: 0.7 };
let currentBgm = { track: 'none', volume: 0.45 };
let accentTimer = null;
let bgmTimer = null;
let bgmStep = 0;
let bgmAudioEl = null;
let bgmAudioTrack = '';

// Aset Audio Lokal Gratis (Lisensi CC0 Public Domain — tersimpan di client/public/audio/)
const BGM_ASSETS = {
  town: '/audio/bgm/town.ogg',
  dungeon: '/audio/bgm/dungeon.ogg',
  battle: '/audio/bgm/battle.mp3',
  boss: '/audio/bgm/boss.ogg',
  victory: '/audio/bgm/victory.ogg'
};

const SFX_ASSETS = {
  magic: '/audio/sfx/magic.ogg',
  coins: '/audio/sfx/coins.wav',
  thunder: '/audio/sfx/thunder.ogg',
  explosion: '/audio/sfx/explosion.wav',
  dragon: '/audio/sfx/dragon.ogg',
  boss: '/audio/sfx/dragon.ogg',
  evil_laugh: '/audio/sfx/evil_laugh.ogg',
  sword: '/audio/sfx/sword.wav',
  hit: '/audio/sfx/hit.mp3',
  door: '/audio/sfx/door.ogg',
  anvil: '/audio/sfx/anvil.ogg'
};

const sfxCache = {};
function playAudioAsset(url, vol = 0.75) {
  try {
    let base = sfxCache[url];
    if (!base) {
      base = new Audio(url);
      base.preload = 'auto';
      sfxCache[url] = base;
    }
    const inst = base.cloneNode(true);
    inst.volume = Math.max(0, Math.min(1, vol));
    const p = inst.play();
    if (p && p.catch) p.catch(() => {});
    return true;
  } catch (_) {
    return false;
  }
}

try { muted = localStorage.getItem('aetheria_sfx') === 'off'; } catch (_) {}

function ensureCtx() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : (currentAmb.master ?? 0.7);
    masterGain.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 4);
    pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.05;
      b6 = w * 0.115926;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function buildLayer(key) {
  if (layers[key]) return layers[key];
  const c = ensureCtx();
  if (!c) return null;
  const src = c.createBufferSource();
  src.buffer = pinkBuf;
  src.loop = true;
  const fl = c.createBiquadFilter();
  const gn = c.createGain();
  gn.gain.value = 0;
  if (key === 'rain') { fl.type = 'bandpass'; fl.frequency.value = 1400; fl.Q.value = 0.6; }
  else if (key === 'fire') { fl.type = 'lowpass'; fl.frequency.value = 340; fl.Q.value = 0.9; }
  else if (key === 'wind') { fl.type = 'bandpass'; fl.frequency.value = 480; fl.Q.value = 3.0; }
  else if (key === 'cave') { fl.type = 'lowpass'; fl.frequency.value = 180; fl.Q.value = 1.4; }
  else { fl.type = 'bandpass'; fl.frequency.value = 620; fl.Q.value = 0.9; }
  src.connect(fl); fl.connect(gn); gn.connect(masterGain);
  src.start();
  layers[key] = { src, gain: gn };
  return layers[key];
}

export function isSfxEnabled() { return !muted; }
export function setSfxEnabled(on) {
  muted = !on;
  try { localStorage.setItem('aetheria_sfx', on ? 'on' : 'off'); } catch (_) {}
  applyAmbience(currentAmb);
  applyBgm(currentBgm);
}

// 5 Procedural Offline JRPG BGM Themes (0 MB external files, zero CPU when 'none')
const BGM_THEMES = {
  town: { tempo: 460, wave: 'triangle', bassWave: 'sine', mel: [261.6, 329.6, 392.0, 523.3, 392.0, 329.6, 293.7, 349.2, 440.0, 523.3, 440.0, 349.2], bass: [130.8, 130.8, 164.8, 164.8, 146.8, 146.8, 174.6, 174.6, 110.0, 110.0, 146.8, 196.0] },
  dungeon: { tempo: 620, wave: 'sine', bassWave: 'triangle', mel: [293.7, 0, 349.2, 329.6, 0, 277.2, 293.7, 0, 220.0, 261.6, 0, 246.9], bass: [73.4, 73.4, 87.3, 73.4, 65.4, 65.4, 73.4, 73.4, 82.4, 82.4, 73.4, 69.3] },
  battle: { tempo: 185, wave: 'sawtooth', bassWave: 'triangle', mel: [329.6, 392.0, 493.9, 392.0, 523.3, 493.9, 392.0, 329.6, 293.7, 369.9, 440.0, 493.9, 587.3, 493.9, 440.0, 369.9], bass: [164.8, 164.8, 196.0, 164.8, 130.8, 130.8, 146.8, 164.8, 146.8, 146.8, 185.0, 146.8, 196.0, 185.0, 164.8, 146.8] },
  boss: { tempo: 145, wave: 'sawtooth', bassWave: 'sawtooth', mel: [293.7, 311.1, 293.7, 440.0, 466.2, 440.0, 349.2, 329.6, 293.7, 440.0, 587.3, 554.4, 466.2, 440.0, 349.2, 329.6], bass: [73.4, 73.4, 110.0, 73.4, 87.3, 87.3, 116.5, 110.0, 73.4, 73.4, 146.8, 138.6, 116.5, 110.0, 87.3, 82.4] },
  victory: { tempo: 240, wave: 'triangle', bassWave: 'sine', mel: [523.3, 659.3, 784.0, 1046.5, 784.0, 880.0, 987.8, 1046.5, 0, 784.0, 880.0, 1046.5], bass: [261.6, 261.6, 329.6, 261.6, 196.0, 220.0, 246.9, 261.6, 174.6, 196.0, 220.0, 261.6] }
};

export function applyBgm(bgm) {
  if (bgm) currentBgm = {
    track: bgm.track || 'none',
    volume: bgm.volume ?? 0.45,
    customUrl: bgm.customUrl || '',
    youtubeId: bgm.youtubeId || '',
    label: bgm.label || ''
  };
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  const vol = Math.max(0.05, Math.min(1, currentBgm.volume ?? 0.45));

  // Matikan audio lokal bila 'none', sedang mute, atau sedang putar YouTube
  if (!currentBgm.track || currentBgm.track === 'none' || currentBgm.track === 'youtube' || muted) {
    if (bgmAudioEl) {
      try { bgmAudioEl.pause(); bgmAudioEl.currentTime = 0; } catch (_) {}
      bgmAudioTrack = '';
    }
    return;
  }

  // Utamakan File Upload DM (/uploads/...) atau Aset Musik CC0 Asli (/audio/bgm/...)!
  const assetUrl = (currentBgm.track === 'upload' && currentBgm.customUrl)
    ? currentBgm.customUrl
    : BGM_ASSETS[currentBgm.track];
  const trackKey = currentBgm.track === 'upload' ? `upload:${currentBgm.customUrl}` : currentBgm.track;
  if (assetUrl && typeof Audio !== 'undefined') {
    try {
      if (!bgmAudioEl) {
        bgmAudioEl = new Audio();
        bgmAudioEl.loop = true;
      }
      if (bgmAudioTrack !== trackKey) {
        bgmAudioEl.pause();
        bgmAudioEl.src = assetUrl;
        bgmAudioEl.loop = currentBgm.track !== 'victory';
        bgmAudioEl.currentTime = 0;
        bgmAudioTrack = trackKey;
      }
      bgmAudioEl.volume = vol;
      const p = bgmAudioEl.play();
      if (p && p.catch) {
        p.catch(() => {
          // Browser belum di-unlock: akan otomatis main saat klik pertama (unlockAudio)
        });
      }
      return;
    } catch (_) {}
  }

  // Fallback otomatis ke WebAudio Synth jika aset tidak tersedia
  const th = BGM_THEMES[currentBgm.track];
  if (!th || muted || !ctx) return;
  bgmStep = 0;
  bgmTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running' || muted || document.hidden) return;
    const vNow = Math.max(0.05, Math.min(1, currentBgm.volume ?? 0.45));
    const now = ctx.currentTime + 0.01;
    const fMel = th.mel[bgmStep % th.mel.length];
    const fBass = th.bass[bgmStep % th.bass.length];
    bgmStep++;
    const dur = Math.min(0.42, (th.tempo / 1000) * 0.9);
    const playNote = (freq, wave, gainVal) => {
      if (!freq) return;
      const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = wave; o.frequency.setValueAtTime(freq, now);
      fl.type = 'lowpass'; fl.frequency.value = wave === 'sawtooth' ? 1200 : 2400;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainVal * vNow, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(fl); fl.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + dur + 0.03);
    };
    playNote(fMel, th.wave, th.wave === 'sawtooth' ? 0.055 : 0.09);
    playNote(fBass, th.bassWave, th.bassWave === 'sawtooth' ? 0.05 : 0.085);
  }, th.tempo);
}

export function applyAmbience(amb) {
  if (amb) currentAmb = amb;
  const ls = currentAmb.layers || {};
  const anyOn = Object.values(ls).some(v => v > 0.01);
  if (!anyOn) {
    if (ctx) Object.values(layers).forEach(l => l.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15));
    return;
  }
  if (!ctx) return;
  const t = ctx.currentTime;
  masterGain.gain.setTargetAtTime(muted ? 0 : (currentAmb.master ?? 0.7), t, 0.15);
  ['rain', 'fire', 'wind', 'cave', 'tavern'].forEach(k => {
    const v = ls[k] || 0;
    if (v > 0.01 || layers[k]) {
      const n = buildLayer(k);
      if (n) n.gain.gain.setTargetAtTime(v * 0.6, t, 0.2);
    }
  });
  if (!accentTimer) {
    accentTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || muted || document.hidden) return;
      const cur = currentAmb.layers || {}, now = ctx.currentTime;
      if (cur.cave > 0.05 && Math.random() < 0.3) {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = 900 + Math.random() * 600;
        o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f * 1.4, now + 0.09);
        g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.12 * cur.cave, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.28);
      }
    }, 650);
  }
}

export function unlockAudio() {
  ensureCtx();
  applyAmbience(currentAmb);
  applyBgm(currentBgm);
}

export function playSfx(name) {
  if (muted) return;
  // Utamakan Aset Rekaman SFX CC0 Asli bila tersedia!
  const sfxUrl = SFX_ASSETS[name];
  if (sfxUrl && playAudioAsset(sfxUrl, 0.72)) return;

  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.01;
  const tone = (f, t0, dur, type = 'sine', v = 0.25, endF) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (endF) o.frequency.exponentialRampToValueAtTime(endF, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  };
  const noise = (t0, dur, ft, f, q, v, endF) => {
    const s = c.createBufferSource(); s.buffer = pinkBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = ft; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (endF) fl.frequency.exponentialRampToValueAtTime(endF, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t0, Math.random() * 2, dur + 0.04);
  };
  if (name === 'dice') { for (let i = 0; i < 4; i++) noise(t + i * 0.05, 0.045, 'bandpass', 1900 + Math.random() * 1400, 3.5, 0.28); }
  else if (name === 'nat20') { [523, 659, 784, 1046, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.45, 'triangle', 0.26)); }
  else if (name === 'nat1') { tone(210, t, 0.22, 'sawtooth', 0.2, 140); tone(140, t + 0.16, 0.4, 'sawtooth', 0.22, 85); }
  else if (name === 'hit') { tone(135, t, 0.18, 'sine', 0.4, 52); noise(t, 0.08, 'bandpass', 700, 0.9, 0.35); }
  else if (name === 'heal') { [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.09, 0.28, 'sine', 0.22)); }
  else if (name === 'bell' || name === 'prompt') { tone(660, t, 0.55, 'sine', 0.24); tone(990, t + 0.06, 0.45, 'sine', 0.16); }
  else if (name === 'tick') { tone(540, t, 0.07, 'triangle', 0.18); }
  else if (name === 'ping') { tone(1046, t, 0.18, 'sine', 0.22); tone(1568, t + 0.08, 0.22, 'sine', 0.16); }
  else if (name === 'boss' || name === 'dragon') { tone(105, t, 1.3, 'sawtooth', 0.24, 50); noise(t, 1.3, 'bandpass', 520, 2, 0.5, 140); }
  else if (name === 'thunder') { noise(t, 0.22, 'highpass', 900, 0.7, 0.48); noise(t + 0.05, 1.9, 'lowpass', 230, 1.2, 0.75, 55); }
  else if (name === 'sword') { tone(1950, t, 0.24, 'triangle', 0.22, 1300); noise(t, 0.12, 'bandpass', 4200, 3.5, 0.35); }
  else if (name === 'door') { tone(190, t, 0.65, 'sawtooth', 0.14, 440); }
  else if (name === 'magic') { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.05, 0.3, 'sine', 0.16)); }
  else if (name === 'coins') { [2637, 3136, 3520, 3951].forEach((f, i) => tone(f, t + i * 0.055, 0.18, 'sine', 0.16)); }
  else if (name === 'horror') { tone(233, t, 1.3, 'sine', 0.18, 218); tone(330, t + 0.06, 1.2, 'triangle', 0.14, 311); }
  else if (name === 'horn') { tone(146.8, t, 1.3, 'sawtooth', 0.18); tone(220, t + 0.04, 1.25, 'sawtooth', 0.15); }
  else if (name === 'evil_laugh') { [260, 230, 200, 175, 145].forEach((f, i) => tone(f, t + i * 0.14, 0.11, 'sawtooth', 0.18, f * 0.82)); }
  else if (name === 'explosion') { tone(95, t, 0.75, 'sine', 0.45, 28); noise(t, 0.9, 'lowpass', 380, 1.0, 0.7, 65); }
  else if (name === 'fanfare') { [523.3, 659.3, 784, 1046.5, 1046.5].forEach((f, i) => tone(f, t + [0, 0.1, 0.2, 0.32, 0.5][i], i === 4 ? 0.6 : 0.18, 'triangle', 0.26)); }
  else if (name === 'heartbeat') { tone(68, t, 0.12, 'sine', 0.45, 42); tone(62, t + 0.18, 0.15, 'sine', 0.36, 38); tone(68, t + 0.65, 0.12, 'sine', 0.45, 42); tone(62, t + 0.83, 0.15, 'sine', 0.36, 38); }
  else if (name === 'anvil') { tone(1480, t, 0.38, 'triangle', 0.25, 1320); tone(2960, t, 0.28, 'sine', 0.16, 2800); noise(t, 0.05, 'highpass', 3200, 2, 0.3); }
}
