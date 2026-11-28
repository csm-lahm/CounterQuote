// The first page: type one piece's length and depth, pick a material, click
// "Price it", see the price (or the validator's messages).
//
// ─── React in five ideas (backend translations) ───────────────────────────────
//
// 1. A COMPONENT is a function that returns markup. `App` below is one. React calls
//    it to draw the screen, and calls it AGAIN whenever its data changes.
//    Think: a method that renders a view, re-run on every change.
//
// 2. JSX is the HTML-looking syntax inside the return (...). It's just a nicer way of
//    writing function calls; it compiles to JavaScript. Differences from HTML:
//      - `className` instead of `class` (class is a JS keyword)
//      - `{ ... }` drops back into JavaScript: {money(total)}, {x > 0 && <p>..</p>}
//      - event handlers take functions: onClick={handlePrice}
//
// 3. STATE is data that, when it changes, should redraw the screen. You get it from
//    useState:
//        const [lengthIn, setLengthIn] = useState('120')
//    lengthIn is the current value; setLengthIn(v) stores a new one AND tells React
//    to re-run this component. Never assign to lengthIn directly; always use the setter.
//    Local variables don't survive a redraw. State does.
//
// 4. HOOKS are the functions starting with `use` (useState, useEffect). React tracks
//    them by call order, so always call them at the top of the component, never
//    inside an if or a loop.
//
// 5. useEffect(fn, [deps]) runs fn AFTER the screen draws, and again whenever a value
//    in [deps] changes. An empty [] means "once, on first draw": the place to load data.
//    Think: a startup hook / OnInitializedAsync.
//
// The Tailwind classes (p-6, text-2xl, bg-accent, ...) are tiny single-purpose CSS
// classes: p-6 = padding, text-2xl = font size, rounded = rounded corners. Hover any
// of them in VS Code with the Tailwind extension to see the CSS they stand for.

import { useEffect, useState } from 'react'
import { ApiError, getCatalog, money, previewQuote } from './api'
import type { Catalog, PriceBreakdown } from './types'

export default function App() {
  // ── State ──────────────────────────────────────────────────────────────────
  // Inputs are kept as strings, because that's what a text box holds. Storing a
  // number would make an empty box impossible (it would snap back to 0).
  const [lengthIn, setLengthIn] = useState('120')
  const [depthIn, setDepthIn] = useState('25.5')
  const [materialId, setMaterialId] = useState('quartz')

  // The catalog starts as null until it loads. `Catalog | null` is like `Catalog?` in C#.
  const [catalog, setCatalog] = useState<Catalog | null>(null)

  const [result, setResult] = useState<PriceBreakdown | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  // ── Load the price book once, on first draw ─────────────────────────────────
  useEffect(() => {
    getCatalog()
      .then(setCatalog)   // same as .then(c => setCatalog(c))
      .catch(() => setProblems(['Could not load the price book. Is the API running?']))
  }, [])

  // ── Event handler for the button ────────────────────────────────────────────
  async function handlePrice() {
    setBusy(true)
    setProblems([])
    try {
      const breakdown = await previewQuote({
        materialId,
        // Number('25.5') -> 25.5. An empty box becomes 0, and the validator says why
        // that's not allowed, which is exactly the behavior we want.
        pieces: [{ id: 'a', name: 'Counter', lengthIn: Number(lengthIn), depthIn: Number(depthIn) }],
      })
      setResult(breakdown)
    } catch (err) {
      setResult(null)
      // `instanceof` is C#'s `is`. A 400 from the validator lands here as an ApiError.
      setProblems(err instanceof ApiError ? err.problems : ['Something went wrong.'])
    } finally {
      setBusy(false)
    }
  }

  // ── What to draw ──────────────────────────────────────────────────────────
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="mb-6 text-2xl font-semibold">CounterQuote</h1>

      <section className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
        {/*
          A "controlled input": the box shows `value` from state, and onChange copies
          every keystroke back into state. State is the single source of truth and the
          box just mirrors it. `e.target.value` is the text currently in the box.
        */}
        <label className="block">
          <span className="text-sm text-gray-600">Length (inches, along the wall)</span>
          <input
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            inputMode="decimal"
            value={lengthIn}
            onChange={(e) => setLengthIn(e.target.value)}
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-600">Depth (inches, away from the wall)</span>
          <input
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            inputMode="decimal"
            value={depthIn}
            onChange={(e) => setDepthIn(e.target.value)}
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-600">Material</span>
          <select
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
          >
            {/*
              Turning a list into markup: .map is LINQ's .Select. Each item becomes an
              <option>. React needs a unique `key` on each one so it can tell items apart
              when the list changes (think: a primary key).
              `catalog?.materials` is C#'s null-conditional; `?? []` is C#'s ?? too.
            */}
            {(catalog?.materials ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (${m.pricePerSqFt}/sq ft)
              </option>
            ))}
          </select>
        </label>

        {/*
          TODO(Cody) #1: an "Edge profile" dropdown, just like Material above.
            - add state:  const [edgeProfileId, setEdgeProfileId] = useState('eased')
            - copy the Material <label>/<select> block, map over catalog?.edgeProfiles,
              and show each profile's pricePerLf
            - send it: add `edgeProfileId` next to `materialId` in handlePrice
          (It won't change the price yet, because this page's piece has no finished edges.
          But the plumbing is what the editor will need, and it's good practice.)
        */}

        <button
          className="w-full rounded bg-accent px-4 py-2 font-medium text-white disabled:opacity-50"
          onClick={handlePrice}
          disabled={busy}
        >
          {busy ? 'Pricing…' : 'Price it'}
        </button>
      </section>

      {/*
        Conditional rendering: `condition && <markup>` draws the markup only when the
        condition is true. Here: only show the box if there are problems.
      */}
      {problems.length > 0 && (
        <ul className="mt-4 list-disc rounded-lg bg-red-50 p-4 pl-8 text-red-800">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {result && (
        <section className="mt-4 rounded-lg bg-white p-5 shadow-sm">
          {/*
            TODO(Cody) #2: show every line of the estimate above the total.
              Use the same .map pattern as the problems list above, over result.lines.
              Each line has key, label, quantity and amount; use line.key as the React
              key, and money(line.amount) for the dollars. A <table> or a few <div>s
              with "flex justify-between" (label left, amount right) both look fine.
              Bonus: round the quantity for display, e.g. line.quantity.toFixed(2).
          */}

          <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-semibold">
            <span>Total</span>
            <span>{money(result.total)}</span>
          </div>
        </section>
      )}
    </main>
  )
}
