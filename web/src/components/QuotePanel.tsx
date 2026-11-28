// The live estimate. Same line rendering as before, moved into its own component and
// fed by the usePreview hook instead of a button.

import { formatQuantity, money } from '../api'
import type { PriceBreakdown } from '../types'

interface Props {
  breakdown: PriceBreakdown | null
  problems: string[]
  pending: boolean
}

export default function QuotePanel({ breakdown, problems, pending }: Props) {
  // "Stale" = the numbers on screen don't match the drawing right now: either a new
  // price is on its way, or the layout has problems. Fade them instead of blanking
  // them, so the total doesn't blink out on every keystroke. Faded reads as "updating".
  const stale = pending || problems.length > 0

  return (
    <div className="space-y-3">
      {problems.length > 0 && (
        <ul className="list-disc rounded bg-red-50 p-3 pl-7 text-sm text-red-800">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {!breakdown && problems.length === 0 && (
        <p className="text-sm text-gray-500">The estimate appears here as you draw.</p>
      )}

      {breakdown && (
        // A class can be computed: the template string adds "opacity-50" only when stale.
        // transition-opacity animates the fade.
        <div className={`space-y-2 transition-opacity ${stale ? 'opacity-50' : ''}`}>
          {breakdown.lines.map((line) => {
            const qtyText = formatQuantity(line.quantity, line.unit)
            return (
              <div key={line.key} className="flex justify-between text-sm">
                <span>
                  {line.label}
                  {qtyText && <span className="ml-2 text-gray-500">{qtyText}</span>}
                </span>
                <span className="tabular-nums">{money(line.amount)}</span>
              </div>
            )
          })}
          <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{money(breakdown.total)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
