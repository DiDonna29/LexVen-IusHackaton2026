$ErrorActionPreference = "Stop"
$cf = @("cloudflared", "$env:ProgramFiles\cloudflared\cloudflared.exe", "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe") |
    Where-Object { (Get-Command $_ -ErrorAction SilentlyContinue) -or (Test-Path $_) } |
    Select-Object -First 1

if (-not $cf) {
    Write-Host "cloudflared no encontrado. Instálalo con: winget install Cloudflare.cloudflared" -ForegroundColor Red
    exit 1
}

Write-Host "Abriendo túnel HTTPS público hacia http://127.0.0.1:4200 ..." -ForegroundColor Cyan
& $cf tunnel --url http://127.0.0.1:4200 --protocol http2
