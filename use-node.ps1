# Activate the project-local portable Node.js for the current PowerShell session.
# Usage: from D:\SPA run  . .\use-node.ps1   (the leading dot is required)
# Then use: node --version / npm --version / npm install ...

$nodeBin = Join-Path -Path $PSScriptRoot -ChildPath 'nodejs'

if (-not (Test-Path (Join-Path $nodeBin 'node.exe'))) {
    throw "Node.js not found at $nodeBin"
}

if (-not ($env:PATH -split ';' -contains $nodeBin)) {
    $env:PATH = "$nodeBin;$env:PATH"
}

Write-Host "Project Node.js activated: $nodeBin"
& (Join-Path $nodeBin 'node.exe') --version
& (Join-Path $nodeBin 'npm.cmd') --version
