import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const server = spawn(process.execPath, ['server.cjs', '--no-open'], {
  env: { ...process.env, PORT: '0' },
  windowsHide: true,
})
const url = await new Promise((resolve) =>
  server.stdout.once('data', (x) => resolve(String(x).split('\n')[0].trim())),
)
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(6000)
  const errors = []
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 24.86, longitude: 67.04 })
  page.on('pageerror', (e) => {
    console.log('error', e.message)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()))
      console.log(m.text().slice(0, 240))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const snap = async (name) => {
    await page.waitForTimeout(1300)
    await page.screenshot({
      path: (process.env.SHOTS || 'tests/screenshots/') + name + '.png',
    })
  }
  const click = (s) => page.locator(s).first().click()
  const aria = (t) => click('[aria-label="' + t + '"]')
  await page.goto(url)
  await page.waitForTimeout(3300)
  await snap('desktop')
  console.log(
    'vehicles',
    await page.locator('.vehicle').count(),
    await page.locator('body').innerText(),
  )
  const bus = page.locator('.vehicle').first()
  const a = await bus.getAttribute('style')
  await page.waitForTimeout(800)
  assert.notEqual(a, await bus.getAttribute('style'))
  await bus.click()
  await snap('bus')
  await click('.primary')
  assert.equal(await page.locator('.primary').innerText(), 'Stop tracking')
  await click('.primary')
  await click('.body .link')
  await snap('route')
  await aria('Save route')
  await click('header nav button:nth-child(3)')
  await click('.panel .row')
  await click('.stop')
  await page.getByText('Stop details').waitFor()
  await page.locator('input').fill('zzzzz')
  await page.getByText(/No matches/).waitFor()
  await page.locator('input').fill('Saddar')
  await page.keyboard.press('Enter')
  await page.locator('input').fill('W11')
  await page.keyboard.press('Enter')
  await page.locator('.stop').first().waitFor()
  await click('.brand')
  await page.waitForTimeout(800)
  await aria('Zoom in')
  await page.waitForTimeout(400)
  await aria('Zoom out')
  await page.mouse.move(840, 400)
  await page.mouse.down()
  await page.mouse.move(950, 510, { steps: 8 })
  await page.mouse.up()
  await aria('Fit routes')
  await aria('My location')
  await page.locator('.you').waitFor()
  await click('.brand')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await page.waitForTimeout(1400)
  await snap('mobile')
  await click('.panel .row')
  await snap('smallBus')
  await click('.panel nav button:nth-child(2)')
  await click('.panel .row')
  await snap('smallRoute')
  await aria('Map display')
  await click('.layers button')
  await snap('day')
  await aria('Toggle panel')
  await click('.brand')
  await page.waitForTimeout(800)
  await aria('Zoom in')
  await page.waitForTimeout(400)
  await aria('Zoom out')
  await page.mouse.move(840, 400)
  await page.mouse.down()
  await page.mouse.move(950, 510, { steps: 8 })
  await page.mouse.up()
  await aria('Fit routes')
  await aria('My location')
  await page.locator('.you').waitFor()
  await click('.brand')
  await page.setViewportSize({ width: 360, height: 700 })
  await snap('short')
  await click('section nav button:nth-child(3)')
  await snap('saved')
  await page.goto(url + 'crew')
  await page.getByText('Restricted workspace').waitFor()
  await click('a[href="/"]')
  await page.locator('.vehicle').first().waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
  server.kill()
}

