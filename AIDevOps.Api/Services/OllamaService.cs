using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace AIDevOps.Api.Services;

public class OllamaService
{
    private readonly HttpClient _httpClient;
    private const string BaseUrl = "http://localhost:11434";

    public OllamaService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    // 1. Kör en prompt mot en specifik Ollama-modell och returnera svar + latens
    public async Task<(bool Success, string Response, double DurationSeconds, string? ErrorMessage)> GenerateAsync(
        string modelName,
        string prompt,
        double temperature,
        bool requireJson)
    {
        var sw = Stopwatch.StartNew();
        try
        {
            var requestBody = new Dictionary<string, object>
            {
                ["model"] = modelName,
                ["prompt"] = prompt,
                ["stream"] = false,
                ["options"] = new { temperature }
            };

            if (requireJson)
            {
                requestBody["format"] = "json";
            }

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync($"{BaseUrl}/api/generate", content);
            sw.Stop();
            var duration = Math.Round(sw.Elapsed.TotalSeconds, 2);

            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync();
                return (false, string.Empty, duration, $"Ollama HTTP {(int)response.StatusCode}: {err}");
            }

            var responseString = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(responseString);
            var output = doc.RootElement.TryGetProperty("response", out var respProp)
                ? respProp.GetString() ?? string.Empty
                : string.Empty;

            return (true, output, duration, null);
        }
        catch (Exception ex)
        {
            sw.Stop();
            return (false, string.Empty, Math.Round(sw.Elapsed.TotalSeconds, 2), ex.Message);
        }
    }

    // 2. Automatisk AI Root-Cause Diagnostics när en körning misslyckas
    public async Task<(string RootCause, string Recommendation)> DiagnoseFailureAsync(
        string diagnosticModel,
        string pipelineName,
        string modelUsed,
        double temperature,
        string errorMessage,
        string rawOutput)
    {
        var diagnosticPrompt =
            $"You are an LLMOps diagnostic assistant. Pipeline '{pipelineName}' failed using model '{modelUsed}' (temperature={temperature}). " +
            $"Error: {errorMessage}. Raw output: {rawOutput}. " +
            "Return ONLY a JSON object with two string keys: \"rootCause\" and \"recommendation\".";

        var result = await GenerateAsync(diagnosticModel, diagnosticPrompt, 0.1, requireJson: true);

        if (result.Success && !string.IsNullOrWhiteSpace(result.Response))
        {
            try
            {
                using var doc = JsonDocument.Parse(result.Response);
                var rootCause = doc.RootElement.TryGetProperty("rootCause", out var rc)
                    ? rc.GetString() ?? errorMessage
                    : errorMessage;
                var recommendation = doc.RootElement.TryGetProperty("recommendation", out var rec)
                    ? rec.GetString() ?? "Lower temperature or verify JSON schema prompt instructions."
                    : "Lower temperature or verify JSON schema prompt instructions.";

                return (rootCause, recommendation);
            }
            catch
            {
                // Fallback om diagnostikmodellen inte svarade med giltig JSON
            }
        }

        return (
            $"Execution failed: {errorMessage}",
            "Check Ollama runtime status, model availability, or lower temperature."
        );
    }

    // 3. Hämta lista med lokalt installerade modellnamn
    public async Task<List<string>> GetLocalModelsAsync()
    {
        try
        {
            var res = await _httpClient.GetAsync($"{BaseUrl}/api/tags");
            if (!res.IsSuccessStatusCode) return new List<string>();

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
            var list = new List<string>();
            if (doc.RootElement.TryGetProperty("models", out var models))
            {
                foreach (var m in models.EnumerateArray())
                {
                    if (m.TryGetProperty("name", out var nameProp))
                    {
                        var name = nameProp.GetString();
                        if (!string.IsNullOrWhiteSpace(name)) list.Add(name);
                    }
                }
            }
            return list;
        }
        catch
        {
            return new List<string>();
        }
    }

    // 4. Hälsokontroll & svarstid för Ollama (Dashboard, Pipelines & Settings)
    public async Task<(bool IsConnected, long LatencyMs)> CheckHealthAsync()
    {
        var sw = Stopwatch.StartNew();
        try
        {
            var res = await _httpClient.GetAsync($"{BaseUrl}/api/tags");
            sw.Stop();
            return (res.IsSuccessStatusCode, sw.ElapsedMilliseconds);
        }
        catch
        {
            sw.Stop();
            return (false, sw.ElapsedMilliseconds);
        }
    }

    // 5. Detaljerad modellista med storlek och kvantisering (Model Registry)
    public async Task<List<object>> GetDetailedModelsAsync()
    {
        try
        {
            var res = await _httpClient.GetAsync($"{BaseUrl}/api/tags");
            if (!res.IsSuccessStatusCode) return new List<object>();

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
            var list = new List<object>();
            if (doc.RootElement.TryGetProperty("models", out var models))
            {
                foreach (var m in models.EnumerateArray())
                {
                    var name = m.GetProperty("name").GetString() ?? "";
                    var sizeBytes = m.TryGetProperty("size", out var s) ? s.GetInt64() : 0L;
                    var quant = "N/A";
                    if (m.TryGetProperty("details", out var details) &&
                        details.TryGetProperty("quantization_level", out var q))
                    {
                        quant = q.GetString() ?? "N/A";
                    }
                    list.Add(new { name, sizeBytes, quantization = quant });
                }
            }
            return list;
        }
        catch
        {
            return new List<object>();
        }
    }

    // 6. Ladda ner (Pull) ny modell i Ollama
    public async Task<bool> PullModelAsync(string modelName)
    {
        var payload = JsonSerializer.Serialize(new { name = modelName, stream = false });
        var content = new StringContent(payload, Encoding.UTF8, "application/json");
        var res = await _httpClient.PostAsync($"{BaseUrl}/api/pull", content);
        return res.IsSuccessStatusCode;
    }

    // 7. Ta bort modell från Ollama
    public async Task<bool> DeleteModelAsync(string modelName)
    {
        var req = new HttpRequestMessage(HttpMethod.Delete, $"{BaseUrl}/api/delete")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(new { name = modelName }),
                Encoding.UTF8,
                "application/json")
        };
        var res = await _httpClient.SendAsync(req);
        return res.IsSuccessStatusCode;
    }
}