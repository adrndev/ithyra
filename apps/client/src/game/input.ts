// Action → key codes. Rebinding later = editing this table (persisted in settings).
export const bindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  dodge: ['Space'],
  // Skill slots: the class decides what's in them (data/classes `skills`).
  s0: ['Mouse0', 'KeyJ'],
  s1: ['Mouse2', 'KeyK'],
  s2: ['KeyQ'],
  s3: ['KeyE'],
  pause: ['KeyP'],
  potion: ['Digit1'],
  interact: ['KeyF'],
  tame: ['KeyG'],
  mute: ['KeyM'],
  debug: ['F3', 'Backquote'],
  quality: ['F4'],
  auto: ['KeyZ'],
  timeFast: ['KeyT'],
} satisfies Record<string, string[]>

export type Action = keyof typeof bindings

const actionOf = (code: string) =>
  (Object.keys(bindings) as Action[]).find((a) => (bindings[a] as string[]).includes(code))

export class Input {
  private held = new Set<string>()
  private pressed = new Set<Action>()

  // shortcut: listens on window, so typing in a future chat/text field would move the player; ignore events from inputs then.
  private onDown = (e: KeyboardEvent) => {
    const action = actionOf(e.code)
    if (!action) return
    e.preventDefault() // Space scrolls, F3 opens find
    this.held.add(e.code)
    if (!e.repeat) this.pressed.add(action)
  }
  private onUp = (e: KeyboardEvent) => this.held.delete(e.code)
  private onMouseDown = (e: MouseEvent) => {
    this.held.add(`Mouse${e.button}`)
    const action = actionOf(`Mouse${e.button}`)
    if (action) this.pressed.add(action)
  }
  private onMouseUp = (e: MouseEvent) => this.held.delete(`Mouse${e.button}`)
  private onMouseMove = (e: MouseEvent) => {
    this.mouseX = e.clientX
    this.mouseY = e.clientY
  }
  private onContextMenu = (e: Event) => e.preventDefault()
  /** Last pointer position in client (CSS) pixels. */
  mouseX = 0
  mouseY = 0
  private onBlur = () => {
    // avoid stuck keys after alt-tab
    this.held.clear()
    this.touchHeld.clear()
    this.stick = { x: 0, y: 0 }
  }

  /** Mouse buttons only count when pressed over `surface` (the game view), not over UI. */
  constructor(private surface: HTMLElement) {
    surface.addEventListener('mousedown', this.onMouseDown)
    surface.addEventListener('contextmenu', this.onContextMenu)
    window.addEventListener('mouseup', this.onMouseUp)
    window.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
    window.addEventListener('blur', this.onBlur)
  }

  isDown(a: Action) {
    return this.touchHeld.has(a) || bindings[a].some((c) => this.held.has(c))
  }

  axis(neg: Action, pos: Action) {
    const keys = Number(this.isDown(pos)) - Number(this.isDown(neg))
    // The touch stick drives the move axes (analog), keys win when both are used.
    if (keys || !this.touch) return keys
    return neg === 'left' ? this.stick.x : neg === 'up' ? this.stick.y : 0
  }

  // --- touch controls (ui/TouchControls.vue) ---
  /** True once a touch has been seen: the game auto-aims instead of following the mouse. */
  touch = false
  /** Virtual joystick, each axis -1..1. */
  stick = { x: 0, y: 0 }
  private touchHeld = new Set<Action>()
  /** Touch button down/up: counts as a key press + hold. */
  touchButton(a: Action, down: boolean) {
    this.touch = true
    if (down) {
      this.touchHeld.add(a)
      this.pressed.add(a)
    } else this.touchHeld.delete(a)
  }

  /** True once per key press. */
  consume(a: Action) {
    return this.pressed.delete(a)
  }

  clearPressed() {
    this.pressed.clear()
  }

  destroy() {
    this.surface.removeEventListener('mousedown', this.onMouseDown)
    this.surface.removeEventListener('contextmenu', this.onContextMenu)
    window.removeEventListener('mouseup', this.onMouseUp)
    window.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    window.removeEventListener('blur', this.onBlur)
  }
}
