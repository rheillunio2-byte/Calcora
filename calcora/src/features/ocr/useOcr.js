import { useCallback, useEffect, useRef, useState } from 'react'
import { cleanOcrText } from './ocrText.js'

// Owns the Tesseract worker lifecycle. The worker is created per recognition and always terminated
// (on success, failure, cancel and unmount) so no background threads or memory are left behind.
export function useOcr() {
  const [status, setStatus] = useState('idle') // idle | running | done | error
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const worker = useRef(null)
  const runId = useRef(0)
  const mounted = useRef(true)

  const stop = useCallback(async () => {
    const w = worker.current; worker.current = null
    if (w) { try { await w.terminate() } catch { /* already gone */ } }
  }, [])

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; runId.current++; stop() } }, [stop])

  const recognize = useCallback(async (image) => {
    const id = ++runId.current
    const live = () => mounted.current && runId.current === id
    setStatus('running'); setProgress(0); setError('')
    try {
      const { createWorker } = await import('tesseract.js')
      const w = await createWorker('eng', 1, { logger: (m) => { if (live() && m.status === 'recognizing text') setProgress(Math.round((m.progress || 0) * 100)) } })
      if (!live()) { await w.terminate(); return null }
      worker.current = w
      const { data } = await w.recognize(image)
      if (!live()) return null
      const text = cleanOcrText(data.text)
      if (!text) throw new Error('No readable text was found. Try a sharper, well-lit image that contains only the problem.')
      setStatus('done'); return text
    } catch (e) {
      if (!live()) return null
      const msg = String(e?.message || '')
      setError(/network|fetch|load|import|Failed to/i.test(msg) && !/No readable/.test(msg)
        ? 'The text-recognition engine could not be loaded. Check your internet connection and try again (it is downloaded the first time you use it).'
        : msg || 'Could not read this image. Please try another one.')
      setStatus('error'); return null
    } finally { if (runId.current === id) await stop() }
  }, [stop])

  const cancel = useCallback(async () => { runId.current++; await stop(); if (mounted.current) { setStatus('idle'); setProgress(0) } }, [stop])
  const reset = useCallback(() => { setStatus('idle'); setError(''); setProgress(0) }, [])
  return { status, progress, error, recognize, cancel, reset, setError }
}
