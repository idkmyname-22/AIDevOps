# PipeGuard — Pipeline & Model Monitor

Real-time AI pipeline monitoring, latency diagnostics, and automated root-cause analysis built with **ASP.NET Core**, **SignalR**, **React (Vite + TypeScript)**, and **Ollama**.

---

## Architecture Overview

* **Backend (`AIDevOps.Api`)**: ASP.NET Core Web API running on port `5000`, handling pipeline runs, Ollama integration, SQLite/EF Core persistence, authentication, and real-time SignalR broadcasts via `/hubs/pipelines`.
* **Frontend (`aidevops-ui`)**: React + TypeScript + Tailwind CSS dashboard running on port `5173`, featuring live-updating latency graphs with hover crosshairs, run inspection, model registry management, and user access control.
* **AI Runtime (`Ollama`)**: Local LLM engine running on port `11434` for executing pipeline prompts and generating automated failure diagnostics.

---

## Prerequisites

Ensure the following tools are installed before starting:

1. **Ollama** (running locally on port `11434` with at least one model pulled, e.g., `llama3.2:latest`)
2. **.NET 8+ SDK** (for the ASP.NET Core backend)
3. **Node.js 18+ & npm** (for the React + Vite frontend)

---

## How to Start Everything

Open **3 separate PowerShell terminals** and run the commands below in order.

### Terminal 1 — Start Ollama (AI Runtime)

Start the local Ollama server from the project root:

```powershell
PS C:\Users\lugesan.ravindran\AIDevOps> ollama serve
```

*(If Ollama is already running in the Windows system tray, verify your available models with `ollama list` instead.)*

---

### Terminal 2 — Start the ASP.NET Core Backend (Port 5000)

Navigate to the backend API folder and bind Kestrel to `0.0.0.0:5000` so both your PC and mobile devices on the same Wi-Fi network can connect:

```powershell
PS C:\Users\lugesan.ravindran\AIDevOps\AIDevOps.Api> dotnet run --urls "[http://0.0.0.0:5000](http://0.0.0.0:5000)"
```

**Verify it works:**
* Terminal output shows: `Now listening on: http://0.0.0.0:5000`
* SignalR hub is active at: `http://localhost:5000/hubs/pipelines`

---

### Terminal 3 — Start the React Frontend (Port 5173)

Navigate to the frontend UI folder and start Vite with `--host` to expose it on your local network:

```powershell
PS C:\Users\lugesan.ravindran\AIDevOps\aidevops-ui> npm run dev -- --host
```

**Verify it works:**
* **Local (PC):** Open `http://localhost:5173`
* **Network (Mobile / Other devices):** Open the `Network:` URL printed by Vite (e.g., `http://192.168.x.x:5173`)

---

## Cross-Device Sync (PC & Mobile)

1. Connect your mobile phone or second device to the **same Wi-Fi network** as your PC.
2. Open the **Network URL** (`http://<YOUR-PC-IP>:5173`) in your mobile browser.
3. Both devices synchronize automatically via **SignalR** — triggering a pipeline run on one device updates the latency chart and status across all connected screens in real time.

---

## Troubleshooting

* **Mobile device cannot connect to port `5000` or `5173`:**
  * Ensure your Windows Wi-Fi profile is set to **Private** (not Public).
  * Allow inbound TCP connections on ports `5000` and `5173` (or allow `dotnet.exe` and `node.exe`) in Windows Defender Firewall.
* **Runtime shows `offline` in the dashboard:**
  * Verify Ollama is running in Terminal 1 (`ollama serve`) and listening on `http://localhost:11434`.

---

## Quick Reference

| Service | Directory (`cd` here first) | Command | Port |
| :--- | :--- | :--- | :--- |
| **Ollama** | `C:\Users\lugesan.ravindran\AIDevOps` | `ollama serve` | `11434` |
| **Backend API** | `C:\Users\lugesan.ravindran\AIDevOps\AIDevOps.Api` | `dotnet run --urls "http://0.0.0.0:5000"` | `5000` |
| **Frontend UI** | `C:\Users\lugesan.ravindran\AIDevOps\aidevops-ui` | `npm run dev -- --host` | `5173` |