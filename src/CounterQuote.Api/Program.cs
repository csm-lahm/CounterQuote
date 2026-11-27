using CounterQuote.Core;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();

builder.Services.AddProblemDetails();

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

    var breakdown = PricingEngine.Price(layout, c);

    return Results.Ok(breakdown);
});

app.Run();
