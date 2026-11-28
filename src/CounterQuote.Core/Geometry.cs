namespace CounterQuote.Core;

/// <summary>
/// A stretch along one side of a piece, measured on the drawing's axis
/// (x for top/bottom sides, y for left/right sides).
/// </summary>
public readonly record struct Segment(decimal Start, decimal End)
{
    public decimal Length => End - Start;
}

/// <summary>
/// Side math for pricing edges.
///
/// The problem this solves: in an L-shape, the back run's front edge is 120" long,
/// but the return leg covers 25½" of it. That covered stretch is a SEAM, where two
/// pieces are epoxied together and polished flat. Nobody profiles a seam, so it
/// mustn't be billed as finished edge.
///
/// Seams are derived from positions, never stored. Move a piece and its seams
/// update by themselves; there's no seam list to keep in sync.
/// </summary>
public static class Geometry
{
    /// <summary>Full length of a side: width for top and bottom, height for left and right.</summary>
    public static decimal SideLength(Piece p, Side side) =>
        side is Side.Top or Side.Bottom ? p.Width : p.Height;

    /// <summary>
    /// The stretches of <paramref name="side"/> that another piece sits flush against.
    ///
    /// For the top side of P, another piece O touches it when O's bottom is exactly
    /// at P's top (O.Y + O.Height == P.Y) and their x-ranges overlap. The overlap
    /// [max(a0, b0), min(a1, b1)] is the seam. The other three sides are the same
    /// idea, mirrored.
    ///
    /// Exact == on decimal is a deliberate bet that pieces sit exactly flush.
    /// That holds for typed numbers; Stage 8 (dragging with a mouse) is where it gets tested.
    /// </summary>
    public static IReadOnlyList<Segment> TouchingSegments(Piece p, Side side, IEnumerable<Piece> all)
    {
        var touches = new List<Segment>();

        foreach (var o in all)
        {
            if (ReferenceEquals(o, p)) continue;

            // Is O's opposite side on the same line as P's side?
            var flush = side switch
            {
                Side.Top => o.Y + o.Height == p.Y,
                Side.Bottom => o.Y == p.Y + p.Height,
                Side.Left => o.X + o.Width == p.X,
                _ => o.X == p.X + p.Width,   // Right
            };
            if (!flush) continue;

            // Then overlap the two ranges along that line.
            var (a0, a1, b0, b1) = side is Side.Top or Side.Bottom
                ? (p.X, p.X + p.Width, o.X, o.X + o.Width)
                : (p.Y, p.Y + p.Height, o.Y, o.Y + o.Height);

            var start = Math.Max(a0, b0);
            var end = Math.Min(a1, b1);

            // end == start means they only touch at a corner; that's not a seam.
            if (end > start) touches.Add(new Segment(start, end));
        }

        return MergeSegments(touches);
    }

    /// <summary>
    /// The part of a side that's actually an edge someone sees: full length minus seams.
    /// This is what pricing should bill, not SideLength.
    /// </summary>
    public static decimal ExposedLength(Piece p, Side side, IEnumerable<Piece> all) =>
        SideLength(p, side) - TouchingSegments(p, side, all).Sum(s => s.Length);

    /// <summary>
    /// True when two pieces share AREA. Strict &lt; on purpose: two pieces that only share
    /// an edge (a.X + a.Width == b.X) don't overlap, because that's a seam, which is valid.
    /// Overlapping stone would be billed twice, so the validator rejects it.
    /// </summary>
    public static bool Overlaps(Piece a, Piece b) =>
        a.X < b.X + b.Width && b.X < a.X + a.Width &&
        a.Y < b.Y + b.Height && b.Y < a.Y + a.Height;

    /// <summary>
    /// Several neighbors can touch one side, and their stretches can overlap.
    /// Sort and merge them, or a doubly covered stretch gets subtracted twice.
    /// </summary>
    private static IReadOnlyList<Segment> MergeSegments(List<Segment> segments)
    {
        //if the segments list is null or empty, simply return blank list
        if (segments == null || segments.Count() == 0)
        {
            return new List<Segment>();
        }

        //order by the Start prop
        var startSorted = segments.OrderBy(s => s.Start).ToList();

        //create a merged list with a copy of our first element
        var merged = new List<Segment>()
        {
            startSorted[0]
        };

        //step through each segment or merge or append
        for (int i = 1; i < startSorted.Count; i++)
        {
            Segment current = startSorted[i];
            Segment lastMerged = merged[^1];

            if (current.Start <= lastMerged.End)
            {
                merged[^1] = lastMerged with { End = Math.Max(lastMerged.End, current.End) };
            }
            else
            {
                merged.Add(new Segment(current.Start, current.End));
            }
        }

        return merged;
    }
}
