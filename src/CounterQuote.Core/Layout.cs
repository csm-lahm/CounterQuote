namespace CounterQuote.Core;

/// <summary>
/// The whole job, as the client sends it: every piece of stone plus the choices
/// that apply to the entire kitchen.
///
/// Why not just a list of pieces? Because material is picked once for the job
/// ("we're doing quartz"), not per piece. More job-level fields (edge profile,
/// backsplash height) will join this record in Stage 3.
/// </summary>
/// <param name="Pieces">The rectangles of stone.</param>
/// <param name="MaterialId">An id from the catalog, e.g. "quartz".</param>
public record Layout(IReadOnlyList<Piece> Pieces, string MaterialId);
