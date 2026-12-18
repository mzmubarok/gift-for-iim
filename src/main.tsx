import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/allura/latin-400.css'
import './styles.css'
import { experienceConfig as config } from './config'
import { ease } from './clock'
import { musicReady, unlockMusic, resetMusic, playMusic, setMusicMuted } from './music'
import { createScene } from './scene'

const Calibration =
  import.meta.env.DEV && location.search.includes('calibrate')
    ? lazy(() => import('./Calibration'))
    : null
type Stage = 'loading' | 'idle' | 'opening' | 'reading'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const a = config.animation
document.title = 'Buat ' + config.recipient + '.'

function Letter() {
  const l = config.letter
  return (
    <article>
      <h2>{l.greeting}</h2>
      {l.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <blockquote>{l.quote}</blockquote>
    </article>
  )
}

function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const letter = useRef<HTMLDivElement>(null)
  const openButton = useRef<HTMLButtonElement>(null)
  const scene = useRef<Awaited<ReturnType<typeof createScene>>>(null)
  const [stage, setStage] = useState<Stage>('loading')
  const state = useRef(stage)
  const [fallback, setFallback] = useState(false)
  const [muted, setMuted] = useState(false)
  const [available, setAvailable] = useState(true)
  const [blocked, setBlocked] = useState(false)
  const start = useRef(0)
  function transition(next: Stage) {
    state.current = next
    setStage(next)
  }
  function open() {
    if (state.current !== 'idle') return
    resetMusic()
    unlockMusic()
    setBlocked(false)
    start.current = performance.now()
    transition('opening')
  }
  function reset() {
    resetMusic()
    letter.current!.scrollTop = 0
    letter.current!.style.opacity = '0'
    transition('idle')
    scene.current?.render(0, 0)
    requestAnimationFrame(() => {
      if (state.current === 'idle') openButton.current?.focus({ preventScroll: true })
    })
  }
  function replay() {
    reset()
    open()
  }
  useEffect(() => {
    let stopped = false,
      id = 0,
      last = -1000,
      dirty = true
    const invalidate = () => {
      dirty = true
    }
    window.addEventListener('resize', invalidate)
    motion.addEventListener('change', invalidate)
    const surface = canvas.current!
    void musicReady.then(setAvailable)
    function unavailable() {
      setFallback(true)
      scene.current?.dispose()
      scene.current = null
    }
    surface.addEventListener('webglcontextlost', unavailable)
    function frame() {
      if (stopped) return
      id = requestAnimationFrame(frame)
      const now = performance.now()
      const phase = state.current
      const reduced = motion.matches || !scene.current
      if (phase !== 'opening' && !dirty && (reduced || now - last < (phase === 'reading' ? 48 : 32)))
        return
      dirty = false
      last = now
      let time = phase === 'reading' ? a.totalDuration : 0
      if (phase === 'opening') {
        time = Math.min(a.totalDuration, (now - start.current) / 1000)
        if (time >= a.totalDuration) transition('reading')
      }
      const reveal = ease(time, a.portalEntryEnd, a.letterRevealEnd)
      const paper = letter.current!
      if (phase === 'opening') {
        paper.style.opacity = String(reduced ? reveal : ease(reveal, 0, 0.24))
        paper.style.transform = reduced
          ? 'none'
          : `translateY(${(1 - reveal) * 10}%) scale(${0.18 + 0.82 * reveal}) rotate(${(1 - reveal) * -5}deg)`
      }
      if (scene.current) scene.current.render(reduced ? 0 : time, reduced ? 0 : now / 1000)
    }
    async function init() {
      try {
        await Promise.all([
          document.fonts.load('500 48px "Cormorant Garamond"'),
          document.fonts.load('48px Allura'),
        ])
        scene.current = await createScene(surface)
        if (!scene.current) unavailable()
        scene.current?.render(0, 0)
      } catch (error) {
        console.warn('Tampilan sederhana digunakan.', error)
        unavailable()
      }
      transition('idle')
      frame()
    }
    void init()
    return () => {
      window.removeEventListener('resize', invalidate)
      motion.removeEventListener('change', invalidate)
      stopped = true
      cancelAnimationFrame(id)
      scene.current?.dispose()
      surface.removeEventListener('webglcontextlost', unavailable)
      resetMusic()
    }
  }, [])
  useLayoutEffect(() => {
    if (stage !== 'reading') return
    void playMusic().catch(() => setBlocked(true))
    letter.current!.focus({ preventScroll: true })
  }, [stage])
  const idle = stage === 'idle'
  function hits(e: React.PointerEvent | React.MouseEvent) {
    return idle && scene.current?.hit(e.clientX, e.clientY)
  }
  return (
    <main className={fallback ? 'fallback' : ''} data-stage={stage}>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(e) => (e.currentTarget.style.cursor = hits(e) ? 'pointer' : 'default')}
        onClick={(e) => {
          if (hits(e)) open()
        }}
      />
      <div className="shade" />
      {stage === 'loading' && (
        <div className="loading" role="status">
          Sedang menyiapkan sesuatu untuk {config.recipient}...
        </div>
      )}
      <div className="intro" inert={!idle}>
        <div className="heading">
          <div className="ornament" aria-hidden="true">
            ✦
          </div>
          <h1>
            Buat <em>{config.recipient}.</em>
          </h1>
          <p>Ada sesuatu untukmu.</p>
        </div>
        <button className="open" ref={openButton} onClick={open}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C-1 9 8-4 12 9c4-13 13 0 0 0Z" />
          </svg>
          Buka kadonya
        </button>
      </div>
      <div
        className="letter"
        role="region"
        aria-label="Surat untukmu"
        ref={letter}
        inert={stage !== 'reading'}
        tabIndex={-1}
      >
        <Letter />
        <button
          className="replay"
          onClick={() => {
            if (state.current === 'reading') replay()
          }}
        >
          <span aria-hidden="true">↻</span> Buka kadonya lagi
        </button>
      </div>
      {available && (
        <button
          className="sound"
          aria-label={muted || blocked ? 'Nyalakan suara' : 'Matikan suara'}
          onClick={() => {
            const next = !muted && !blocked
            setMusicMuted(next)
            setMuted(next)
            if (blocked && stage === 'reading') {
              setBlocked(false)
              unlockMusic()
              void playMusic().catch(() => setBlocked(true))
            }
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3Z" />
            <path
              d={muted || blocked ? 'm16 10 5 5m0-5-5 5' : 'M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14'}
            />
          </svg>
        </button>
      )}
      {Calibration && stage !== 'loading' && (
        <Suspense>
          <Calibration preview={replay} reset={reset} opening={stage === 'opening'} />
        </Suspense>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
