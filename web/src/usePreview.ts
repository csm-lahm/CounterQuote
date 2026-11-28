// A CUSTOM HOOK: a function that starts with `use` and uses other hooks inside.
// It's how you package "state + effect" behavior so a component can just write:
//     const { breakdown, problems, pending } = usePreview(layout)
// Think: a small reusable service a component plugs into.
//
// What it does: re-price the layout every time it changes, without a button.
// The first version ("POST in a useEffect on every change") teaches two lessons fast:
//
//   1. Typing "120" sends three requests (1, 12, 120). Fix: a 250 ms DEBOUNCE.
//      Each change starts a timer; only send when the timer fires. A new change
//      before then cancels the old timer and starts over.
//
//   2. A slow old response can land after a fast new one and show the wrong price.
//      Fix: CANCEL the request in flight with an AbortController (the browser's
//      CancellationTokenSource) whenever the layout changes again.
//
// Both fixes live in the effect's CLEANUP function: the function an effect returns,
// which React runs before the effect runs again (and when the component goes away).
// Think: Dispose(). Here it means "the layout changed: kill the pending timer and
// abort the old request."

import { useEffect, useState } from 'react'
import { ApiError, previewQuote } from './api'
import type { Layout, PriceBreakdown } from './types'

const DEBOUNCE_MS = 250

export function usePreview(layout: Layout) {
  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (layout.pieces.length === 0) {
      setBreakdown(null)
      setProblems([])
      setPending(false)
      return
    }

    setPending(true)
    const controller = new AbortController()

    const timer = setTimeout(async () => {
      try {
        const result = await previewQuote(layout, controller.signal)
        setBreakdown(result)
        setProblems([])
      } catch (err) {
        if (controller.signal.aborted) return // cancelled on purpose: ignore it
        // On a 400, keep the validator's messages but KEEP the last good breakdown.
        // The panel fades it instead of blanking it, so the total doesn't blink out
        // on every keystroke.
        setProblems(err instanceof ApiError ? err.problems : ['Could not reach the server.'])
      } finally {
        if (!controller.signal.aborted) setPending(false)
      }
    }, DEBOUNCE_MS)

    // Cleanup: runs when `layout` changes again, before the next run of this effect.
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [layout]) // re-run whenever the layout object changes (a new reference, thanks to the store)

  return { breakdown, problems, pending }
}
