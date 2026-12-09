# Activate the project-local portable Python for the current PowerShell session.
# Usage: from D:\SPA run  . .\use-python.ps1   (the leading dot is required)
# Then use: python --version / pip --version / pip install ...

$pythonBin = Join-Path -Path $PSScriptRoot -ChildPath 'python'
$pythonScripts = Join-Path -Path $pythonBin -ChildPath 'Scripts'

if (-not (Test-Path (Join-Path $pythonBin 'python.exe'))) {
    throw "Python not found at $pythonBin"
}

foreach ($path in @($pythonBin, $pythonScripts)) {
    if (-not ($env:PATH -split ';' -contains $path)) {
        $env:PATH = "$path;$env:PATH"
    }
}

Write-Host "Project Python activated: $pythonBin"
& (Join-Path $pythonBin 'python.exe') --version

$pip = Join-Path $pythonScripts 'pip.exe'
if (Test-Path $pip) {
    & $pip --version
}
