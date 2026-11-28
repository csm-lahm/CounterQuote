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

// Serve the React app from wwwroot (Vite builds it there).
// UseDefaultFiles turns a request for "/" into "/index.html"; UseStaticFiles then
// serves it, plus the JS/CSS files it links to.
app.UseDefaultFiles();
app.UseStaticFiles();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/api/catalog", (Catalog c) => c);

app.MapPost("/api/quotes/preview", (Layout layout, Catalog c) =>
{
    // The validator is the gate: check everything first, price only valid layouts.
    // ValidationProblem is a 400 shaped like { title, errors: { layout: [ ...messages ] } },
    // the standard ASP.NET shape, so the frontend can show every message at once.
    var problems = LayoutValidator.Validate(layout, c);
    if (problems.Count > 0)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["layout"] = problems.ToArray(),
        });
    }

    var breakdown = PricingEngine.Price(layout, c);

    return Results.Ok(breakdown);
});

// LAST: any other URL that isn't a file or an API route gets index.html. Later,
// when the app has pages like /quotes/12/print, the browser asks the server for that
// path, and React (not ASP.NET) decides what to show. Without this it would be a 404.
app.MapFallbackToFile("index.html");

app.Run();
