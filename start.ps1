$ErrorActionPreference = "Stop"

$ollamaExe = @("E:\Ollama\ollama.exe", "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe") |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1
if (-not (Get-Command ollama -ErrorAction SilentlyContinue) -and $ollamaExe) {
    $env:Path += ";$(Split-Path $ollamaExe -Parent)"
}
if (-not $env:OLLAMA_MODELS -and (Test-Path "E:\Ollama\models")) {
    $env:OLLAMA_MODELS = "E:\Ollama\models"
}

if (Get-Command ollama -ErrorAction SilentlyContinue) {
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 1 | Out-Null
        Write-Host "Ollama local ya está activo en puerto 11434." -ForegroundColor Green
    } catch {
        Write-Host "Iniciando demonio local Ollama..." -ForegroundColor Yellow
        Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
        Start-Sleep -Seconds 2
    }
}

Write-Host "Iniciando Backend LexVen (puerto 8000)..." -ForegroundColor Cyan
$backend = Start-Process -FilePath "python" -ArgumentList "backend/app.py" -PassThru -NoNewWindow

try {
    Write-Host "Iniciando Frontend Angular + Phoenix UI (http://localhost:4200)..." -ForegroundColor Green
    npm --prefix frontend start
}
finally {
    if ($backend -and -not $backend.HasExited) {
        Stop-Process -Id $backend.Id -Force
    }
}
