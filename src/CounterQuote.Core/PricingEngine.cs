namespace CounterQuote.Core;

/// <summary>
/// Turns pieces into a price.
///
/// This is a "pure" function: no clock, no I/O, no randomness, no state.
/// The same input always gives the same breakdown, which is what makes every
/// test a plain function call. Keep it that way as it grows.
/// </summary>
public static class PricingEngine
{
    public static PriceBreakdown Price(IReadOnlyList<Piece> pieces, decimal pricePerSqFt)
    {
        var lines = new List<QuoteLine>();

        var netSqFt = pieces.Sum(p => p.AreaSqFt);

        // Material: for now just area × price.
        // TODO(Cody): the real formula is netSqFt × (1 + waste) × pricePerSqFt.
        //   Slabs come in fixed sizes (~120" × 72"), so some stone is always scrap.
        //   10% is a common flat allowance. Write the failing test first!
        lines.Add(new QuoteLine(
            Key: "material",
            Label: "Material",
            Quantity: netSqFt,
            Amount: RoundCents(netSqFt * 1.1m * pricePerSqFt)));

        // TODO(Cody): more lines, one test at a time:
        //   - "templating":   a flat fee (one site visit to measure, whatever the size)
        //   - "install":      netSqFt × install rate (crew time scales with stone carried;
        //                     note it's NET area, the crew doesn't install the scrap)
        //   - job minimum:    the total is at least this (a truck roll costs the same
        //                     for a vanity as for a kitchen)
        //
        // Where do those prices come from? Your call for now: more parameters,
        // constants, or a small settings record. (Stage 2 moves them into catalog.json.)

        lines.Add(new QuoteLine(
            Key: "templating",
            Label: "Templating",
            Quantity: pieces.Count() > 0 ? 1 : 0,
            Amount: RoundCents((pieces.Count() > 0 ? 1 : 0) * 250m)));
        lines.Add(new QuoteLine(
            Key: "install",
            Label: "Install",
            Quantity: netSqFt,
            Amount: RoundCents(15m * netSqFt)));

        // Round each line first, then add them up. That way the printed lines always
        // sum to the printed total, which is exactly what a customer checks.
        var total = lines.Sum(l => l.Amount);

        if (total > 0m && total < 1500m)
        {
            var adjustment = 1500m - total;

            lines.Add(new QuoteLine(
                Key: "jobminimum",
                Label: "Job Minimum",
                Quantity: 1,
                Amount: RoundCents(adjustment)));

            total += adjustment;
        }

        return new PriceBreakdown(lines, total);
    }

    /// <summary>
    /// Rounds to cents, with .5 going away from zero ($0.005 becomes $0.01).
    /// .NET's default is banker's rounding (.5 goes to the nearest EVEN digit),
    /// which surprises people on an estimate, so we always say which one we mean.
    /// </summary>
    private static decimal RoundCents(decimal amount) =>
        Math.Round(amount, 2, MidpointRounding.AwayFromZero);
}
