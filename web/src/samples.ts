// Ready-made kitchens to draw and price, until the editor (Stage 7) lets you build
// your own. These are plain data: arrays of Piece objects, exactly the JSON the API
// takes. Material and edge profile come from the page's dropdowns.

import type { Piece } from './types'

export interface Sample {
  id: string
  name: string
  pieces: Piece[]
}

// The worked example from the walkthrough. Priced in quartz with bullnose: $4,980.63.
const backRun: Piece = {
  id: 'a',
  name: 'Back run',
  lengthIn: 120,
  depthIn: 25.5,
  x: 0,
  y: 0,
  edges: { top: 'Splash', right: 'Splash', bottom: 'Finished', left: 'Finished' },
  cutouts: { sinks: 1, cooktops: 0, faucetHoles: 1 },
}

const returnLeg: Piece = {
  id: 'b',
  name: 'Return',
  lengthIn: 72,
  depthIn: 25.5,
  x: 94.5,
  y: 25.5,
  rotation: 90,
  edges: { top: 'Wall', right: 'Splash', bottom: 'Finished', left: 'Finished' },
  cutouts: { sinks: 0, cooktops: 1, faucetHoles: 0 },
}

const island: Piece = {
  id: 'c',
  name: 'Island',
  lengthIn: 72,
  depthIn: 36,
  x: 0,
  y: 66,
  edges: { top: 'Finished', right: 'Finished', bottom: 'Finished', left: 'Finished' },
}

export const SAMPLES: Sample[] = [
  { id: 'l', name: 'L-shape (worked example)', pieces: [backRun, returnLeg] },
  { id: 'l-island', name: 'L-shape + island', pieces: [backRun, returnLeg, island] },
]
