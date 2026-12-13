import { Vector3 } from 'three'
import type { Controls } from './physics'
import { config, keys, type Action } from './ui/config'
import type { Menu } from './ui/menu'

export class Input {
  active = false
  yaw = -0.45
  pitch = -0.31
  private held = new Set<string>()
  controls: Controls = {
    look: new Vector3(),
    forward: 0,
    right: 0,
    jump: false,
    dive: false,
    retract: false,
    leftWeb: false,
    rightWeb: false,
  }
  constructor(
    readonly canvas: HTMLCanvasElement,
    menu: Menu,
    pause: () => void,
    rescue: () => void,
    debug: () => void,
    nextSong: () => void,
    prevSong: () => void,
  ) {
    const bind = (e: Event, key: string) => {
      if (menu.binding) {
        e.preventDefault()
        e.stopPropagation()
        menu.bind(key)
        return true
      }
      return false
    }
    const press = (code: string) => {
      if (code === keys.reset) rescue()
      else if (code === keys.nextSong) nextSong()
      else if (code === keys.prevSong) prevSong()
      this.held.add(code)
    }
    window.addEventListener('keydown', (e) => {
      if (bind(e, e.code)) return
      if (e.code === 'F3') {
        debug()
        e.preventDefault()
        return
      }
      if (e.code === 'Escape') {
        if (this.active) pause()
        else if (menu.inSettings) menu.back()
      }
      if (!this.active) return
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (!e.repeat) press(e.code)
    })
    window.addEventListener('keyup', (e) => this.held.delete(e.code))
    window.addEventListener(
      'mousedown',
      (e) => {
        const key = 'Mouse' + e.button
        if (bind(e, key)) return
        if (!this.active) return
        e.preventDefault()
        if (!document.pointerLockElement) this.lock()
        press(key)
      },
      true,
    )
    window.addEventListener('mouseup', (e) => this.held.delete('Mouse' + e.button))
    window.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('mousemove', (e) => {
      if (!this.active || Math.abs(e.movementX) + Math.abs(e.movementY) > 700) return
      const s = config.sensitivity * 0.00212
      this.yaw -= e.movementX * s
      this.pitch = Math.min(1.54, Math.max(-1.54, this.pitch - e.movementY * s * (config.invert ? -1 : 1)))
    })
    document.addEventListener('pointerlockchange', () => {
      if (this.active && document.pointerLockElement !== canvas) pause()
    })
    window.addEventListener('blur', () => {
      if (this.active) pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active) pause()
    })
  }
  lock() {
    try {
      this.canvas.requestPointerLock()?.catch(() => {})
    } catch {}
  }
  start() {
    this.active = true
    this.lock()
  }
  stop() {
    this.active = false
    this.held.clear()
    if (document.pointerLockElement) document.exitPointerLock()
  }
  read() {
    const on = (k: Action) => this.held.has(keys[k])
    const c = this.controls
    c.look.set(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    )
    c.right = +on('right') - +on('left')
    c.forward = +on('forward') - +on('back')
    c.jump = on('jump')
    c.dive = on('dive')
    c.leftWeb = on('leftWeb')
    c.rightWeb = on('rightWeb')
    c.retract = on('retract')
    return c
  }
}
