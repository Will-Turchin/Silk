import type { Player } from '../physics'
import { type WebGLRenderer, type PerspectiveCamera, Vector3 } from 'three'
import { config, keys, pretty } from './config'
import { $ } from './menu'

export class Hud {
  overlay = $('#hud')
  debug = $('#stats')
  private reticle = $('#reticle')
  private labels = $('#readouts')
  private hint = $('#hint')
  private marks = $('#targets')
  private toast = $('#toast')
  private toastTitle = $('#toast-title')
  private toastTimer = 0
  private toastHideTimer = 0
  private projected = new Vector3()
  private text = ''
  private justJumped = false
  private catchTime = -1
  private elapsed = 0
  private frames = 0
  private total = 0
  private physics = 0
  fps = 0
  start() {
    this.elapsed = 0
    this.catchTime = -1
    this.justJumped = false
  }
  showSong(title: string) {
    clearTimeout(this.toastTimer)
    clearTimeout(this.toastHideTimer)
    this.toastTitle.textContent = title
    this.toast.classList.remove('show')
    this.toast.hidden = false
    void this.toast.offsetWidth
    this.toast.classList.add('show')
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('show')
      this.toastHideTimer = window.setTimeout(() => {
        this.toast.hidden = true
      }, 380)
    }, 4000)
  }
  clearSong() {
    clearTimeout(this.toastTimer)
    clearTimeout(this.toastHideTimer)
    this.toast.classList.remove('show')
    this.toast.hidden = true
  }
  tick(p: Player, look: Vector3, dt: number, camera: PerspectiveCamera) {
    this.elapsed += dt
    this.marks.hidden = this.reticle.hidden = !config.reticle
    if (config.reticle) {
      const direct = p.direct(look)
      this.reticle.classList.toggle('direct', !!direct)
      for (let i = 0; i < 2; i++) {
        const target = p.preview(look, i ? 1 : -1, direct)
        this.reticle.children[i].className = p.webs[i] ? 'taut' : target ? 'valid' : ''
        const tick = this.marks.children[i] as HTMLElement
        tick.hidden = true
        if (!target || direct || p.webs[i]) continue
        const q = this.projected.copy(target).project(camera)
        if (q.z > 1 || q.z < 0 || Math.abs(q.x) > 0.985 || Math.abs(q.y) > 0.974) continue
        tick.style.transform = 'translate(' + q.x * 50 + 'vw,' + -q.y * 50 + 'vh) rotate(45deg)'
        tick.hidden = false
      }
    }
    this.labels.hidden = !config.numbers
    if (config.numbers)
      this.labels.textContent = Math.round(p.velocity.length() * 3.6) + ' KM/H     ' + Math.round(p.position.y) + ' M'
    if (!p.grounded && this.elapsed > 0.13) this.justJumped = true
    if (this.catchTime < 0 && (p.webs[0] || p.webs[1])) this.catchTime = this.elapsed
    const key = (s: string) => '<kbd>' + pretty(s) + '</kbd>'
    let message = ''
    if (config.hints) {
      if (this.catchTime >= 0) {
        if (this.elapsed - this.catchTime < 3.6) message = 'Release to coast   ·   ' + key(keys.retract) + ' Reel in'
      } else if (!this.justJumped && this.elapsed < 7)
        message = key(keys.forward) + ' Run   ' + key(keys.jump) + ' Jump'
      else if (this.justJumped && this.elapsed < 15)
        message = 'Hold ' + key(keys.leftWeb) + ' or ' + key(keys.rightWeb) + ' to swing'
    }
    if (this.text !== message) {
      this.text = message
      if (message) this.hint.innerHTML = message
      this.hint.style.opacity = message ? '1' : '0'
    }
  }
  measure(r: WebGLRenderer, p: Player, dt: number, physics: number, chunks: number, scale: number) {
    this.frames++
    this.total += dt
    this.physics += physics
    if (this.total < 0.5) return
    this.fps = this.frames / this.total
    if (!this.debug.hidden) {
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
      const str = (v: Vector3) =>
        v
          .toArray()
          .map((n) => n.toFixed(1))
          .join('  ')
      const info = r.info
      this.debug.textContent = [
        this.fps.toFixed(1) + ' fps    ' + (1000 / this.fps).toFixed(2) + ' ms    ' + Math.round(scale * 100) + '%',
        info.render.calls + ' draws    ' + info.render.triangles.toLocaleString() + ' triangles',
        info.memory.geometries + ' meshes    ' + info.memory.textures + ' textures    ' + chunks + ' cells',
        memory ? Math.round(memory.usedJSHeapSize / 1048576) + ' MB JS heap' : 'Heap unavailable',
        'Physics   ' + (this.physics / this.frames).toFixed(3) + ' ms',
        'Position  ' + str(p.position),
        'Velocity  ' + str(p.velocity) + ' m/s',
        ...p.webs.map(
          (w, i) =>
            (i ? 'R' : 'L') +
            '  ' +
            (w ? w.tension.toFixed(1) + ' m/s²   ' + w.material + '   ' + str(w.anchor) : 'released'),
        ),
      ].join('\n')
    }
    this.frames = this.total = this.physics = 0
  }
}
