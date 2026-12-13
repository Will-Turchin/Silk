import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--enable-gpu'] })
try {
  const folder = 'artifacts/offline'
  await mkdir(folder, { recursive: true })
  const context = await b.newContext({ offline: true, viewport: { width: 1440, height: 810 } })
  const page = await context.newPage()
  const errors = [],
    requests = []
  page.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url())
  })
  page.on('pageerror', (e) => {
    if (!errors.includes(String(e))) {
      console.error(e)
      errors.push(String(e))
    }
  })
  page.on('console', (e) => {
    if (e.type() === 'error') {
      console.log(e.text().slice(0, 240))
      errors.push(e.text().slice(0, 240))
    }
  })
  await page.goto(pathToFileURL(resolve('SILK.html')).href)
  page.setDefaultTimeout(12500)
  const shot = async (name) => page.screenshot({ path: folder + '/' + name + '.jpg', quality: 93 })
  await page.waitForSelector('#start')
  await page.waitForTimeout(620)
  await shot('home')
  assert.equal(await page.locator('#location span').innerText(), 'Night')
  await page.click('#guide')
  await page.locator('#fields button').first().click()
  await page.keyboard.press('k')
  assert.equal(await page.locator('#fields button').first().textContent(), 'K')
  await page.keyboard.press('Escape')
  await page.reload()
  await page.click('#guide')
  assert.equal(await page.locator('#fields button').first().textContent(), 'K')
  await page.click('button.reset')
  await page.getByRole('tab', { name: 'Graphics' }).click()
  await page.locator('select').first().selectOption('0')
  await page.locator('select').last().selectOption('3')
  await page.waitForTimeout(120)
  await page.click('button.reset')
  await page.click('.back')
  await page.click('#start')
  await page.waitForSelector('#skip')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#exit')
  await page.click('#start')
  await page.waitForSelector('#skip')
  await page.keyboard.press('Space')
  await page.waitForSelector('#hud')
  await page.waitForTimeout(540)
  assert(await page.evaluate(() => !!document.pointerLockElement))
  await shot('roof')
  await page.keyboard.down('w')
  await page.keyboard.press('Space')
  await page.waitForTimeout(1350)
  await page.mouse.down({ button: 'left' })
  await page.mouse.down({ button: 'right' })
  await page.keyboard.down('e')
  await page.waitForTimeout(620)
  await shot('dual')
  assert.equal(await page.locator('#reticle i.taut').count(), 2)
  await page.mouse.up({ button: 'left' })
  await page.mouse.up({ button: 'right' })
  await page.keyboard.up('w')
  await page.keyboard.up('e')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#exit')
  await page.click('#exit')
  assert.equal(await page.locator('#start span').textContent(), 'Start')
  // Replay, let the full opening finish, then click to skip a fresh one.
  await page.click('#start')
  await page.waitForSelector('#skip')
  await page.waitForSelector('#hud', { timeout: 35000 })
  await page.keyboard.press('Escape')
  await page.click('#exit')
  await page.click('#start')
  await page.waitForSelector('#skip')
  await page.mouse.click(200, 150)
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#reticle i.taut').count(), 0)
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'Offline launch, intro pause/resume, full playback, keyboard and mouse skip, persistent keymap, graphics and sky, pointer lock, jump, dual web, reel input, pause and return passed without network requests or console errors.',
  )
} finally {
  await b.close()
}
