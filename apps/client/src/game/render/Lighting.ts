import type { Filter, RenderTexture } from 'pixi.js'
import { AdvancedBloomFilter } from 'pixi-filters'
import { ambientAt, type GameMap, type MapLight } from '@ithyra/shared'
import { BORDER, VIEW } from '../constants'
import { createGradeFilter, createLightingFilter, MAX_LIGHTS } from './filters'
import { QUALITY, type Quality } from './quality'

export interface WorldLook {
  sun: { dx: number; dy: number; length: number; strength: number }
  clouds: number
  wind: [number, number]
  fog: number
  fogColor: [number, number, number]
  wet: number
  rain: number
  tint: [number, number, number]
  flash: number
}

/** Owns the post-render filter chain: lighting/shadows/water → bloom → color grade. */
export class Lighting {
  private lighting
  private grade = createGradeFilter()
  private bloom = new AdvancedBloomFilter({
    threshold: 0.72,
    bloomScale: 1.4,
    brightness: 1,
    blur: 4,
    quality: 5,
  })
  quality: Quality = 'high'
  visibleLights = 0

  constructor(map: GameMap, water: Uint8Array, mask: RenderTexture) {
    this.lighting = createLightingFilter(map, water, mask)
  }

  get filters(): Filter[] {
    const q = QUALITY[this.quality]
    return q.bloom
      ? [this.lighting.filter, this.bloom, this.grade.filter]
      : [this.lighting.filter, this.grade.filter]
  }

  set aberration(px: number) {
    this.grade.u.uAberration = px
  }

  /** Weather, sun and grade for this frame (all zeros = indoors). */
  setWorld(w: WorldLook) {
    const u = this.lighting.u
    const q = QUALITY[this.quality]
    u.uSun.set([w.sun.dx, w.sun.dy, w.sun.length, q.shadows ? w.sun.strength : 0])
    u.uClouds = w.clouds
    u.uWind.set(w.wind)
    u.uFog = w.fog
    u.uFogColor.set(w.fogColor)
    u.uWet = w.wet
    u.uRain = w.rain
    this.grade.u.uTint.set(w.tint)
    this.grade.u.uFlash = w.flash
  }

  /** Fish ripples on water (WeatherFx.ripples): position, age in seconds, strength. */
  setRipples(list: readonly { x: number; y: number; age: number; strength: number }[]) {
    const u = this.lighting.u
    const n = Math.min(8, list.length)
    for (let i = 0; i < n; i++) {
      const r = list[i]!
      u.uRipples.set([r.x, r.y, r.age, r.strength], i * 4)
    }
    u.uRippleCount = n
  }

  /** camX/camY: world position of the top-left screen pixel. */
  /** `haze: 0` turns off a light's in-air glow (carried lights would fog their carrier). */
  update(
    camX: number,
    camY: number,
    time: number,
    timeOfDay: number,
    lights: readonly (MapLight & { haze?: number })[],
    /** Fixed ambient (dungeons) instead of the time-of-day curve. */
    ambientOverride?: { color: [number, number, number]; saturation: number },
  ) {
    const q = QUALITY[this.quality]
    const u = this.lighting.u
    const ambient = ambientOverride ?? ambientAt(timeOfDay)
    u.uMaskSize.set([VIEW.w + BORDER * 2, VIEW.h + BORDER * 2]) // view turns with the phone
    u.uCam[0] = camX
    u.uCam[1] = camY
    u.uAmbient.set(ambient.color)
    u.uTime = time % 1200 // keeps shader noise inputs small (float precision on mobile GPUs)
    u.uShadows = Number(q.shadows)
    u.uReflections = Number(q.reflections)
    u.uSaturation = ambient.saturation

    // Keep the lights touching the view, nearest to its center first.
    const cx = camX + VIEW.w / 2
    const cy = camY + VIEW.h / 2
    const visible = lights
      .filter(
        (l) =>
          l.x + l.radius > camX &&
          l.x - l.radius < camX + VIEW.w &&
          l.y + l.radius > camY &&
          l.y - l.radius < camY + VIEW.h,
      )
      .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
      .slice(0, Math.min(q.maxLights, MAX_LIGHTS))

    // Lights matter in the dark; in daylight they'd just overexpose, so fade them with ambient brightness.
    const [ar, ag, ab] = ambient.color
    const dim = 1 - 0.8 * (0.299 * ar + 0.587 * ag + 0.114 * ab)
    this.bloom.bloomScale = 0.2 + 1.2 * dim // glow is a night thing; by day it just haloes sunlit sprites
    const data = u.uLights
    visible.forEach((l, i) => {
      // Two out-of-phase sines per light read as fire; radius wobble shifts the stepped rings.
      const s = l.x * 0.13 + l.y * 0.07
      const flick = l.flicker ? Math.sin(time * 9 + s) * Math.sin(time * 5.3 + s * 2) : 0
      data.set(
        [
          l.x,
          l.y,
          l.radius + flick * 3,
          l.intensity * dim * (1 + flick * 0.12),
          ...l.color,
          l.haze ?? 1,
        ],
        i * 8,
      )
    })
    u.uLightCount = visible.length
    this.visibleLights = visible.length
  }
}
