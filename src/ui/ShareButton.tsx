import { useEffect, useRef, useState } from 'react'

/**
 * Copies the current link.
 *
 * The address bar already carries the view, but nobody thinks to look there.
 * This makes the shareable-link feature findable, which is the entire point of
 * having built it. Where the browser refuses the clipboard (an insecure page,
 * or permission denied), the link is shown ready-selected instead.
 */
export function ShareButton({ label = 'Copy link to this view' }: { label?: string }) {
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    field.current?.select()
  }, [fallback])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setFallback(null)
      setCopied(true)
    } catch {
      setCopied(false)
      setFallback(window.location.href)
      return
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <button type="button" className="button ghost" onClick={() => void copy()}>
        {copied ? 'Link copied' : label}
      </button>
      {fallback && (
        <label className="share-fallback">
          <span>The browser would not copy it. Press Cmd+C (Ctrl+C on Windows) to copy this link:</span>
          <input ref={field} readOnly value={fallback} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </>
  )
}
