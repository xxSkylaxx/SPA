# 啟用專案內的 portable Node.js，只在目前的 PowerShell 工作階段生效。
# 用法：在 D:\SPA 執行  . .\use-node.ps1   （前面的點不可省略）
# 之後可用：node --version / npm --version / npm install ...

. (Join-Path $PSScriptRoot 'scripts\use-portable.ps1')

$nodeBin = Join-Path -Path $PSScriptRoot -ChildPath 'nodejs'

Enable-PortableTool `
    -ToolName 'Node.js' `
    -ToolDirectory $nodeBin `
    -PrimaryExecutable 'node.exe' `
    -PathEntries @($nodeBin) `
    -OptionalExecutables @((Join-Path $nodeBin 'npm.cmd'))
