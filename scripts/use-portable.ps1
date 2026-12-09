# 啟用專案內的 portable 執行環境，供 use-node.ps1 與 use-python.ps1 共用。
function Enable-PortableTool {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ToolName,

        [Parameter(Mandatory = $true)]
        [string]$ToolDirectory,

        [Parameter(Mandatory = $true)]
        [string]$PrimaryExecutable,

        [string[]]$PathEntries = @(),

        [string[]]$OptionalExecutables = @()
    )

    $primaryPath = Join-Path -Path $ToolDirectory -ChildPath $PrimaryExecutable

    if (-not (Test-Path $primaryPath)) {
        throw "找不到 $ToolName：$ToolDirectory"
    }

    foreach ($pathEntry in $PathEntries) {
        if (-not ($env:PATH -split ';' -contains $pathEntry)) {
            $env:PATH = "$pathEntry;$env:PATH"
        }
    }

    Write-Host "已啟用專案內的 $ToolName：$ToolDirectory"
    & $primaryPath --version

    foreach ($executable in $OptionalExecutables) {
        if (Test-Path $executable) {
            & $executable --version
        }
    }
}
