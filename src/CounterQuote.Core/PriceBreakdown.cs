namespace CounterQuote.Core;

/// <summary>
/// One line on the customer's estimate, e.g. "Material, 21.25 sq ft, $1,593.75".
/// </summary>
/// <param name="Key">
/// A stable id like "material" or "install". Tests (and later the UI) find a line by
/// its Key, so the Label can be reworded without breaking anything.
/// </param>
/// <param name="Label">The human-readable text the customer sees.</param>
/// <param name="Quantity">What's being charged for (sq ft, a count, etc.).</param>
/// <param name="Amount">Dollars for this line, already rounded to cents.</param>
public record QuoteLine(string Key, string Label, decimal Quantity, decimal Amount);

/// <summary>
/// The full result of pricing a job: the itemized lines plus the total.
/// Customers read lines, not just a number, which is why the engine returns this
/// instead of a bare decimal.
/// </summary>
public record PriceBreakdown(IReadOnlyList<QuoteLine> Lines, decimal Total);
