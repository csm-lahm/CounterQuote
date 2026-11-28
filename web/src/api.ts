// The typed API client: one small function per endpoint, like a typed HttpClient
// wrapper in C#. Components call these and never deal with fetch or JSON directly.

import type { Catalog, Layout, PriceBreakdown, QuoteUnit } from './types'

// Thrown for any non-2xx response. `problems` holds the validator's messages, so the
// page can list them ("Island and Back run overlap.").
export class ApiError extends Error {
  // A plain field assigned in the constructor. The C#-style shortcut
  // `constructor(public problems: string[])` doesn't compile here, because this
  // project turns on `erasableSyntaxOnly` (TypeScript features that emit no extra JS only).
  problems: string[]

  constructor(message: string, problems: string[]) {
    super(message)
    this.problems = problems
  }
}

// The one place that talks to fetch. `async` / `await` work just like C#'s:
// fetch returns a Promise (JavaScript's Task) and `await` unwraps it.
// <T> is a generic, exactly like C#: request<PriceBreakdown>(...) returns a PriceBreakdown.
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)

  if (!res.ok) {
    // ASP.NET sends ProblemDetails JSON on errors. A ValidationProblem looks like
    // { title, errors: { layout: ["msg", "msg"] } }; a plain Problem has a `detail`.
    const body = await res.json().catch(() => ({}))
    const problems: string[] = body.errors
      ? Object.values(body.errors as Record<string, string[]>).flat()
      : [body.detail ?? body.title ?? `Request failed (${res.status})`]
    throw new ApiError(body.title ?? 'Request failed', problems)
  }

  return (await res.json()) as T
}

export function getCatalog(): Promise<Catalog> {
  return request<Catalog>('/api/catalog')
}

// `signal` is optional: an AbortSignal lets the caller cancel the request mid-flight,
// exactly like passing a CancellationToken to HttpClient.PostAsync.
export function previewQuote(layout: Layout, signal?: AbortSignal): Promise<PriceBreakdown> {
  return request<PriceBreakdown>('/api/quotes/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(layout), // JSON.stringify is JsonSerializer.Serialize
    signal,
  })
}

// 1593.75 -> "$1,593.75". Intl is the browser's built-in CultureInfo-style formatting.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export function money(n: number): string {
  return usd.format(n)
}

// Up to 2 decimals, but no trailing zeros: 21.25 -> "21.25", 10 -> "10", 6.0416 -> "6.04".
const qty = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

// How a line's quantity reads on the estimate, based on its unit.
// A `switch` on a union type works like a C# switch on an enum, and TypeScript checks
// that every case returns a string.
export function formatQuantity(quantity: number, unit: QuoteUnit): string {
  switch (unit) {
    case 'SqFt':
      return `${qty.format(quantity)} sq ft`
    case 'LinFt':
      return `${qty.format(quantity)} linear ft`
    case 'Each':
      return `× ${quantity}`   // counts are whole numbers: "× 1", never "× 1.00"
    case 'None':
      return ''                // nothing worth showing (the job minimum)
  }
}
