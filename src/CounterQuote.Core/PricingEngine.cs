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
            Unit: QuoteUnit.SqFt,
            Amount: RoundCents(netSqFt * (1m + catalog.WastePct) * catalog.FindMaterial(layout.MaterialId).PricePerSqFt)));

        lines.Add(new QuoteLine(
            Key: "templating",
            Label: "Templating",
            Quantity: layout.Pieces.Count() > 0 ? 1 : 0,
            Unit: QuoteUnit.Each,
            Amount: RoundCents((layout.Pieces.Count() > 0 ? 1 : 0) * catalog.TemplatingFee)));

        lines.Add(new QuoteLine(
            Key: "install",
            Label: "Install",
            Quantity: netSqFt,
            Unit: QuoteUnit.SqFt,
            Amount: RoundCents(catalog.InstallPerSqFt * netSqFt)));

        // Edges and splash are billed on EXPOSED length, not full side length: where two
        // pieces meet (the inside corner of an L) is a seam, epoxied flat, never profiled.
        // Splash has no waste because strips are cut from the same slab's offcuts.

        var finishedIn = 0m;
        var splashIn = 0m;
        var sinkCount = 0;
        var cooktopCount = 0;
        var faucetCount = 0;

        EdgeProfile edgeProfile = catalog.FindEdgeProfile(layout.EdgeProfileId);

        foreach (var p in layout.Pieces)
        {
            foreach (var side in Enum.GetValues<Side>())
            {
                switch (p.Edges[side])
                {
                    case EdgeType.Finished:
                        finishedIn += Geometry.ExposedLength(p, side, layout.Pieces);
                        break;
                    case EdgeType.Splash:
                        splashIn += Geometry.ExposedLength(p, side, layout.Pieces);
                        break;
                    case EdgeType.Wall:
                        //no cost
                        break;
                }
            }

            sinkCount += p.Cutouts.Sinks;
            cooktopCount += p.Cutouts.Cooktops;
            faucetCount += p.Cutouts.FaucetHoles;
        }

        if (finishedIn > 0)
        {
            lines.Add(new QuoteLine(
                Key: "edge",
                Label: $"{edgeProfile.Name} Edge",
                Quantity: (finishedIn / 12m),
                Unit: QuoteUnit.LinFt,
                Amount: RoundCents((finishedIn / 12m) * edgeProfile.PricePerLf)));
        }

        if (splashIn > 0)
        {
            lines.Add(new QuoteLine(
                Key: "splash",
                Label: "Splash",
                Quantity: (splashIn * layout.SplashHeightIn) / 144m,
                Unit: QuoteUnit.SqFt,
                Amount: RoundCents((splashIn * layout.SplashHeightIn) / 144m * catalog.FindMaterial(layout.MaterialId).PricePerSqFt)));
        }

        if (sinkCount > 0)
        {
            lines.Add(new QuoteLine(
                Key: "sinks",
                Label: "Sinks",
                Quantity: sinkCount,
                Unit: QuoteUnit.Each,
                Amount: RoundCents(sinkCount * catalog.SinkFee)));
        }

        if (cooktopCount > 0)
        {
            lines.Add(new QuoteLine(
                Key: "cooktops",
                Label: "Cooktops",
                Quantity: cooktopCount,
                Unit: QuoteUnit.Each,
                Amount: RoundCents(cooktopCount * catalog.CooktopFee)));
        }

        if (faucetCount > 0)
        {
            lines.Add(new QuoteLine(
                Key: "faucets",
                Label: "Faucets",
                Quantity: faucetCount,
                Unit: QuoteUnit.Each,
                Amount: RoundCents(faucetCount * catalog.FaucetHoleFee)));
        }

        var total = lines.Sum(l => l.Amount);

        if (total > 0m && total < catalog.JobMinimum)
        {
            var adjustment = catalog.JobMinimum - total;

            lines.Add(new QuoteLine(
                Key: "jobminimum",
                Label: "Job Minimum",
                Quantity: 1,
                Unit: QuoteUnit.None,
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
