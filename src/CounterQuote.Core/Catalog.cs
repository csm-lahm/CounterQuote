using System.Text.Json;

namespace CounterQuote.Core;

/// <summary>
/// One material a shop sells, e.g. { "id": "quartz", "name": "Quartz", "pricePerSqFt": 75 }.
/// The Id is what layouts refer to; the Name is what a customer reads.
/// </summary>
public record Material(string Id, string Name, decimal PricePerSqFt);

/// <summary>
/// The shop's price book. In StoneApp terms this is a "price book": prices live in
/// data, not code, so a shop can change them without calling a developer.
///
/// It's loaded once at startup from catalog.json and then passed INTO the pricing
/// engine as a parameter. The engine never reads files itself, which keeps it pure.
/// </summary>
public record Catalog(
    IReadOnlyList<Material> Materials,
    decimal WastePct,
    decimal TemplatingFee,
    decimal InstallPerSqFt,
    decimal JobMinimum)
{
    /// <summary>Looks up a material by id, or null if the price book doesn't have it.</summary>
    public Material? FindMaterial(string id) =>
        Materials.FirstOrDefault(m => m.Id == id);

    /// <summary>
    /// Reads a catalog from a JSON file.
    ///
    /// JsonSerializerDefaults.Web means camelCase names and case-insensitive matching:
    /// "pricePerSqFt" in the file maps to PricePerSqFt here. The API uses the same
    /// settings, so the price book file and the HTTP payloads look alike.
    /// </summary>
    public static Catalog Load(string path)
    {
        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<Catalog>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))
            ?? throw new InvalidOperationException($"Catalog file '{path}' is empty.");
    }
}
