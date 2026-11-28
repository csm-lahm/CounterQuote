namespace CounterQuote.Core;

/// <summary>
/// One line on the customer's estimate, e.g. "Material, 21.25 sq ft, $1,593.75".
/// </summary>
/// <param name="Key">
/// A stable id like "material" or "install". Tests (and later the UI) find a line by
/// its Key, so the Label can be reworded without breaking anything.
/// </param>
/// <param name="Label">The human-readable text the customer sees.</param>
/// <param name="Quantity">How much is being charged for, measured in <paramref name="Unit"/>.</param>
/// <param name="Unit">What Quantity counts, so a reader never has to guess.</param>
/// <param name="Amount">Dollars for this line, already rounded to cents.</param>
public record QuoteLine(string Key, string Label, decimal Quantity, QuoteUnit Unit, decimal Amount);

/// <summary>
/// The unit a line's Quantity is measured in. Sent to the browser as a string
/// ("SqFt", "Each", ...), which decides how to display it.
/// </summary>
public enum QuoteUnit
{
    SqFt,    // area: material, install, splash
    LinFt,   // length: edge profiles
    Each,    // a count: templating visits, sinks, cooktops, faucet holes
    None,    // no meaningful quantity, e.g. the job minimum adjustment
}

/// <summary>
/// The full result of pricing a job: the itemized lines plus the total.
/// Customers read lines, not just a number, which is why the engine returns this
/// instead of a bare decimal.
/// </summary>
public record PriceBreakdown(IReadOnlyList<QuoteLine> Lines, decimal Total);
