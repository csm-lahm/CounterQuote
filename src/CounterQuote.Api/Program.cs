using CounterQuote.Core;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();

builder.Services.AddProblemDetails();

// Send enums as strings ("Finished") instead of numbers (1). Payloads stay readable,
// and reordering the enum can never silently change what a saved quote means.
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

var catalog = Catalog.Load(Path.Combine(AppContext.BaseDirectory, "catalog.json"));
builder.Services.AddSingleton(catalog);

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/api/catalog", (Catalog c) => c);

app.MapPost("/api/quotes/preview", (Layout layout, Catalog c) =>
{
    if (c.FindMaterial(layout.MaterialId) == null)
    {
        return Results.Problem("Invalid MaterialId", statusCode: 400);
    }

    if (c.FindEdgeProfile(layout.EdgeProfileId) == null)
    {
        return Results.Problem("Invalid Edge Profile", statusCode: 400);
    }

    var breakdown = PricingEngine.Price(layout, c);

    return Results.Ok(breakdown);
});

app.Run();
