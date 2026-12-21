# Rebuilds CLTS_Technical_Solution_Overview.docx from any folder.
#   .\build-solution-overview.ps1            -> rebuild the document only
#   .\build-solution-overview.ps1 -Figures   -> redraw the 7 diagrams first, then rebuild
param([switch]$Figures)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot 'architecture\solution_overview'
if (-not (Test-Path (Join-Path $dir 'node_modules\docx'))) {
    Write-Host 'Installing the docx library (first run only)...'
    Push-Location $dir; try { npm install --no-audit --no-fund } finally { Pop-Location }
}
if ($Figures) {
    python (Join-Path $dir 'figures.py')
    if ($LASTEXITCODE -ne 0) { throw 'figures.py failed' }
}
node (Join-Path $dir 'build.js')
if ($LASTEXITCODE -ne 0) { throw 'build.js failed' }
