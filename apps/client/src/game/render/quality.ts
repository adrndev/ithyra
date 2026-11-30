export const QUALITY = {
  low: { shadows: false, reflections: false, bloom: false, maxLights: 8 },
  medium: { shadows: true, reflections: true, bloom: true, maxLights: 8 },
  high: { shadows: true, reflections: true, bloom: true, maxLights: 32 },
} as const

export type Quality = keyof typeof QUALITY
