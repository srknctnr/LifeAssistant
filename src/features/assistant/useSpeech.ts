import { useEffect, useRef, useState } from 'react'

interface Recognition {
  lang: string
  interimResults: boolean
  onresult: ((e: RecognitionResult) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
interface RecognitionResult {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as Record<string, unknown>
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as
    (new () => Recognition) | null
}

const MESSAGES: Record<string, string> = {
  'not-allowed':
    'Mikrofon izni kapalı. Tarayıcı ayarlarından açabilir ya da yazabilirsin.',
  'no-speech': 'Bir şey duymadım, tekrar dener misin?',
  network: 'Ses tanıma için internet gerekiyor.',
}

/**
 * The browser's own Turkish dictation. Where there is none (Firefox, and the
 * packaged Android app) `supported` is false and no button is shown: the
 * phone keyboard has its own microphone key.
 */
export function useSpeech(onText: (text: string) => void) {
  const active = useRef<Recognition | null>(null)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => active.current?.abort(), [])

  function toggle() {
    if (active.current) {
      active.current.stop()
      return
    }
    const Speech = recognitionClass()
    if (!Speech) return
    const recognition = new Speech()
    recognition.lang = 'tr-TR'
    recognition.interimResults = true
    recognition.onresult = (e) =>
      onText(
        Array.from(e.results)
          .map((r) => r[0].transcript)
          .join(' ')
          .trim(),
      )
    recognition.onerror = (e) => {
      if (e.error !== 'aborted') {
        setError(MESSAGES[e.error] ?? 'Ses tanıma çalışmadı, yazabilirsin.')
      }
    }
    recognition.onend = () => {
      active.current = null
      setListening(false)
    }
    setError(null)
    try {
      recognition.start()
      active.current = recognition
      setListening(true)
    } catch {
      setError('Ses tanıma çalışmadı, yazabilirsin.')
    }
  }

  return { supported: recognitionClass() !== null, listening, error, toggle }
}
