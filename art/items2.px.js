// Phase 10 item bases (tiers 2–3): palette variants of the Act 1 icons, so families read alike.
// Scale = green-tinged steel, plate = bright steel with gold trim; tier 3 weapons get gem colors.
const SCALE = { m: 'k', M: 'g', w: 'G' }
const PLATE = { m: 'Y', M: 's', s: 'w', l: 'y', L: 'Y', n: 'z' }

variant('mithril_sword', 'iron_sword', { s: 'U', M: 'u', y: 's' })
variant('runeblade', 'iron_sword', { s: 'P', M: 'p', y: 'z', l: 'q' })
variant('battle_axe', 'hand_axe', { s: 'w', M: 's', b: 'D', d: 'D' })
variant('war_axe', 'hand_axe', { s: 'Q', M: 'q', w: 'a', b: 'k', d: 'k' })
variant('recurve_bow', 'short_bow', { d: 'g', y: 'z' })
variant('warbow', 'short_bow', { d: 'k', y: 'Q', w: 'z' })
variant('runic_wand', 'apprentice_wand', { d: 'L', U: 'Q', w: 'a' })
variant('starwand', 'apprentice_wand', { d: 'z', U: 'w', w: 'h', y: 'U' })
variant('wolf_fang', 'rusty_dagger', { o: 'E', r: 'e', R: 't', y: 'l', l: 'L' })
variant('moon_dagger', 'rusty_dagger', { o: 'w', r: 'P', R: 'p', y: 'u', l: 'k' })
variant('tower_shield', 'iron_shield', { M: 'u', s: 'U', m: 'u' })
variant('aegis', 'iron_shield', { M: 'Y', s: 'z', m: 'Y', w: 'h' })
variant('scale_helm', 'chain_coif', SCALE)
variant('plate_helm', 'chain_coif', PLATE)
variant('scale_mail', 'chain_mail', SCALE)
variant('plate_mail', 'chain_mail', PLATE)
variant('scale_gauntlets', 'chain_gauntlets', SCALE)
variant('plate_gauntlets', 'chain_gauntlets', PLATE)
variant('scale_leggings', 'chain_leggings', SCALE)
variant('plate_leggings', 'chain_leggings', PLATE)
variant('scale_boots', 'iron_greaves', SCALE)
variant('plate_boots', 'iron_greaves', PLATE)
variant('studded_belt', 'cord_belt', { l: 'L', n: 's', b: 'd', y: 's' })
variant('warlord_belt', 'cord_belt', { l: 'k', n: 'Y', b: 'D', y: 'z' })
variant('silver_amulet', 'bone_amulet', { e: 's', E: 'w', t: 'M', y: 'U' })
variant('gold_amulet', 'bone_amulet', { e: 'y', E: 'z', t: 'Y', y: 'Q' })
variant('silver_ring', 'copper_ring', { r: 'M', o: 's', R: 'm', y: 'U' })
variant('gold_ring', 'copper_ring', { r: 'y', o: 'z', R: 'Y', y: 'Q' })
variant('crystal_lantern', 'brass_lantern', { y: 'U', M: 'U', F: 'P', h: 'w' })
variant('sun_lantern', 'brass_lantern', { y: 'z', M: 'y', F: 'h' })

sheet('items2', ['mithril_sword', 'runeblade', 'battle_axe', 'war_axe', 'recurve_bow', 'warbow', 'runic_wand',
  'starwand', 'wolf_fang', 'moon_dagger', 'tower_shield', 'aegis', 'scale_*', 'plate_*', 'studded_belt',
  'warlord_belt', 'silver_amulet', 'gold_amulet', 'silver_ring', 'gold_ring', 'crystal_lantern', 'sun_lantern'], { pad: 1 })
