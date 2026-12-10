$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== LEXVEN · MODO PORTABLE PARA PRESENTACION ===" -ForegroundColor Cyan

# 1. Verificar dependencias Python (e instalar desde portable_wheels sin internet si faltan)
$pyCheck = & python -c "import pypdf, PIL" 2>&1
if ($LASTEXITCODE -ne 0 -and (Test-Path "$PSScriptRoot\portable_wheels")) {
    Write-Host "Instalando pypdf y pillow localmente desde portable_wheels/..." -ForegroundColor Yellow
    & python -m pip install --no-index --find-links "$PSScriptRoot\portable_wheels" pypdf pillow
}

# 2. Detectar Ollama local o en carpeta USB adyacente
$ollamaExe = @(
    "$PSScriptRoot\Ollama\ollama.exe",
    "E:\Ollama\ollama.exe",
    "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not (Get-Command ollama -ErrorAction SilentlyContinue) -and $ollamaExe) {
    $env:Path += ";$(Split-Path $ollamaExe -Parent)"
}
if (-not $env:OLLAMA_MODELS) {
    if (Test-Path "$PSScriptRoot\Ollama\models") { $env:OLLAMA_MODELS = "$PSScriptRoot\Ollama\models" }
    elseif (Test-Path "E:\Ollama\models") { $env:OLLAMA_MODELS = "E:\Ollama\models" }
}

if (Get-Command ollama -ErrorAction SilentlyContinue) {
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 1 | Out-Null
        Write-Host "Ollama local activo en puerto 11434." -ForegroundColor Green
    } catch {
        Write-Host "Iniciando Ollama local..." -ForegroundColor Yellow
        Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
        Start-Sleep -Seconds 2
    }
} else {
    Write-Host "Ollama no detectado en este equipo: el sistema operara en modo determinista local BM25." -ForegroundColor DarkYellow
}

# 3. Iniciar Backend Python (que también sirve el frontend compilado en http://localhost:8000)
Write-Host "Iniciando servidor LexVen en http://localhost:8000 ..." -ForegroundColor Cyan
$backend = Start-Process -FilePath "python" -ArgumentList "backend/app.py" -PassThru -NoNewWindow
Start-Sleep -Seconds 2

# 4. Abrir navegador automáticamente
$hasNode = Get-Command npm -ErrorAction SilentlyContinue
if ($hasNode -and (Test-Path "$PSScriptRoot\frontend\node_modules")) {
    Write-Host "Node.js detectado: iniciando servidor Angular en http://localhost:4200 ..." -ForegroundColor Green
    Start-Process "http://localhost:4200"
    try {
        npm --prefix frontend start
    } finally {
        if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
    }
} else {
    Write-Host "Modo autónomo sin Node.js: abriendo http://localhost:8000 ..." -ForegroundColor Green
    Start-Process "http://localhost:8000"
    Write-Host "Presiona Ctrl+C para detener la aplicacion." -ForegroundColor Gray
    try {
        Wait-Process -Id $backend.Id
    } finally {
        if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
    }
}
