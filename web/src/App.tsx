// The editor page: add shapes with the preset buttons, click a piece to edit it in the
// Inspector, click an edge to change its type, and watch the price update live.
//
// ─── React in five ideas (backend translations) ───────────────────────────────
//
// 1. A COMPONENT is a function that returns markup. `App` below is one. React calls
//    it to draw the screen, and calls it AGAIN whenever its data changes.
//
// 2. JSX is the HTML-looking syntax inside the return (...). Differences from HTML:
//      - `className` instead of `class` (class is a JS keyword)
//      - `{ ... }` drops back into JavaScript: {money(total)}, {x > 0 && <p>..</p>}
//      - event handlers take functions: onClick={() => addPreset('l')}
//
// 3. STATE is data that, when it changes, should redraw the screen. Local state
//    comes from useState; SHARED state (the layout) now lives in the store (store.ts).
//
// 4. HOOKS are the functions starting with `use` (useState, useEffect, useEditor,
//    usePreview). React tracks them by call order, so always call them at the top of
//    the component, never inside an if or a loop.
//
// 5. useEffect(fn, [deps]) runs fn AFTER the screen draws, and again whenever a value
//    in [deps] changes. An empty [] means "once, on first draw".
//
// ─── What moved where in Stage 7 ──────────────────────────────────────────────
// The layout used to be built from useState values in this file. Now it lives in the
// store, because the drawing, the Inspector, the presets and the quote panel all need
// it. This file is just the page's layout: it wires those pieces together.

import { useEffect, useState } from 'react'
import { getCatalog } from './api'
import Inspector from './components/Inspector'
import LayoutDrawing from './components/LayoutDrawing'
import QuotePanel from './components/QuotePanel'
import { PRESETS } from './presets'
import { useEditor } from './store'
import type { Catalog } from './types'
import { usePreview } from './usePreview'

const SPLASH_HEIGHTS = [0, 4, 6, 18, 48]

export default function App() {
  // ── Read from the store (each line subscribes to one slice) ─────────────────
  const layout = useEditor((s) => s.layout)
  const selectedId = useEditor((s) => s.selectedId)
  const addPreset = useEditor((s) => s.addPreset)
  const select = useEditor((s) => s.select)
  const cycleEdge = useEditor((s) => s.cycleEdge)
  const remove = useEditor((s) => s.remove)
  const setLayoutField = useEditor((s) => s.setLayoutField)

  // ── The live price: our custom hook does the debouncing and cancelling ───────
  const { breakdown, problems, pending } = usePreview(layout)

  // ── The price book, for the dropdowns (local state: only this page uses it) ──
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  useEffect(() => {
    getCatalog().then(setCatalog).catch(() => setCatalog(null))
  }, [])

  // ── Delete or Backspace removes the selected piece ─────────────────────────
  // A global keyboard listener, added once a piece is selected. The cleanup removes
  // it again, so there's never a stale listener holding an old selectedId.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Don't steal Backspace while someone is typing in a box.
      const typing = (e.target as HTMLElement).closest('input, textarea, select')
      if (!typing && selectedId && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault()
        remove(selectedId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, remove])

  return (
    <main className="mx-auto max-w-6xl p-6">
      {/* ── Header: title and the job-wide choices ─────────────────────────── */}
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">CounterQuote</h1>

        <div className="flex flex-wrap gap-3">
          <Select
            label="Material"
            value={layout.materialId}
            onChange={(v) => setLayoutField('materialId', v)}
            options={(catalog?.materials ?? []).map((m) => ({
              value: m.id,
              text: `${m.name} ($${m.pricePerSqFt}/sq ft)`,
            }))}
          />
          <Select
            label="Edge profile"
            value={layout.edgeProfileId ?? 'eased'}
            onChange={(v) => setLayoutField('edgeProfileId', v)}
            options={(catalog?.edgeProfiles ?? []).map((ep) => ({
              value: ep.id,
              text: `${ep.name} ($${ep.pricePerLf}/linear ft)`,
            }))}
          />
          <Select
            label="Backsplash"
            value={String(layout.splashHeightIn ?? 4)}
            onChange={(v) => setLayoutField('splashHeightIn', Number(v))}
            options={SPLASH_HEIGHTS.map((h) => ({
              value: String(h),
              text: h === 0 ? 'None' : h === 4 ? '4″ (standard)' : h === 48 ? '48″ (full height)' : `${h}″`,
            }))}
          />
        </div>
      </header>

      {/*
        ── The two-column body ──────────────────────────────────────────────────
        "grid lg:grid-cols-[1fr_20rem]" means: on large screens, two columns, the left
        one takes the remaining space and the right one is 20rem wide. On narrow
        screens (no lg: prefix match) it's one column, stacked. Tailwind prefixes like
        lg: and hover: mean "only when...".
      */}
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="rounded-lg bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap gap-2">
            <span className="self-center text-sm text-gray-600">Add:</span>
            {PRESETS.map((p) => (
              <button
                key={p.kind}
                className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
                onClick={() => addPreset(p.kind)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/*
            Passing callbacks as props: the drawing reports "piece X was clicked" or
            "edge Y of piece X was clicked", and the store's actions decide what happens.
          */}
          <LayoutDrawing
            layout={layout}
            selectedId={selectedId}
            onSelect={select}
            onEdgeClick={cycleEdge}
          />
        </section>

        <aside className="space-y-4">
          <section className="rounded-lg bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">Piece</h2>
            <Inspector />
          </section>

          <section className="rounded-lg bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">Estimate</h2>
            <QuotePanel breakdown={breakdown} problems={problems} pending={pending} />
          </section>
        </aside>
      </div>
    </main>
  )
}

// The three header dropdowns were the same markup three times, so they're one small
// component now. Extract-method, but for markup.
function Select(props: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; text: string }[]
}) {
  return (
    <label className="block">
      <span className="text-xs text-gray-600">{props.label}</span>
      <select
        className="mt-0.5 block rounded border border-gray-300 bg-white px-2 py-1.5 text-sm"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.text}
          </option>
        ))}
      </select>
    </label>
  )
}
