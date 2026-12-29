import { useEffect, useRef, useState } from 'react'

const GLYPHS = '▯▮◇◆△▽╱╲═║┼░▒01'

/**
 * Text that resolves out of noise: every character cycles through foreign glyphs
 * before settling, left to right. Re-runs whenever `text` changes.
 */
export function Decode({ text, className, duration = 900, delay = 0 }: { text: string; className?: string; duration?: number; delay?: number }) {
  const [shown, setShown] = useState(text)
  const raf = useRef(0)
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setShown(text)
      return
    }
    const start = performance.now() + delay
    const tick = () => {
      const t = (performance.now() - start) / duration
      if (t >= 1) {
        setShown(text)
        return
      }
      let out = ''
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        if (ch === ' ') {
          out += ' '
          continue
        }
        // each character settles at its own moment, staggered along the string
        const settle = (i / Math.max(1, text.length - 1)) * 0.7 + 0.2
        out += t < 0 ? ' ' : t >= settle ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      }
      setShown(out)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [text, duration, delay])
  return <span className={className}>{shown}</span>
}
