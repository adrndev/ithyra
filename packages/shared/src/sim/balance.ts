// Tunable numbers live here, not in systems. Units: pixels and seconds.
export const PLAYER = {
  speed: 90,
  rollSpeed: 230,
  rollDuration: 0.22,
  rollCooldown: 0.55,
  hitbox: { w: 10, h: 6 },
} as const

export const SIM_HZ = 60
export const SIM_DT = 1 / SIM_HZ
