// HUD / UI kit: one material language for every interface element.
// Dark plum stone wells, brass frames lit from the top-left, rivets and corner plates.
// Build: pnpm art → apps/client/public/assets/ui/hud.{png,json}; applied as CSS border-images at 2×.
// Slice sizes used by CSS are noted per element (keep them in sync with ui/kit.css).

include("palette.px.js")

// ---------------------------------------------------------------------------
// Panel: 32×32, slice 10. Brass frame, inner bevel, ornate corner plates.
sprite("_corner", `
  kkkkkkkkkk
  kzzyyyyyyk
  kzyYYYYYk.
  kyYYkkkkk.
  kyYk......
  kyYk......
  kyYk......
  kyYk......
  kyk.......
  kk........`)
sprite("_rivet", `
  .k.
  kzk
  .k.`)
sprite("panel", { w: 32, h: 32 },
  rect(0, 0, 32, 32, "k"),
  rect(1, 1, 30, 30, "Y"), hline(1, 1, 30, "y"), vline(1, 1, 30, "y"),
  rect(2, 2, 28, 28, "k"),
  rect(3, 3, 26, 26, "V"),
  hline(3, 3, 26, "v"), vline(3, 3, 26, "v"), hline(3, 28, 26, "i"), vline(28, 3, 26, "i"),
  stamp("_corner", 0, 0), stamp("_corner", 22, 0, { flip: "x" }),
  stamp("_corner", 0, 22, { flip: "y" }), stamp("_corner", 22, 22, { flip: "xy" }),
  stamp("_rivet", 3, 3), stamp("_rivet", 26, 3), stamp("_rivet", 3, 26), stamp("_rivet", 26, 26))

// Title plaque: 48×14, slice 7 vertical / 10 horizontal. Pointed brass plate with a dark inset.
sprite("title", { w: 48, h: 14 },
  poly([0, 7, 6, 0, 42, 0, 48, 7, 42, 14, 6, 14], "k"),
  poly([2, 7, 7, 1, 41, 1, 46, 7, 41, 13, 7, 13], "Y"),
  hline(7, 1, 34, "z"), line(2, 7, 7, 2, "y"),
  poly([5, 7, 9, 3, 39, 3, 43, 7, 39, 11, 9, 11], "j"),
  hline(9, 3, 30, "k"), hline(9, 10, 30, "v"))

// Item slot: 20×20, slice 5. Recessed well with brass corner nubs.
sprite("slot", { w: 20, h: 20 },
  rect(0, 0, 20, 20, "k"),
  rect(1, 1, 18, 18, "v"), hline(1, 1, 18, "i"), vline(1, 1, 18, "x"),
  rect(2, 2, 16, 16, "k"),
  rect(3, 3, 14, 14, "j"), hline(3, 3, 14, "k"), vline(3, 3, 14, "k"),
  px(1, 1, "y"), px(18, 1, "Y"), px(1, 18, "Y"), px(18, 18, "Y"))
// Equipment slot: same well, full brass rim.
sprite("slot_equip", { base: "slot", swap: { v: "Y", i: "z", x: "y" } })

// Bars: frame 24×12 (slice 4), fills are 1×8 columns tiled horizontally (inner height 8... see CSS).
sprite("bar", { w: 24, h: 12 },
  rect(0, 0, 24, 12, "k"),
  rect(1, 1, 22, 10, "Y"), hline(1, 1, 22, "z"), vline(1, 1, 10, "y"),
  rect(3, 3, 18, 6, "j"), hline(3, 3, 18, "k"),
  stamp("_rivet", 0, 4), stamp("_rivet", 21, 4))
sprite("fill_hp", { w: 2, h: 6 }, grid(0, 0, "aa\nQQ\nQQ\nqq\nqq\nRR"))
sprite("fill_xp", { w: 2, h: 6 }, grid(0, 0, "zz\nyy\nyy\nYY\nYY\nDD"))
sprite("fill_boss", { w: 2, h: 6 }, grid(0, 0, "PP\npp\npp\nqq\nqq\nRR"))
sprite("fill_bond", { w: 2, h: 6 }, grid(0, 0, "PP\naa\naa\nQQ\nQQ\nqq"))
sprite("fill_ally", { w: 2, h: 6 }, grid(0, 0, "hh\nGG\nGG\ngg\ngg\nkk"))
sprite("fill_cd", { w: 2, h: 2 }, grid(0, 0, "j.\n.j"))

// Key badge: 9×9, slice 3. Little stone keycap.
sprite("key", { w: 9, h: 9 },
  rect(0, 0, 9, 9, "k"), rect(1, 1, 7, 7, "x"), hline(1, 1, 7, "i"), hline(1, 7, 7, "v"), vline(7, 1, 7, "v"))

// Buttons 11×11.
sprite("btn_plus", { w: 11, h: 11 },
  rect(0, 0, 11, 11, "k"), rect(1, 1, 9, 9, "g"), hline(1, 1, 9, "G"), vline(1, 1, 9, "G"),
  hline(1, 9, 9, "k"), vline(9, 1, 9, "k"),
  rect(3, 5, 5, 1, "h"), rect(5, 3, 1, 5, "h"))
sprite("btn_plus_hover", { base: "btn_plus", swap: { g: "G", G: "h" } })
sprite("btn_close", { w: 11, h: 11 },
  rect(0, 0, 11, 11, "k"), rect(1, 1, 9, 9, "q"), hline(1, 1, 9, "Q"), vline(1, 1, 9, "Q"),
  hline(1, 9, 9, "k"), vline(9, 1, 9, "k"),
  line(3, 3, 7, 7, "h"), line(7, 3, 3, 7, "h"))

// Tooltip: 16×16, slice 5. Near-black glass with a thin brass line and corner dots.
sprite("tooltip", { w: 16, h: 16 },
  rect(0, 0, 16, 16, "k"), rect(1, 1, 14, 14, "Y"), rect(2, 2, 12, 12, "j"),
  hline(2, 2, 12, "v"), px(1, 1, "z"), px(14, 1, "z"), px(1, 14, "z"), px(14, 14, "z"))

// Ribbon banner (level up, floor names): 64×24, slice 0 vertical / 18 horizontal.
sprite("banner", { w: 64, h: 24 },
  poly([0, 8, 14, 8, 14, 22, 0, 22, 5, 15], "k"), poly([1, 9, 13, 9, 13, 21, 1, 21, 6, 15], "R"),
  poly([64, 8, 50, 8, 50, 22, 64, 22, 59, 15], "k"), poly([63, 9, 51, 9, 51, 21, 63, 21, 58, 15], "R"),
  rect(8, 2, 48, 18, "k"), rect(9, 3, 46, 16, "Y"), hline(9, 3, 46, "z"),
  rect(11, 5, 42, 12, "q"), hline(11, 5, 42, "Q"), hline(11, 16, 42, "R"),
  stamp("_rivet", 9, 9), stamp("_rivet", 52, 9))
sprite("banner_info", { base: "banner", swap: { q: "V", Q: "x", R: "v" } })

// Divider: 8×3 tile (repeat-x) + centered gem.
sprite("divider", { w: 8, h: 3 }, hline(0, 0, 8, "k"), hline(0, 1, 8, "Y"), hline(0, 2, 8, "k"), px(3, 1, "y"))
sprite("gem", { mx: "c", outline: "k" }, `
  ..y
  .yQ
  yQa
  .qQ
  ..q`)

// Level badge: 16×16 brass ring around a red disc (number drawn by the UI on top).
sprite("badge", { w: 16, h: 16 },
  circ(8, 8, 7, "k"), circ(8, 8, 6, "Y"), ring(8, 8, 6, "y"), circ(8, 8, 4, "q"), circ(7, 7, 2, "Q"), ring(8, 8, 5, "k"))

// Boss bar ornament: horned skull, 18×12.
sprite("skull", { mx: true, outline: "k" }, `
  e.......
  Ee......
  .Ee.EEEE
  ..EEEEEE
  ..EkkEEE
  ..EkkEEE
  ...EEEkE
  ....EeEE
  ....eEeE`)

// Empty equipment slot ghosts: the item icons as dim silhouettes.
const GHOST = Object.fromEntries([..."mMswRroDdbLlnYyzqQuUgGfFhEekpP"].map((k) => [k, "x"]))
for (const base of ["iron_sword", "wooden_shield", "leather_cap", "leather_vest", "leather_gloves", "leather_pants",
  "leather_boots", "cord_belt", "bone_amulet", "copper_ring", "tin_lantern"])
  sprite("ghost_" + base, { base, swap: GHOST })

// Text button: 12×12, slice 4. Raised plum face in a brass rim; hover lightens, "on" is a gold face.
sprite("button", { w: 12, h: 12 },
  rect(0, 0, 12, 12, "k"), rect(1, 1, 10, 10, "Y"), rect(2, 2, 8, 8, "V"),
  hline(2, 2, 8, "i"), hline(2, 9, 8, "v"), vline(9, 3, 6, "v"), px(1, 1, "y"), px(10, 1, "y"))
sprite("button_hover", { base: "button", swap: { V: "x", Y: "y" } })
sprite("button_on", { base: "button", swap: { V: "Y", i: "y", v: "D", Y: "z" } })

// --- touch controls (phones): joystick, round buttons, menu icons --------------------------
sprite("stick_base", { w: 32, h: 32 },
  circ(16, 16, 15, "k"), circ(16, 16, 14, "Y"), circ(16, 16, 13, "j"), ring(16, 16, 9, "x"),
  poly([16, 4, 18, 7, 14, 7], "i"), poly([16, 28, 18, 25, 14, 25], "i"),
  poly([4, 16, 7, 14, 7, 18], "i"), poly([28, 16, 25, 14, 25, 18], "i"))
sprite("stick_knob", { w: 16, h: 16 },
  circ(8, 8, 7, "k"), circ(8, 8, 6, "y"), circ(8, 8, 5, "V"), circ(7, 7, 3, "x"), px(6, 6, "i"))
// Round button: brass rim, plum face; "on" = gold face (lit when usable/held).
sprite("tbtn", { w: 24, h: 24 },
  circ(12, 12, 11, "k"), circ(12, 12, 10, "Y"), circ(12, 12, 9, "V"), circ(11, 11, 7, "x"),
  px(6, 5, "y"), px(5, 6, "y"))
sprite("tbtn_on", { base: "tbtn", swap: { V: "Y", x: "y" } })
sprite("icon_bag", { outline: "k" }, `
  ..lll..
  .l...l.
  lnnnnnl
  nnnynnn
  nnnnnnn
  nnnnnnn
  .nnnnn.`)
sprite("icon_book", { outline: "k" }, `
  qqqqqq.
  qwwwwwq
  qwttwwq
  qwwwwwq
  qwttwwq
  qwwwwwq
  qqqqqqq`)
sprite("icon_full", { outline: "k" }, `
  ww...ww
  w.....w
  .......
  .......
  .......
  w.....w
  ww...ww`)
sprite("icon_roll", { outline: "k" }, `
  ..sss..
  .s...s.
  s.....s
  s..U..s
  .....s.
  s..ss..
  .ss....`)
sprite("icon_hand", { outline: "k" }, `
  .c.c.c.
  .c.c.c.
  .ccccc.
  cccccc.
  .ccccc.
  ..cccc.
  ..ccc..`)
sprite("icon_codex", { outline: "k" }, `
  uuuuuu.
  uwwwwwu
  uwyywwu
  uwyywwu
  uwwwwwu
  uwttwwu
  uuuuuuu`)

sprite("icon_auto", { outline: "k" }, `
  .zzz...
  z...z..
  z.y..z.
  ..yy...
  ..yyy..
  ..yy..z
  ..y.zz.`)
sprite("icon_gear", { outline: "k" }, `
  .s.s.s.
  sssssss
  .sskss.
  sskkkMs
  .sskMM.
  sMMMMMs
  .M.M.M.`)

sheet("hud", ["panel", "title", "slot", "slot_equip", "bar", "fill_*", "key", "btn_*", "button*", "tooltip", "banner*",
  "divider", "gem", "badge", "skull", "ghost_*", "stick_*", "tbtn*", "icon_*"], { pad: 1 })
