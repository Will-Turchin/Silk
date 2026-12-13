import { defaults } from '../physics'
export const actions = {
  forward: 'Move forward',
  back: 'Move back',
  left: 'Move left',
  right: 'Move right',
  leftWeb: 'Left web · hold',
  rightWeb: 'Right web · hold',
  jump: 'Jump / pull up',
  dive: 'Dive',
  retract: 'Reel in',
  reset: 'Return to rooftop',
  prevSong: 'Previous / rewind song',
  nextSong: 'Skip song',
}
export type Action = keyof typeof actions
export const bindings: Record<Action, string> = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  leftWeb: 'Mouse0',
  rightWeb: 'Mouse2',
  jump: 'Space',
  dive: 'ShiftLeft',
  retract: 'KeyE',
  reset: 'KeyR',
  prevSong: 'ArrowLeft',
  nextSong: 'ArrowRight',
}
export function pretty(key: string): string {
  return (
    (
      {
        Mouse0: 'Left mouse',
        Mouse1: 'Middle mouse',
        Mouse2: 'Right mouse',
        ShiftLeft: 'Shift',
        ShiftRight: 'Right Shift',
        ControlLeft: 'Ctrl',
        ArrowLeft: 'Left arrow',
        ArrowRight: 'Right arrow',
        ArrowUp: 'Up arrow',
        ArrowDown: 'Down arrow',
        BracketLeft: '[',
        BracketRight: ']',
        Comma: ',',
        Period: '.',
      } as Record<string, string>
    )[key] ?? key.replace(/^(Key|Digit)/, '')
  )
}
export const config = {
  sensitivity: 1,
  invert: false,
  fov: 70,
  roll: 0.66,
  shake: 0.32,
  fovBoost: 0.75,
  blur: 0.28,
  quality: 2,
  adaptive: true,
  sky: 4,
  master: 0.78,
  music: 0.76,
  wind: 0.72,
  web: 0.82,
  city: 0.82,
  muted: false,
  reticle: true,
  assistMisses: true,
  numbers: false,
  hints: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  ...defaults,
}
const key = 'silk.preferences.v1'
export const keys = { ...bindings }
export type Setting = keyof typeof config
export const original = { ...config }
try {
  const stored = JSON.parse(localStorage.getItem(key) || '{}')
  Object.assign(config, stored.config)
  if (!stored.nightEdition) config.sky = original.sky
  Object.assign(keys, stored.keys)
} catch {}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ config, keys, nightEdition: true }))
  } catch {}
}
