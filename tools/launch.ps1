$ErrorActionPreference = 'Stop'
$testDir = Join-Path $env:RUNNER_TEMP 'test-sillage'
$archive = Get-Item 'release/*-portable.zip'
Expand-Archive -LiteralPath $archive.FullName -DestinationPath $testDir
$folder = Join-Path $testDir 'Sillage'
$p = Start-Process -FilePath (Join-Path $folder 'Sillage.exe') -WorkingDirectory $folder -PassThru
try {
    for ($i = 0; $i -lt 45; $i++) {
        Start-Sleep -Seconds 1
        $p.Refresh()
        if ($p.HasExited) { throw "Arrêt du programme ($($p.ExitCode))." }
        if ($p.MainWindowHandle -ne 0 -and $p.Responding) {
            $web = Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe' AND ParentProcessId=$($p.Id)"
            if ($web) {
                Start-Sleep -Seconds 4
                $p.Refresh()
                if ($p.HasExited -or !$p.Responding -or $p.MainWindowHandle -eq 0) { throw "La fenêtre s'est fermée ou ne répond plus." }
                Write-Host "Lancement vérifié avec WebView2 sous Windows x64."
                return
            }
        }
    }
    throw "Fenêtre Sillage et processus WebView2 introuvables après 45 secondes."
} finally {
    if (!$p.HasExited) {
        $null = $p.CloseMainWindow()
        if (!$p.WaitForExit(5000)) { $p.Kill() }
    }
}
