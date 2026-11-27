namespace CounterQuote.Core;

/// <summary>
/// Turns pieces into a price.
///
/// This is a "pure" function: no clock, no I/O, no randomness, no state.
/// The same input always gives the same breakdown, so it's easy to reason about
/// and could run in any host (API, CLI, worker). Keep it that way as it grows.
/// </summary>
public static class PricingEngine
{
    public static PriceBreakdown Price(Layout layout, Catalog catalog)
    {
        if (catalog.FindMaterial(layout.MaterialId) == null)
        {
            throw new Exception("Unknown MaterialId");
        }

        var lines = new List<QuoteLine>();

        var netSqFt = layout.Pieces.Sum(p => p.AreaSqFt);

        lines.Add(new QuoteLine(
            Key: "material",
            Label: "Material",
            Quantity: netSqFt,
            Amount: RoundCents(netSqFt * (1m + catalog.WastePct) * catalog.FindMaterial(layout.MaterialId).PricePerSqFt)));

        lines.Add(new QuoteLine(
            Key: "templating",
            Label: "Templating",
            Quantity: layout.Pieces.Count() > 0 ? 1 : 0,
            Amount: RoundCents((layout.Pieces.Count() > 0 ? 1 : 0) * catalog.TemplatingFee)));

        lines.Add(new QuoteLine(
            Key: "install",
            Label: "Install",
            Quantity: netSqFt,
            Amount: RoundCents(catalog.InstallPerSqFt * netSqFt)));

        var total = lines.Sum(l => l.Amount);

        if (total > 0m && total < catalog.JobMinimum)
        {
            var adjustment = catalog.JobMinimum - total;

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
