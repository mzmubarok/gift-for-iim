import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ease } from '../src/clock.ts'
import { experienceConfig as config } from '../src/config.ts'

test('the letter still emerges from 4.2 to 5.5 seconds', () => {
  const { portalEntryEnd, letterRevealEnd, totalDuration } = config.animation
  assert.equal(totalDuration, 5.5)
  assert.equal(ease(4.2, portalEntryEnd, letterRevealEnd), 0)
  assert.ok(ease(5.49, portalEntryEnd, letterRevealEnd) < 1)
  assert.equal(ease(5.5, portalEntryEnd, letterRevealEnd), 1)
})

test('the short ramp ends before the measured T transient', () => {
  const { lyricCueSeconds, fadeInSeconds } = config.audio
  assert.ok(lyricCueSeconds > 85.8)
  assert.ok(fadeInSeconds >= 0.02 && fadeInSeconds <= 0.05)
  assert.ok(lyricCueSeconds + fadeInSeconds <= 85.871)
})
