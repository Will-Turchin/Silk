// Stand-alone browser audio regression. Captures the post-limiter stereo bus
// through an AudioWorklet, with no microphone or desktop recording required.
import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const folder = process.env.OUTPUT || 'artifacts'
await mkdir(folder, { recursive: true })
const server = await createServer({
  cacheDir: '.cache/audio-vite',
  server: { port: 5288, host: '127.0.0.1', hmr: false },
  optimizeDeps: { include: ['three'] },
})
let browser
try {
  await server.listen()
  const base = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route(base + 'mix', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Mix test</title><link rel="icon" href="data:,"><button>Capture</button>',
    }),
  )
  await page.goto(base + 'mix')
  await page.evaluate(async () => {
    const { Sound } = await import('/src/audio/index.ts')
    const { Player } = await import('/src/physics/index.ts')
    const { plan, spawn } = await import('/src/world/plan.ts')
    const { Vector3, PerspectiveCamera } = await import('/node_modules/three/build/three.module.js')
    const player = new Player(plan().solids)
    const cam = new PerspectiveCamera(70, 16 / 9, 0.05, 2100)
    const audio = new Sound()
    const car = (x, y, z, kind) => ({
      kind,
      position: new Vector3(x, y, z),
      velocity: new Vector3(0, 0, 12),
      braking: false,
      horn: false,
    })
    const cars = [
      car(5, 0, -10, 'car'),
      car(-5, 0, 82, 'taxi'),
      car(2, 0, -20, 'bus'),
      car(-2, 0, -10, 'car'),
      car(4, 0, 20, 'taxi'),
    ]
    const run = document.querySelector('button')
    run.disabled = true
    const check = () => {
      if (audio.bank) run.disabled = false
      else setTimeout(check, 40)
    }
    check()
    run.onclick = async () => {
      const start = performance.now()
      audio.start()
      const m = audio.stage.mixer
      window.report = { startupMs: performance.now() - start, sampleRate: m.ctx.sampleRate, events: [] }
      window.pcm = []
      const processor = new Blob(
        [
          `class Capture extends AudioWorkletProcessor {
        process(inputs) { this.port.postMessage(inputs[0]); return true }
      } registerProcessor('capture',Capture)`,
        ],
        { type: 'text/javascript' },
      )
      await m.ctx.audioWorklet.addModule(URL.createObjectURL(processor))
      const capture = new AudioWorkletNode(m.ctx, 'capture')
      capture.port.onmessage = (e) => {
        if (e.data.length >= 2) window.pcm.push(e.data)
      }
      m.limiter.connect(capture)
      capture.connect(m.ctx.destination)
      const launch = m.ctx.currentTime
      let prev = launch,
        idx = 0
      const input = {
        look: new Vector3(0.1, 0.37, -0.95).normalize(),
        leftWeb: false,
        rightWeb: false,
        jump: false,
        retract: false,
        dive: false,
        forward: 0,
        right: 0,
      }
      const frame = () => {
        const now = m.ctx.currentTime
        const t = now - launch,
          dt = now - prev
        prev = now
        if (t < 2) player.warp(spawn)
        else if (idx === 0) {
          player.warp(new Vector3(0, 185, -25), new Vector3(0, -1, -19))
          idx++
        }
        input.leftWeb = (t > 4 && t <= 5.28) || (t > 7 && t <= 8.2)
        input.rightWeb = t > 5.64 && t <= 7.2
        input.retract = t > 6.3 && t < 6.9
        input.dive = t > 2 && t < 4
        input.forward = t > 2 && t < 8.5 ? 1 : 0
        if (t > 8.8 && idx === 1) {
          player.warp(new Vector3(0, 1.7, 0))
          idx++
        }
        cam.position.copy(player.advance(dt, input))
        for (const { kind, material } of player.events) report.events.push({ at: +t.toFixed(2), kind, material })
        if (t >= 8.8) {
          for (let i = 0; i < cars.length; i++) cars[i].position.z = (t - 10) * 12 + (i - 2) * 11
          cars[1].horn = t > 10.2 && t < 10.4
          cars[2].braking = t > 10.1
        }
        audio.update(dt, t, cam, player, cars, input.retract, t > 11)
        if (t < 13) requestAnimationFrame(frame)
        else {
          audio.pause()
          setTimeout(() => {
            report.paused = m.ctx.state === 'suspended'
            audio.start()
            setTimeout(() => {
              report.resumed = m.ctx.state === 'running'
              audio.pause()
              window.done = true
            }, 120)
          }, 350)
        }
      }
      requestAnimationFrame(frame)
    }
  })
  await page.locator('button').click({ timeout: 8000 })
  await page.waitForFunction(() => window.done, null, { timeout: 23000 })
  const { report, data } = await page.evaluate(() => {
    const a = new Int16Array(pcm.length * 128 * 2)
    let k = 0,
      sum = 0,
      peak = 0,
      clips = 0,
      side = 0
    const db = (x) => +(20 * Math.log10(Math.max(1e-9, x))).toFixed(1)
    const { sampleRate } = report
    report.levels = []
    for (const [l, r] of pcm) {
      for (let i = 0; i < 128; i++) {
        side += (l[i] - r[i]) ** 2
        for (const x of [l[i], r[i]]) {
          if (k % sampleRate === 0 && k > 0) {
            report.levels.push({ at: k / (sampleRate * 2), peak: db(peak), rms: db(Math.sqrt(sum / sampleRate)) })
            sum = 0
            peak = 0
          }
          sum += x * x
          if (Math.abs(x) > peak) peak = Math.abs(x)
          if (Math.abs(x) > 1 || !Number.isFinite(x)) clips++
          a[k++] = Math.round(Math.max(-1, Math.min(1, x)) * 32767)
        }
      }
    }
    report.clippedOrInvalid = clips
    report.stereoDifference = db(Math.sqrt((2 * side) / k))
    const b = new Uint8Array(a.buffer)
    let binary = ''
    for (let i = 0; i < b.length; i += 16384) binary += String.fromCharCode(...b.subarray(i, i + 16384))
    return { report, data: btoa(binary) }
  })
  const body = Buffer.from(data, 'base64')
  const h = Buffer.alloc(44)
  h.write('RIFF')
  h.writeUInt32LE(body.length + 36, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(2, 22)
  h.writeUInt32LE(report.sampleRate, 24)
  h.writeUInt32LE(report.sampleRate * 4, 28)
  h.writeUInt16LE(4, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(body.length, 40)
  await writeFile(folder + '/audio.wav', Buffer.concat([h, body]))
  await writeFile(folder + '/audio.json', JSON.stringify(report, null, 2))
  console.log(report)
  assert.deepEqual(errors, [])
  assert.ok(report.paused && report.resumed)
  assert.ok(report.levels.length >= 25)
  assert.ok(report.stereoDifference > -60)
  assert.equal(report.clippedOrInvalid, 0)
  assert.ok(report.levels[7].rms > report.levels[2].rms + 3, 'Freefall should rise above the rooftop bed')
  for (const event of ['attach', 'taut', 'release'])
    assert.ok(
      report.events.some((e) => e.kind === event),
      event,
    )
} finally {
  await browser?.close()
  await server.close()
}
