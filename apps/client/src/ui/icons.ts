// Pixel icons and UI frames from the pxl sheets (art/ui.px.js → public/assets/ui, built by `pnpm art`).
const SHEETS = [
  'items',
  'skills',
  'props',
  'hud',
  'town',
  'crafting',
  'classes',
  'regions',
  'items2',
  'endgame',
] as const

interface SheetJson {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>
}

const canvases = new Map<string, HTMLCanvasElement>()
const hudNames: string[] = []
const urls = new Map<string, string>()

/** Loads every sheet and cuts it into per-icon canvases. Call once before the UI shows icons. */
export async function loadIcons() {
  await Promise.all(
    SHEETS.map(async (sheet) => {
      const base = `${import.meta.env.BASE_URL}assets/ui/${sheet}`
      const [json, img] = await Promise.all([
        fetch(`${base}.json`).then((r) => {
          if (!r.ok) throw new Error(`Missing ${base}.json — run \`pnpm art\``)
          return r.json() as Promise<SheetJson>
        }),
        new Promise<HTMLImageElement>((ok, fail) => {
          const i = new Image()
          i.onload = () => ok(i)
          i.onerror = () => fail(new Error(`Missing ${base}.png — run \`pnpm art\``))
          i.src = `${base}.png`
        }),
      ])
      for (const [name, { frame: f }] of Object.entries(json.frames)) {
        const c = document.createElement('canvas')
        c.width = f.w
        c.height = f.h
        c.getContext('2d')!.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h)
        canvases.set(name, c)
        if (sheet === 'hud') hudNames.push(name)
      }
    }),
  )
  // Every HUD kit piece becomes a CSS variable (--px-<name>) for ui/kit.css.
  const root = document.documentElement.style
  for (const name of hudNames) root.setProperty(`--px-${name}`, `url(${iconUrl(name)})`)
}

export function iconCanvas(name: string): HTMLCanvasElement {
  const c = canvases.get(name)
  if (!c) throw new Error(`Unknown icon "${name}" (add it to art/ui.px.js)`)
  return c
}

export function iconUrl(name: string): string {
  let u = urls.get(name)
  if (!u) urls.set(name, (u = iconCanvas(name).toDataURL()))
  return u
}
