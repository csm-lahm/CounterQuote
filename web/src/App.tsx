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
import { ApiError, formatQuantity, getCatalog, money, previewQuote } from './api'
import LayoutDrawing from './components/LayoutDrawing'
import { SAMPLES } from './samples'
import type { Catalog, Layout, Piece, PriceBreakdown } from './types'

export default function App() {
  // ── State ──────────────────────────────────────────────────────────────────
  // Inputs are kept as strings, because that's what a text box holds. Storing a
  // number would make an empty box impossible (it would snap back to 0).
  const [lengthIn, setLengthIn] = useState('120')
  const [depthIn, setDepthIn] = useState('25.5')
  const [materialId, setMaterialId] = useState('quartz')
  const [edgeProfileId, setEdgeProfileId] = useState('eased')
  // A checkbox holds true/false, so this state is a boolean, not a string.
  const [finishedFront, setFinishedFront] = useState(false)
  // Which kitchen to show: 'custom' (the one-piece form below) or a sample's id.
  const [sampleId, setSampleId] = useState('custom')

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

  // ── Derived data: computed from state on every draw ───────────────────────────
  // NOT state. It's recalculated each time App runs, from the state above, so it can
  // never drift out of sync with it. Think: a C# get-only property, or a computed
  // column. Rule of thumb: if you can calculate it from state, don't store it.
  const customPiece: Piece = {
    id: 'a',
    name: 'Counter',
    // Number('25.5') -> 25.5. An empty box becomes 0, and the validator says why
    // that's not allowed, which is exactly the behavior we want.
    lengthIn: Number(lengthIn),
    depthIn: Number(depthIn),
    // The "front" of a counter is its bottom side on the drawing (the back wall
    // is the top). The ternary picks which EdgeType string to send.
    edges: {
      top: 'Wall',
      right: 'Wall',
      bottom: finishedFront ? 'Finished' : 'Wall',
      left: 'Wall',
    },
  }

  // .find is LINQ's FirstOrDefault (it returns undefined when nothing matches).
  const sample = SAMPLES.find((s) => s.id === sampleId)

  // `{ materialId, edgeProfileId }` is shorthand for
  // `{ materialId: materialId, edgeProfileId: edgeProfileId }`: when a property and
  // the variable holding its value have the same name, you write it once.
  // The SAME layout object feeds both the drawing and the price, so what you see is
  // exactly what gets priced.
  const layout: Layout = {
    materialId,
    edgeProfileId,
    pieces: sample ? sample.pieces : [customPiece],
  }

  // ── Event handler for the button ────────────────────────────────────────────
  async function handlePrice() {
    setBusy(true)
    setProblems([])
    try {
      const breakdown = await previewQuote(layout)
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
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-semibold">CounterQuote</h1>

      {/*
        Using our own component: <LayoutDrawing layout={layout} /> calls the
        LayoutDrawing function with { layout } as its props. Because `layout` is
        derived from state, typing a new length redraws the picture immediately.
      */}
      <section className="mb-4 rounded-lg bg-white p-5 shadow-sm">
        <LayoutDrawing layout={layout} />
      </section>

      <section className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
        <label className="block">
          <span className="text-sm text-gray-600">Kitchen</span>
          <select
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            value={sampleId}
            onChange={(e) => {
              // An event handler can do more than one thing: switch kitchens, and
              // clear the old price so it isn't shown next to the wrong drawing.
              setSampleId(e.target.value)
              setResult(null)
              setProblems([])
            }}
          >
            <option value="custom">One counter (type the size below)</option>
            {SAMPLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        {/*
          The one-piece inputs only make sense for 'custom'. Same && trick as the
          problems list, wrapping several elements at once. <>...</> is a "fragment":
          a wrapper that groups elements without adding anything to the page.
        */}
        {sampleId === 'custom' && (
          <>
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

            {/*
              A checkbox is a controlled input too, but it uses `checked` (a boolean)
              instead of `value`, and onChange reads e.target.checked.
            */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={finishedFront}
                onChange={(e) => setFinishedFront(e.target.checked)}
              />
              <span className="text-sm text-gray-600">Finished front edge</span>
            </label>
          </>
        )}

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

        {/* Same recipe as Material: state + value + onChange, and .map for the options. */}
        <label className="block">
          <span className="text-sm text-gray-600">Edge profile</span>
          <select
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            value={edgeProfileId}
            onChange={(e) => setEdgeProfileId(e.target.value)}
          >
            {(catalog?.edgeProfiles ?? []).map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.name} (${ep.pricePerLf}/linear ft)
              </option>
            ))}
          </select>
        </label>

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
            One row per estimate line, same .map pattern as the problems list.
            line.key ("material", "install", ...) is unique per line, so it's the
            React key. This is why the backend gave every QuoteLine a stable Key.

            "flex justify-between" is the layout trick: a flex row pushes its first child
            to the left edge and its last child to the right edge.

            formatQuantity (in api.ts) turns quantity + unit into "21.25 sq ft",
            "10 linear ft" or "× 1". For the job minimum it returns "", and an empty
            string is "falsy" in JavaScript, so the `qtyText && ...` check draws nothing.
          */}
          <div className="space-y-2">
            {result.lines.map((line) => {
              // A .map callback can have a body like any C# lambda: compute first, then
              // return the markup. (The arrow needs { } and an explicit `return` then.)
              const qtyText = formatQuantity(line.quantity, line.unit)
              return (
                <div key={line.key} className="flex justify-between">
                  <span>
                    {line.label}
                    {qtyText && <span className="ml-2 text-sm text-gray-500">{qtyText}</span>}
                  </span>
                  <span>{money(line.amount)}</span>
                </div>
              )
            })}
          </div>

          <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-lg font-semibold">
            <span>Total</span>
            <span>{money(result.total)}</span>
          </div>
        </section>
      )}
    </main>
  )
}
