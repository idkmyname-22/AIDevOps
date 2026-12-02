using AIDevOps.Api.Data;
using AIDevOps.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
    });
builder.Services.AddOpenApi();

// SQLite-databas
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite("Data Source=aidevops.db"));

// Registrera OllamaService
builder.Services.AddHttpClient<OllamaService>();

// Tillåt anrop från React (Vite)
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var app = builder.Build();

// Skapa SQLite-databasen och alla tabeller (inkl. Users) automatiskt om de saknas
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("FrontendPolicy");
// app.UseHttpsRedirection(); // Avstängd för lokal HTTP-utveckling på port 5000
app.UseAuthorization();
app.MapControllers();

app.Run();