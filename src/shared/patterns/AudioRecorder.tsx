import { useEffect, useRef, useState } from 'react'

type Phase = 'idle' | 'recording' | 'paused' | 'ready'
const MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
const pickMime = () => MIMES.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m))
export const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function explain(e: unknown): string {
  const name = (e as { name?: string }).name
  if (name === 'NotAllowedError') return 'Microphone access was blocked. Allow it in your browser or phone settings and try again.'
  if (name === 'NotFoundError') return 'No microphone was found on this device.'
  return 'Recording could not start on this device.'
}

interface Props {
  onSave: (audio: Blob) => Promise<void>
  onCancel: () => void
}

/** Record, pause, resume, stop, preview, then save or discard. Needs a secure (https) page and microphone permission. */
export function AudioRecorder({ onSave, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => {
    // count only while actually recording
    if (phase !== 'recording') return
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [phase])
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop())
      if (clip) URL.revokeObjectURL(clip.url)
    },
    [clip],
  )

  const start = async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setError('This browser cannot record audio.')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = pickMime()
      const rec = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined)
      chunks.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data)
      }
      rec.onstop = () => {
        stream.current?.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks.current, { type: rec.mimeType || mime || 'audio/webm' })
        setClip({ blob, url: URL.createObjectURL(blob) })
        setPhase('ready')
      }
      recorder.current = rec
      setSeconds(0)
      rec.start()
      setPhase('recording')
    } catch (e) {
      setError(explain(e))
    }
  }
  const pause = () => {
    recorder.current?.pause()
    setPhase('paused')
  }
  const resume = () => {
    recorder.current?.resume()
    setPhase('recording')
  }
  const stop = () => recorder.current?.stop()
  const discard = () => {
    setClip(null)
    setPhase('idle')
    setSeconds(0)
  }

  return (
    <div className="recorder">
      <p className="rec-time" role="timer" aria-label="Recording length">
        {formatDuration(seconds)}
        {phase === 'recording' && ' recording'}
        {phase === 'paused' && ' paused'}
      </p>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="bar" style={{ margin: 0 }}>
        {phase === 'idle' && (
          <button type="button" className="btn primary" onClick={() => void start()}>
            Start recording
          </button>
        )}
        {phase === 'recording' && (
          <button type="button" className="btn" onClick={pause}>
            Pause
          </button>
        )}
        {phase === 'paused' && (
          <button type="button" className="btn" onClick={resume}>
            Resume
          </button>
        )}
        {(phase === 'recording' || phase === 'paused') && (
          <button type="button" className="btn primary" onClick={stop}>
            Stop
          </button>
        )}
        {phase === 'ready' && clip && (
          <>
            <audio controls src={clip.url} aria-label="Recording preview" />
            <button type="button" className="btn primary" onClick={() => void onSave(clip.blob)}>
              Save recording
            </button>
            <button type="button" className="btn" onClick={discard}>
              Discard
            </button>
          </>
        )}
        <button type="button" className="btn" onClick={onCancel}>
          Close
        </button>
      </div>
    </div>
  )
}
