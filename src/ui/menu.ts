import { skies } from '../render/light'
import { config, original, actions, bindings, keys, pretty, save, type Action, type Setting } from './config'
export function $<E extends HTMLElement = HTMLElement>(selector: string) {
  return document.querySelector<E>(selector)!
}
const icons = {
  settings:
    'M3 6h5m4 0h9M3 18h10m4 0h4M3 12h1m4 0h13 M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M8 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  controls:
    'M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8',
  arrow: 'M2 12h19M13 4l8 8-8 8',
  back: 'M21 12H3l7-7M3 12l7 7',
  audio: 'M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18 5a9 9 0 0 1 0 14',
  silent: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  full: 'M3 9V4h5M16 4h5v5m0 6v5h-5M8 20H3v-5',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  headphones: 'M3 16v-4a9 9 0 0 1 18 0v4M7 13H5q-2 0-2 2v3q0 2 2 2h2zM17 13h2q2 0 2 2v3q0 2-2 2h-2z',
  home: 'M3 11l9-8 9 8v9h-6v-7H9v7H3z',
}
function icon(name: keyof typeof icons) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[name] + '"/></svg>'
}
type Row = [Setting, string, number?, number?, number?, (readonly string[])?]
const tabs: Record<string, Row[]> = {
  Camera: [
    ['sensitivity', 'Mouse sensitivity', 0.1, 3, 0.05],
    ['invert', 'Invert vertical look'],
    ['fov', 'Field of view', 54, 89, 1],
    ['fovBoost', 'Speed field of view', 0, 1, 0.05],
    ['roll', 'Banking', 0, 1, 0.05],
    ['shake', 'Camera shake', 0, 1, 0.05],
  ],
  Controls: [],
  Graphics: [
    ['quality', 'Graphics preset', 0, 2, 1, ['Performance', 'Balanced', 'High']],
    ['sky', 'Atmosphere', 0, 6, 1, skies],
    ['adaptive', 'Adaptive resolution'],
    ['blur', 'Motion blur', 0, 1, 0.05],
  ],
  Audio: [
    ['muted', 'Mute all'],
    ['master', 'Master volume', 0, 1, 0.01],
    ['music', 'Opening music', 0, 1, 0.01],
    ['wind', 'Wind', 0, 1, 0.01],
    ['web', 'Webs and movement', 0, 1, 0.01],
    ['city', 'City ambience', 0, 1, 0.01],
  ],
  Accessibility: [
    ['reduced', 'Reduce motion and skip opening'],
    ['reticle', 'Web targeting indicator'],
    ['numbers', 'Speed and altitude'],
    ['hints', 'Control hints'],
  ],
  Physics: [
    ['assistMisses', 'Auto-target when aim misses'],
    ['gravity', 'Gravity', 8, 32, 0.5],
    ['drag', 'Drag', 0, 0.004, 0.00005],
    ['steering', 'Steering', 0, 2, 0.05],
    ['assist', 'Swing assistance', 0, 1.5, 0.05],
    ['elasticity', 'Elasticity', 0.1, 2, 0.05],
    ['damping', 'Damping', 0.1, 2, 0.05],
    ['retraction', 'Retraction speed', 2, 35, 0.5],
    ['acceleration', 'Acceleration', 0, 25, 0.5],
  ],
}
export class Menu {
  panel = $('#menu')
  binding: Action | null = null
  tab = 'Camera'
  constructor(
    start: () => void,
    exit: () => void,
    private change: () => void,
  ) {
    for (const [id, name] of [
      ['#options', 'settings'],
      ['#guide', 'controls'],
      ['.back', 'back'],
      ['#location', 'pin'],
      ['#headphones', 'headphones'],
      ['#exit', 'home'],
    ] as const)
      $(id).insertAdjacentHTML('afterbegin', icon(name))
    $('#start').insertAdjacentHTML('beforeend', icon('arrow'))
    $('#quick').innerHTML =
      '<button id="mute"></button><button aria-label="Toggle fullscreen" title="Fullscreen" id="full">' +
      icon('full') +
      '</button>'
    $('#start').onclick = start
    $('#exit').onclick = exit
    $('#guide').onclick = () => this.settings('Controls')
    $('#options').onclick = () => this.settings('Camera')
    $('.back').onclick = () => this.back()
    $('#mute').onclick = () => {
      config.muted = !config.muted
      this.apply()
      if (this.tab === 'Audio') this.fields()
    }
    $('#full').onclick = () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void document.documentElement.requestFullscreen().catch(() => {})
    }
    for (const name of Object.keys(tabs)) {
      const button = document.createElement('button')
      button.textContent = name
      button.role = 'tab'
      button.onclick = () => this.settings(name)
      $('#tabs').append(button)
    }
    this.status()
  }
  private status() {
    $('#location span').textContent = skies[config.sky]
    $('#mute').innerHTML = icon(config.muted ? 'silent' : 'audio')
    $('#mute').title = config.muted ? 'Unmute' : 'Mute'
    $('#mute').setAttribute('aria-label', $('#mute').title)
  }
  private apply() {
    save()
    this.change()
    this.status()
  }
  show(paused: boolean) {
    this.back()
    this.panel.hidden = false
    $('#exit').hidden = !paused
    $('#start span').textContent = paused ? 'Resume' : 'Start'
    $('h1 img').setAttribute('alt', paused ? 'SILK paused' : 'SILK')
    $('#location').hidden = paused
  }
  back() {
    this.binding = null
    $('#settings').hidden = true
    $('#home').hidden = false
  }
  get inSettings() {
    return !$('#settings').hidden
  }
  settings(tab: string) {
    $('#settings').hidden = false
    $('#home').hidden = true
    this.tab = tab
    document
      .querySelectorAll('#tabs button')
      .forEach((b) => b.setAttribute('aria-selected', String(b.textContent === tab)))
    this.fields()
  }
  bind(code: string) {
    const key = this.binding
    if (!key) return
    if (!['Escape', 'F3', 'Tab'].includes(code)) {
      const old = (Object.keys(keys) as Action[]).find((k) => keys[k] === code)
      if (old) keys[old] = keys[key]
      keys[key] = code
      this.apply()
    }
    this.fields()
  }
  private fields() {
    this.binding = null
    const list = $('#fields')
    list.replaceChildren()
    const note = (str: string) => {
      const p = document.createElement('p')
      p.textContent = str
      list.append(p)
    }
    const item = (s: string) => {
      const label = document.createElement('label')
      label.textContent = s
      list.append(label)
      return label
    }
    if (this.tab === 'Controls') {
      note(
        'Aim with the mouse. A cyan dot means a direct hit. White ticks show assisted targets when you aim into open space. Release to coast. Select a binding to change it.',
      )
      for (const k of Object.keys(keys) as Action[]) {
        const b = document.createElement('button')
        b.textContent = pretty(keys[k])
        b.onclick = () => {
          this.binding = k
          b.textContent = 'Press a key…'
          b.classList.add('listening')
        }
        item(actions[k]).append(b)
      }
      note('Esc pauses the game. F3 shows performance and web data.')
    }
    if (this.tab === 'Physics')
      note(
        'Direct hits take priority within 205 m. Turn off auto-targeting to attach only at the center dot. Swing assistance also controls steering and line take-up.',
      )
    const rows = tabs[this.tab]
    for (const [key, title, min, max, step, options] of rows) {
      const row = item(title)
      const input = document.createElement(options ? 'select' : 'input')
      row.append(input)
      const value = config[key]
      const out = document.createElement('output')
      const display = () => {
        out.textContent = max === 1 ? Math.round(+config[key] * 100) + '%' : String(config[key])
      }
      if (input instanceof HTMLInputElement) {
        if (typeof value === 'boolean') {
          input.type = 'checkbox'
          input.checked = value
        } else {
          input.type = 'range'
          Object.assign(input, { min, max, step, value })
          row.append(out)
          display()
        }
      } else {
        options?.forEach((o, i) => input.add(new Option(o, String(i))))
        input.value = String(value)
      }
      input.oninput = () => {
        Object.assign(config, {
          [key]: input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : +input.value,
        })
        display()
        this.apply()
      }
    }
    const reset = document.createElement('button')
    reset.textContent = 'Restore defaults'
    reset.className = 'reset'
    reset.onclick = () => {
      if (this.tab === 'Controls') Object.assign(keys, bindings)
      for (const [key] of rows) Object.assign(config, { [key]: original[key] })
      this.apply()
      this.fields()
    }
    list.append(reset)
    list.scrollTop = 0
  }
}
