param(
    [switch]$WithTunnel,
    [int]$Port = 8000,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  LEXVEN - Asistente Juridico Local (Modo Portable)" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

function Test-RealPython {
    param([string]$ExePath, [string[]]$PrefixArgs = @())
    if (-not $ExePath) { return $null }
    if ($ExePath -like "*\WindowsApps\*") { return $null }
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $resolved = & $ExePath @PrefixArgs -c "import sys; print(sys.executable) if sys.version_info >= (3, 10) else sys.exit(2)" 2>$null
        if ($LASTEXITCODE -eq 0 -and $resolved) {
            $firstLine = ($resolved | Select-Object -First 1).ToString().Trim()
            if ($firstLine -and (Test-Path $firstLine)) {
                return $firstLine
            }
        }
    } catch {
    } finally {
        $ErrorActionPreference = $prev
    }
    return $null
}

function Resolve-Python {
    $localCandidates = @(
        "$PSScriptRoot\.venv\Scripts\python.exe",
        "$PSScriptRoot\venv\Scripts\python.exe",
        "$PSScriptRoot\python\python.exe"
    )
    foreach ($cand in $localCandidates) {
        if (Test-Path $cand) {
            $ok = Test-RealPython -ExePath $cand
            if ($ok) { return $ok }
        }
    }

    $cmdPy = Get-Command python -ErrorAction SilentlyContinue
    if ($cmdPy) {
        $ok = Test-RealPython -ExePath $cmdPy.Source
        if ($ok) { return $ok }
    }

    $cmdPyLauncher = Get-Command py -ErrorAction SilentlyContinue
    if ($cmdPyLauncher) {
        $ok = Test-RealPython -ExePath $cmdPyLauncher.Source -PrefixArgs @("-3")
        if ($ok) { return $ok }
    }

    $searchRoots = @(
        "$env:LOCALAPPDATA\Programs\Python\Python3*\python.exe",
        "$env:ProgramFiles\Python3*\python.exe",
        "C:\Python3*\python.exe"
    )
    foreach ($pattern in $searchRoots) {
        $found = Get-ChildItem -Path $pattern -ErrorAction SilentlyContinue | Sort-Object FullName -Descending
        foreach ($item in $found) {
            $ok = Test-RealPython -ExePath $item.FullName
            if ($ok) { return $ok }
        }
    }

    return $null
}

function Test-PortInUse {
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

function Get-FreePort {
    param([int]$StartPort = 8000)
    for ($p = $StartPort; $p -lt ($StartPort + 20); $p++) {
        if (-not (Test-PortInUse -CheckPort $p)) {
            return $p
        }
    }
    return $StartPort
}

# 1. Resolver Python 3.10+
$pythonExe = Resolve-Python
if (-not $pythonExe) {
    Write-Host "[ERROR] No se detecto Python 3.10 o superior en este equipo." -ForegroundColor Red
    Write-Host "Instala Python desde https://www.python.org/downloads/ (marca 'Add Python to PATH')" -ForegroundColor Yellow
    Write-Host "o coloca una carpeta 'python\' portable junto a este script." -ForegroundColor Yellow
    exit 1
}
Write-Host "[OK] Python detectado: $pythonExe" -ForegroundColor Green

# 2. Verificar/instalar dependencias Python (modo offline portable_wheels + fallback directo wheel)
$wheelsDir = "$PSScriptRoot\portable_wheels"
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"

& $pythonExe -c "import pypdf" 2>$null
if ($LASTEXITCODE -ne 0) {
    if (Test-Path $wheelsDir) {
        Write-Host "[INFO] Instalando pypdf localmente desde portable_wheels/..." -ForegroundColor Yellow
        & $pythonExe -m pip install --quiet --no-index --find-links "$wheelsDir" pypdf 2>$null
        if ($LASTEXITCODE -ne 0) {
            & $pythonExe -m pip install --quiet --user --no-index --find-links "$wheelsDir" pypdf 2>$null
        }
    }
    & $pythonExe -c "import pypdf" 2>$null
    if ($LASTEXITCODE -ne 0 -and (Test-Path $wheelsDir)) {
        $pypdfWhl = Get-ChildItem -Path $wheelsDir -Filter "pypdf-*.whl" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($pypdfWhl) {
            Write-Host "[INFO] Cargando pypdf directamente desde wheel portable..." -ForegroundColor Yellow
            if ($env:PYTHONPATH) {
                $env:PYTHONPATH = "$($pypdfWhl.FullName);$env:PYTHONPATH"
            } else {
                $env:PYTHONPATH = $pypdfWhl.FullName
            }
        }
    }
}

& $pythonExe -c "import pypdf" 2>$null
if ($LASTEXITCODE -ne 0) {
    $ErrorActionPreference = $prevPref
    Write-Host "[ERROR] No se pudo cargar el modulo 'pypdf' requerido por el backend." -ForegroundColor Red
    exit 1
}

# Pillow es opcional (mejora preprocesado OCR). No debe abortar si la version de Python no coincide con el wheel.
& $pythonExe -c "import PIL" 2>$null
if ($LASTEXITCODE -ne 0 -and (Test-Path $wheelsDir)) {
    & $pythonExe -m pip install --quiet --no-index --find-links "$wheelsDir" pillow 2>$null
    if ($LASTEXITCODE -ne 0) {
        & $pythonExe -m pip install --quiet --user --no-index --find-links "$wheelsDir" pillow 2>$null
    }
}
$ErrorActionPreference = $prevPref

# 3. Detectar Ollama local o en carpeta USB/portable adyacente
$ollamaCandidates = @(
    "$PSScriptRoot\Ollama\ollama.exe",
    "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe",
    "$env:ProgramFiles\Ollama\ollama.exe",
    "D:\Ollama\ollama.exe",
    "E:\Ollama\ollama.exe",
    "F:\Ollama\ollama.exe"
)
$ollamaExe = $ollamaCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not (Get-Command ollama -ErrorAction SilentlyContinue) -and $ollamaExe) {
    $env:Path += ";$(Split-Path $ollamaExe -Parent)"
}
if (-not $env:OLLAMA_MODELS) {
    foreach ($mDir in @("$PSScriptRoot\Ollama\models", "D:\Ollama\models", "E:\Ollama\models", "F:\Ollama\models")) {
        if (Test-Path $mDir) {
            $env:OLLAMA_MODELS = $mDir
            break
        }
    }
}

if (Get-Command ollama -ErrorAction SilentlyContinue) {
    $ollamaReady = $false
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null
        $ollamaReady = $true
        Write-Host "[OK] Ollama local activo en puerto 11434." -ForegroundColor Green
    } catch {
        Write-Host "[INFO] Iniciando Ollama local..." -ForegroundColor Yellow
        Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
        for ($i = 0; $i -lt 12; $i++) {
            Start-Sleep -Milliseconds 500
            try {
                Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 1 | Out-Null
                $ollamaReady = $true
                break
            } catch {}
        }
        if ($ollamaReady) {
            Write-Host "[OK] Ollama local iniciado correctamente." -ForegroundColor Green
        } else {
            Write-Host "[AVISO] Ollama esta iniciando en segundo plano; si aun no responde, operara BM25 hasta estar listo." -ForegroundColor DarkYellow
        }
    }
} else {
    Write-Host "[INFO] Ollama no detectado: LexVen operara en modo determinista local BM25." -ForegroundColor DarkYellow
}

# 4. Verificar SPA compilada y elegir puerto libre
$distIndex = "$PSScriptRoot\frontend\dist\frontend\browser\index.html"
$hasDist = Test-Path $distIndex
$activePort = Get-FreePort -StartPort $Port
if ($activePort -ne $Port) {
    Write-Host "[AVISO] El puerto $Port estaba ocupado; usando puerto $activePort." -ForegroundColor Yellow
}

$env:HOST = "0.0.0.0"
$env:PORT = "$activePort"

Write-Host "[INFO] Iniciando servidor LexVen en http://127.0.0.1:$activePort ..." -ForegroundColor Cyan
$backend = Start-Process -FilePath $pythonExe -ArgumentList "backend/app.py" -WorkingDirectory $PSScriptRoot -PassThru -NoNewWindow

$appUrl = "http://127.0.0.1:$activePort"
$healthy = $false
for ($i = 0; $i -lt 40; $i++) {
    if ($backend.HasExited) { break }
    try {
        $resp = Invoke-RestMethod -Uri "$appUrl/api/health" -TimeoutSec 4
        if ($resp.status -eq "ok") {
            $healthy = $true
            break
        }
    } catch {}
    Start-Sleep -Milliseconds 350
}

if (-not $healthy) {
    Write-Host "[ERROR] El backend LexVen no respondio a tiempo en $appUrl." -ForegroundColor Red
    if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
    exit 1
}

Write-Host "[OK] LexVen listo en $appUrl" -ForegroundColor Green

try {
    if ($hasDist) {
        if (-not $NoBrowser) {
            Start-Process $appUrl
        }
        if ($WithTunnel) {
            $cf = @(
                "cloudflared",
                "$PSScriptRoot\cloudflared.exe",
                "$env:ProgramFiles\cloudflared\cloudflared.exe",
                "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
                "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe"
            ) | Where-Object { (Get-Command $_ -ErrorAction SilentlyContinue) -or (Test-Path $_) } | Select-Object -First 1

            $prevErr = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            $tunnelRan = $false

            if ($cf) {
                Write-Host "[INFO] Abriendo tunel HTTPS publico (Cloudflare) hacia $appUrl ..." -ForegroundColor Cyan
                Write-Host "Presiona Ctrl+C para cerrar el tunel y el servidor." -ForegroundColor Gray
                & $cf tunnel --url $appUrl --protocol http2
                if ($LASTEXITCODE -eq 0) { $tunnelRan = $true }
                else {
                    Write-Host "[AVISO] Cloudflare Quick Tunnel fallo o alcanzo limite (codigo $LASTEXITCODE). Intentando respaldo SSH (localhost.run)..." -ForegroundColor Yellow
                }
            } else {
                Write-Host "[INFO] cloudflared no detectado; intentando tunel HTTPS via SSH (localhost.run)..." -ForegroundColor Yellow
            }

            if (-not $tunnelRan) {
                $sshCmd = Get-Command ssh -ErrorAction SilentlyContinue
                if ($sshCmd) {
                    Write-Host "[INFO] Abriendo tunel HTTPS publico (Serveo) hacia $appUrl ..." -ForegroundColor Cyan
                    Write-Host "Presiona Ctrl+C para cerrar el tunel y el servidor." -ForegroundColor Gray
                    & $sshCmd.Source -T -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ConnectTimeout=10 -o ServerAliveInterval=30 -R "80:127.0.0.1:$activePort" serveo.net
                    if ($LASTEXITCODE -ne 0) {
                        Write-Host "[AVISO] Serveo no disponible; intentando respaldo localhost.run ..." -ForegroundColor Yellow
                        & $sshCmd.Source -T -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ConnectTimeout=10 -o ServerAliveInterval=30 -R "80:127.0.0.1:$activePort" nokey@localhost.run
                    }
                } else {
                    Write-Host "[AVISO] No se encontro cloudflared ni ssh." -ForegroundColor Yellow
                }
            }
            $ErrorActionPreference = $prevErr

            if ($backend -and -not $backend.HasExited) {
                Write-Host "[INFO] El servidor local sigue activo en $appUrl. Presiona Ctrl+C para detener." -ForegroundColor Gray
                Wait-Process -Id $backend.Id
            }
        } else {
            Write-Host "Modo portable activo (sin necesidad de Node.js)." -ForegroundColor Green
            Write-Host "Presiona Ctrl+C o cierra esta ventana para detener LexVen." -ForegroundColor Gray
            Wait-Process -Id $backend.Id
        }
    } else {
        $hasNode = Get-Command npm -ErrorAction SilentlyContinue
        if ($hasNode -and (Test-Path "$PSScriptRoot\frontend\node_modules")) {
            Write-Host "[INFO] frontend/dist no encontrado; iniciando Angular dev server en http://localhost:4200 ..." -ForegroundColor Yellow
            if (-not $NoBrowser) {
                Start-Process "http://localhost:4200"
            }
            npm --prefix frontend start
        } else {
            Write-Host "[ERROR] No existe frontend/dist/frontend/browser ni Node.js con node_modules." -ForegroundColor Red
            exit 1
        }
    }
} finally {
    if ($backend -and -not $backend.HasExited) {
        Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
    }
}
