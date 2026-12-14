param(
    [int]$Port = 0
)

$ErrorActionPreference = "Stop"

function Test-LocalPort {
    param([int]$CheckPort)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect("127.0.0.1", $CheckPort, $null, $null)
        $connected = $iar.AsyncWaitHandle.WaitOne(250, $false)
        if ($connected) {
            try { $client.EndConnect($iar) } catch {}
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

$cf = @(
    "cloudflared",
    "$PSScriptRoot\cloudflared.exe",
    "$env:ProgramFiles\cloudflared\cloudflared.exe",
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe"
) | Where-Object { (Get-Command $_ -ErrorAction SilentlyContinue) -or (Test-Path $_) } | Select-Object -First 1

if ($Port -le 0) {
    if (Test-LocalPort -CheckPort 4200) {
        $Port = 4200
    } elseif (Test-LocalPort -CheckPort 8000) {
        $Port = 8000
    } else {
        $Port = 8000
        Write-Host "[AVISO] No se detecto servidor activo en 8000 ni 4200; usando puerto $Port." -ForegroundColor Yellow
    }
}

$prevErr = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$tunnelOk = $false

if ($cf) {
    Write-Host "Abriendo tunel HTTPS publico (Cloudflare) hacia http://127.0.0.1:$Port ..." -ForegroundColor Cyan
    & $cf tunnel --url "http://127.0.0.1:$Port" --protocol http2
    if ($LASTEXITCODE -eq 0) { $tunnelOk = $true }
    else {
        Write-Host "[AVISO] Cloudflare Quick Tunnel fallo (codigo $LASTEXITCODE). Probando respaldo SSH (localhost.run)..." -ForegroundColor Yellow
    }
}

if (-not $tunnelOk) {
    $sshCmd = Get-Command ssh -ErrorAction SilentlyContinue
    if ($sshCmd) {
        Write-Host "Abriendo tunel HTTPS publico (Serveo) hacia http://127.0.0.1:$Port ..." -ForegroundColor Cyan
        & $sshCmd.Source -T -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ConnectTimeout=10 -o ServerAliveInterval=30 -R "80:127.0.0.1:$Port" serveo.net
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[AVISO] Serveo no disponible; intentando respaldo localhost.run ..." -ForegroundColor Yellow
            & $sshCmd.Source -T -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ConnectTimeout=10 -o ServerAliveInterval=30 -R "80:127.0.0.1:$Port" nokey@localhost.run
        }
    } else {
        Write-Host "No se encontro cloudflared ni ssh." -ForegroundColor Red
        exit 1
    }
}
$ErrorActionPreference = $prevErr
