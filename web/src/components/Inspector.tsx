// The panel on the right: edit the selected piece.
//
// It reads the store directly instead of taking props, because it needs the selected
// piece AND several actions. That's the point of the store: no prop-passing chains.

import { useState } from 'react'
import { SIDES, edgeOf, type Side } from '../geometry'
import { useEditor } from '../store'
import type { Piece } from '../types'

export default function Inspector() {
  // Each line subscribes to one slice. This component re-draws only when one of
  // these changes, not on every change anywhere in the store.
  const pieces = useEditor((s) => s.layout.pieces)
  const selectedId = useEditor((s) => s.selectedId)
  const piece = pieces.find((p) => p.id === selectedId)

  if (!piece) {
    return (
      <p className="text-sm text-gray-500">
        Click a piece in the drawing to edit it. Click an edge to switch it between wall,
        finished and backsplash.
      </p>
    )
  }

  // `key={piece.id}` is a trick worth knowing. When the key changes (you select a
  // different piece), React throws away the old PieceForm and builds a fresh one, so
  // its local state (the text in the boxes) starts over from the new piece.
  return <PieceForm key={piece.id} piece={piece} />
}

function PieceForm({ piece }: { piece: Piece }) {
  const updatePiece = useEditor((s) => s.updatePiece)
  const setCutout = useEditor((s) => s.setCutout)
  const cycleEdge = useEditor((s) => s.cycleEdge)
  const rotate = useEditor((s) => s.rotate)
  const remove = useEditor((s) => s.remove)

  const cutouts = piece.cutouts ?? { sinks: 0, cooktops: 0, faucetHoles: 0 }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-sm text-gray-600">Name</span>
        <input
          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
          value={piece.name}
          onChange={(e) => updatePiece(piece.id, { name: e.target.value })}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <InchesInput
          label="Length"
          value={piece.lengthIn}
          onCommit={(n) => updatePiece(piece.id, { lengthIn: n })}
        />
        <InchesInput
          label="Depth"
          value={piece.depthIn}
          onCommit={(n) => updatePiece(piece.id, { depthIn: n })}
        />
      </div>

      <div>
        <span className="text-sm text-gray-600">Cutouts</span>
        <div className="mt-1 space-y-1">
          <Counter label="Sinks" value={cutouts.sinks} onChange={(n) => setCutout(piece.id, 'sinks', n)} />
          <Counter label="Cooktops" value={cutouts.cooktops} onChange={(n) => setCutout(piece.id, 'cooktops', n)} />
          <Counter
            label="Faucet holes"
            value={cutouts.faucetHoles}
            onChange={(n) => setCutout(piece.id, 'faucetHoles', n)}
          />
        </div>
      </div>

      <div>
        <span className="text-sm text-gray-600">Edges (click to change)</span>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {SIDES.map((side: Side) => (
            <button
              key={side}
              className="rounded border border-gray-300 px-2 py-1 text-left text-sm hover:bg-gray-50"
              onClick={() => cycleEdge(piece.id, side)}
            >
              <span className="capitalize text-gray-500">{side}:</span> {edgeOf(piece, side)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
          onClick={() => rotate(piece.id)}
        >
          Rotate 90°
        </button>
        <button
          className="flex-1 rounded border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
          onClick={() => remove(piece.id)}
        >
          Delete
        </button>
      </div>
    </div>
  )
}

// A number box that keeps its OWN text state, so you can clear it to retype without
// it snapping back to a number. It only tells the store when the text is a real,
// positive number. On blur (clicking away) it resets to the store's value, so a
// half-typed or invalid entry doesn't linger.
//
// This is the one place where a component has state that ISN'T in the store, on
// purpose: "the text currently in the box" is a UI detail, not part of the layout.
function InchesInput(props: { label: string; value: number; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(props.value))

  return (
    <label className="block">
      <span className="text-sm text-gray-600">{props.label} (in)</span>
      <input
        className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value.trim() !== '' && Number.isFinite(n) && n > 0) props.onCommit(n)
        }}
        onBlur={() => setText(String(props.value))}
      />
    </label>
  )
}

// − 2 + : a tiny reusable counter. The store clamps at zero.
function Counter(props: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{props.label}</span>
      <div className="flex items-center gap-2">
        <button
          className="h-7 w-7 rounded border border-gray-300 hover:bg-gray-50"
          onClick={() => props.onChange(props.value - 1)}
          aria-label={`Fewer ${props.label}`}
        >
          −
        </button>
        <span className="w-5 text-center tabular-nums">{props.value}</span>
        <button
          className="h-7 w-7 rounded border border-gray-300 hover:bg-gray-50"
          onClick={() => props.onChange(props.value + 1)}
          aria-label={`More ${props.label}`}
        >
          +
        </button>
      </div>
    </div>
  )
}
