import { useState, useEffect } from 'react'
import { musicReady, musicDuration, musicPosition, playMusic, resetMusic, unlockMusic } from './music'
import { experienceConfig as config } from './config'

type Props = { preview: () => void; reset: () => void; opening: boolean }
export default function Calibration({ preview, reset, opening }: Props) {
  const [cue, setCue] = useState(config.audio.lyricCueSeconds)
  const [time, setTime] = useState(cue)
  const [ready, setReady] = useState<boolean>()
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    void musicReady.then(setReady)
    const timer = setInterval(() => setTime(musicPosition()), 50)
    return () => clearInterval(timer)
  }, [])
  const duration = musicDuration()
  function change(value: number) {
    setCue(+Math.max(0, Math.min(duration, value)).toFixed(2))
    setCopied(false)
  }
  function listen(from: number) {
    resetMusic()
    unlockMusic()
    setError(false)
    void playMusic(from).catch(() => setError(true))
  }
  return (
    <details className="calibration" open>
      <summary>Kalibrasi audio</summary>
      {!ready ? (
        <p>
          {ready === false
            ? 'Periksa public/audio/nina.mp3 lalu muat ulang halaman.'
            : 'Menyiapkan audio…'}
        </p>
      ) : (
        <>
          <output>
            {time.toFixed(2)} / {duration.toFixed(2)} dtk
          </output>
          <input
            aria-label="Posisi"
            type="range"
            min="0"
            max={duration}
            value={cue}
            step=".01"
            onChange={(e) => change(+e.target.value)}
          />
          <label>
            Awal lirik (detik){' '}
            <input
              type="number"
              step=".01"
              min="0"
              max={duration}
              value={cue}
              onChange={(e) => change(+e.target.value)}
            />
          </label>
          <div>
            <button onClick={() => change(cue - 0.01)}>−0,01 dtk</button>
            <button onClick={() => change(cue + 0.01)}>+0,01 dtk</button>
          </div>
          <button disabled={opening} onClick={() => listen(cue)}>
            Dengarkan dari sini
          </button>
          <button disabled={opening} onClick={() => listen(Math.max(0, cue - 1))}>
            Dari 1 detik sebelumnya
          </button>
          <button
            disabled={opening}
            onClick={() => {
              change(musicPosition())
              resetMusic()
            }}
          >
            Tandai lirik
          </button>
          <button
            onClick={() => {
              config.audio.lyricCueSeconds = cue
              preview()
            }}
          >
            Pratinjau
          </button>
          <button onClick={reset}>Ulangi</button>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(
                JSON.stringify({ ...config.audio, lyricCueSeconds: cue }, null, 2),
              )
              setCopied(true)
            }}
          >
            {copied ? 'Tersalin' : 'Salin konfigurasi'}
          </button>
          {error && <p>Audio tidak bisa diputar. Coba lagi.</p>}
        </>
      )}
    </details>
  )
}
