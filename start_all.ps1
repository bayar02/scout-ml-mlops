# ============================================================
#  ScoutVision — Start Everything
#  Starts: Flask API, ML API, Prometheus, Grafana
#  Run: Right-click -> "Run with PowerShell"
# ============================================================

$Root          = $PSScriptRoot
$FlaskDir      = "$Root\flask_backend"
$MonitoringDir = "$Root\monitoring_tools"
$PrometheusDir = "$MonitoringDir\prometheus"
$GrafanaDir    = "$MonitoringDir\grafana"
$ConfigDir     = "$Root\monitoring"

function Wait-Port($port, $name, $maxSeconds=20) {
    $i = 0
    while ($i -lt $maxSeconds) {
        try {
            $null = Invoke-WebRequest "http://localhost:$port" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            Write-Host "  OK  $name on :$port" -ForegroundColor Green
            return $true
        } catch { }
        Start-Sleep -Seconds 1
        $i++
    }
    Write-Host "  !!  $name on :$port did not respond in ${maxSeconds}s" -ForegroundColor Red
    return $false
}

function Is-PortInUse($port) {
    $result = netstat -ano | Select-String ":$port\s"
    return ($null -ne $result)
}

Write-Host "`n===================================================" -ForegroundColor Cyan
Write-Host "  ScoutVision -- Start All Services" -ForegroundColor Cyan
Write-Host "===================================================`n" -ForegroundColor Cyan

# ─── 1. Flask Backend ───────────────────────────────────────
Write-Host "[1/4] Flask Backend (port 5001)..." -ForegroundColor Yellow
if (Is-PortInUse 5001) {
    Write-Host "  --  Already running on :5001" -ForegroundColor Gray
} else {
    Start-Process python -ArgumentList "app.py" `
        -WorkingDirectory $FlaskDir `
        -WindowStyle Minimized
    Wait-Port 5001 "Flask" 25 | Out-Null
}

# ─── 2. ML API ──────────────────────────────────────────────
Write-Host "[2/4] ML API / FastAPI (port 8000)..." -ForegroundColor Yellow
if (Is-PortInUse 8000) {
    Write-Host "  --  Already running on :8000" -ForegroundColor Gray
} else {
    Start-Process python -ArgumentList "-m uvicorn app:app --host 0.0.0.0 --port 8000" `
        -WorkingDirectory $Root `
        -WindowStyle Minimized
    Wait-Port 8000 "ML API" 30 | Out-Null
}

# ─── 3. Prometheus ──────────────────────────────────────────
Write-Host "[3/4] Prometheus (port 9090)..." -ForegroundColor Yellow
if (-not (Test-Path "$PrometheusDir\prometheus.exe")) {
    Write-Host "  !!  prometheus.exe not found. Run start_monitoring.ps1 first." -ForegroundColor Red
} elseif (Is-PortInUse 9090) {
    Write-Host "  --  Already running on :9090" -ForegroundColor Gray
} else {
    Start-Process -FilePath "$PrometheusDir\prometheus.exe" `
        -ArgumentList "--config.file=`"$ConfigDir\prometheus_standalone.yml`"",
                      "--storage.tsdb.path=`"$PrometheusDir\data`"",
                      "--web.enable-lifecycle" `
        -WorkingDirectory $PrometheusDir `
        -WindowStyle Minimized
    Start-Sleep -Seconds 4
    Write-Host "  OK  Prometheus: http://localhost:9090" -ForegroundColor Green
}

# ─── 4. Grafana ─────────────────────────────────────────────
Write-Host "[4/4] Grafana (port 3001)..." -ForegroundColor Yellow
if (-not (Test-Path "$GrafanaDir\bin\grafana-server.exe")) {
    Write-Host "  !!  grafana-server.exe not found. Run start_monitoring.ps1 first." -ForegroundColor Red
} elseif (Is-PortInUse 3001) {
    Write-Host "  --  Already running on :3001" -ForegroundColor Gray
} else {
    Start-Process -FilePath "$GrafanaDir\bin\grafana-server.exe" `
        -ArgumentList "--homepath=`"$GrafanaDir`"",
                      "--config=`"$GrafanaDir\conf\defaults.ini`"",
                      "cfg:server.http_port=3001",
                      "cfg:security.admin_user=admin",
                      "cfg:security.admin_password=scout2024" `
        -WorkingDirectory "$GrafanaDir\bin" `
        -WindowStyle Minimized
    Start-Sleep -Seconds 4
    Write-Host "  OK  Grafana: http://localhost:3001" -ForegroundColor Green
}

# ─── Summary ────────────────────────────────────────────────
Write-Host "`n===================================================" -ForegroundColor Cyan
Write-Host "  All services launched!" -ForegroundColor Green
Write-Host ""
Write-Host "  Flask API   -> http://localhost:5001/api/health" -ForegroundColor White
Write-Host "  ML API      -> http://localhost:8000/health" -ForegroundColor White
Write-Host "  Prometheus  -> http://localhost:9090/targets" -ForegroundColor White
Write-Host "  Grafana     -> http://localhost:3001" -ForegroundColor White
Write-Host ""
Write-Host "  Grafana login : admin / scout2024" -ForegroundColor Yellow
Write-Host "  Dashboard     : Dashboards > Scout ML > Scout ML Monitoring" -ForegroundColor Yellow
Write-Host ""
Write-Host "  To populate charts run:" -ForegroundColor Yellow
Write-Host "  python simulate_traffic.py 10 5" -ForegroundColor White
Write-Host "`n===================================================`n" -ForegroundColor Cyan

# Open browser tabs
Start-Sleep -Seconds 2
Start-Process "http://localhost:9090/targets"
Start-Sleep -Seconds 1
Start-Process "http://localhost:3001"
