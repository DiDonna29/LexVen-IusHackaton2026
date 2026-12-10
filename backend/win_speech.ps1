param(
    [Parameter(Mandatory=$true)]
    [string]$WavPath
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$resolved = (Resolve-Path -LiteralPath $WavPath).Path
$culture = [System.Globalization.CultureInfo]::GetCultureInfo('es-ES')
$rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine($culture)
$rec.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
$rec.SetInputToWaveFile($resolved)

$parts = New-Object System.Collections.Generic.List[string]
while ($true) {
    $res = $rec.Recognize()
    if (-not $res) { break }
    if ($res.Text) { $parts.Add($res.Text) }
}
$rec.Dispose()

($parts -join " ").Trim()
