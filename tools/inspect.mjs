import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = process.env.SILK_URL
  ? null
  : await createServer({ server: { host: '127.0.0.1', port: 5211, hmr: false, watch: null }, logLevel: 'error' })
await server?.listen()
const url = process.env.SILK_URL || server.resolvedUrls.local[0].replace(/\/$/, '')
const folder = process.env.OUTPUT || 'artifacts'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
const [width, height] = (process.env.SIZE || '1440x810').split('x').map(Number)
const quick = process.argv.includes('quick')
const perf = process.argv.includes('perf')
const regions = process.argv.includes('regions')
const aim = process.argv.includes('aim')
const page = await browser.newPage({ viewport: { width, height } })
const errors = [],
  trace = []
let profile
page
  .on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1100))
    if (m.type() === 'error') errors.push(m.text())
  })
  .on('pageerror', (e) => {
    if (!errors.includes(String(e))) {
      console.error(e)
      errors.push(String(e))
    }
  })
const wait = (n) => page.waitForTimeout(n)
async function shot(name, delay = 175) {
  await wait(delay)
  await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 94 })
}
async function record() {
  const state = await page.evaluate(() => {
    const { perf, player: p, mode, film, city, streets } = window.silk
    const round = (n) => +n.toFixed(2)
    return {
      mode,
      lock: !!document.pointerLockElement,
      pos: p.position.toArray().map(round),
      speed: round(p.velocity.length()),
      webs: p.webs.map((w) => (!w ? null : round(w.tension))),
      stats: [perf.frames, round((1000 * perf.frames) / perf.ms), round(perf.physics / perf.frames), round(perf.max)],
      render: film.renderer.info.render,
      scale: film.scale,
      cells: city.active,
      cars: streets.audioSources.length,
    }
  })
  trace.push(state)
  console.log(JSON.stringify(state))
  return state
}
async function pose(x, y, z, pitch, yaw, vx = 0, vy = 0, vz = 0, sky = 4) {
  await page.evaluate(
    (args) => {
      const [x, y, z, pitch, yaw, vx, vy, vz, sky] = args
      const { player: p, input, config, configure } = window.silk
      config.hints = false
      if (config.sky !== sky) {
        config.sky = sky
        configure()
      }
      p.warp(p.position.clone().set(x, y, z), p.velocity.clone().set(vx, vy, vz))
      input.pitch = pitch
      input.yaw = yaw
    },
    [x, y, z, pitch, yaw, vx, vy, vz, sky],
  )
}
try {
  const t = Date.now()
  await page.goto(url + '/?inspect')
  await page.waitForFunction(() => !!window.silk, null, { timeout: 18000 })
  console.log('ready ms', Date.now() - t)
  console.log(
    await page.evaluate(() => {
      const gl = window.silk.film.renderer.getContext()
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  await shot('menu', 680)
  if (!perf && !regions) {
    await page.click('#guide')
    await shot('controls')
    await page.click('.back')
    await page.click('#options')
    await page.getByRole('tab', { name: 'Graphics' }).click()
    await shot('settings')
    await page.keyboard.press('Escape')
  }
  await page.click('#start')
  await page.keyboard.press('Space')
  await shot('launch', 710)
  let state = await record()
  assert.equal(state.mode, 'play')
  await page.evaluate(() => Object.assign(window.silk.perf, { frames: 0, ms: 0, max: 0, physics: 0 }))
  if (aim) {
    // Save the camera actually visible at mousedown. A newer one can move
    // several metres before we read the anchor back from the simulation.
    await page.evaluate(() => {
      window.addEventListener(
        'mousedown',
        () => {
          window.atClick = window.silk.eyes.camera.clone()
          window.direct = !!document.querySelector('#reticle.direct')
        },
        true,
      )
    })
    profile = []
    for (let i = 0; i < 6; i++) {
      await pose(0, 96, -46, [-0.63, 0, 0.61][i % 3], i < 3 ? -1.12 : 1.21, 0, -19, -35)
      await page.waitForFunction(() => document.querySelector('#reticle.direct'))
      await wait(58)
      const button = i % 2 ? 'right' : 'left'
      await page.mouse.down({ button })
      await page.waitForFunction((side) => !!window.silk.player.webs[side], i % 2, { timeout: 1500 })
      const result = await page.evaluate((side) => {
        const anchor = window.silk.player.webs[side].anchor
        const pos = anchor.clone().project(window.atClick)
        return {
          direct: window.direct,
          errorInPixels: Math.hypot(innerWidth * pos.x, innerHeight * pos.y) / 2,
          anchor: anchor.toArray(),
        }
      }, i % 2)
      assert.ok(result.direct && result.errorInPixels < 0.01, JSON.stringify(result))
      profile.push(result)
      await page.mouse.up({ button })
      await wait(36)
    }
    await page.keyboard.press('Escape')
    await page.click('#options')
    await page.getByRole('tab', { name: 'Physics' }).click()
    await page.getByRole('checkbox', { name: 'Auto-target when aim misses' }).uncheck()
    await page.click('.back')
    await page.click('#start')
    await pose(0, 200, -52, 1.47, 0)
    await wait(100)
    await page.mouse.down({ button: 'left' })
    await wait(96)
    assert.equal(await page.evaluate(() => !window.silk.player.webs[0] && !window.silk.player.assistMisses), true)
    await page.mouse.up({ button: 'left' })
    console.log('Six moving crosshair checks and unassisted sky miss passed.', profile)
  } else if (regions) {
    profile = {}
    await page.evaluate(() => {
      window.silk.config.adaptive = false
      window.silk.configure()
    })
    for (const [region, view] of Object.entries({
      avenue: [1, 1.71, 7, 0.09, -0.23],
      night: [0, 1.71, 390, 0.15, -0.11, 0, 0, 0, 4],
      rain: [2, 1.71, -118, 0.05, 0.04, 0, 0, 0, 6],
      'park-edge': [42, 19.7, -1742, -0.12, 0.18],
      bridge: [715, 28.7, 3448, 0.12, -1.57],
      financial: [-344, 1.71, 3548, 0.44, 2.72],
      'launch-again': [-11.65, 149.7, -23.7, -0.26, -0.08],
    })) {
      await pose(...view)
      await shot(region, 750)
      profile[region] = await page.evaluate(async () => {
        const g = window.silk
        const series = []
        const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
        let start = await next(),
          prev = start
        while (prev - start < 4000) {
          const now = await next()
          series.push(now - prev)
          prev = now
        }
        const { info } = g.film.renderer
        series.sort((a, b) => a - b)
        const at = (p) => +series[Math.floor((series.length - 1) * p)].toFixed(2)
        return {
          fps: +((series.length * 1000) / (prev - start)).toFixed(2),
          p95: at(0.95),
          max: at(1),
          calls: info.render.calls,
          triangles: info.render.triangles,
          cells: g.city.active,
          scale: g.film.scale,
          memory: { ...info.memory },
          position: g.player.position.toArray(),
        }
      })
      console.log(region, profile[region])
    }
    await pose(21, 1.7, -1856, 0, 0)
    await wait(320)
    assert.ok((await record()).pos[1] > 8, 'lake rescue')
  } else if (perf) {
    await page.evaluate(() => {
      const game = window.silk
      game.config.adaptive = false
      game.configure()
      const begin = game.time
      game.samples = []
      let prev = 0
      game.input.held.add('KeyW')
      function automated(now) {
        const t = game.time - begin
        if (prev) game.samples.push([now - prev, t, game.player.position.y])
        prev = now
        game.input.yaw = t < 1 ? -0.08 : 0
        game.input.pitch = -0.26
        const toggle = (k, down) => (down ? game.input.held.add(k) : game.input.held.delete(k))
        toggle('Space', t > 0.08 && t < 0.375)
        toggle('ShiftLeft', t > 0.92 && t < 3.166)
        const phase = (t - 3.166) % 4
        toggle('Mouse0', phase >= 0 && phase < 1.5)
        toggle('Mouse2', phase >= 2 && phase < 3.5)
        if (t < 15) requestAnimationFrame(automated)
      }
      requestAnimationFrame(automated)
    })
    for (let i = 0; i < 7; i++) {
      await wait(2000)
      await record()
    }
    profile = await page.evaluate(() => {
      const samples = window.silk.samples.sort((a, b) => a[0] - b[0])
      const quantile = (p) => +samples[Math.floor(samples.length * p)][0].toFixed(2)
      return {
        frames: samples.length,
        fps: +((samples.length * 1000) / samples.reduce((sum, row) => sum + row[0], 0)).toFixed(2),
        median: quantile(0.5),
        p95: quantile(0.95),
        p99: quantile(0.99),
        over17: samples.filter((a) => a[0] > 17).length,
        slowest: samples.slice(-3).map((row) => row.map((n) => +n.toFixed(2))),
      }
    })
    console.log('ms, seconds, altitude m', profile)
  } else {
    await page.keyboard.down('w')
    await wait(130)
    await page.keyboard.down('Space')
    await wait(240)
    await page.keyboard.up('Space')
    await wait(610)
    await page.evaluate(() => (window.silk.input.yaw = 0))
    await page.keyboard.down('Shift')
    await shot('dive', 1110)
    await record()
    await wait(630)
    await page.keyboard.up('Shift')
    await page.mouse.down()
    await shot('swing', 720)
    await record()
    await wait(400)
    await page.mouse.up()
    await shot('release')
    await wait(435)
    await page.mouse.down({ button: 'right' })
    await shot('right', 490)
    await record()
    await page.mouse.up({ button: 'right' })
    await page.keyboard.up('w')
    await page.keyboard.press('r')
    await shot('rescue', 430)
    await page.keyboard.press('Escape')
    await wait(165)
    assert.equal((await record()).mode, 'paused')
    await page.click('#start')
    await wait(130)
    assert.equal((await record()).mode, 'play')
    if (!quick) {
      await page.keyboard.press('F3')
      await page.waitForFunction(
        () =>
          !document.querySelector('#stats').hidden &&
          document.querySelector('#stats').textContent.includes('Velocity'),
        null,
        { timeout: 3000 },
      )
      await shot('stats')
      await page.keyboard.press('F3')
      assert.equal(await page.locator('#stats').isVisible(), false)
      for (const [name, view] of Object.entries({
        street: [1, 1.71, 7, 0.09, -0.23],
        side: [53, 2, -2, 0.04, -1.63],
        alley: [46, 1.71, 630, 0.17, 1.53],
        near: [-15.3, 18, -29, -0.55, 0.3],
        sky: [-296, 478, 420, -0.49, -0.35],
        down: [-11.65, 149.7, -23.7, -1.48, -1.51],
        park: [0, 78, -1804, -0.4, 0.32],
        freefall: [0, 231, -134, -1.19, 0.12, 0, -110, -22],
        square: [0, 16, 395, 0.16, -0.11, 0, 0, 0, 2],
        dusk: [0, 85, 22, -0.24, -0.12, 0, 0, 0, 3],
        night: [0, 4, 390, 0.15, -0.11, 0, 0, 0, 4],
        noon: [0, 139, 1, -0.15, -0.5, 0, 0, 0, 1],
        gray: [2, 81, -118, -0.25, 0.04, 0, 0, 0, 5],
        rain: [2, 2, -118, 0.05, 0.04, 0, 0, 0, 6],
        bridge: [1398, 91, -959, -0.17, -1.37],
      })) {
        await pose(...view)
        await shot(name, view[6] !== undefined && view[7] < -40 ? 175 : 330)
      }
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await writeFile(folder + '/report.json', JSON.stringify({ width, height, trace, errors, profile }, null, 2))
  await browser.close()
  await server?.close()
}
