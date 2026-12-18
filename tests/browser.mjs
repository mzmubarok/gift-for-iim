import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { experienceConfig as config } from '../src/config.ts'

const url = process.env.GIFT_URL || 'http://127.0.0.1:5173/gift-for-iim/'
const windowsWebkit = 'qa/browsers/webkit-2413/Playwright.exe'
const errors = []
const cue = config.audio.lyricCueSeconds
mkdirSync('qa', { recursive: true })

// Observe real playback. The Web Audio analyser is a second, silent output of the final gain.
function observe(mode) {
  window.starts = []
  window.reveals = []
  window.taps = []
  const record = (offset) => {
    const paper = document.querySelector('.letter')
    starts.push({
      offset,
      at: performance.now(),
      stage: document.querySelector('main').dataset.stage,
      complete:
        paper.style.opacity === '1' &&
        !paper.inert &&
        Math.abs(paper.getBoundingClientRect().width - innerWidth) < 1,
    })
  }
  window.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('.open,canvas,.replay')) taps.push(performance.now())
    },
    true,
  )
  new MutationObserver((records) => {
    for (const { target } of records) {
      if (target.dataset.stage === 'reading')
        reveals.push({ at: performance.now(), scroll: document.querySelector('.letter').scrollTop })
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-stage'] })
  if (mode === 'fallback') HTMLCanvasElement.prototype.getContext = () => null
  if (mode === 'desktop' || mode === 'touch') {
    const gl = WebGL2RenderingContext.prototype
    const locate = gl.getUniformLocation,
      upload = gl.uniformMatrix4fv
    const views = new WeakSet()
    let idle
    gl.getUniformLocation = function (program, name) {
      const location = locate.call(this, program, name)
      if (location && name === 'viewMatrix') views.add(location)
      return location
    }
    gl.uniformMatrix4fv = function (location, transpose, value, ...rest) {
      if (!window.motionMs && views.has(location)) {
        if (!taps.length) idle = Array.from(value)
        else if (idle?.some((v, i) => v !== value[i])) window.motionMs = performance.now() - taps[0]
      }
      return upload.call(this, location, transpose, value, ...rest)
    }
  }
  if (window.AudioContext && window.OfflineAudioContext) {
    const resume = AudioContext.prototype.resume
    AudioContext.prototype.resume = function () {
      window.unlocked = navigator.userActivation?.isActive
      return resume.call(this)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, offset, ...args) {
      record(offset)
      window.song = this
      window.ended = false
      this.addEventListener('ended', () => {
        if (song === this) window.ended = true
      })
      return start.call(this, when, offset, ...args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (destination, ...args) {
      if (this instanceof GainNode && destination === this.context.destination) {
        window.analysis = this.context.createAnalyser()
        connect.call(this, analysis)
      }
      return connect.call(this, destination, ...args)
    }
    window.signal = () => {
      if (!window.analysis || window.ended) return 0
      const samples = new Float32Array(analysis.fftSize)
      analysis.getFloatTimeDomainData(samples)
      return Math.max(...samples)
    }
  } else {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      record(this.currentTime)
      window.song = this
      return play.call(this)
    }
    window.signal = () =>
      window.song && !song.muted && !song.paused && song.currentTime > starts.at(-1).offset + 0.15
        ? song.volume
        : 0
  }
}

async function run(browser, mode, width, height) {
  const mobile = width < 600
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.setDefaultTimeout(15000)
  const silent = mode === 'missing'
  if (silent)
    await page.route('**/audio/nina.mp3', (route) =>
      route.fulfill({ status: 200, contentType: 'audio/mpeg', body: '' }),
    )
  let release
  if (mode === 'delayed') {
    const wait = new Promise((resolve) => {
      release = resolve
    })
    await page.route('**/audio/nina.mp3', async (route) => {
      await wait
      await route.continue()
    })
  }
  await page.addInitScript(observe, mode)
  const calibration = mode === 'calibration'
  await page.goto(url + (calibration ? '?calibrate' : ''), { waitUntil: 'domcontentloaded' })
  const stage = (name) => page.waitForSelector('[data-stage=' + name + ']')
  await stage('idle')
  assert.equal(await page.locator('.fallback').count(), Number(mode === 'fallback'))
  assert.equal(await page.evaluate(() => starts.length), 0)
  if (calibration) {
    const input = page.getByLabel('Awal lirik (detik)')
    await page.getByText('+0,01 dtk').click()
    assert.equal(Number(await input.inputValue()), +(cue + 0.01).toFixed(2))
    await page.getByText('−0,01 dtk').click()
    await page.getByText('Dengarkan dari sini').click()
    await page.waitForFunction(() => signal() > 0.001)
    assert.equal(await page.evaluate(() => starts[0].offset), cue)
    await page.getByText('Ulangi').click()
    await page.waitForFunction(() => signal() === 0)
    await page.close()
    return
  }
  if (mode === 'desktop' || mode === 'touch')
    await page.screenshot({ path: 'qa/start-' + mode + '.jpg' })
  if (mobile) {
    await page.touchscreen.tap(width / 2, height / 2)
    if (mode === 'touch') await page.touchscreen.tap(width / 2, height / 2)
  } else await page.locator('.open').press('Enter')
  async function checkReveal(count) {
    await stage('opening')
    await page.waitForTimeout(600)
    if (release) release()
    assert.ok(await page.evaluate((n) => starts.length === n && signal() === 0, count - 1))
    if (mode === 'touch' && count === 1) {
      await page.locator('.sound').tap()
      await page.locator('.sound').tap()
    }
    if (mode === 'desktop' || mode === 'touch') {
      const ms = await page.evaluate(() => window.motionMs)
      console.log(mode, 'motion', ms, await page.evaluate(() => taps))
      assert.ok(ms >= 0 && ms < 200)
    }
    await stage('reading')
    if (!silent) await page.waitForFunction(() => signal() > 0.001)
    const result = await page.evaluate(() => ({
      start: starts.at(-1),
      reading: reveals.at(-1),
      count: starts.length,
      elapsed: reveals.at(-1).at - taps[0],
      unlocked: window.unlocked,
      peak: signal(),
      backend: window.analysis ? 'WebAudio' : 'media',
    }))
    console.log(mode, count, result)
    assert.equal(result.reading.scroll, 0)
    if (count === 1) assert.ok(result.elapsed >= 5490 && result.elapsed < 6000)
    if (silent) assert.equal(result.count, 0)
    else {
      assert.equal(result.count, count)
      assert.ok(result.unlocked !== false)
      assert.ok(result.start.complete && result.start.stage === 'reading')
      assert.ok(Math.abs(result.start.offset - cue) < 0.01)
      assert.ok(Math.abs(result.start.at - result.reading.at) < 100)
      await page.waitForTimeout(500)
      assert.ok(await page.evaluate(() => signal() > 0.001))
    }
    assert.equal(
      await page.locator('article > :last-child').textContent(),
      '“Tumbuh lebih baik, Cari panggilanmu”',
    )
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await checkReveal(1)
  if (['desktop', 'touch', 'webkit'].includes(mode)) {
    await page.locator('.sound').click()
    await page.waitForFunction(() => signal() < 0.0001)
    await page.locator('.sound').click()
    await page.waitForFunction(() => signal() > 0.001)
    await page.locator('.replay').scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'qa/ending-' + mode + '.jpg' })
    await page.locator('.replay').click()
    await checkReveal(2)
  }
  await page.close()
}
const chrome = await chromium.launch({
  channel: existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const hasFile = existsSync('public/audio/nina.mp3')
try {
  if (hasFile) {
    await run(chrome, 'desktop', 1440, 900)
    await run(chrome, 'touch', 390, 844)
    if (!process.env.GIFT_URL) await run(chrome, 'calibration', 390, 844)
    await run(chrome, 'delayed', 390, 844)
    await run(chrome, 'reduced', 390, 844)
    await run(chrome, 'fallback', 1440, 900)
  } else console.warn('Missing public/audio/nina.mp3. Only silent fallback will run.')
  await run(chrome, 'missing', 360, 800)
} finally {
  await chrome.close()
}
if (hasFile && (existsSync(windowsWebkit) || existsSync(webkit.executablePath()))) {
  const safari = await webkit.launch({
    executablePath: existsSync(windowsWebkit) ? windowsWebkit : undefined,
  })
  try {
    await run(safari, 'webkit', 390, 844)
  } finally {
    await safari.close()
  }
}
assert.deepEqual(errors, [])
