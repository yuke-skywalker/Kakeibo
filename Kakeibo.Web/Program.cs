var builder = WebApplication.CreateBuilder(args);

// Optional: add controllers if you need server-side APIs here
builder.Services.AddControllers();

var app = builder.Build();

app.UseStaticFiles();
app.MapControllers();

// Fallback for client-side routing
app.MapFallbackToFile("index.html");

app.Run();