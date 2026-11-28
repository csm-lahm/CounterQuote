namespace CounterQuote.Core;

/// <summary>
/// The whole job, as the client sends it: every piece of stone plus the choices
/// that apply to the entire kitchen. Material, edge profile and splash height are
/// picked once per job ("quartz, bullnose, standard 4-inch splash"), not per piece.
/// </summary>
/// <param name="MaterialId">An id from the catalog, e.g. "quartz".</param>
/// <param name="EdgeProfileId">An id from the catalog, e.g. "bullnose". Applies to every Finished edge.</param>
/// <param name="SplashHeightIn">How tall the backsplash strip is. 4" is standard.</param>
public record Layout(
    IReadOnlyList<Piece> Pieces,
    string MaterialId,
    string EdgeProfileId = "eased",
    decimal SplashHeightIn = 4m);
