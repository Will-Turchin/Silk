import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = await createServer({ server: { port: 5290, host: '127.0.0.1', watch: null, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] })
try {
  const dest = 'artifacts/video'
  await mkdir(dest, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const packets = [],
    errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.exposeFunction('segment', (data) => {
    packets.push(Buffer.from(data, 'base64'))
  })
  await page.goto(server.resolvedUrls.local[0] + '?inspect')
  await page.waitForFunction(() => !!window.silk)
  await page.waitForTimeout(650)
  // Start the recorder on the same click that starts the intro's AudioContext.
  await page.evaluate(() => {
    window.recording = new Promise((done, fail) => {
      document.querySelector('#start').addEventListener('click', () => capture().then(done, fail), { once: true })
    })
    async function capture() {
      const game = window.silk
      const { input, config, player, sound } = game
      config.adaptive = false
      const mixer = sound.stage.mixer
      const audio = mixer.ctx.createMediaStreamDestination()
      mixer.limiter.connect(audio)
      const stream = document.querySelector('canvas').captureStream(60)
      stream.addTrack(audio.stream.getAudioTracks()[0])
      const r = new MediaRecorder(stream, {
        mimeType: 'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
        videoBitsPerSecond: 16500000,
        audioBitsPerSecond: 192000,
      })
      let chain = Promise.resolve()
      const stats = { events: [], peak: 0, low: 300, frames: 0, maxMs: 0, music: 0 }
      let prev = performance.now()
      r.ondataavailable = (e) => {
        if (!e.data.size) return
        chain = chain.then(async () => {
          const arr = new Uint8Array(await e.data.arrayBuffer())
          const size = 3 * 1024 * 1024
          for (let start = 0; start < arr.length; start += size) {
            let data = ''
            for (let i = start; i < Math.min(start + size, arr.length); i += 8192)
              data += String.fromCharCode(...arr.subarray(i, i + 8192))
            await window.segment(btoa(data))
          }
        })
      }
      return new Promise((resolve, reject) => {
        r.onstop = () => chain.then(() => resolve(stats))
        r.onerror = (e) => reject(e.error)
        // Keep data in Chrome until stop so serializing chunks cannot stall the GPU.
        r.start()
        let start
        const ease = (x, a, b) => {
          const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
          return t * t * (3 - 2 * t)
        }
        const set = (k, on) => (on ? input.held.add(k) : input.held.delete(k))
        function frame() {
          const now = performance.now()
          stats.frames++
          stats.maxMs = Math.max(stats.maxMs, now - prev)
          prev = now
          if (game.mode === 'intro') {
            stats.music = Math.max(stats.music, sound.music?.currentTime ?? 0)
            requestAnimationFrame(frame)
            return
          }
          start ??= game.time + 2.65
          const t = game.time - start
          const phase = (t - 3.1667) % 4
          input.yaw = t < 1 ? -0.08 : 0
          input.pitch =
            -0.26 -
            1.11 * (ease(t, -2.42, -1.29) - ease(t, -0.91, 0.34)) -
            0.52 * (ease(t, 0.72, 1.94) - ease(t, 2.12, 3.1)) +
            0.446 * (ease(t, 3.33, 4.6) - ease(t, 4.84, 5.12)) +
            0.154 * (ease(t, 6, 6.8) - ease(t, 7.05, 7.15))
          set('KeyW', t >= 0)
          set('Space', t >= 0.083 && t < 0.375)
          set('ShiftLeft', t > 0.9167 && t < 3.1667)
          set('Mouse0', phase >= 0 && phase < 1.5)
          set('Mouse2', phase >= 2 && phase < 3.5)
          for (const e of player.events)
            if (e.kind !== 'taut')
              stats.events.push([+t.toFixed(2), e.kind, ...player.position.toArray().map(Math.round)])
          stats.peak = Math.max(stats.peak, player.velocity.length())
          stats.low = Math.min(stats.low, player.position.y)
          if (t < 10.97) requestAnimationFrame(frame)
          else r.stop()
        }
        requestAnimationFrame(frame)
      })
    }
  })
  await page.click('#start')
  const result = await page.evaluate(() => window.recording)
  console.log(result)
  assert.deepEqual(errors, [])
  const mp4 = Buffer.concat(packets)
  assert(mp4.length > 1e6)
  await writeFile(dest + '/SILK.mp4', mp4)
  await writeFile(dest + '/events.json', JSON.stringify(result, null, 2))
  console.log(mp4.length + ' bytes')
} finally {
  await browser.close()
  await server.close()
}
