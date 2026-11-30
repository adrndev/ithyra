// Action → key codes. Rebinding later = editing this table (persisted in settings).
export const bindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  dodge: ['Space'],
  pause: ['KeyP', 'Escape'],
  debug: ['F3', 'Backquote'],
  quality: ['F4'],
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
  private onBlur = () => this.held.clear() // avoid stuck keys after alt-tab

  constructor() {
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
    window.addEventListener('blur', this.onBlur)
  }

  isDown(a: Action) {
    return bindings[a].some((c) => this.held.has(c))
  }

  axis(neg: Action, pos: Action) {
    return Number(this.isDown(pos)) - Number(this.isDown(neg))
  }

  /** True once per key press. */
  consume(a: Action) {
    return this.pressed.delete(a)
  }

  clearPressed() {
    this.pressed.clear()
  }

  destroy() {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    window.removeEventListener('blur', this.onBlur)
  }
}
