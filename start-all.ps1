# GraahakSaarthi Unified Startup Script
# Launches AI Service (FastAPI :8000), Backend API (Express :5000), and Frontend (Vite :5173)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AiDir = Join-Path $RootDir "ai-service"
$BackendDir = Join-Path $RootDir "backend"

function Test-PortInUse {
  param([int]$Port)
  try {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $conn
  } catch {
    return $false
  }
}

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  GraahakSaarthi - Pre-Flight & Service Startup         " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

# 1. Check MySQL connectivity safely before launching
Write-Host "[1/4] Verifying MySQL database connection..." -ForegroundColor Yellow
Push-Location $BackendDir
try {
  node database/test-connection.js
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] MySQL connection check failed. Verify backend/.env and running MySQL service." -ForegroundColor Red
    exit 1
  }
} finally {
  Pop-Location
}

# 2. Detect port conflicts cleanly
$ports = @(
  @{ Port = 8000; Name = "FastAPI AI Service" },
  @{ Port = 5000; Name = "Express Backend API" },
  @{ Port = 5173; Name = "Vite React Frontend" }
)
foreach ($entry in $ports) {
  if (Test-PortInUse -Port $entry.Port) {
    Write-Host "[WARN] Port $($entry.Port) ($($entry.Name)) is already in use. Close existing listener if reloading." -ForegroundColor DarkYellow
  }
}

# 3. Launch all 3 services in dedicated terminal windows
Write-Host "[2/4] Starting AI Service (port 8000)..." -ForegroundColor Yellow
if (-not (Test-PortInUse -Port 8000)) {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$AiDir'; python -m uvicorn main:app --host 0.0.0.0 --port 8000" -WindowStyle Normal
}

Write-Host "[3/4] Starting Backend API (port 5000)..." -ForegroundColor Yellow
if (-not (Test-PortInUse -Port 5000)) {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BackendDir'; npm.cmd start" -WindowStyle Normal
}

Write-Host "[4/4] Starting Frontend Dev Server (port 5173)..." -ForegroundColor Yellow
if (-not (Test-PortInUse -Port 5173)) {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$RootDir'; npm.cmd run dev" -WindowStyle Normal
}

# 4. Wait briefly for readiness probes
Write-Host "`nWaiting for service readiness checks..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(35)
$aiOk = $false
$beOk = $false
while ((Get-Date) -lt $deadline) {
  if (-not $aiOk) {
    try {
      $r = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2 -ErrorAction Stop
      if ($r.status -eq "OK") { $aiOk = $true }
    } catch {}
  }
  if (-not $beOk) {
    try {
      $r = Invoke-RestMethod -Uri "http://127.0.0.1:5000/api/health" -TimeoutSec 2 -ErrorAction Stop
      if ($r.status -eq "OK") { $beOk = $true }
    } catch {}
  }
  if ($aiOk -and $beOk) { break }
  Start-Sleep -Seconds 2
}

Write-Host "`nService URLs:" -ForegroundColor Green
Write-Host ("  - Frontend UI : http://localhost:5173")
Write-Host ("  - Backend API : http://localhost:5000/api/health  (Ready: $beOk)")
Write-Host ("  - AI Service  : http://localhost:8000/health      (Ready: $aiOk)")
