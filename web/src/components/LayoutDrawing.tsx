// Draws a layout to scale as an SVG.
//
// ─── New idea: PROPS ──────────────────────────────────────────────────────────
// A component's inputs are called props. `function LayoutDrawing({ layout })` takes
// one prop, `layout`, and the parent passes it like an HTML attribute:
//     <LayoutDrawing layout={layout} />
// Props are the component's method parameters. The component never changes them; it
// just draws from them. When the parent passes a new layout, React calls this
// function again and the drawing updates by itself.
//
// ─── The trick: the SVG's units are inches ────────────────────────────────────
// `viewBox="x y width height"` defines the coordinate system INSIDE the SVG. We set it
// to the layout's bounding box in inches (plus padding), so a 120" piece is just a
// <rect width={120}>. The browser scales the whole picture to fit its box on screen.
// That one choice is the entire "auto-fit" feature: no zoom math, no pixel conversion.
//
// ─── SVG in 30 seconds ────────────────────────────────────────────────────────
// <rect x y width height>   a rectangle          <line x1 y1 x2 y2>   a line
// <circle cx cy r>          a circle             <text x y>           text
// <g>                       a group (like a <div> for SVG)
// fill = inside color, stroke = outline color. Later elements draw ON TOP of earlier
// ones, which is why the drawing is built in layers, back to front.

import type { Layout, Piece } from '../types'
import { type Box, type Side, SIDES, edgeOf, feetInches, footprint, splitSide } from '../geometry'

// The click handlers are OPTIONAL props (the `?`). The editor passes them, so the
// drawing is interactive; the print sheet later will pass none, and the same component
// is read-only. Passing a function as a prop is like passing a callback/delegate:
// the drawing says "this piece was clicked", and the parent decides what that means.
interface Props {
  layout: Layout
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  onEdgeClick?: (id: string, side: Side) => void
}

export default function LayoutDrawing({ layout, selectedId, onSelect, onEdgeClick }: Props) {
  const pieces = layout.pieces
  if (pieces.length === 0) {
    // A component can return early, like any function.
    return (
      <p className="py-16 text-center text-sm text-gray-500">
        Nothing to draw yet. Add a shape with the buttons above.
      </p>
    )
  }
  const selected = pieces.find((p) => p.id === selectedId)

  // ── The viewBox: bounding box of every piece, plus padding ──────────────────
  const boxes = pieces.map(footprint)
  const minX = Math.min(...boxes.map((b) => b.x))
  const minY = Math.min(...boxes.map((b) => b.y))
  const maxX = Math.max(...boxes.map((b) => b.x + b.w))
  const maxY = Math.max(...boxes.map((b) => b.y + b.h))
  const pad = Math.max(10, 0.06 * Math.max(maxX - minX, maxY - minY))
  const vb = { x: minX - pad, y: minY - pad, w: maxX - minX + 2 * pad, h: maxY - minY + 2 * pad }

  // Text sized as a fraction of the view, so labels stay readable whether the
  // kitchen is 8 feet or 30.
  const fontSize = vb.w * 0.022
  const splashIn = layout.splashHeightIn ?? 4

  return (
    <svg
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      className="h-auto w-full"
      role="img"
      aria-label="Countertop layout drawing"
      // Clicking empty space clears the selection. `?.` calls it only if it was passed.
      onClick={() => onSelect?.(null)}
    >
      {/* Layer 1: backsplash bands, behind everything */}
      {pieces.map((p) =>
        SIDES.filter((side) => edgeOf(p, side) === 'Splash').map((side) =>
          splitSide(p, side, pieces)
            .filter((seg) => !seg.seam)
            .map((seg, i) => (
              <rect
                key={`${p.id}-${side}-splash-${i}`}
                {...splashBand(seg, side, splashIn)}
                className="fill-splash"
              />
            )),
        ),
      )}

      {/* Layer 2: piece fills */}
      {pieces.map((p) => {
        const b = footprint(p)
        return (
          <rect
            key={p.id}
            data-piece={p.id}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            className={onSelect ? 'fill-stone cursor-pointer hover:brightness-95' : 'fill-stone'}
            onClick={(e) => {
              // Stop the click from ALSO reaching the <svg> underneath, which would
              // immediately clear the selection again. Events "bubble" up through
              // parent elements unless something stops them.
              e.stopPropagation()
              onSelect?.(p.id)
            }}
          />
        )
      })}

      {/* Layer 3: cutouts (sinks, cooktops, faucet holes) */}
      {pieces.map((p) => (
        <Cutouts key={`${p.id}-cutouts`} piece={p} />
      ))}

      {/* Layer 4: labels, the piece name and its size in feet and inches */}
      {pieces.map((p) => (
        <Label key={`${p.id}-label`} piece={p} fontSize={fontSize} />
      ))}

      {/* Layer 5: edges, styled by type, with seams split out as dotted stretches */}
      {pieces.map((p) =>
        SIDES.map((side) =>
          splitSide(p, side, pieces).map((seg, i) => (
            <line
              key={`${p.id}-${side}-${i}`}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              {...edgeStyle(seg.seam ? 'Seam' : edgeOf(p, side))}
              // Without this, a 3-unit stroke would be 3 INCHES thick: thick on a small
              // kitchen, a hairline on a big one. This keeps it 3 screen pixels.
              vectorEffect="non-scaling-stroke"
            />
          )),
        ),
      )}

      {/* Layer 6: the selection outline, last so it's always on top */}
      {selected && (
        <rect
          x={footprint(selected).x}
          y={footprint(selected).y}
          width={footprint(selected).w}
          height={footprint(selected).h}
          className="pointer-events-none fill-none stroke-accent"
          strokeWidth={2.5}
          strokeDasharray="8 4"
          vectorEffect="non-scaling-stroke"
        />
      )}

      {/*
        Layer 7: invisible, extra-wide "hit lines" over every exposed edge, so an edge
        is easy to click. Seams get none: a seam isn't an edge you can change.
        stroke-transparent draws nothing; hover shows a faint highlight.
      */}
      {onEdgeClick &&
        pieces.map((p) =>
          SIDES.map((side) =>
            splitSide(p, side, pieces)
              .filter((seg) => !seg.seam)
              .map((seg, i) => (
                <line
                  key={`${p.id}-${side}-hit-${i}`}
                  data-edge={`${p.id}:${side}`}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  className="cursor-pointer stroke-transparent hover:stroke-accent/40"
                  strokeWidth={14}
                  vectorEffect="non-scaling-stroke"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelect?.(p.id)
                    onEdgeClick(p.id, side)
                  }}
                />
              )),
          ),
        )}
    </svg>
  )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
// Small functions and components live below the main one. A component is just a
// function that returns markup, so <Label piece={p} /> calls Label({ piece: p }).

type EdgeLook = 'Wall' | 'Finished' | 'Splash' | 'Seam'

// What each kind of edge looks like. Returns SVG attributes as an object, and
// `{...edgeStyle(...)}` above spreads them onto the <line>, like passing named args.
function edgeStyle(look: EdgeLook) {
  switch (look) {
    case 'Finished': // a polished profile the customer sees and pays for
      return { className: 'stroke-ink', strokeWidth: 3 }
    case 'Wall': // against the wall, unfinished and free
      return { className: 'stroke-gray-400', strokeWidth: 1.5, strokeDasharray: '6 4' }
    case 'Splash': // the band does the talking; the edge itself is a thin line
      return { className: 'stroke-gray-500', strokeWidth: 1 }
    case 'Seam': // epoxied flat, never priced
      return { className: 'stroke-gray-400', strokeWidth: 1.5, strokeDasharray: '1 4' }
  }
}

// The orange backsplash strip sits just OUTSIDE the edge it runs along.
function splashBand(seg: { x1: number; y1: number; x2: number; y2: number }, side: Side, t: number) {
  const x = Math.min(seg.x1, seg.x2)
  const y = Math.min(seg.y1, seg.y2)
  const len = Math.abs(seg.x2 - seg.x1) + Math.abs(seg.y2 - seg.y1)
  switch (side) {
    case 'top':
      return { x, y: y - t, width: len, height: t }
    case 'bottom':
      return { x, y, width: len, height: t }
    case 'left':
      return { x: x - t, y, width: t, height: len }
    case 'right':
      return { x, y, width: t, height: len }
  }
}

// "Along" runs the length of the piece, "across" runs its depth. For a rotated piece,
// along is down the page. This turns (along, across) into drawing (x, y).
function place(b: Box, turned: boolean, along: number, across: number) {
  return turned ? { x: b.x + across, y: b.y + along } : { x: b.x + along, y: b.y + across }
}

// Sinks and cooktops each get a ~30" slot from the start of the piece. The validator
// already guarantees they fit. Returns the center of slot i, measured along the piece.
function slotCenter(i: number) {
  return 21 + 30 * i
}

function Label({ piece, fontSize }: { piece: Piece; fontSize: number }) {
  const b = footprint(piece)
  const turned = piece.rotation === 90
  const slots = (piece.cutouts?.sinks ?? 0) + (piece.cutouts?.cooktops ?? 0)

  // Put the label in the free space after the cutouts, so they don't collide.
  const freeStart = slots > 0 ? 6 + 30 * slots : 0
  const along = (freeStart + piece.lengthIn) / 2
  const { x, y } = place(b, turned, along, piece.depthIn / 2)

  return (
    <text
      x={x}
      y={y}
      fontSize={fontSize}
      textAnchor="middle"
      // A rotated piece gets rotated text, so it reads along the stone.
      transform={turned ? `rotate(-90 ${x} ${y})` : undefined}
      className="pointer-events-none fill-ink"
    >
      {/* <tspan> is a line of text; dy moves it down relative to the previous one. */}
      <tspan x={x} dy={-fontSize * 0.2} fontWeight={600}>
        {piece.name}
      </tspan>
      <tspan x={x} dy={fontSize * 1.2} className="fill-gray-600">
        {feetInches(piece.lengthIn)} × {feetInches(piece.depthIn)}
      </tspan>
    </text>
  )
}

function Cutouts({ piece }: { piece: Piece }) {
  const b = footprint(piece)
  const turned = piece.rotation === 90
  const sinks = piece.cutouts?.sinks ?? 0
  const cooktops = piece.cutouts?.cooktops ?? 0
  const faucets = piece.cutouts?.faucetHoles ?? 0
  const depth = piece.depthIn

  // Icon sizes, capped so they never overflow a shallow piece.
  const sinkAlong = 22
  const sinkAcross = Math.min(16, depth * 0.6)
  const cookAlong = 24
  const cookAcross = Math.min(20, depth * 0.75)

  // Faucet holes go between the first sink and the wall. "Back" is whichever long
  // side isn't finished (top for a normal run, right for a return standing on end).
  const backSide: Side = turned
    ? edgeOf(piece, 'right') !== 'Finished' ? 'right' : 'left'
    : edgeOf(piece, 'top') !== 'Finished' ? 'top' : 'bottom'
  const backIsNear = backSide === 'top' || backSide === 'left'
  const faucetAcross = backIsNear ? 2.5 : depth - 2.5

  // Array.from({ length: n }, (_, i) => ...) is Enumerable.Range(0, n).Select(i => ...).
  return (
    <g className="pointer-events-none">
      {Array.from({ length: sinks }, (_, i) => {
        const c = place(b, turned, slotCenter(i), depth / 2 + 1)
        const w = turned ? sinkAcross : sinkAlong
        const h = turned ? sinkAlong : sinkAcross
        return (
          <rect
            key={`sink-${i}`}
            x={c.x - w / 2}
            y={c.y - h / 2}
            width={w}
            height={h}
            rx={3}
            className="fill-white stroke-gray-500"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}

      {Array.from({ length: cooktops }, (_, i) => {
        const c = place(b, turned, slotCenter(sinks + i), depth / 2)
        const w = turned ? cookAcross : cookAlong
        const h = turned ? cookAlong : cookAcross
        // Four burners, one in each quarter of the cooktop.
        const burners = [
          [-w / 4, -h / 4],
          [w / 4, -h / 4],
          [-w / 4, h / 4],
          [w / 4, h / 4],
        ]
        return (
          <g key={`cooktop-${i}`}>
            <rect
              x={c.x - w / 2}
              y={c.y - h / 2}
              width={w}
              height={h}
              rx={1}
              className="fill-gray-800"
            />
            {burners.map(([dx, dy], j) => (
              <circle
                key={j}
                cx={c.x + dx}
                cy={c.y + dy}
                r={Math.min(w, h) * 0.17}
                className="fill-none stroke-gray-300"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        )
      })}

      {Array.from({ length: faucets }, (_, i) => {
        const along = slotCenter(0) + (i - (faucets - 1) / 2) * 3
        const c = place(b, turned, along, faucetAcross)
        return <circle key={`faucet-${i}`} cx={c.x} cy={c.y} r={0.8} className="fill-gray-700" />
      })}
    </g>
  )
}
