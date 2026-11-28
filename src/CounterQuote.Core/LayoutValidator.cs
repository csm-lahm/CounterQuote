namespace CounterQuote.Core;

/// <summary>
/// The gate in front of the pricing engine. Anyone can post a layout, so someone
/// will post a bad one: two pieces stacked on top of each other, a 900" run, three
/// sinks in a 30" vanity.
///
/// Three design choices worth knowing:
///   - Errors are DATA, not exceptions. A bad layout is an expected outcome, so this
///     returns a list. An empty list means valid.
///   - Collect EVERY problem, don't stop at the first. A salesperson fixes three
///     things in one pass instead of three round trips.
///   - Name pieces by their Name ("Island and Back run overlap."), not "piece[2]",
///     so the message is something a salesperson can act on.
///
/// Same shape as FluentValidation in front of a command handler, minus the dependency.
/// Because this runs first, the engine can assume its input is valid and stay simple.
/// </summary>
public static class LayoutValidator
{
    public static IReadOnlyList<string> Validate(Layout layout, Catalog catalog)
    {
        var problems = new List<string>();

        // --- Job-level rules ---

        // An old quote or a bad client could send an id the price book has dropped.
        if (catalog.FindMaterial(layout.MaterialId) is null)
            problems.Add($"Unknown material '{layout.MaterialId}'.");

        if (catalog.FindEdgeProfile(layout.EdgeProfileId) is null)
            problems.Add($"Unknown edge profile '{layout.EdgeProfileId}'.");

        // 4" is standard; full-height splash tops out around 48".
        if (layout.SplashHeightIn < 0 || layout.SplashHeightIn > catalog.MaxSplashHeightIn)
        {
            problems.Add($"Backsplash height must be between 0\" and {catalog.MaxSplashHeightIn}\"");
        }

        // No kitchen needs more than ~24 pieces, and the cap bounds the pairwise
        // overlap check below (24 pieces = 276 pairs).
        if (layout.Pieces.Count > catalog.MaxPieceCount)
        {
            problems.Add($"Cannot have more than {catalog.MaxPieceCount} Pieces");
        }

        // Seams and, later, the editor key on piece ids.
        if (layout.Pieces.GroupBy(p => p.Id).Any(g => g.Count() > 1))
        {
            problems.Add("Each Piece must have a unique Id");
        }

        // --- Per-piece rules ---

        foreach (var p in layout.Pieces)
        {
            // Fall back to the id if the client didn't send a name.
            var name = string.IsNullOrWhiteSpace(p.Name) ? p.Id : p.Name;

            // The geometry assumes axis-aligned rectangles.
            if (p.Rotation is not (0 or 90))
                problems.Add($"{name}: rotation must be 0 or 90.");

            // 20 ft is past any slab; longer runs are seamed pieces.
            if (p.LengthIn <= 0 || p.LengthIn > catalog.MaxSideLengthIn)
            {
                problems.Add($"{name}: length must be between 0\" and {catalog.MaxSideLengthIn}\"");
            }

            if (p.DepthIn <= 0 || p.DepthIn > catalog.MaxSideLengthIn)
            {
                problems.Add($"{name}: depth must be between 0\" and {catalog.MaxSideLengthIn}\"");
            }

            // A sink base cabinet is typically 30–36" wide, so each sink or cooktop needs
            // about 30" of run. Five faucet holes is the realistic max: faucet, sprayer,
            // soap, air gap, filter.
            //
            // Only check the fit when it can say something useful: there's at least one
            // sink or cooktop, the length is valid (a bad length was already reported
            // above), and no count is negative (reported below).
            var sinks = p.Cutouts.Sinks;
            var cooktops = p.Cutouts.Cooktops;
            var lengthIsValid = p.LengthIn > 0 && p.LengthIn <= catalog.MaxSideLengthIn;
            var countsAreValid = sinks >= 0 && cooktops >= 0;

            if (sinks + cooktops > 0 && lengthIsValid && countsAreValid
                && (sinks + cooktops) * catalog.SinkCooktopMinLengthIn > p.LengthIn)
            {
                // Name only the cutouts that exist: "2 sinks", "1 cooktop",
                // or "1 sink and 1 cooktop".
                var parts = new List<string>();
                if (sinks > 0) parts.Add(Count(sinks, "sink"));
                if (cooktops > 0) parts.Add(Count(cooktops, "cooktop"));

                problems.Add($"{name}: {string.Join(" and ", parts)} won't fit in {p.LengthIn}\" " +
                             $"(each needs about {catalog.SinkCooktopMinLengthIn}\").");
            }

            if (p.Cutouts.FaucetHoles > catalog.MaxFaucetHolesPerPiece)
            {
                problems.Add($"{p.Name}: Cannot fit more than {catalog.MaxFaucetHolesPerPiece} faucet holes in a single Piece");
            }

            if (p.Cutouts.Sinks < 0 || p.Cutouts.Cooktops < 0 || p.Cutouts.FaucetHoles < 0)
            {
                problems.Add($"{p.Name}: Cannot have negative cutouts in Pieces");
            }
        }

        // --- Rules between pieces ---

        // Overlapping stone would be billed twice. Pieces sharing an edge are fine: that's a
        // seam. Each pair is checked once (j starts at i + 1).
        for (int i = 0; i < layout.Pieces.Count; i++)
        {
            for (int j = i + 1; j < layout.Pieces.Count; j++)
            {
                if (Geometry.Overlaps(layout.Pieces[i], layout.Pieces[j]))
                {
                    problems.Add($"{layout.Pieces[i].Name} and {layout.Pieces[j].Name} overlap");
                }
            }
        }

        return problems;
    }

    /// <summary>"1 sink", "2 sinks": the count with a singular or plural noun.</summary>
    private static string Count(int n, string noun) => n == 1 ? $"1 {noun}" : $"{n} {noun}s";
}
