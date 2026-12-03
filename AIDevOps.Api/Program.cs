using AIDevOps.Api.Data;
using AIDevOps.Api.Hubs;
using AIDevOps.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Lyssna på alla nätverksgränssnitt så mobilen kan ansluta via datorns IP
builder.WebHost.UseUrls("http://0.0.0.0:5000");

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
    });
builder.Services.AddOpenApi();
builder.Services.AddSignalR();

// SQLite-databas
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite("Data Source=aidevops.db"));

// Registrera OllamaService
builder.Services.AddHttpClient<OllamaService>();

// Tillåt anrop (inkl. WebSockets för SignalR) från både dator och mobil
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

var app = builder.Build();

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
app.UseAuthorization();

app.MapControllers();
app.MapHub<PipelineHub>("/hubs/pipelines");

app.Run();