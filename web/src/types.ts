// Hand-written TypeScript copies of the C# records: the frontend's DTOs.
//
// TypeScript types only exist at compile time (like C# generics after erasure, but
// for everything). They catch typos like `layout.piecez` in the editor, and then
// vanish: the browser just gets plain JavaScript objects parsed from JSON.
//
// Two things to remember when copying from C#:
//   - The server sends camelCase (JsonSerializerDefaults.Web), so LengthIn -> lengthIn.
//   - Enums arrive as strings (JsonStringEnumConverter), so EdgeType is a union of
//     string literals: it can ONLY be one of those three strings.
//
// The cost of hand-writing these: when a C# record changes, update its twin here.

export type EdgeType = 'Wall' | 'Finished' | 'Splash'

export interface Edges {
  top: EdgeType
  right: EdgeType
  bottom: EdgeType
  left: EdgeType
}

export interface Cutouts {
  sinks: number
  cooktops: number
  faucetHoles: number
}

// `?` means optional, like a C# parameter with a default. The server fills in the
// default when it's missing from the JSON.
export interface Piece {
  id: string
  name: string
  lengthIn: number
  depthIn: number
  x?: number
  y?: number
  rotation?: 0 | 90
  edges?: Edges
  cutouts?: Cutouts
}

export interface Layout {
  pieces: Piece[]
  materialId: string
  edgeProfileId?: string
  splashHeightIn?: number
}

export interface Material {
  id: string
  name: string
  pricePerSqFt: number
}

export interface EdgeProfile {
  id: string
  name: string
  pricePerLf: number
}

// Only the fields the frontend uses so far. TypeScript is fine with the server
// sending more (wastePct, sinkFee, ...); it just won't let us read what isn't listed.
export interface Catalog {
  materials: Material[]
  edgeProfiles: EdgeProfile[]
}

// Mirrors the C# QuoteUnit enum. Arrives as one of these four strings.
export type QuoteUnit = 'SqFt' | 'LinFt' | 'Each' | 'None'

export interface QuoteLine {
  key: string
  label: string
  quantity: number
  unit: QuoteUnit
  amount: number
}

export interface PriceBreakdown {
  lines: QuoteLine[]
  total: number
}
