// The browser's twin of Geometry.cs, for DRAWING only.
//
// To draw a seam dotted and the rest of that side as a bold finished edge, the
// browser has to know where the seams are, so the "touching sides" rule lives here
// a second time. That's allowed because nothing here affects money: the server still
// decides the price. If the two copies ever disagree, the worst case is a wrong-looking
// line, never a wrong total.

import type { EdgeType, Piece } from './types'

export type Side = 'top' | 'right' | 'bottom' | 'left'
export const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

// Where a piece sits on the drawing, in inches. Same rule as the C# Width/Height:
// a piece rotated 90 "stands on end", so its length runs down the page.
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export function footprint(p: Piece): Box {
  const turned = p.rotation === 90
  return {
    x: p.x ?? 0,
    y: p.y ?? 0,
    w: turned ? p.depthIn : p.lengthIn,
    h: turned ? p.lengthIn : p.depthIn,
  }
}

// The server fills in 'Wall' for missing edges; the drawing has to do the same.
export function edgeOf(p: Piece, side: Side): EdgeType {
  return p.edges?.[side] ?? 'Wall'
}

// A stretch of one side, from one point to another, and whether it's a seam.
export interface SideSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  seam: boolean
}

// Split one side of a piece into exposed and seam stretches, in order.
// Same rule as Geometry.TouchingSegments: another piece touches P's top when its
// bottom is exactly at P's top and their x-ranges overlap. The other sides mirror it.
export function splitSide(p: Piece, side: Side, all: Piece[]): SideSegment[] {
  const a = footprint(p)
  const horizontal = side === 'top' || side === 'bottom'

  // The fixed coordinate of the side's line, and the range it runs along.
  const line =
    side === 'top' ? a.y : side === 'bottom' ? a.y + a.h : side === 'left' ? a.x : a.x + a.w
  const [start, end] = horizontal ? [a.x, a.x + a.w] : [a.y, a.y + a.h]

  // 1. Find the touching stretches (the seams).
  const touches: [number, number][] = []
  for (const other of all) {
    if (other === p) continue
    const b = footprint(other)
    const flush =
      side === 'top' ? b.y + b.h === a.y
      : side === 'bottom' ? b.y === a.y + a.h
      : side === 'left' ? b.x + b.w === a.x
      : b.x === a.x + a.w
    if (!flush) continue

    const [b0, b1] = horizontal ? [b.x, b.x + b.w] : [b.y, b.y + b.h]
    const s = Math.max(start, b0)
    const e = Math.min(end, b1)
    if (e > s) touches.push([s, e])
  }

  // 2. Merge overlaps: the same "merge intervals" you wrote in C#.
  touches.sort((t, u) => t[0] - u[0])
  const merged: [number, number][] = []
  for (const t of touches) {
    const last = merged[merged.length - 1]
    if (last && t[0] <= last[1]) last[1] = Math.max(last[1], t[1])
    else merged.push([t[0], t[1]])
  }

  // 3. Walk the side from start to end, alternating exposed and seam stretches.
  const ranges: { s: number; e: number; seam: boolean }[] = []
  let cursor = start
  for (const [s, e] of merged) {
    if (s > cursor) ranges.push({ s: cursor, e: s, seam: false })
    ranges.push({ s, e, seam: true })
    cursor = e
  }
  if (cursor < end) ranges.push({ s: cursor, e: end, seam: false })

  // 4. Turn 1-D ranges back into 2-D line coordinates.
  return ranges.map((r) =>
    horizontal
      ? { x1: r.s, y1: line, x2: r.e, y2: line, seam: r.seam }
      : { x1: line, y1: r.s, x2: line, y2: r.e, seam: r.seam },
  )
}

// 25.5 -> "2′ 1½″", 120 -> "10′", 8 -> "8″". How a fabricator writes a measurement.
export function feetInches(inches: number): string {
  const feet = Math.floor(inches / 12)
  const rest = inches - feet * 12
  const whole = Math.floor(rest)
  const frac = rest - whole
  const fracText =
    frac === 0.5 ? '½' : frac === 0.25 ? '¼' : frac === 0.75 ? '¾' : frac > 0 ? frac.toFixed(2).slice(1) : ''
  const inchText = whole > 0 || fracText ? `${whole > 0 ? whole : ''}${fracText}″` : ''

  if (feet === 0) return inchText || '0″'
  return inchText ? `${feet}′ ${inchText}` : `${feet}′`
}
