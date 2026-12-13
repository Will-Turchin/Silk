import './ui/style.css'
import * as T from 'three'
import { Player, defaults } from './physics'
import { Body } from './body'
import { Streets } from './street'
import { City } from './world/city'
import { spawn } from './world/plan'
import { inLake } from './world/park'
import { Film } from './render/film'
import { Lighting } from './render/light'
import { Opening } from './render/opening'
import { Eyes } from './render/camera'
import { config } from './ui/config'
import { Menu, $ } from './ui/menu'
import { Hud } from './ui/hud'
import { Input } from './input'
import { Sound } from './audio'

async function run() {
  const film = new Film(),
    renderer = film.renderer
  const scene = new T.Scene(),
    eyes = new Eyes(),
    camera = eyes.camera
  scene.add(camera)
  const lighting = new Lighting(scene, camera, config.quality)
  const loading = lighting.load()
  const city = new City(scene, lighting),
    player = new Player(city.map.solids)
  const streets = new Streets(scene, city.map.blocks)
  streets.isDetailed = (b) => city.isDetailed(b as (typeof city.map.blocks)[number])
  const body = new Body(scene, camera, player.world),
    sound = new Sound()
  const opening = new Opening(scene, camera, player)
  const menu = new Menu(start, title, configure),
    hud = new Hud()
  sound.onTrackStart = (track) => hud.showSong(track.title)
  const input = new Input(
    renderer.domElement,
    menu,
    pause,
    rescue,
    () => {
      hud.debug.hidden = !hud.debug.hidden
    },
    () => {
      if (mode === 'play') sound.nextTrack()
    },
    () => {
      if (mode === 'play') sound.prevTrack()
    },
  )
  const still = new T.Vector3()
  const sight = new T.Ray()
  let mode: 'home' | 'paused' | 'play' | 'intro' = 'home'
  let resumeIntro = false
  const cinema = $('#cinema'),
    cast = $('#cast')
  function finishOpening() {
    if (mode !== 'intro') return
    opening.hide()
    cinema.hidden = true
    sound.stopOpening()
    player.warp(spawn)
    input.yaw = -0.08
    input.pitch = -0.26
    hud.start()
    mode = 'play'
    body.visible = true
    hud.overlay.hidden = false
    sound.startMusic()
    eyes.blur = 0
    wipe()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (mode === 'intro' && ['Space', 'Enter'].includes(e.code)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (!e.repeat) finishOpening()
      }
    },
    true,
  )
  window.addEventListener(
    'mousedown',
    (e) => {
      if (mode !== 'intro') return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!document.pointerLockElement) input.lock()
      finishOpening()
    },
    true,
  )
  $('#skip').onclick = finishOpening
  let then = 0,
    time = 0,
    menuTime = 0,
    exposure = 1,
    quality = -1,
    lastCost = 0,
    frame = 0,
    clock = 0
  function resize(scale = film.scale) {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    film.resize(scale, config.quality)
  }
  window.addEventListener('resize', () => resize())
  function configure() {
    if (quality !== config.quality) {
      quality = config.quality
      city.quality = quality
      resize([0.75, 0.9, 1][quality])
      for (const [l, size] of [
        [lighting.sun, [1024, 1536, 2048][quality]],
        [lighting.distant, [1024, 2048, 3072][quality]],
      ] as const) {
        const shadow = l.shadow
        if (shadow.mapSize.x !== size) {
          shadow.mapSize.set(size, size)
          shadow.normalBias = (shadow.camera.right / size) * 1.5
          shadow.map?.dispose()
          shadow.map = null
          shadow.needsUpdate = true
        }
      }
    }
    if (!config.adaptive && film.scale !== [0.75, 0.9, 1][quality]) resize([0.75, 0.9, 1][quality])
    lighting.set(config.sky)
    for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) player.tuning[key] = config[key]
    player.assistMisses = config.assistMisses
    sound.setMusicLevel(config.music)
    Object.assign(sound.mix, {
      wind: config.wind,
      city: config.city,
      master: config.muted ? 0 : config.master,
      web: config.web,
    })
  }
  function wipe() {
    if (!config.reduced)
      $('#wipe').animate([{ opacity: 0.86 }, { opacity: 0 }], { duration: 355, easing: 'ease-out' })
  }
  function start() {
    const newGame = mode === 'home'
    menu.panel.hidden = true
    input.start()
    sound.start()
    if (newGame || resumeIntro) {
      if (newGame) opening.time = 0
      mode = 'intro'
      cinema.hidden = false
      if (config.reduced) finishOpening()
      else {
        sound.opening(opening.time)
        eyes.blur = 0
      }
    } else {
      mode = 'play'
      hud.overlay.hidden = false
      sound.startMusic()
    }
    then = performance.now()
    frame = clock = 0
  }
  function pause() {
    if (mode !== 'play' && mode !== 'intro') return
    resumeIntro = mode === 'intro'
    cinema.hidden = true
    mode = 'paused'
    input.stop()
    sound.pause()
    hud.overlay.hidden = true
    menu.show(true)
  }
  function title() {
    mode = 'home'
    opening.hide()
    sound.stopMusic()
    hud.clearSong()
    body.visible = false
    player.warp(spawn)
    menu.show(false)
    wipe()
  }
  function rescue() {
    if (mode !== 'play') return
    player.rescue()
    input.pitch = -0.29
    wipe()
  }
  function update(dt: number) {
    lastCost = 0
    if (mode === 'home') {
      menuTime += dt
      opening.home(menuTime)
    }
    if (mode === 'intro') {
      if (opening.frame(dt, player)) finishOpening()
      else {
        const t = opening.time
        cast.hidden = t < 7.74 || t >= 8.11
        sound.beat(t, dt)
        eyes.blur = config.blur * T.MathUtils.smoothstep(player.velocity.length(), 31, 105)
      }
    }
    if (mode === 'play') {
      player.world.vehicles = streets.contacts.concat(city.transit.contacts)
      const c = input.read(),
        stamp = performance.now()
      const pos = player.advance(dt, c)
      if (city.harbor.inRiver(player.position) || inLake(player.position)) rescue()
      lastCost = performance.now() - stamp
      eyes.update(dt, time, player, pos, input)
      body.update(
        dt,
        player.velocity,
        player.grounded,
        c.dive,
        player.webs.map((w) =>
          w
            ? {
                points: w.points,
                tension: Math.min(1, w.tension / 65),
                slack: Math.max(0, w.freeLength - player.position.distanceTo(w.pivot)),
              }
            : null,
        ),
        time,
      )
      sight.origin.copy(camera.position)
      camera.getWorldDirection(sight.direction)
      player.sight = sight
      hud.tick(player, c.look, dt, camera)
    }
    const eye = camera.position
    camera.updateMatrixWorld()
    city.update(eye, mode === 'play' ? player.velocity : still)
    streets.update(dt, time, eye, lighting.uniforms.night.value, config.sky === 6)
    if (mode === 'play' || mode === 'intro')
      sound.update(dt, time, camera, player, streets.audioSources, input.controls.retract, config.sky === 6)
    lighting.update(eye, time)
    exposure = T.MathUtils.damp(
      exposure,
      lighting.exposure * (1 + 0.18 * (1 - T.MathUtils.smoothstep(eye.y, 1, 65))),
      2.4,
      dt,
    )
    const t = opening.time
    film.uniforms.velocity.value =
      (mode === 'play' || mode === 'intro') && !config.reduced
        ? T.MathUtils.smoothstep(player.velocity.length(), 38, 91)
        : 0
    film.uniforms.kick.value =
      mode === 'intro'
        ? Math.max(0, 1 - 11 * Math.min(...[1.5, 2.2, 5.98, 7.76, 11.17].map((x) => Math.abs(t - x))))
        : 0
    film.draw(scene, camera, exposure, eyes.blur, time, config.sky === 6)
  }
  const perf = { frames: 0, ms: 0, physics: 0, max: 0 }
  function animate(now: number) {
    requestAnimationFrame(animate)
    if (document.hidden) {
      then = now
      return
    }
    const raw = Math.max(0.001, (now - then) * 0.001)
    if (mode === 'paused' && raw < 0.05) return
    if (mode === 'home' && raw < 1 / 61) return
    then = now
    const dt = mode === 'paused' ? 0 : Math.min(raw, 0.1)
    time += dt
    update(dt)
    perf.frames++
    perf.ms += raw * 1e3
    perf.physics += lastCost
    perf.max = Math.max(perf.max, raw * 1e3)
    hud.measure(renderer, player, raw, lastCost, city.active, film.scale)
    if (mode === 'play' && config.adaptive) {
      frame++
      clock += raw
      if (clock > 2) {
        const fps = frame / clock
        const next = Math.max(
          0.56,
          Math.min([0.75, 0.9, 1][quality], film.scale + (fps < 52 ? -0.075 : fps > 67 ? 0.04 : 0)),
        )
        if (Math.abs(next - film.scale) > 0.01) resize(next)
        frame = clock = 0
      }
    }
  }
  player.warp(spawn)
  body.visible = false
  configure()
  opening.home(0)
  city.update(camera.position, still)
  streets.update(0.016, 0, camera.position, lighting.uniforms.night.value, config.sky === 6)
  lighting.update(camera.position, 0)
  await loading
  // Prime the street-level LODs too, including pedestrian skinning and wheel
  // materials which are normally culled on top of the launch building.
  camera.position.set(0, 5, -110)
  camera.rotation.set(0.04, -0.13, 0, 'YXZ')
  streets.update(0.016, 0, camera.position, 0.3, false)
  lighting.update(camera.position, 0)
  body.prepare()
  await renderer.compileAsync(scene, camera)
  film.draw(scene, camera, exposure, 0, time, false)
  body.visible = false
  update(0.016)
  // Developer-only hook for the reproducible browser camera and traversal suite.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')) {
    Object.assign(window, {
      silk: {
        city,
        opening,
        player,
        body,
        eyes,
        input,
        film,
        sound,
        menu,
        hud,
        config,
        configure,
        perf,
        streets,
        start,
        pause,
        title,
        update,
        get mode() {
          return mode
        },
        get time() {
          return time
        },
      },
    })
  }
  menu.show(false)
  $('#load').style.opacity = '0'
  $('#load').style.pointerEvents = 'none'
  setTimeout(() => $('#load').remove(), 520)
  then = performance.now()
  requestAnimationFrame(animate)
}
run().catch((e) => {
  console.error(e)
  $('#load output').textContent = 'Could not start SILK. ' + String(e)
})
