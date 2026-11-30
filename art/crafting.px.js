// Phase 11 art: gathering nodes (+ depleted), crafting stations, bobber, material / fish / gem /
// elixir / food icons, trophy. Build: pnpm art → apps/client/public/assets/ui/crafting.{png,json}

// --- world nodes (props, feet at the bottom) ---------------------------------------
sprite("copper_vein", { w: 18, h: 14, outline: "k" },
  ellipse(9, 9, 8, 5, "m"), ellipse(9, 8, 7, 4, "M"), ellipse(8, 7, 4, 2, "s"),
  px(5, 8, "o"), px(6, 9, "r"), px(11, 7, "o"), px(12, 10, "o"), px(13, 8, "r"), px(8, 10, "o"))
sprite("iron_vein", { base: "copper_vein", swap: { o: "w", r: "U" } })
sprite("rock_depleted", { w: 18, h: 14, outline: "k" },
  ellipse(9, 10, 7, 3, "m"), ellipse(9, 9, 5, 2, "M"), px(6, 9, "x"), px(12, 10, "x"))
sprite("sunroot", { w: 14, h: 16, outline: "k" },
  line(7, 15, 7, 7, "g", 1), line(7, 11, 3, 8, "G", 1), line(7, 10, 11, 7, "G", 1),
  ellipse(3, 7, 2, 1, "G"), ellipse(11, 6, 2, 1, "G"), circ(7, 5, 3, "F"), circ(7, 5, 1, "h"), px(7, 1, "F"))
sprite("moonpetal", { w: 14, h: 16, outline: "k" },
  line(7, 15, 7, 8, "g", 1), line(7, 12, 4, 10, "G", 1), ellipse(4, 10, 2, 1, "G"),
  poly([7, 2, 10, 5, 7, 8, 4, 5], "U"), poly([7, 3, 9, 5, 7, 7, 5, 5], "w"), px(7, 5, "P"))
glow("wP", { where: [0, 0, 14, 16], r: 2, strength: 0.4 })
sprite("plant_depleted", { w: 14, h: 16, outline: "k" },
  line(7, 15, 7, 11, "l", 1), line(7, 13, 5, 12, "L", 1), line(7, 12, 9, 11, "L", 1))
sprite("oak_tree", { w: 28, h: 36, outline: "k" },
  rect(12, 24, 5, 12, "d"), vline(12, 24, 12, "D"), line(13, 30, 9, 34, "D", 1), line(16, 30, 20, 34, "D", 1),
  circ(14, 13, 12, "g"), circ(9, 15, 7, "g"), circ(20, 15, 7, "g"),
  circ(13, 11, 9, "G"), circ(18, 9, 5, "G"), circ(9, 12, 4, "G"),
  dither(4, 6, 20, 14, "G", "g", 0.15), px(10, 7, "h"), px(17, 6, "h"))
sprite("stump", { w: 28, h: 36, outline: "k" },
  rect(10, 29, 9, 7, "d"), ellipse(14, 29, 5, 2, "b"), ring(14, 29, 2, "d"), vline(10, 29, 7, "D"))

// --- stations ---------------------------------------------------------------------
sprite("alchemy_table", { w: 28, h: 22, outline: "k" },
  rect(1, 10, 26, 4, "d"), hline(1, 10, 26, "b"), rect(3, 14, 2, 8, "D"), rect(23, 14, 2, 8, "D"),
  // flasks: round green, tall violet, a mortar
  circ(7, 6, 3, "G"), rect(6, 1, 3, 3, "s"), px(6, 5, "w"),
  rect(13, 2, 3, 8, "P"), rect(13, 0, 3, 2, "s"), px(13, 4, "w"),
  ellipse(21, 8, 4, 2, "M"), ellipse(21, 7, 3, 1, "m"), line(22, 7, 25, 3, "b", 1))
glow("GP", { where: [0, 0, 28, 12], r: 2, strength: 0.3 })
sprite("campfire", { w: 20, h: 18, outline: "k" },
  line(2, 16, 17, 12, "d", 2), line(2, 12, 17, 16, "D", 2),
  poly([10, 1, 14, 8, 13, 13, 7, 13, 6, 8], "f"), poly([10, 5, 12, 9, 11, 12, 9, 12, 8, 9], "F"), px(10, 10, "h"),
  circ(3, 15, 1, "m"), circ(17, 15, 1, "m"))
glow("Fh", { where: [0, 0, 20, 14], r: 3, strength: 0.4 })
sprite("bobber", { w: 5, h: 6, outline: "k" }, rect(0, 0, 3, 2, "Q"), rect(0, 2, 3, 2, "w"), px(1, 0, "a"))

// --- material icons (16×16) -------------------------------------------------------
const ore = (name, a, b) => sprite(name, { w: 16, h: 16, outline: "k" },
  poly([2, 12, 4, 6, 9, 4, 13, 7, 14, 12, 8, 14], "M"), poly([4, 11, 5, 7, 9, 5, 12, 8, 12, 11, 8, 12], "s"),
  px(6, 8, a), px(7, 9, b), px(10, 7, a), px(9, 10, a), px(11, 10, b))
ore("mat_copper", "o", "r")
ore("mat_iron", "w", "U")
sprite("mat_sunroot", { w: 16, h: 16, outline: "k" },
  line(8, 14, 8, 6, "l", 1), line(8, 14, 5, 15, "L", 1), line(8, 14, 11, 15, "L", 1),
  circ(8, 5, 3, "F"), circ(8, 5, 1, "h"), ellipse(4, 9, 2, 1, "G"), ellipse(12, 9, 2, 1, "G"))
sprite("mat_moonpetal", { w: 16, h: 16, outline: "k" },
  poly([8, 2, 12, 7, 8, 13, 4, 7], "U"), poly([8, 4, 10, 7, 8, 11, 6, 7], "w"), px(8, 7, "P"), line(8, 13, 8, 15, "g", 1))
sprite("mat_log", { w: 16, h: 16, outline: "k" },
  rect(2, 6, 11, 6, "d"), hline(2, 6, 11, "b"), ellipse(13, 9, 2, 3, "b"), ring(13, 9, 1, "d"), px(6, 9, "D"))
const fish = (name, body, belly, fin, len = 12) => sprite(name, { w: 16, h: 16, outline: "k" },
  ellipse(7, 8, len / 2, 3, body), ellipse(7, 9, len / 2 - 1, 1, belly),
  poly([12, 8, 15, 5, 15, 11], fin), poly([6, 5, 9, 3, 9, 5], fin), px(3, 7, "k"))
fish("fish_perch", "G", "y", "g")
fish("fish_carp", "o", "y", "r")
fish("fish_trout", "s", "a", "M")
fish("fish_moon", "U", "w", "u")
fish("fish_eel", "P", "p", "u", 14)
fish("fish_gold", "y", "z", "Y")
sprite("fish_lord", { w: 16, h: 16, outline: "k" },
  ellipse(7, 8, 7, 5, "u"), ellipse(7, 10, 6, 2, "U"), poly([13, 8, 16, 3, 16, 13], "p"),
  poly([4, 3, 10, 1, 9, 4], "p"), px(3, 7, "z"), px(2, 7, "k"), hline(5, 6, 5, "P"))
glow("z", { where: [0, 0, 16, 16], r: 1, strength: 0.5 })
const gem = (name, dark, mid, light) => sprite(name, { w: 16, h: 16, outline: "k" },
  poly([8, 2, 13, 6, 8, 14, 3, 6], dark), poly([8, 3, 12, 6, 8, 12, 4, 6], mid), poly([8, 3, 10, 6, 8, 7, 6, 6], light), px(7, 5, "w"))
gem("gem_ruby", "q", "Q", "a")
gem("gem_sapphire", "u", "U", "w")
gem("gem_emerald", "g", "G", "h")
gem("gem_topaz", "Y", "y", "z")

// --- elixirs & food (16×16) ---------------------------------------------------------
const flask = (name, liquid, hi) => sprite(name, { w: 16, h: 16, outline: "k" },
  rect(6, 1, 4, 2, "d"), rect(6, 3, 4, 3, "s"), circ(8, 10, 5, "s"), circ(8, 10, 4, liquid), circ(7, 9, 1, hi), hline(4, 10, 9, hi))
flask("elixir_might", "Q", "a")
flask("elixir_iron", "M", "w")
flask("elixir_fortune", "y", "z")
sprite("food_perch", { w: 16, h: 16, outline: "k" },
  line(2, 14, 14, 2, "d", 1), ellipse(8, 8, 5, 3, "o"), ellipse(8, 9, 4, 1, "y"), px(5, 7, "k"), px(10, 7, "r"))
sprite("food_stew", { w: 16, h: 16, outline: "k" },
  ellipse(8, 10, 7, 4, "M"), ellipse(8, 9, 6, 2, "o"), px(6, 9, "G"), px(10, 8, "a"), px(8, 9, "y"),
  line(5, 5, 6, 2, "w", 1), line(10, 5, 11, 2, "w", 1))
sprite("food_pie", { w: 16, h: 16, outline: "k" },
  ellipse(8, 10, 7, 4, "b"), ellipse(8, 9, 6, 3, "o"), hline(4, 9, 9, "b"), px(8, 7, "U"), px(6, 9, "U"))
sprite("food_skewer", { w: 16, h: 16, outline: "k" },
  line(1, 15, 15, 1, "e", 1), circ(5, 11, 2, "P"), circ(8, 8, 2, "o"), circ(11, 5, 2, "P"))
sprite("trophy", { w: 16, h: 16, outline: "k" },
  rect(4, 2, 8, 6, "y"), rect(5, 3, 6, 4, "z"), ellipse(8, 8, 4, 2, "y"), rect(7, 9, 2, 3, "Y"), rect(4, 12, 8, 2, "Y"),
  ring(3, 5, 2, "Y"), ring(13, 5, 2, "Y"))

sheet("crafting", ["copper_vein", "iron_vein", "rock_depleted", "sunroot", "moonpetal", "plant_depleted",
  "oak_tree", "stump", "alchemy_table", "campfire", "bobber", "mat_*", "fish_*", "gem_*", "elixir_*", "food_*",
  "trophy"], { pad: 1 })
