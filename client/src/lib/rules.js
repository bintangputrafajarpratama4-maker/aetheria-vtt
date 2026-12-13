export const ABILITIES = [
  ['str', 'STR', 'Strength', '💪'],
  ['dex', 'DEX', 'Dexterity', '🏃'],
  ['con', 'CON', 'Constitution', '❤️'],
  ['int', 'INT', 'Intelligence', '🧠'],
  ['wis', 'WIS', 'Wisdom', '👁'],
  ['cha', 'CHA', 'Charisma', '✨']
];

export const ELEMENTS = [
  ['', 'Netral', '⚪'],
  ['fire', 'Api', '🔥'],
  ['ice', 'Es', '❄'],
  ['wind', 'Angin', '💨'],
  ['earth', 'Tanah', '⛰'],
  ['lightning', 'Petir', '⚡'],
  ['water', 'Air', '🌊'],
  ['light', 'Cahaya', '✨'],
  ['dark', 'Gelap', '🌑']
];

export const ELEM_MAP = Object.fromEntries(ELEMENTS.map(([k, l, i]) => [k, { label: l, icon: i }]));

export const EFFECT_TYPES = [
  ['', 'Tidak ada efek status', '⚪', ''],
  ['hot', 'Heal Over Time (HP tiap giliran)', '💚', 'buff'],
  ['dot', 'Damage Over Time (DMG tiap giliran)', '🔥', 'debuff'],
  ['mp_regen', 'Regen MP tiap giliran', '💧', 'buff'],
  ['sp_regen', 'Regen SP tiap giliran', '⚡', 'buff'],
  ['atk_up', 'Buff ATK (+%)', '⚔', 'buff'],
  ['atk_down', 'Debuff ATK (-%)', '🔻', 'debuff'],
  ['def_up', 'Buff DEF / AC (+)', '🛡', 'buff'],
  ['def_down', 'Debuff DEF / AC (-)', '💔', 'debuff'],
  ['taunt', 'Taunt (Paksa Musuh AI serang kamu)', '📣', 'buff'],
  ['counter', 'Counter Stance (Balas serang otomatis)', '⚡', 'buff'],
  ['reflect', 'Reflect / Thorns (Pantulkan % DMG)', '🪞', 'buff'],
  ['vulnerable', 'Vulnerable / Mark (+% DMG masuk)', '🎯', 'debuff'],
  ['haste', '⏳ Haste (Percepat Waktu: +Init, -CD, +Crit)', '⏳', 'buff'],
  ['slow', '🐢 Slow (Perlambat Waktu: -Init, ATK -25%)', '🐢', 'debuff'],
  ['time_bomb', '💣 Time Bomb (Meledak dahsyat saat durasi habis!)', '💣', 'debuff'],
  ['evade', '👻 Phantom Decoy (Hindari serangan berikutnya 0 DMG!)', '👻', 'buff'],
  ['confuse', '🎭 Confuse / Marionette (Paksa serang sekutunya sendiri!)', '🎭', 'debuff'],
  ['sleep', '💤 Sleep (Tidur/Skip giliran; serangan pertama ×2 DMG!)', '💤', 'debuff'],
  ['loaded', '🎲 Loaded Dice (Serangan/Heal berikutnya Auto-Crit & Max!)', '🎲', 'buff'],
  ['blood_link', '🩸 Blood Link (50% DMG yang kamu terima ikut melukai target)', '🩸', 'debuff'],
  ['bounty', '🪙 Bounty Mark (Saat target mati, party dapat bonus Gold!)', '🪙', 'debuff'],
  ['phase', '🌌 Phase Shift (Kebal semua damage & +Crit selama durasi!)', '🌌', 'buff'],
  ['invuln', '🛡 Invincible (Kebal 0 DMG semua serangan biasa; tembus oleh Pierce)', '🛡', 'buff'],
  ['solemn_def', '💠 Solemn Defense (Pertahanan Mutlak: tahan bahkan serangan Pierce!)', '💠', 'buff'],
  ['pierce', '👁 Pierce Invuln (Serangan menembus Evade, Invincible, Phase & DEF!)', '👁', 'buff'],
  ['dmg_cut', '🔰 Damage Cut (Kurangi setiap damage masuk secara flat −X DMG!)', '🔰', 'buff'],
  ['crit_up', '💥 Crit Mastery (+40% Peluang Crit & +50% Crit Damage!)', '💥', 'buff'],
  ['buff_block', '🚫 Buff Block (Target tidak bisa menerima Buff atau Shield baru!)', '🚫', 'debuff'],
  ['terror', '😱 Terror (50% peluang otomatis Stun di setiap awal giliran!)', '😱', 'debuff'],
  ['stun', 'Pingsan / Stun / Time Stop (lewati giliran)', '💫', 'debuff']
];
export const EFFECT_MAP = Object.fromEntries(EFFECT_TYPES.map(([k, l, i, kind]) => [k, { label: l, icon: i, kind }]));

export const TARGET_SCOPES = [
  ['single', '🎯 1 Target'],
  ['all_enemies', '🔥 Semua Musuh (AoE)'],
  ['all_allies', '✨ Seluruh Party (AoE)']
];

export const PASSIVE_TYPES = [
  ['', 'Info saja (tanpa efek otomatis)', '📝'],
  ['guts', 'Guts / Endure (1× tahan 1 HP saat kena serangan fatal)', '🛡'],
  ['berserk', 'Berserk / Last Stand (+% DMG saat HP < 40%)', '🔥'],
  ['crit_rate', 'Critical Eye (+% Peluang Crit / Crit 19-20)', '🎯'],
  ['elem_amp', 'Elemental Amp (+% DMG elemen tertentu)', '✨'],
  ['mp_saver', 'MP/SP Saver (Potong biaya MP & SP sebesar %)', '💧'],
  ['vampire_passive', 'Sanguine Thirst (Sedot % DMG jadi HP tiap serang)', '🩸'],
  ['mp_siphon', 'Arcane Siphon (+MP tiap kali serangan mengenai musuh)', '⚡'],
  ['auto_regen', 'Auto-Regen (+HP otomatis di awal setiap giliran)', '💚'],
  ['auto_shield', 'Aegis Core (+Shield otomatis di awal giliran jika 0)', '🔵'],
  ['thorns', 'Thorns / Repel (Pantulkan % DMG tiap diserang)', '🌵'],
  ['executioner', 'Executioner (+% DMG ke musuh <40% HP & bonus MP/SP saat Kill)', '💀'],
  ['madness', 'Madness Enhancement (+% semua DMG serang, +10% DMG diterima)', '🔥'],
  ['magic_resist', 'Magic Resistance (-% DMG elemen/sihir & 35% kebal Debuff)', '🔮'],
  ['riding', 'Riding Mastery (+Initiative saat masuk battle & +% Crit)', '🐎'],
  ['independent_action', 'Independent Action (+% Bonus Critical Damage!)', '🏹'],
  ['divinity', 'Divinity (+X Flat True Damage tembus DEF di setiap serangan)', '☀'],
  ['oblivion_gauge', 'Oblivion Vengeance (+MP/SP tiap giliran & +ATK↑ saat terkena hit!)', '🌑'],
  ['iron_bastion', 'Iron Bastion (-% SEMUA damage masuk secara permanen!)', '⚖️'],
  ['presence_conceal', 'Presence Concealment (Start Battle 1× Evade + Crit Rate!)', '🥷'],
  ['territory_creation', 'Territory Creation (+% DMG Sihir/Elemen, Heal & Shield!)', '🏛️'],
  ['item_construction', 'Item Construction (+% DMG DoT/Item & +1 Ronde durasi Debuff!)', '⚗️'],
  ['outside_domain', 'Existence Outside Domain (+Crit DMG & acak Terror/DEF↓ musuh tiap giliran!)', '👁'],
  ['indep_manifest', 'Independent Manifestation (Kebal Stun/Sleep/Confuse/Terror + Crit↑!)', '🌌'],
  ['divine_words', 'High-Speed Divine Words (Kurangi −1 CD skill saat pakai & +MP awal battle!)', '📜'],
  ['goddess_essence', 'Divine Core (+Flat True DMG, −15% DMG masuk & 50% tolak Debuff!)', '👑'],
  ['beast_authority', 'Sovereign Beast Authority (+40% Crit DMG & +15% DMG ke Boss/HP tebal!)', '👹'],
  ['dragon_core', 'Dragon Heart Core (+MP & +SP tiap awal giliran +15% DMG Elemen!)', '🐉'],
  ['golden_rule', 'Golden Rule (+Gold otomatis tiap Crit/Kill & +10% Diskon Toko!)', '💰'],
  ['clairvoyance', 'Clairvoyance / Mind Eye (Anti Meleset + % peluang otomatis Dodge!)', '🦅'],
  ['innocent_monster', 'Innocent Monster (+% Crit Rate & +3 SP tiap giliran, −1 DEF!)', '🎭'],
  ['fairy_eyes', 'Mystic Fairy Eyes (30% peluang lucuti Shield/Buff musuh tiap serangan!)', '🧚'],
  ['void_boundary', 'Boundary of Emptiness (Tembus DEF + 15% peluang Rupture +25% HP DMG!)', '🗡'],
  ['counter_hero', 'Counter Hero (Otomatis lemahkan ATK penyerang −% saat kamu dipukul!)', '⛓'],
  ['cursed_blood', 'Cursed Bloodline (Tiap serangan otomatis pasang Curse DoT 2 ronde!)', '🩸'],
  ['shapeshift', 'Mystic Shapeshift (2 ronde pertama battle +4 DEF & −15% DMG masuk!)', '🦊'],
  ['aether_reactor', 'Aether Reactor (30% peluang kembalikan 50% MP yang baru dipakai!)', '⚡'],
  ['sun_blessing', 'Blessing of the Sun (Saat Pagi/Siang: +20% ATK & +3 HP Regen/giliran!)', '☀️'],
  ['lunar_blessing', 'Blessing of the Moon (Saat Senja/Malam: +20% Crit, +25% Crit DMG & +3 MP!)', '🌙'],
  ['soul_barrier', 'Astral Soul Barrier (1× per battle saat HP <50%: auto Invincible + Cleanse!)', '💠']
];
export const PASSIVE_MAP = Object.fromEntries(PASSIVE_TYPES.map(([k, l, i]) => [k, { label: l, icon: i }]));

// 40 Preset Passive Taktis (Murni Aetheria)
export const ICONIC_PASSIVE_TEMPLATES = [
  { label: '🛡 Endure / Guts — 1× Tahan 1 HP dari Serangan Fatal', nama: 'Endure (Guts)', passiveType: 'guts', passiveVal: 1, element: '', desc: 'Sekali per battle, selamat dari serangan mematikan dengan sisa 1 HP!' },
  { label: '🌌 Independent Manifestation — Kebal Stun/Sleep/Confuse/Terror + Crit↑!', nama: 'Independent Manifestation', passiveType: 'indep_manifest', passiveVal: 20, element: '', desc: 'Kebal 100% dari Stun, Sleep, Confuse & Terror, plus +10% Crit Rate & +20% Crit DMG!' },
  { label: '👑 Divine Core — +6 True DMG, −15% DMG Masuk & 50% Kebal Debuff!', nama: 'Divine Core', passiveType: 'goddess_essence', passiveVal: 6, element: '', desc: 'Esensi ilahi: +6 True DMG tembus DEF, −15% semua DMG masuk & 50% peluang menolak debuff!' },
  { label: '🏛️ Territory Creation — +20% Damage Sihir, Heal & Shield!', nama: 'Territory Creation', passiveType: 'territory_creation', passiveVal: 20, element: '', desc: 'Memperkuat seluruh serangan elemen/sihir, Heal, dan Shield sebesar +20%!' },
  { label: '⚗️ Item Construction — +35% DoT & +1 Ronde Durasi Semua Debuff!', nama: 'Item Construction', passiveType: 'item_construction', passiveVal: 35, element: '', desc: 'Semua debuff/racun yang kamu pasang berlangsung +1 ronde lebih lama & +35% lebih sakit!' },
  { label: '👁 Existence Outside Domain — +15% Crit DMG & Acak Debuff Musuh Tiap Giliran!', nama: 'Existence Outside Domain', passiveType: 'outside_domain', passiveVal: 15, element: '', desc: '+15% Crit Damage & tiap awal giliran otomatis mengganggu 1 musuh acak (DEF↓)!' },
  { label: '📜 High-Speed Divine Words — −1 Cooldown Skill & +8 MP Awal Battle!', nama: 'High-Speed Divine Words', passiveType: 'divine_words', passiveVal: 8, element: '', desc: 'Mantra kilat: mulai battle dengan +8 MP bonus & kurangi Cooldown skill yang dipakai −1 ronde!' },
  { label: '👹 Sovereign Beast Authority — +40% Crit DMG & +15% DMG ke Boss!', nama: 'Sovereign Beast Authority', passiveType: 'beast_authority', passiveVal: 40, element: '', desc: 'Otoritas buas: +40% Critical Damage & +15% damage ekstra terhadap Boss / target HP tebal!' },
  { label: '🐉 Dragon Heart Core — +4 MP/+3 SP Tiap Giliran & +15% DMG Elemen!', nama: 'Dragon Heart Core', passiveType: 'dragon_core', passiveVal: 4, element: '', desc: 'Jantung naga: pulihkan +4 MP & +3 SP tiap awal giliran + 15% damage elemen!' },
  { label: '💰 Golden Rule — +12 Gold Tiap Crit/Kill & +10% Diskon Toko!', nama: 'Golden Rule', passiveType: 'golden_rule', passiveVal: 12, element: '', desc: 'Keberuntungan emas: otomatis dapat +12 Gold tiap Crit atau Kill + diskon toko 10%!' },
  { label: '🦅 Clairvoyance / Mind Eye — Anti Meleset & 18% Peluang Auto-Dodge!', nama: 'Clairvoyance', passiveType: 'clairvoyance', passiveVal: 18, element: '', desc: 'Seranganmu tidak pernah meleset + 18% peluang menghindari serangan biasa (0 DMG)!' },
  { label: '🎭 Innocent Monster — +20% Crit Rate & +3 SP Tiap Giliran (−1 DEF)', nama: 'Innocent Monster', passiveType: 'innocent_monster', passiveVal: 20, element: '', desc: 'Aura mengerikan: +20% Peluang Crit & +3 SP tiap giliran (dengan risiko −1 DEF).' },
  { label: '🧚 Mystic Fairy Eyes — 30% Peluang Lucuti Shield/Buff Musuh Tiap Serang!', nama: 'Mystic Fairy Eyes', passiveType: 'fairy_eyes', passiveVal: 30, element: '', desc: 'Setiap serangan kena punya 30% peluang langsung mengikis 10 Shield & menghapus 1 Buff musuh!' },
  { label: '🗡 Boundary of Emptiness — Tembus DEF & 15% Peluang Rupture (+25% HP)!', nama: 'Boundary of Emptiness', passiveType: 'void_boundary', passiveVal: 15, element: '', desc: 'Semua serangan menembus DEF musuh + 15% peluang memicu Rupture (+25% HP DMG)!' },
  { label: '⛓ Counter Hero — Penyerangmu Otomatis Kena ATK↓ −20% (1 Ronde)!', nama: 'Counter Hero', passiveType: 'counter_hero', passiveVal: 20, element: '', desc: 'Setiap musuh yang menyerangmu langsung terkena debuff ATK↓ −20% selama 1 ronde!' },
  { label: '🩸 Cursed Bloodline — Tiap Serangan Otomatis Pasang Curse DoT 2 Ronde!', nama: 'Cursed Bloodline', passiveType: 'cursed_blood', passiveVal: 1, element: '', desc: 'Setiap serangan kena otomatis menempelkan Kutukan DoT (1d4, 2 ronde) pada musuh!' },
  { label: '🦊 Mystic Shapeshift — 2 Ronde Pertama Battle +4 DEF & −15% DMG Masuk!', nama: 'Mystic Shapeshift', passiveType: 'shapeshift', passiveVal: 15, element: '', desc: 'Pertahanan awal: selama Ronde 1–2 battle mendapat +4 DEF & −15% semua damage masuk!' },
  { label: '⚡ Aether Reactor — 30% Peluang Kembalikan 50% MP Skill yang Dipakai!', nama: 'Aether Reactor', passiveType: 'aether_reactor', passiveVal: 30, element: '', desc: 'Reaktor mana: tiap memakai skill ber-MP, ada 30% peluang langsung mengembalikan 50% MP-nya!' },
  { label: '☀️ Blessing of the Sun — Saat Pagi/Siang: +20% ATK & +3 HP Regen!', nama: 'Blessing of the Sun', passiveType: 'sun_blessing', passiveVal: 20, element: '', desc: 'Berkah mentari (Jam Dunia Pagi/Siang): +20% damage serangan & +3 HP Regen tiap giliran!' },
  { label: '🌙 Blessing of the Moon — Saat Senja/Malam: +20% Crit & +3 MP/Giliran!', nama: 'Blessing of the Moon', passiveType: 'lunar_blessing', passiveVal: 20, element: '', desc: 'Berkah rembulan (Jam Dunia Senja/Malam/Gerhana): +20% Crit, +25% Crit DMG & +3 MP/giliran!' },
  { label: '💠 Astral Soul Barrier — 1× Saat HP <50%: Auto Invincible + Cleanse!', nama: 'Astral Soul Barrier', passiveType: 'soul_barrier', passiveVal: 50, element: '', desc: 'Darurat sekali per battle: saat HP turun di bawah 50%, otomatis Cleanse debuff & Invincible 1 ronde!' },
  { label: '🔥 Madness Enhancement — +25% Semua Damage (Risiko +10% DMG Masuk)', nama: 'Madness Enhancement', passiveType: 'madness', passiveVal: 25, element: '', desc: 'Kekuatan amuk: semua serangan +25% damage, namun menerima +10% damage ekstra!' },
  { label: '⚖️ Iron Bastion — Kurangi 25% Semua Damage Masuk Permanen!', nama: 'Iron Bastion', passiveType: 'iron_bastion', passiveVal: 25, element: '', desc: 'Pertahanan agung: mengurangi 25% seluruh damage yang diterima secara permanen!' },
  { label: '🔮 Magic Resistance — -25% DMG Elemen & 35% Kebal Debuff!', nama: 'Magic Resistance', passiveType: 'magic_resist', passiveVal: 25, element: '', desc: 'Tahan sihir: kurangi 25% damage elemental & 35% peluang langsung menolak debuff!' },
  { label: '🏹 Independent Action — +35% Bonus Critical Damage!', nama: 'Independent Action', passiveType: 'independent_action', passiveVal: 35, element: '', desc: 'Tembakan mematikan: setiap Critical Hit mendapat tambahan +35% damage!' },
  { label: '🐎 Riding Mastery — +4 Initiative & +15% Peluang Crit', nama: 'Riding Mastery', passiveType: 'riding', passiveVal: 15, element: '', desc: 'Kelincahan penunggang: +4 Initiative di awal battle & +15% peluang Critical!' },
  { label: '☀ Divinity — +6 Flat True Damage Tembus DEF Tiap Serang!', nama: 'Divinity', passiveType: 'divinity', passiveVal: 6, element: '', desc: 'Aura ketuhanan: menambahkan +6 True Damage tembus DEF ke setiap serangan!' },
  { label: '🌑 Oblivion Vengeance — +3 MP/SP Tiap Giliran & +20% ATK Saat Dipukul!', nama: 'Oblivion Vengeance', passiveType: 'oblivion_gauge', passiveVal: 3, element: '', desc: 'Dendam membara: otomatis +3 MP & +3 SP tiap awal giliran, dan +20% ATK (1 ronde) tiap kali dipukul!' },
  { label: '🥷 Presence Concealment — Start Battle 1× Evade & +15% Crit!', nama: 'Presence Concealment', passiveType: 'presence_conceal', passiveVal: 15, element: '', desc: 'Menyatu dengan bayangan: mulai battle dengan 1× Phantom Decoy (Evade) & +15% Crit!' },
  { label: '🔥 Fire Amp — +25% Damage Elemen Api', nama: 'Fire Amp', passiveType: 'elem_amp', passiveVal: 25, element: 'fire', desc: 'Semua serangan berelemen Api mendapat +25% damage!' },
  { label: '❄ Ice Amp — +25% Damage Elemen Es', nama: 'Ice Amp', passiveType: 'elem_amp', passiveVal: 25, element: 'ice', desc: 'Semua serangan berelemen Es mendapat +25% damage!' },
  { label: '⚡ Arcane Siphon — +2 MP Setiap Serangan Kena', nama: 'Arcane Siphon', passiveType: 'mp_siphon', passiveVal: 2, element: '', desc: 'Setiap serangan yang mengenai musuh otomatis memulihkan +2 MP!' },
  { label: '💧 Mana Mastery — Hemat 35% Biaya MP & SP', nama: 'Mana Mastery', passiveType: 'mp_saver', passiveVal: 35, element: '', desc: 'Semua biaya MP & SP skill berkurang 35% secara permanen!' },
  { label: '🎯 Critical Eye — +18% Peluang Critical', nama: 'Critical Eye', passiveType: 'crit_rate', passiveVal: 18, element: '', desc: 'Peluang Critical +18% (dan Crit di angka 19-20 pada mode D&D)!' },
  { label: '🔥 Last Stand — +35% DMG saat HP < 40%', nama: 'Last Stand', passiveType: 'berserk', passiveVal: 35, element: '', desc: 'Saat HP di bawah 40%, semua serangan mendapat +35% damage!' },
  { label: '💀 Executioner — +30% ke Musuh Sekarat & Bonus Kill', nama: 'Executioner', passiveType: 'executioner', passiveVal: 30, element: '', desc: '+30% damage ke musuh HP <40%, dan saat Kill dapat +4 MP, +4 SP & −1 semua Cooldown!' },
  { label: '🩸 Sanguine Thirst — 20% Lifesteal Pasif', nama: 'Sanguine Thirst', passiveType: 'vampire_passive', passiveVal: 20, element: '', desc: 'Setiap serangan menyedot 20% damage kembali menjadi HP!' },
  { label: '💚 Auto-Regen — +4 HP Setiap Awal Giliran', nama: 'Auto-Regen', passiveType: 'auto_regen', passiveVal: 4, element: '', desc: 'Pulihkan +4 HP secara otomatis di awal setiap giliranmu!' },
  { label: '🔵 Aegis Core — +10 Shield Otomatis Awal Giliran', nama: 'Aegis Core', passiveType: 'auto_shield', passiveVal: 10, element: '', desc: 'Otomatis membentuk +10 Shield di awal giliran bila perisai kosong!' },
  { label: '🌵 Thorns Armor — Pantulkan 25% Damage Masuk', nama: 'Thorns Armor', passiveType: 'thorns', passiveVal: 25, element: '', desc: 'Otomatis memantulkan 25% damage kembali ke musuh yang menyerangmu!' }
];

// Grimoire Preset Skill Taktis & Sihir Waktu (Murni Aetheria)
export const ICONIC_SKILL_TEMPLATES = [
  { label: '⏪ Chronoshift Rewind — Putar Balik Waktu HP & Hapus Debuff', nama: 'Chronoshift Rewind', action: 'rewind', targetScope: 'single', formula: '1', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'light', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Putar balik waktu target: kembalikan HP ke kondisi sebelum terluka & bersihkan debuff!' },
  { label: '💣 Chrono Time Bomb — Bom Waktu Meledak Setelah 2 Ronde!', nama: 'Chrono Time Bomb', action: 'debuff', targetScope: 'single', formula: '4d8+6', mp_cost: 7, sp_cost: 0, cooldown: 3, element: 'lightning', effectType: 'time_bomb', effectFormula: '4d8+6', effectRounds: 2, desc: 'Tanam bom waktu di target — meledak dahsyat otomatis saat durasi 2 ronde habis!' },
  { label: '⏳ Temporal Haste — Percepat Waktu (+5 Init, -1 CD, +20% Crit)', nama: 'Temporal Haste', action: 'buff', targetScope: 'single', formula: '5', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'wind', effectType: 'haste', effectFormula: '5', effectRounds: 3, desc: 'Percepat aliran waktu: Initiative +5, percepat Cooldown -1 ronde, & +20% Crit!' },
  { label: '🐢 Time Dilation Slow — Perlambat Musuh (-5 Init, ATK -25%)', nama: 'Time Dilation', action: 'debuff', targetScope: 'all_enemies', formula: '5', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'ice', effectType: 'slow', effectFormula: '5', effectRounds: 2, desc: 'Perlambat semua musuh: Initiative turun -5 & serangan melemah -25%!' },
  { label: '⏰ Time Stop Stasis — Hentikan Waktu Semua Musuh (AoE Stun)', nama: 'Time Stop Stasis', action: 'debuff', targetScope: 'all_enemies', formula: '1', mp_cost: 12, sp_cost: 0, cooldown: 4, element: 'ice', effectType: 'stun', effectFormula: '1', effectRounds: 1, desc: 'Hentikan waktu seluruh musuh sehingga giliran mereka otomatis terlewati!' },
  { label: '🌀 Gravity Crush — Damage 25% dari HP Musuh Saat Ini!', nama: 'Gravity Crush', action: 'gravity', targetScope: 'single', formula: '25', mp_cost: 7, sp_cost: 0, cooldown: 3, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Tekanan gravitasi menghancurkan 25% HP musuh saat ini (sangat sakit ke Boss tebal!)' },
  { label: '⚖️ Soul Equalize — Ratakan % HP Seluruh Party (+10% Bonus)', nama: 'Soul Equalize', action: 'hp_equalize', targetScope: 'all_allies', formula: '10', mp_cost: 7, sp_cost: 0, cooldown: 4, element: 'light', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Ratakan persentase HP seluruh sekutu + bonus +10% HP untuk menyelamatkan yang sekarat!' },
  { label: '🩸 Blood Pact — Korban 25% HP Sendiri untuk Damage ×1.8 & +6 SP!', nama: 'Blood Pact', action: 'blood_sacrifice', targetScope: 'single', formula: '3d8+4', mp_cost: 0, sp_cost: 4, cooldown: 2, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Kurbankan 25% HP sendiri demi hantaman brutal ×1.8 & +6 SP!' },
  { label: '🎭 Arcane Mimic — Tiru Aksi/Skill Terakhir di Medan Tempur!', nama: 'Arcane Mimic', action: 'mimic', targetScope: 'single', formula: '1', mp_cost: 5, sp_cost: 0, cooldown: 2, element: '', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Meniru persis jurus/serangan terakhir yang dilancarkan di battle!' },
  { label: '🎰 Jackpot Roulette (Gambler) — Roll 1d6 Takdir (Angka 6 = ×2.8 + Reset CD!)', nama: 'Jackpot Roulette', action: 'gamble', targetScope: 'single', formula: '2d8+4', mp_cost: 4, sp_cost: 0, cooldown: 1, element: '', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Lempar dadu takdir 1d6: 1=meleset kecil, 4-5=×1.8 DMG, 6=JACKPOT ×2.8 DMG & reset semua Cooldown!' },
  { label: '🎲 Loaded Dice (Gambler) — Aksi Berikutnya Auto-Crit & Max Roll!', nama: 'Loaded Dice', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 4, sp_cost: 0, cooldown: 3, element: '', effectType: 'loaded', effectFormula: '1', effectRounds: 2, desc: 'Curangi takdir: serangan/heal berikutnya dijamin Critical & menghasilkan angka maksimal!' },
  { label: '👻 Phantom Decoy (Illusionist) — Hindari Serangan Berikutnya + Ledak Balik!', nama: 'Phantom Decoy', action: 'buff', targetScope: 'single', formula: '1d8+2', mp_cost: 5, sp_cost: 0, cooldown: 2, element: 'dark', effectType: 'evade', effectFormula: '1d8+2', effectRounds: 2, desc: 'Klon ilusi: serangan berikutnya otomatis meleset (0 DMG) & klon meledak membalas penyerang!' },
  { label: '🎎 Marionette Control (Puppeteer) — Paksa Musuh Serang Temannya Sendiri!', nama: 'Marionette Control', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'dark', effectType: 'confuse', effectFormula: '1', effectRounds: 2, desc: 'Kendalikan musuh dengan benang ilusi agar menyerang rekannya sendiri di gilirannya!' },
  { label: '🔄 Fate Swap (Illusionist) — Pindahkan Semua Debuff-mu ke Musuh!', nama: 'Fate Swap', action: 'swap_debuffs', targetScope: 'single', formula: '1', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Tukar nasib: pindahkan seluruh debuff & racun yang menempel padamu langsung ke musuh!' },
  { label: '⚗️ Plague Detonate (Plague Doctor) — Ledakkan Semua DoT & Debuff Sekaligus!', nama: 'Plague Detonate', action: 'detonate_dots', targetScope: 'single', formula: '2d6+3', mp_cost: 6, sp_cost: 0, cooldown: 2, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Ledakkan seluruh stack DoT/Time Bomb/Debuff pada target jadi damage instan masif!' },
  { label: '🦠 Pandemic Spread (Plague Doctor) — Sebarkan Debuff ke Semua Musuh!', nama: 'Pandemic Spread', action: 'spread_debuffs', targetScope: 'single', formula: '1', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'water', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Salin & sebarkan semua debuff/racun/burn dari target ke seluruh musuh lain di arena!' },
  { label: '💤 Lullaby of Slumber (Bard) — Tidurkan Musuh (Hit Pertama ×2 DMG!)', nama: 'Lullaby of Slumber', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'wind', effectType: 'sleep', effectFormula: '1', effectRounds: 2, desc: 'Tidurkan musuh sehingga skip giliran — serangan pertama yang membangunkannya otomatis ×2 DMG!' },
  { label: '🎵 Encore! (Bard) — Reset Semua Cooldown Kawan + 6 MP/SP!', nama: 'Encore!', action: 'encore', targetScope: 'single', formula: '6', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'light', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Nada penyemangat: langsung reset seluruh Cooldown skill kawan & pulihkan +6 MP & +6 SP!' },
  { label: '🪙 Coin Barrage (Merchant) — Lempar 25 Gold Jadi True Damage Tembus DEF!', nama: 'Coin Barrage', action: 'coin_barrage', targetScope: 'single', formula: '25', mp_cost: 0, sp_cost: 2, cooldown: 1, element: '', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Bayar Gold dari tas (sesuai angka formula) untuk menghantam musuh dengan True Damage tembus DEF & Shield!' },
  { label: '📜 Bounty Mark (Merchant) — Musuh Mati = Party Dapat Bonus +60 Gold!', nama: 'Bounty Mark', action: 'debuff', targetScope: 'single', formula: '60', mp_cost: 0, sp_cost: 3, cooldown: 2, element: '', effectType: 'bounty', effectFormula: '60', effectRounds: 4, desc: 'Pasang sayembara: saat target tumbang, seluruh party otomatis mendapat bonus +60 Gold!' },
  { label: '🌌 Void Devour (Void Walker) — Curi Shield & Semua Buff Musuh!', nama: 'Void Devour', action: 'steal_buffs', targetScope: 'single', formula: '1d8+2', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Serap seluruh Shield & Buff milik musuh lalu pindahkan langsung ke dirimu sendiri!' },
  { label: '🌀 Singularity Pull (Void Walker) — Tarik Semua Token Musuh ke 1 Titik!', nama: 'Singularity Pull', action: 'pull_tokens', targetScope: 'all_enemies', formula: '2d6+2', mp_cost: 7, sp_cost: 0, cooldown: 3, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Tarik fisik seluruh token musuh di Battle Map mendekat ke 1 titik gravitasi + damage!' },
  { label: '🌫 Phase Shift (Void Walker) — Kebal Semua Serangan 1 Ronde!', nama: 'Phase Shift', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 6, sp_cost: 0, cooldown: 4, element: 'dark', effectType: 'phase', effectFormula: '1', effectRounds: 1, desc: 'Menghilang ke dimensi hampa: kebal 100% dari semua serangan selama 1 ronde!' },
  { label: '🩸 Crimson Transfusion (Hemomancer) — Korban HP Sendiri = Heal Kawan 2×!', nama: 'Crimson Transfusion', action: 'transfusion', targetScope: 'single', formula: '25', mp_cost: 3, sp_cost: 0, cooldown: 1, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Korbankan 25% HP sendiri untuk menyembuhkan target kawan sebesar 2× lipatnya!' },
  { label: '⛓ Blood Link (Hemomancer) — 50% Damage yang Kamu Terima Kena ke Musuh!', nama: 'Blood Link', action: 'debuff', targetScope: 'single', formula: '50', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'dark', effectType: 'blood_link', effectFormula: '50', effectRounds: 3, desc: 'Ikat darahmu dengan musuh: tiap kamu kena serangan, 50% damage-nya ikut melukai musuh itu!' },
  { label: '☠️ Guillotine Scythe (Soul Reaper) — ×2.5 DMG ke HP <35% + Bonus Kill!', nama: 'Guillotine Scythe', action: 'execution', targetScope: 'single', formula: '2d8+4', mp_cost: 0, sp_cost: 5, cooldown: 2, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Eksekusi: damage ×2.5 jika HP musuh <35%, dan jika langsung membunuh dapat +30% MP, +30% SP & −1 semua CD!' },
  { label: '🛡 Aegis Slam (Bastion Warden) — Damage Sesuai Jumlah Shield + AC!', nama: 'Aegis Slam', action: 'copy_shield_dmg', targetScope: 'single', formula: '1d6', mp_cost: 0, sp_cost: 4, cooldown: 2, element: 'earth', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Hantam musuh dengan perisaimu: damage utama = seluruh nilai Shield aktif + AC kamu!' },
  { label: '⚡ Aether Battery — Pulihkan +10 MP & +6 SP Target Sekutu!', nama: 'Aether Battery', action: 'charge_limit', targetScope: 'single', formula: '10', mp_cost: 4, sp_cost: 0, cooldown: 3, element: 'light', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Alirkan energi murni: langsung mengisi +10 MP & +6 SP target kawan!' },
  { label: '📣 Tactical Order — +6 MP/SP Seluruh Party + ATK↑!', nama: 'Tactical Order', action: 'charge_limit', targetScope: 'all_allies', formula: '6', mp_cost: 6, sp_cost: 0, cooldown: 4, element: 'light', effectType: 'atk_up', effectFormula: '25', effectRounds: 2, desc: 'Perintah komando: pulihkan +6 MP & +6 SP serta +25% ATK untuk SELURUH party!' },
  { label: '🌟 Heroic Overdrive — +10 MP/SP + Crit Mastery + Kurangi Semua CD!', nama: 'Heroic Overdrive', action: 'overdrive', targetScope: 'single', formula: '10', mp_cost: 8, sp_cost: 0, cooldown: 4, element: 'light', effectType: 'crit_up', effectFormula: '40', effectRounds: 2, desc: 'Buff pamungkas: +10 MP & +6 SP, Crit Mastery (+40% Crit & +50% Crit DMG) & −1 semua CD target!' },
  { label: '🔱 Piercing Thrust — Serangan Tembus Evade, Invincible, Phase & DEF!', nama: 'Piercing Thrust', action: 'pierce_strike', targetScope: 'single', formula: '3d8+4', mp_cost: 0, sp_cost: 5, cooldown: 2, element: '', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Tusukan pasti kena yang menembus Evade, Invincible, Phase Shift, Shield & DEF musuh!' },
  { label: '🌑 Aether Drain — Kuras MP/SP & Tambah Cooldown Musuh!', nama: 'Aether Drain', action: 'np_drain', targetScope: 'single', formula: '8', mp_cost: 4, sp_cost: 0, cooldown: 3, element: 'dark', effectType: 'slow', effectFormula: '4', effectRounds: 2, desc: 'Kuras −8 MP/SP musuh, perpanjang Cooldown musuh +1 ronde, & serap +6 MP ke dirimu + Slow!' },
  { label: '💠 Solemn Aegis — Pertahanan Mutlak Party (Tahan Bahkan Pierce!)', nama: 'Solemn Aegis', action: 'buff', targetScope: 'all_allies', formula: '1', mp_cost: 10, sp_cost: 0, cooldown: 5, element: 'light', effectType: 'solemn_def', effectFormula: '1', effectRounds: 2, desc: 'Perisai suci anti-tembus untuk seluruh party: menahan serangan bahkan yang memiliki Pierce Invuln!' },
  { label: '🛡 Invincible Wall — Kebal 0 DMG Semua Serangan Biasa (1 Ronde)', nama: 'Invincible Wall', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 6, sp_cost: 0, cooldown: 4, element: 'light', effectType: 'invuln', effectFormula: '1', effectRounds: 1, desc: 'Lindungi kawan agar kebal 100% dari serangan biasa selama 1 ronde!' },
  { label: '🔰 Fortress Damage Cut — Kurangi −10 DMG Tiap Hit (Seluruh Party)', nama: 'Fortress Damage Cut', action: 'buff', targetScope: 'all_allies', formula: '10', mp_cost: 7, sp_cost: 0, cooldown: 3, element: 'earth', effectType: 'dmg_cut', effectFormula: '10', effectRounds: 3, desc: 'Benteng kokoh: mengurangi −10 damage secara flat dari setiap serangan masuk ke party (3 ronde)!' },
  { label: '👁 True Sight — Buff Pierce Invuln 3 Ronde', nama: 'True Sight', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 4, sp_cost: 0, cooldown: 3, element: '', effectType: 'pierce', effectFormula: '1', effectRounds: 3, desc: 'Mata sejati: seluruh seranganmu menembus Evade, Invincible, Phase Shift & DEF selama 3 ronde!' },
  { label: '💥 Hero Creation — Crit Mastery (+40% Crit & +50% Crit DMG)', nama: 'Hero Creation', action: 'buff', targetScope: 'single', formula: '40', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'fire', effectType: 'crit_up', effectFormula: '40', effectRounds: 2, desc: 'Bangkitkan potensi pahlawan: +40% Peluang Crit & +50% Crit Damage selama 2 ronde!' },
  { label: '🚫 Seal of Denial — Buff Block (Musuh Gagal Pasang Buff/Shield!)', nama: 'Seal of Denial', action: 'debuff', targetScope: 'single', formula: '1', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'dark', effectType: 'buff_block', effectFormula: '1', effectRounds: 3, desc: 'Segel musuh agar tidak bisa menerima Buff maupun Shield baru selama 3 ronde!' },
  { label: '😱 Cosmic Terror — 50% Peluang Stun Otomatis Setiap Awal Giliran!', nama: 'Cosmic Terror', action: 'debuff', targetScope: 'all_enemies', formula: '50', mp_cost: 7, sp_cost: 0, cooldown: 3, element: 'dark', effectType: 'terror', effectFormula: '50', effectRounds: 3, desc: 'Sebarkan teror kosmik: setiap awal giliran, musuh punya 50% peluang lumpuh/Stun otomatis!' },
  { label: '🔵 Aegis Barrier — Perisai Party + DEF↑', nama: 'Aegis Barrier', action: 'shield', targetScope: 'all_allies', formula: '2d8+5', mp_cost: 6, sp_cost: 0, cooldown: 3, element: 'light', effectType: 'def_up', effectFormula: '2', effectRounds: 2, desc: 'Beri perisai HP ke seluruh party + DEF↑ 2 ronde.' },
  { label: '🩸 Vampiric Drain — Serang & Lifesteal 50%', nama: 'Vampiric Drain', action: 'lifesteal', targetScope: 'single', formula: '2d8+3', mp_cost: 5, sp_cost: 0, cooldown: 1, element: 'dark', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Serang musuh & sedot 50% damage menjadi HP.' },
  { label: '📣 Iron Provoke — Taunt Paksa Musuh AI', nama: 'Iron Provoke', action: 'buff', targetScope: 'single', formula: '1', mp_cost: 0, sp_cost: 4, cooldown: 2, element: '', effectType: 'taunt', effectFormula: '1', effectRounds: 2, desc: 'Paksa musuh AI wajib menyerangmu selama 2 ronde!' },
  { label: '⚡ Counter Stance — Otomatis Balas Serang', nama: 'Counter Stance', action: 'buff', targetScope: 'single', formula: '1d10+3', mp_cost: 0, sp_cost: 4, cooldown: 2, element: '', effectType: 'counter', effectFormula: '1d10+3', effectRounds: 2, desc: 'Otomatis membalas serangan tiap kali kamu dipukul musuh!' },
  { label: '🪞 Mirror Reflect — Pantulkan 45% Damage', nama: 'Mirror Reflect', action: 'buff', targetScope: 'single', formula: '45', mp_cost: 5, sp_cost: 0, cooldown: 3, element: 'light', effectType: 'reflect', effectFormula: '45', effectRounds: 2, desc: 'Pantulkan 45% damage yang masuk kembali ke penyerang!' },
  { label: '🎯 Expose Weakness — Vulnerable +35% DMG Masuk', nama: 'Expose Weakness', action: 'debuff', targetScope: 'single', formula: '35', mp_cost: 4, sp_cost: 0, cooldown: 2, element: '', effectType: 'vulnerable', effectFormula: '35', effectRounds: 2, desc: 'Target menerima +35% damage dari semua serangan selama 2 ronde.' },
  { label: '🔥 Fireball AoE — Ledakan Api Semua Musuh + Burn', nama: 'Fireball AoE', action: 'damage', targetScope: 'all_enemies', formula: '3d6+3', mp_cost: 8, sp_cost: 0, cooldown: 2, element: 'fire', effectType: 'dot', effectFormula: '1d6', effectRounds: 2, desc: 'Ledakan api ke semua musuh + efek Burn 2 ronde.' },
  { label: '💚 Sanctuary Pulse — Party Heal + HoT 3 Ronde', nama: 'Sanctuary Pulse', action: 'heal', targetScope: 'all_allies', formula: '1d8+2', mp_cost: 7, sp_cost: 0, cooldown: 2, element: 'light', effectType: 'hot', effectFormula: '1d6+2', effectRounds: 3, desc: 'Heal seluruh party + Regen HP tiap giliran selama 3 ronde.' },
  { label: '🌿 Purify Cleanse — Hapus Semua Debuff Party', nama: 'Purify Cleanse', action: 'cleanse', targetScope: 'all_allies', formula: '1d4', mp_cost: 5, sp_cost: 0, cooldown: 2, element: 'light', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Hapus semua racun, stun, burn & debuff dari seluruh party!' },
  { label: '💥 Shield Breaker — Hancurkan Shield & Buff Musuh', nama: 'Shield Breaker', action: 'dispel', targetScope: 'single', formula: '2d6+3', mp_cost: 0, sp_cost: 5, cooldown: 2, element: '', effectType: '', effectFormula: '', effectRounds: 0, desc: 'Hancurkan seluruh Shield & hapus buff musuh + bonus damage!' },
  { label: '⚔ Battle Cry — Party ATK +30% (3 Ronde)', nama: 'Battle Cry', action: 'buff', targetScope: 'all_allies', formula: '30', mp_cost: 0, sp_cost: 5, cooldown: 3, element: '', effectType: 'atk_up', effectFormula: '30', effectRounds: 3, desc: 'Naikkan ATK seluruh party +30% selama 3 ronde!' }
];

// Preset 1-Klik Companion & Summon Ikonik (untuk Summoner / Necromancer / Beastmaster / Ranger)
export const SUMMON_PRESETS = [
  {
    label: '🔥 Ifrit Spirit (DPS Api · 4 Ronde)',
    name: 'Ifrit Spirit', hp_max: 28, ac: 13, element: 'fire', mp_cost: 5, sp_cost: 0, duration: 4, color: '#fb923c',
    desc: 'Roh api pembara dengan serangan AoE & Burn.',
    skills: [
      { id: 'csk_ifrit_1', nama: 'Ember Claw', action: 'damage', targetScope: 'single', formula: '1d8+3', element: 'fire', effectType: 'dot', effectFormula: '1d4', effectRounds: 2 },
      { id: 'csk_ifrit_2', nama: 'Flame Nova', action: 'damage', targetScope: 'all_enemies', formula: '1d6+2', element: 'fire', cooldown: 2 }
    ]
  },
  {
    label: '🛡 Bone Knight (Tank Tengkorak + Taunt · 4 Ronde)',
    name: 'Bone Knight', hp_max: 42, ac: 15, element: 'dark', mp_cost: 6, sp_cost: 0, duration: 4, color: '#a855f7',
    desc: 'Ksatria tengkorak pelindung dengan Taunt & Shield.',
    skills: [
      { id: 'csk_bone_1', nama: 'Bone Taunt', action: 'buff', targetScope: 'single', formula: '1', element: 'dark', effectType: 'taunt', effectFormula: '1', effectRounds: 2 },
      { id: 'csk_bone_2', nama: 'Cursed Slash', action: 'lifesteal', targetScope: 'single', formula: '1d8+2', element: 'dark' }
    ]
  },
  {
    label: '💚 Fairy Wisp (Healer HoT + Cleanse · 4 Ronde)',
    name: 'Fairy Wisp', hp_max: 22, ac: 14, element: 'light', mp_cost: 5, sp_cost: 0, duration: 4, color: '#4ade80',
    desc: 'Peri cahaya penyembuh party & penghapus debuff.',
    skills: [
      { id: 'csk_fairy_1', nama: 'Fairy Dust HoT', action: 'heal', targetScope: 'single', formula: '1d6+2', element: 'light', effectType: 'hot', effectFormula: '1d4+2', effectRounds: 2 },
      { id: 'csk_fairy_2', nama: 'Purify Spark', action: 'cleanse', targetScope: 'all_allies', formula: '1d4', element: 'light', cooldown: 2 }
    ]
  },
  {
    label: '🐺 Frost Wolf (Companion Permanen · Es)',
    name: 'Frost Wolf', hp_max: 38, ac: 14, element: 'ice', mp_cost: 0, sp_cost: 4, duration: 0, color: '#38bdf8',
    desc: 'Serigala es setia (Permanen) — memicu reaksi Melt / Freeze!',
    skills: [
      { id: 'csk_wolf_1', nama: 'Frost Bite', action: 'damage', targetScope: 'single', formula: '1d10+3', element: 'ice' },
      { id: 'csk_wolf_2', nama: 'Pack Howl (ATK↑)', action: 'buff', targetScope: 'all_allies', formula: '20', element: '', effectType: 'atk_up', effectFormula: '20', effectRounds: 2, cooldown: 3 }
    ]
  },
  {
    label: '⚡ Thunder Hawk (Pengintai Petir + Stun · 3 Ronde)',
    name: 'Thunder Hawk', hp_max: 24, ac: 15, element: 'lightning', mp_cost: 5, sp_cost: 0, duration: 3, color: '#fde047',
    desc: 'Elang petir cepat yang bisa melumpuhkan musuh.',
    skills: [
      { id: 'csk_hawk_1', nama: 'Lightning Dive', action: 'damage', targetScope: 'single', formula: '2d6+2', element: 'lightning' },
      { id: 'csk_hawk_2', nama: 'Shock Talon (Stun)', action: 'debuff', targetScope: 'single', formula: '1', element: 'lightning', effectType: 'stun', effectFormula: '1', effectRounds: 1, cooldown: 3 }
    ]
  }
];

export const ITEM_TYPES = [
  ['heal', '💚 Heal HP'],
  ['mana_regen', '💧 Pulih MP'],
  ['sp_regen', '⚡ Pulih SP'],
  ['damage', '💣 Lempar / Damage'],
  ['buff', '✨ Buff / HoT'],
  ['debuff', '☠ Debuff / Racun'],
  ['cure', '🌿 Cure (Hapus Debuff)'],
  ['revive', '⚕ Revive (Bangkitkan)'],
  ['misc', '📦 Lainnya / Quest']
];

export const GEAR_STATS = [
  ['ac', '🛡 AC'],
  ['hp_max', '❤ Max HP'],
  ['mp_max', '💧 Max MP'],
  ['sp_max', '⚡ Max SP'],
  ['atk', '⚔ Bonus ATK'],
  ['def', '🔰 Bonus DEF']
];

export const SKILLS_5E = [
  ['Perception (WIS)', 'wis', 'skill'],
  ['Stealth (DEX)', 'dex', 'skill'],
  ['Investigation (INT)', 'int', 'skill'],
  ['Insight (WIS)', 'wis', 'skill'],
  ['Persuasion (CHA)', 'cha', 'skill'],
  ['Deception (CHA)', 'cha', 'skill'],
  ['Intimidation (CHA)', 'cha', 'skill'],
  ['Athletics (STR)', 'str', 'skill'],
  ['Acrobatics (DEX)', 'dex', 'skill'],
  ['Arcana (INT)', 'int', 'skill'],
  ['History (INT)', 'int', 'skill'],
  ['Medicine (WIS)', 'wis', 'skill'],
  ['Survival (WIS)', 'wis', 'skill'],
  ['Sleight of Hand (DEX)', 'dex', 'skill'],
  ['Nature (INT)', 'int', 'skill'],
  ['Religion (INT)', 'int', 'skill'],
  ['Performance (CHA)', 'cha', 'skill'],
  ['Animal Handling (WIS)', 'wis', 'skill']
];

export const XP_THRESHOLDS = [
  0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000,
  64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000
];

export function modOf(score) {
  const n = parseInt(score, 10);
  return isNaN(n) ? 0 : Math.floor((n - 10) / 2);
}

export function fmtMod(n) {
  const v = parseInt(n, 10) || 0;
  return v >= 0 ? `+${v}` : `${v}`;
}

export function computeScaling(sheet) {
  const s = sheet || {};
  const lv = Math.max(1, parseInt(s.lv, 10) || 1);
  const ab = s.ability || {};
  const str = modOf(ab.str?.score);
  const dex = modOf(ab.dex?.score);
  const con = modOf(ab.con?.score);
  const intel = modOf(ab.int?.score);
  const wis = modOf(ab.wis?.score);
  const cha = modOf(ab.cha?.score);
  return {
    lv,
    mods: { str, dex, con, int: intel, wis, cha },
    hp_max: con * lv,
    mp_max: intel * 5 + wis * 3,
    sp_max: str * 3,
    ac: dex,
    initiative: dex,
    atk_phys: str,
    atk_magic: intel,
    def: Math.max(0, Math.floor(con / 2)),
    heal: wis,
    sp_regen: Math.max(0, cha),
    passive_perception: 10 + wis,
    shop_discount_pct: Math.max(-10, Math.min(20, cha * 3))
  };
}

export const RUNE_CATALOG = {
  ruby_fire: { id: 'ruby_fire', name: 'Ruby Bara', icon: '🔥', stat: 'atk', amount: 2, element: 'fire', desc: '+2 ATK & ubah elemen senjata jadi Api!' },
  frost_sapphire: { id: 'frost_sapphire', name: 'Sapphire Es', icon: '❄', stat: 'mp_max', amount: 6, element: 'ice', desc: '+6 Max MP & elemen Es!' },
  topaz_crit: { id: 'topaz_crit', name: 'Topaz Petir', icon: '⚡', stat: 'crit', amount: 12, element: 'lightning', desc: '+12% Peluang Crit & elemen Petir!' },
  emerald_regen: { id: 'emerald_regen', name: 'Emerald Kehidupan', icon: '💚', stat: 'regen_hp', amount: 3, element: '', desc: '+3 Regen HP otomatis tiap giliran!' },
  mana_crystal: { id: 'mana_crystal', name: 'Kristal Aether', icon: '💧', stat: 'mp_on_hit', amount: 2, element: '', desc: '+2 MP otomatis tiap serangan kena!' },
  onyx_vamp: { id: 'onyx_vamp', name: 'Onyx Darah', icon: '🩸', stat: 'lifesteal', amount: 12, element: 'dark', desc: '+12% Lifesteal di setiap serangan!' },
  diamond_def: { id: 'diamond_def', name: 'Berlian Benteng', icon: '🛡', stat: 'def', amount: 2, ac: 1, element: '', desc: '+2 DEF & +1 AC permanen!' }
};

export const TALENT_TREE = [
  { id: 'tl_atk1', branch: '⚔ Penyerang', tier: 1, name: 'Tajam Bilah', stat: 'atk', val: 2, desc: '+2 Bonus ATK permanen.' },
  { id: 'tl_atk2', branch: '⚔ Penyerang', tier: 2, name: 'Mata Elang', stat: 'crit', val: 10, desc: '+10% Peluang Critical.' },
  { id: 'tl_atk3', branch: '⚔ Penyerang', tier: 3, name: 'Hantaman Titan', stat: 'dmg_pct', val: 12, desc: '+12% semua damage serangan!' },
  { id: 'tl_def1', branch: '🛡 Pelindung', tier: 1, name: 'Tubuh Baja', stat: 'hp_max', val: 12, desc: '+12 Max HP permanen.' },
  { id: 'tl_def2', branch: '🛡 Pelindung', tier: 2, name: 'Perisai Hidup', stat: 'ac', val: 1, def: 1, desc: '+1 AC & +1 DEF.' },
  { id: 'tl_def3', branch: '🛡 Pelindung', tier: 3, name: 'Darah Ksatria', stat: 'regen_hp', val: 3, desc: '+3 HP Regen tiap awal giliran.' },
  { id: 'tl_mag1', branch: '🔮 Penyihir', tier: 1, name: 'Sumber Mana', stat: 'mp_max', val: 10, desc: '+10 Max MP permanen.' },
  { id: 'tl_mag2', branch: '🔮 Penyihir', tier: 2, name: 'Sentuhan Suci', stat: 'heal', val: 3, desc: '+3 Bonus Heal & Shield.' },
  { id: 'tl_mag3', branch: '🔮 Penyihir', tier: 3, name: 'Aliran Aether', stat: 'mp_on_hit', val: 2, desc: '+2 MP setiap serangan kena.' },
  { id: 'tl_exp1', branch: '🧭 Pemburu Harta', tier: 1, name: 'Langkah Cepat', stat: 'initiative', val: 3, desc: '+3 Initiative saat battle.' },
  { id: 'tl_exp2', branch: '🧭 Pemburu Harta', tier: 2, name: 'Negosiator Ulung', stat: 'discount', val: 8, desc: '+8% Diskon belanja di Toko & Tempa.' },
  { id: 'tl_exp3', branch: '🧭 Pemburu Harta', tier: 3, name: 'Insting Petualang', stat: 'sp_max', val: 8, desc: '+8 Max SP & +2 Passive Perception.' }
];

export const TITLE_CATALOG = {
  boss_slayer: { id: 'boss_slayer', name: 'Boss Slayer', icon: '🏆', bonus: { atk: 2 }, desc: 'Mengalahkan Boss tangguh (+2 ATK).' },
  jackpot_master: { id: 'jackpot_master', name: 'Jackpot Master', icon: '🎰', bonus: { crit: 8 }, desc: 'Meraih Jackpot dadu 6 (+8% Crit).' },
  unbreakable: { id: 'unbreakable', name: 'Unbreakable', icon: '🛡', bonus: { hp_max: 8 }, desc: 'Selamat lewat Guts 1 HP (+8 Max HP).' },
  master_smith: { id: 'master_smith', name: 'Master Smith', icon: '⚒️', bonus: { def: 2 }, desc: 'Menempa gear sampai +3 atau lebih (+2 DEF).' },
  guild_tycoon: { id: 'guild_tycoon', name: 'Guild Tycoon', icon: '💰', bonus: { discount: 5 }, desc: 'Mengumpulkan 500+ Gold (+5% Diskon).' },
  part_breaker: { id: 'part_breaker', name: 'Part Breaker', icon: '🐉', bonus: { atk: 2 }, desc: 'Menghancurkan bagian tubuh Boss (+2 ATK).' },
  duel_champion: { id: 'duel_champion', name: 'Duel Champion', icon: '⚔', bonus: { initiative: 2 }, desc: 'Berlaga di Mode Duel PvP (+2 Initiative).' },
  soulbound: { id: 'soulbound', name: 'Soulbound', icon: '💞', bonus: { mp_max: 6 }, desc: 'Mencapai Bond Lv 2+ bersama rekan (+6 Max MP).' }
};

export const CAMP_MEALS = {
  dragon_stew: { id: 'dragon_stew', name: 'Stew Daging Naga', icon: '🍲', gold: 20, bonus: { hp_max: 12 }, desc: '+12 Max HP untuk seluruh party sampai Long Rest berikutnya!' },
  spiced_coffee: { id: 'spiced_coffee', name: 'Kopi Rempah Aetheria', icon: '☕', gold: 18, bonus: { initiative: 4, crit: 10 }, desc: '+4 Initiative & +10% Crit untuk seluruh party!' },
  herbal_soup: { id: 'herbal_soup', name: 'Sup Herbal Kristal', icon: '🥣', gold: 18, bonus: { mp_max: 8, regen_hp: 2 }, desc: '+8 Max MP & +2 HP Regen/giliran!' },
  hunter_roast: { id: 'hunter_roast', name: 'Panggang Pemburu', icon: '🍖', gold: 22, bonus: { atk: 3, sp_max: 6 }, desc: '+3 ATK & +6 Max SP untuk seluruh party!' }
};

export const GUILD_FACILITIES = {
  blacksmith: { id: 'blacksmith', name: '⚒️ Bengkel Guild', costs: [120, 260, 450], desc: 'Diskon biaya tempa Blacksmith −10% / −20% / −30%.' },
  library: { id: 'library', name: '📚 Perpustakaan', costs: [120, 260, 450], desc: 'Bonus EXP Kelas dari battle +15% / +30% / +45%.' },
  clinic: { id: 'clinic', name: '🏥 Klinik Suci', costs: [120, 260, 450], desc: 'Long Rest otomatis memberi +10 / +20 / +30 Shield awal!' },
  kitchen: { id: 'kitchen', name: '🍳 Dapur Markas', costs: [100, 220, 400], desc: 'Efek bonus Makanan Api Unggun naik +25% / +50% / +75%!' }
};

export const MOUNT_PRESETS = {
  warhorse: { name: 'Kuda Perang Aetheria', icon: '🐎', hp_max: 60, ac: 13, speed: '60 ft', cargo: 6, initBonus: 1, desc: 'Tunggangan cepat dan tangguh di jalanan.' },
  griffin: { name: 'Sky Griffin', icon: '🦅', hp_max: 85, ac: 15, speed: '80 ft (Terbang)', cargo: 4, initBonus: 3, desc: 'Makhluk bersayap cepat (+3 Initiative)!' },
  wagon: { name: 'Kereta Lapis Baja', icon: '🛞', hp_max: 140, ac: 16, speed: '40 ft', cargo: 20, initBonus: 0, desc: 'Kereta party luas dengan banyak ruang bagasi.' },
  airship: { name: 'Kapal Udara Aether', icon: '⛵', hp_max: 220, ac: 17, speed: '100 ft (Udara)', cargo: 40, initBonus: 2, desc: 'Markas terbang legendaris penjelajah benua!' }
};

export function effectiveStats(sheet, sessionCtx = null) {
  const s = sheet || {};
  const sc = computeScaling(s);
  const extra = { hp_max: sc.hp_max, mp_max: sc.mp_max, sp_max: sc.sp_max, ac: sc.ac, atk: 0, def: sc.def, initiative: 0, crit: 0, dmg_pct: 0, heal: 0, mp_on_hit: 0, regen_hp: 0, lifesteal: 0, discount: 0 };
  (s.gears || []).forEach(g => {
    if (g && g.equipped && g.stat in extra) extra[g.stat] += parseFloat(g.amount) || 0;
    if (g && g.equipped && g.rune && RUNE_CATALOG[g.rune]) {
      const rn = RUNE_CATALOG[g.rune];
      if (rn.stat in extra) extra[rn.stat] += rn.amount || 0;
      if (rn.ac) extra.ac += rn.ac;
    }
  });
  (s.weapons || []).forEach(w => {
    if (w && w.rune && RUNE_CATALOG[w.rune]) {
      const rn = RUNE_CATALOG[w.rune];
      if (rn.stat in extra) extra[rn.stat] += rn.amount || 0;
      if (rn.ac) extra.ac += rn.ac;
    }
  });
  (s.talents || []).forEach(tid => {
    const nd = TALENT_TREE.find(t => t.id === tid);
    if (nd) {
      if (nd.stat in extra) extra[nd.stat] += nd.val || 0;
      if (nd.def) extra.def += nd.def;
    }
  });
  if (s.activeTitle && TITLE_CATALOG[s.activeTitle]) {
    const tb = TITLE_CATALOG[s.activeTitle].bonus || {};
    Object.keys(tb).forEach(k => { if (k in extra) extra[k] += tb[k]; });
  }
  if (sessionCtx && sessionCtx.campBuff && CAMP_MEALS[sessionCtx.campBuff.mealId]) {
    const kLv = Math.max(0, Math.min(3, parseInt(sessionCtx.guildBase?.kitchen, 10) || 0));
    const mult = 1 + kLv * 0.25;
    const cb = CAMP_MEALS[sessionCtx.campBuff.mealId].bonus || {};
    Object.keys(cb).forEach(k => { if (k in extra) extra[k] += Math.round(cb[k] * mult); });
  }
  if (sessionCtx && sessionCtx.partyVehicle && sessionCtx.partyVehicle.initBonus) {
    extra.initiative += parseInt(sessionCtx.partyVehicle.initBonus, 10) || 0;
  }
  (s.buffs || []).forEach(b => {
    if (b && b.stat in extra) extra[b.stat] += parseFloat(b.amount) || 0;
  });
  return {
    sc,
    hp_max: Math.max(1, Math.round((parseFloat(s.max_hp) || 30) + extra.hp_max)),
    mp_max: Math.max(0, Math.round((parseFloat(s.mp_max) || 20) + extra.mp_max)),
    sp_max: Math.max(0, Math.round((parseFloat(s.sp_max) || 15) + extra.sp_max)),
    ac: Math.max(1, Math.round((parseFloat(s.ac) || 10) + extra.ac)),
    atk: Math.round(extra.atk),
    def: Math.max(0, Math.round(extra.def)),
    crit_bonus: Math.round(extra.crit),
    dmg_pct: Math.round(extra.dmg_pct),
    mp_on_hit: Math.round(extra.mp_on_hit),
    regen_hp: Math.round(extra.regen_hp),
    lifesteal_pct: Math.round(extra.lifesteal),
    passive_perception: sc.passive_perception + ((s.talents || []).includes('tl_exp3') ? 2 : 0),
    shop_discount_pct: Math.max(-25, Math.min(45, sc.shop_discount_pct + Math.round(extra.discount)))
  };
}

export function compressImageFile(file, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * r); h = Math.round(h * r);
        }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
