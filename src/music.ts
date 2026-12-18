import { experienceConfig as config } from './config'

const settings = config.audio
const audioUrl = import.meta.env.BASE_URL + settings.src
let context: AudioContext | undefined
let unlocking: Promise<void> | undefined
let buffer: AudioBuffer | undefined
let source: AudioBufferSourceNode | undefined
let gain: GainNode | undefined
let media: HTMLAudioElement | undefined
let muted = false
let generation = 0
let offset = settings.lyricCueSeconds
let startedAt = 0

async function prepare() {
  if (typeof AudioContext !== 'undefined') {
    // Device setup can block the first camera frame. Do it before the tap.
    try {
      context = new AudioContext({ latencyHint: 'interactive' })
      const response = await fetch(audioUrl)
      if (!response.ok) return false
      buffer = await context.decodeAudioData(await response.arrayBuffer())
      return buffer.duration > settings.lyricCueSeconds
    } catch {
      void context?.close().catch(() => {})
      context = undefined
    }
  }

  // Some browser engines provide MP3 playback without Web Audio.
  const player = new Audio()
  media = player
  player.preload = 'auto'
  player.volume = settings.volume
  player.muted = muted
  return new Promise<boolean>((resolve) => {
    player.onloadedmetadata = () => {
      if (player.duration <= settings.lyricCueSeconds) return resolve(false)
      player.currentTime = settings.lyricCueSeconds
    }
    player.onseeked = () => resolve(true)
    player.onerror = () => resolve(false)
    player.src = audioUrl
  })
}

export const musicReady = prepare().catch(() => false)

export function unlockMusic() {
  // Must run in the gesture handler, even when the file is still downloading.
  unlocking = context?.resume().catch(() => {})
}

export function setMusicMuted(value: boolean) {
  muted = value
  if (media) media.muted = value
  if (gain && context) {
    gain.gain.cancelScheduledValues(context.currentTime)
    gain.gain.setTargetAtTime(value ? 0 : settings.volume, context.currentTime, 0.005)
  }
}

export function musicPosition() {
  if (source && context) return offset + context.currentTime - startedAt
  return media?.currentTime ?? offset
}

export function musicDuration() {
  return buffer?.duration ?? media?.duration ?? 0
}

export function resetMusic() {
  generation++
  if (source) {
    source.stop()
    source.disconnect()
    gain?.disconnect()
    source = undefined
    gain = undefined
  }
  offset = settings.lyricCueSeconds
  if (media) {
    media.pause()
    if (media.readyState >= 1 && !media.error) media.currentTime = offset
  }
}

// Called on the commit that makes the letter interactive, never by the camera clock.
export async function playMusic(cue = settings.lyricCueSeconds) {
  const id = generation
  if (!(await musicReady) || id !== generation) return
  if (cue < 0 || cue >= musicDuration()) throw new Error('Posisi audio tidak tersedia')
  offset = cue
  if (media) {
    if (Math.abs(media.currentTime - cue) > 0.005) media.currentTime = cue
    try {
      await media.play()
    } catch (error) {
      if (id === generation) throw error
    }
    return
  }
  await unlocking
  if (id !== generation) return
  if (!context || context.state !== 'running' || !buffer) throw new Error('Audio belum aktif')
  const node = context.createBufferSource()
  node.buffer = buffer
  gain = context.createGain()
  node.connect(gain).connect(context.destination)
  source = node
  startedAt = context.currentTime
  gain.gain.setValueAtTime(0, startedAt)
  gain.gain.linearRampToValueAtTime(muted ? 0 : settings.volume, startedAt + settings.fadeInSeconds)
  node.onended = () => {
    if (source === node) {
      offset = musicDuration()
      source = undefined
      gain?.disconnect()
      gain = undefined
    }
  }
  node.start(startedAt, cue)
}
