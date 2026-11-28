// The shapes the preset buttons add. Each is a list of plain rectangles that touch,
// because that's how fabricators measure and how each part gets cut and billed.

import { footprint } from './geometry'
import type { Piece } from './types'

export type PresetKind = 'straight' | 'l' | 'u' | 'island'

export const PRESETS: { kind: PresetKind; label: string }[] = [
  { kind: 'straight', label: 'Straight' },
  { kind: 'l', label: 'L-shape' },
  { kind: 'u', label: 'U-shape' },
  { kind: 'island', label: 'Island' },
]

const DEPTH = 25.5 // standard counter depth
const GAP = 36 // space between a new group and what's already drawn
const WALKWAY = 42 // an island sits this far in front of the counters

// A short random id like "k3f9a2". Ids only need to be unique within one layout.
function newId() {
  return Math.random().toString(36).slice(2, 8)
}

// Builds the new pieces for a preset, placed clear of the existing ones:
// counters to the right of everything, an island below everything.
export function buildPreset(kind: PresetKind, existing: Piece[]): Piece[] {
  const boxes = existing.map(footprint)
  const hasAny = boxes.length > 0
  const minX = hasAny ? Math.min(...boxes.map((b) => b.x)) : 0
  const minY = hasAny ? Math.min(...boxes.map((b) => b.y)) : 0
  const maxX = hasAny ? Math.max(...boxes.map((b) => b.x + b.w)) : 0
  const maxY = hasAny ? Math.max(...boxes.map((b) => b.y + b.h)) : 0

  // Where the new group's top-left corner goes.
  const ox = hasAny ? maxX + GAP : 0
  const oy = hasAny ? minY : 0

  switch (kind) {
    case 'straight':
      return [
        {
          id: newId(), name: 'Run', lengthIn: 96, depthIn: DEPTH, x: ox, y: oy, rotation: 0,
          edges: { top: 'Splash', right: 'Finished', bottom: 'Finished', left: 'Finished' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
      ]

    // The worked example's geometry: a 10 ft back run, and a 6 ft return standing on
    // end, flush under the back run's right end. Their shared stretch is the seam.
    case 'l':
      return [
        {
          id: newId(), name: 'Back run', lengthIn: 120, depthIn: DEPTH, x: ox, y: oy, rotation: 0,
          edges: { top: 'Splash', right: 'Splash', bottom: 'Finished', left: 'Finished' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
        {
          id: newId(), name: 'Return', lengthIn: 72, depthIn: DEPTH, x: ox + 120 - DEPTH, y: oy + DEPTH, rotation: 90,
          edges: { top: 'Wall', right: 'Splash', bottom: 'Finished', left: 'Finished' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
      ]

    case 'u':
      return [
        {
          id: newId(), name: 'Back run', lengthIn: 120, depthIn: DEPTH, x: ox, y: oy, rotation: 0,
          edges: { top: 'Splash', right: 'Splash', bottom: 'Finished', left: 'Splash' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
        {
          id: newId(), name: 'Left return', lengthIn: 60, depthIn: DEPTH, x: ox, y: oy + DEPTH, rotation: 90,
          edges: { top: 'Wall', right: 'Finished', bottom: 'Finished', left: 'Splash' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
        {
          id: newId(), name: 'Right return', lengthIn: 60, depthIn: DEPTH, x: ox + 120 - DEPTH, y: oy + DEPTH, rotation: 90,
          edges: { top: 'Wall', right: 'Splash', bottom: 'Finished', left: 'Finished' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
      ]

    case 'island':
      return [
        {
          id: newId(), name: 'Island', lengthIn: 72, depthIn: 36,
          x: hasAny ? minX : 0, y: hasAny ? maxY + WALKWAY : 0, rotation: 0,
          edges: { top: 'Finished', right: 'Finished', bottom: 'Finished', left: 'Finished' },
          cutouts: { sinks: 0, cooktops: 0, faucetHoles: 0 },
        },
      ]
  }
}
