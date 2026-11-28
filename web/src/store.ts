// The editor's store: ONE shared object holding the layout being drawn, plus the
// actions that change it. The drawing, the Inspector, the preset buttons and the
// quote panel all read from here, instead of passing the layout through every component.
//
// ─── Backend translation ───────────────────────────────────────────────────────
// Think of it as a singleton service with change notifications. Components
// "subscribe" by reading a slice of it:
//     const layout = useEditor((s) => s.layout)
// and that component re-draws whenever (and only when) that slice changes.
// Actions are plain methods on it:
//     const select = useEditor((s) => s.select)
//     select('a')
//
// ─── THE one rule: actions never mutate ────────────────────────────────────────
// They always build a NEW object: { ...s.layout, pieces: [...] }. That's the
// TypeScript version of C#'s `layout with { Pieces = ... }`.
// Why it matters: React decides what to redraw by comparing REFERENCES (is this the
// same object as last time?). Change a piece in place and the reference doesn't
// change, so React thinks nothing happened and the screen silently doesn't update.
// Everyone hits this once.
//
// `...x` is the "spread" operator: copy every property of x into the new object, then
// the properties written after it override. { ...p, name: 'Island' } is
// `p with { Name = "Island" }`.

import { create } from 'zustand'
import type { Side } from './geometry'
import { buildPreset, type PresetKind } from './presets'
import type { Cutouts, EdgeType, Edges, Layout, Piece } from './types'

interface EditorState {
  layout: Layout
  selectedId: string | null

  addPreset: (kind: PresetKind) => void
  select: (id: string | null) => void
  updatePiece: (id: string, changes: Partial<Piece>) => void
  setCutout: (id: string, kind: keyof Cutouts, count: number) => void
  cycleEdge: (id: string, side: Side) => void
  rotate: (id: string) => void
  remove: (id: string) => void
  setLayoutField: <K extends 'materialId' | 'edgeProfileId' | 'splashHeightIn'>(
    field: K,
    value: Layout[K],
  ) => void
}

const NO_CUTOUTS: Cutouts = { sinks: 0, cooktops: 0, faucetHoles: 0 }
const ALL_WALL: Edges = { top: 'Wall', right: 'Wall', bottom: 'Wall', left: 'Wall' }

// Wall -> Finished -> Splash -> Wall. One click per step.
const NEXT_EDGE: Record<EdgeType, EdgeType> = {
  Wall: 'Finished',
  Finished: 'Splash',
  Splash: 'Wall',
}

// Replace the one piece with this id with fn(piece), leaving the rest untouched.
// Almost every action goes through this. It returns the part of the state that changed;
// `set` merges it in (like a PATCH).
function editPiece(s: EditorState, id: string, fn: (p: Piece) => Piece) {
  return {
    layout: { ...s.layout, pieces: s.layout.pieces.map((p) => (p.id === id ? fn(p) : p)) },
  }
}

// `create` builds the store once (the singleton). `set` is how actions change it:
// pass a function that gets the current state and returns the changes.
export const useEditor = create<EditorState>()((set) => ({
  layout: { materialId: 'quartz', edgeProfileId: 'eased', splashHeightIn: 4, pieces: [] },
  selectedId: null,

  // Add the preset's pieces after the existing ones, and select the first new one.
  addPreset: (kind) =>
    set((s) => {
      const added = buildPreset(kind, s.layout.pieces)
      return {
        layout: { ...s.layout, pieces: [...s.layout.pieces, ...added] },
        selectedId: added[0].id,
      }
    }),

  select: (id) => set({ selectedId: id }),

  updatePiece: (id, changes) => set((s) => editPiece(s, id, (p) => ({ ...p, ...changes }))),

  // Counts are clamped at zero: you can't have -1 sinks.
  setCutout: (id, kind, count) =>
    set((s) =>
      editPiece(s, id, (p) => ({
        ...p,
        cutouts: { ...NO_CUTOUTS, ...p.cutouts, [kind]: Math.max(0, count) },
      })),
    ),

  cycleEdge: (id, side) =>
    set((s) =>
      editPiece(s, id, (p) => {
        const edges = { ...ALL_WALL, ...p.edges }
        return { ...p, edges: { ...edges, [side]: NEXT_EDGE[edges[side]] } }
      }),
    ),

  // Turn the piece 90°, and turn its edges with it so the wall side stays at the wall.
  // Edges are stored in WORLD space (top = back wall), so rotating clockwise moves
  // what was on top to the right, right to bottom, and so on. Rotating back undoes it.
  rotate: (id) =>
    set((s) =>
      editPiece(s, id, (p) => {
        const e = { ...ALL_WALL, ...p.edges }
        const turningOn = p.rotation !== 90
        const edges: Edges = turningOn
          ? { top: e.left, right: e.top, bottom: e.right, left: e.bottom }
          : { top: e.right, right: e.bottom, bottom: e.left, left: e.top }
        return { ...p, rotation: turningOn ? 90 : 0, edges }
      }),
    ),

  remove: (id) =>
    set((s) => ({
      layout: { ...s.layout, pieces: s.layout.pieces.filter((p) => p.id !== id) },
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  // `[field]: value` is a computed property name: it sets whichever property `field`
  // names. The <K extends ...> generic makes sure the value's type matches the field.
  setLayoutField: (field, value) => set((s) => ({ layout: { ...s.layout, [field]: value } })),
}))
