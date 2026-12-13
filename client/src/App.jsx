import React, { useEffect, useState } from 'react';
import { socket } from './lib/socket';
import { applyAmbience, applyBgm, playSfx } from './lib/audio';
import LandingPage from './pages/LandingPage';
import DmPage from './pages/DmPage';
import PlayerPage from './pages/PlayerPage';
import TvPage from './pages/TvPage';
import CombatFxOverlay from './components/CombatFxOverlay';
import BgmYoutubePlayer from './components/BgmYoutubePlayer';

export default function App() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  const [session, setSession] = useState(() => {
    if (window.location.pathname === '/tv') return { role: 'tv', code: '', state: null };
    return null;
  });
  const [diceRolls, setDiceRolls] = useState([]);
  const [pings, setPings] = useState([]);
  const [combatFx, setCombatFx] = useState([]);
  const [aoeFx, setAoeFx] = useState([]);
  const [fxBanner, setFxBanner] = useState(null);
  const [mvp, setMvp] = useState(null);
  const [splash, setSplash] = useState(null);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('aetheria_theme', next); } catch (_) {}
  };

  const triggerSplash = (kicker, title, sub, sfx = 'nat20') => {
    setSplash({ kicker, title, sub });
    playSfx(sfx);
    setTimeout(() => setSplash(null), 2900);
  };

  useEffect(() => {
    const patchState = (fn) => setSession(prev => prev && prev.state ? { ...prev, state: fn(prev.state) } : prev);

    socket.on('players:updated', (players) => patchState(s => ({ ...s, players })));
    socket.on('player:updated', (me) => patchState(s => ({ ...s, me })));
    socket.on('npcs:updated', (npcs) => patchState(s => ({ ...s, npcs })));
    socket.on('classes:updated', (classes) => patchState(s => ({ ...s, classes })));
    socket.on('map:updated', ({ map, maps, activeMapId }) => patchState(s => ({ ...s, map, maps, activeMapId })));
    socket.on('battle:updated', (battle) => patchState(s => ({ ...s, battle, bossBar: battle.bossBar ?? s.bossBar })));
    socket.on('boss:updated', (bossBar) => patchState(s => ({ ...s, bossBar })));
    socket.on('boss:phase-fx', (b) => triggerSplash(`👑 FASE ${b.phase}/${b.maxPhase}`, b.title, b.subtitle, 'boss'));
    socket.on('class:evolved', (ev) => triggerSplash(`🌟 EVOLUSI KELAS · TIER ${ev.tier}`, `${ev.charName} → ${ev.toClass}`, (ev.bonuses || []).join(' · '), 'nat20'));
    socket.on('check:updated', (activeCheck) => {
      patchState(s => ({ ...s, activeCheck }));
      if (activeCheck) playSfx('prompt');
    });
    socket.on('atmosphere:updated', (atmosphere) => patchState(s => ({ ...s, atmosphere })));
    socket.on('ambience:updated', (ambience) => { patchState(s => ({ ...s, ambience })); applyAmbience(ambience); });
    socket.on('bgm:updated', (bgm) => { patchState(s => ({ ...s, bgm })); applyBgm(bgm); });
    socket.on('bgm-library:updated', (customBgm) => patchState(s => ({ ...s, customBgm })));
    socket.on('party:rest-fx', (r) => triggerSplash(r.kind === 'long' ? '🌙 LONG REST · API UNGGUN' : '☕ SHORT REST', r.kind === 'long' ? 'Party Pulih 100%!' : 'Istirahat Sejenak', (r.summary || []).slice(0, 3).join(' · '), r.kind === 'long' ? 'fanfare' : 'heal'));
    socket.on('sfx:trigger', ({ sfx }) => playSfx(sfx));
    socket.on('timer:updated', (timer) => patchState(s => ({ ...s, timer })));
    socket.on('turn-timer:config', (turnTimerSec) => patchState(s => ({ ...s, turnTimerSec })));
    socket.on('poll:updated', (poll) => patchState(s => ({ ...s, poll })));
    socket.on('chest:updated', (activeChest) => {
      patchState(s => ({ ...s, activeChest }));
      if (activeChest?.claimedBy) playSfx('nat20'); else if (activeChest) playSfx('prompt');
    });
    socket.on('lockpick:updated', (activeLockpick) => {
      patchState(s => ({ ...s, activeLockpick }));
      if (activeLockpick?.status === 'success') playSfx('nat20');
      else if (activeLockpick?.status === 'fail') playSfx('nat1');
    });
    socket.on('shop:updated', (shop) => patchState(s => ({ ...s, shop })));
    socket.on('stash:updated', (stash) => patchState(s => ({ ...s, stash })));
    socket.on('story:updated', (story) => patchState(s => ({ ...s, story })));
    socket.on('crafting:updated', (crafting) => patchState(s => ({ ...s, crafting })));
    socket.on('world:updated', (world) => patchState(s => ({ ...s, world })));
    socket.on('clock:updated', (worldClock) => patchState(s => ({ ...s, worldClock })));
    socket.on('worldmap:updated', (worldMap) => patchState(s => ({ ...s, worldMap })));
    socket.on('journal:updated', (partyJournal) => patchState(s => ({ ...s, partyJournal })));
    socket.on('secret:updated', (mySecret) => patchState(s => ({ ...s, mySecret })));
    socket.on('secrets:updated', (secretObjectives) => patchState(s => ({ ...s, secretObjectives })));
    socket.on('macros:updated', (sceneMacros) => patchState(s => ({ ...s, sceneMacros })));
    socket.on('guild:updated', (guildBase) => patchState(s => ({ ...s, guildBase })));
    socket.on('bounty:updated', (bountyBoard) => patchState(s => ({ ...s, bountyBoard })));
    socket.on('fame:updated', (partyFame) => patchState(s => ({ ...s, partyFame })));
    socket.on('vehicle:updated', (partyVehicle) => patchState(s => ({ ...s, partyVehicle })));
    socket.on('bonds:updated', (bonds) => patchState(s => ({ ...s, bonds })));
    socket.on('pvp:updated', (pvpMode) => patchState(s => ({ ...s, pvpMode })));
    socket.on('camp:updated', (campBuff) => patchState(s => ({ ...s, campBuff })));
    socket.on('scene:updated', (scene) => patchState(s => ({ ...s, story: { ...(s.story || {}), scene } })));
    socket.on('battle:teamup-fx', (tu) => triggerSplash(`🌟 TEAM-UP SHOWTIME · ${tu.fusion}`, `${tu.heroA} × ${tu.heroB}`, `${tu.comboName} → ${tu.targetName} (−${tu.dmg} DMG!)`, 'boss'));
    socket.on('rules:updated', (rules) => patchState(s => ({ ...s, rules })));
    socket.on('pending-skills:updated', (pendingSkills) => patchState(s => ({ ...s, pendingSkills })));
    socket.on('chat:new', (entry) => patchState(s => ({ ...s, log: [...(s.log || []).slice(-120), entry] })));
    socket.on('chat:cleared', () => patchState(s => ({ ...s, log: [] })));
    socket.on('battle:mvp', (data) => { setMvp(data); playSfx('nat20'); });
    socket.on('combat:fx', (fx) => {
      if (fx.crit || fx.isUltimate || fx.fxType === 'break') playSfx('nat20');
      else if (fx.amount < 0) playSfx('hit');
      else if (fx.amount > 0) playSfx('heal');
      const key = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const item = { ...fx, _key: key };
      setCombatFx(list => [...list.slice(-8), item]);
      setFxBanner(item);
      setTimeout(() => setCombatFx(list => list.filter(x => x._key !== key)), 1100);
      setTimeout(() => setFxBanner(cur => (cur && cur._key === key ? null : cur)), 1250);
    });
    socket.on('combat:aoe-fx', (ax) => {
      playSfx('boss');
      const key = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setAoeFx(list => [...list.slice(-3), { ...ax, _key: key }]);
      setTimeout(() => setAoeFx(list => list.filter(x => x._key !== key)), 950);
    });
    socket.on('map:ping', (pg) => {
      playSfx('ping');
      setPings(list => [...list, pg]);
      setTimeout(() => setPings(list => list.filter(x => x.id !== pg.id)), 1450);
    });
    socket.on('dice:rolled', (dm) => {
      const key = `${Date.now()}_${Math.random()}`;
      if (dm.nat20) playSfx('nat20'); else if (dm.nat1) playSfx('nat1'); else playSfx('dice');
      setDiceRolls(list => [...list.slice(-1), { ...dm, _key: key }]);
      setTimeout(() => setDiceRolls(list => list.filter(x => x._key !== key)), dm.nat20 || dm.nat1 ? 4500 : 3200);
    });

    return () => {
      ['players:updated', 'player:updated', 'npcs:updated', 'classes:updated', 'map:updated', 'battle:updated', 'boss:updated', 'boss:phase-fx', 'class:evolved', 'check:updated', 'atmosphere:updated', 'ambience:updated', 'bgm:updated', 'bgm-library:updated', 'party:rest-fx', 'sfx:trigger', 'timer:updated', 'turn-timer:config', 'poll:updated', 'chest:updated', 'lockpick:updated', 'shop:updated', 'stash:updated', 'story:updated', 'crafting:updated', 'world:updated', 'clock:updated', 'worldmap:updated', 'journal:updated', 'secret:updated', 'secrets:updated', 'macros:updated', 'guild:updated', 'bounty:updated', 'fame:updated', 'vehicle:updated', 'bonds:updated', 'pvp:updated', 'camp:updated', 'scene:updated', 'battle:teamup-fx', 'rules:updated', 'pending-skills:updated', 'chat:new', 'chat:cleared', 'battle:mvp', 'combat:fx', 'combat:aoe-fx', 'map:ping', 'dice:rolled'].forEach(ev => socket.off(ev));
    };
  }, []);

  const dismissDice = (k) => setDiceRolls(list => list.filter(x => x._key !== k));

  if (!session) {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onEnter={(info) => {
          if (info.state?.ambience) applyAmbience(info.state.ambience);
          if (info.state?.bgm) applyBgm(info.state.bgm);
          setSession(info);
        }}
      />
    );
  }

  if (session.role === 'tv') {
    return (
      <>
        <TvPage
          initialCode={session.code}
          state={session.state}
          onJoined={(code, state) => {
            if (state?.ambience) applyAmbience(state.ambience);
            if (state?.bgm) applyBgm(state.bgm);
            setSession({ role: 'tv', code, state });
          }}
          diceRolls={diceRolls}
          onDismissDice={dismissDice}
          pings={pings}
          combatFx={combatFx}
          aoeFx={aoeFx}
          mvp={mvp}
          onDismissMvp={() => setMvp(null)}
          splash={splash}
          onExit={() => setSession(null)}
        />
        <CombatFxOverlay banner={fxBanner} />
        <BgmYoutubePlayer bgm={session.state?.bgm} />
      </>
    );
  }

  if (session.role === 'dm') {
    return (
      <>
        <DmPage
          code={session.code}
          state={session.state}
          theme={theme}
          onToggleTheme={toggleTheme}
          diceRolls={diceRolls}
          onDismissDice={dismissDice}
          pings={pings}
          combatFx={combatFx}
          aoeFx={aoeFx}
          mvp={mvp}
          onDismissMvp={() => setMvp(null)}
          splash={splash}
          onExit={() => setSession(null)}
        />
        <CombatFxOverlay banner={fxBanner} />
        <BgmYoutubePlayer bgm={session.state?.bgm} />
      </>
    );
  }

  return (
    <>
      <PlayerPage
        code={session.code}
        playerId={session.playerId}
        state={session.state}
        theme={theme}
        onToggleTheme={toggleTheme}
        diceRolls={diceRolls}
        onDismissDice={dismissDice}
        pings={pings}
        combatFx={combatFx}
        mvp={mvp}
        onDismissMvp={() => setMvp(null)}
        splash={splash}
        onExit={() => setSession(null)}
      />
      <CombatFxOverlay banner={fxBanner} />
    </>
  );
}
