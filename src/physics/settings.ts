import type { Vector3 } from 'three'
import type { Side } from './target.ts'

export const STEP = 1 / 120

export const defaults = {
  gravity: 19,
  drag: 0.00135,
  steering: 1,
  assist: 1,
  elasticity: 1,
  damping: 1,
  retraction: 17,
  acceleration: 13,
}
export type Tuning = typeof defaults
export type Controls = {
  look: Vector3
  forward: number
  right: number
  jump: boolean
  dive: boolean
  retract: boolean
  leftWeb: boolean
  rightWeb: boolean
}
export type PlayerEvent = {
  kind: 'attach' | 'release' | 'land' | 'hit' | 'jump' | 'taut'
  point: Vector3
  side: Side
  speed: number
  material: string
}
