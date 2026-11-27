namespace CounterQuote.Core;

/// <summary>
/// One rectangle of stone, measured the way a fabricator says it out loud:
/// "a 10 foot run at standard 25½ depth".
///
/// Length runs along the wall, depth runs away from it. We deliberately avoid
/// Width/Height here; those only make sense once there's a drawing (Stage 3+).
///
/// Everything is <c>decimal</c>, never <c>double</c>: decimal is exact in base 10,
/// so 25.5" stays 25.5" and $0.10 × 3 is exactly $0.30.
///
/// A record (not a class) gives us value equality and <c>with</c> expressions for free,
/// e.g. <c>piece with { LengthIn = 96 }</c>. That pays off later when pieces get edited.
/// </summary>
public record Piece(decimal LengthIn, decimal DepthIn)
{
    /// <summary>144 square inches in a square foot (12 × 12).</summary>
    public decimal AreaSqFt => LengthIn * DepthIn / 144m;
}
