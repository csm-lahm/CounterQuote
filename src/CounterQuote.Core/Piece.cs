namespace CounterQuote.Core;

/// <summary>
/// One rectangle of stone, measured the way a fabricator says it out loud:
/// "a 10 foot run at standard 25½ depth".
///
/// Length runs along the wall, depth runs away from it. Everything is <c>decimal</c>,
/// never <c>double</c>: decimal is exact in base 10, so 25.5" stays 25.5".
///
/// An L-shape is two Pieces, not one shape. That's how fabricators measure, and in
/// StoneApp terms each piece is its own "part" to cut and bill.
/// </summary>
/// <param name="Id">Stable id, e.g. "a". Seams and (later) the editor key on it.</param>
/// <param name="Name">What a salesperson calls it: "Back run", "Island".</param>
public record Piece(string Id, string Name, decimal LengthIn, decimal DepthIn)
{
    // These are init properties rather than constructor parameters so they're
    // optional in JSON: a piece without "x" or "edges" still deserializes, with
    // these defaults.

    /// <summary>Position of the top-left corner in inches. Y grows DOWN, away from the back wall.</summary>
    public decimal X { get; init; }
    public decimal Y { get; init; }

    /// <summary>0 or 90. A return leg "stands on end", so it's rotated 90.</summary>
    public int Rotation { get; init; }

    public Edges Edges { get; init; } = new();
    public Cutouts Cutouts { get; init; } = new();

    /// <summary>
    /// The footprint on the drawing. Length and depth are how the stone is measured;
    /// width and height are how much room it takes up on the page. They swap at 90°.
    /// </summary>
    public decimal Width => Rotation == 90 ? DepthIn : LengthIn;
    public decimal Height => Rotation == 90 ? LengthIn : DepthIn;

    /// <summary>144 square inches in a square foot (12 × 12).</summary>
    public decimal AreaSqFt => LengthIn * DepthIn / 144m;
}

/// <summary>
/// What's along each side of a piece.
/// Sides are in WORLD space: Top is always the top of the drawing (the back wall),
/// no matter how the piece is rotated. Keep that in mind when rotation shows up in the editor.
/// </summary>
public enum EdgeType
{
    Wall,       // against a wall, unfinished, free
    Finished,   // a polished profile the customer sees, priced per linear foot
    Splash,     // against a wall with a backsplash strip running up it
}

public enum Side { Top, Right, Bottom, Left }

public record Edges(
    EdgeType Top = EdgeType.Wall,
    EdgeType Right = EdgeType.Wall,
    EdgeType Bottom = EdgeType.Wall,
    EdgeType Left = EdgeType.Wall)
{
    public EdgeType this[Side side] => side switch
    {
        Side.Top => Top,
        Side.Right => Right,
        Side.Bottom => Bottom,
        _ => Left,
    };
}

/// <summary>
/// Counts, not positions. The CNC charge depends on how many holes get cut,
/// not where they are, so counts are all pricing needs.
/// </summary>
public record Cutouts(int Sinks = 0, int Cooktops = 0, int FaucetHoles = 0);
