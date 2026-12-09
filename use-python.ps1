# 啟用專案內的 portable Python，只在目前的 PowerShell 工作階段生效。
# 用法：在 D:\SPA 執行  . .\use-python.ps1   （前面的點不可省略）
# 之後可用：python --version / pip --version / pip install ...

. (Join-Path $PSScriptRoot 'scripts\use-portable.ps1')

$pythonBin = Join-Path -Path $PSScriptRoot -ChildPath 'python'
$pythonScripts = Join-Path -Path $pythonBin -ChildPath 'Scripts'

Enable-PortableTool `
    -ToolName 'Python' `
    -ToolDirectory $pythonBin `
    -PrimaryExecutable 'python.exe' `
    -PathEntries @($pythonBin, $pythonScripts) `
    -OptionalExecutables @((Join-Path $pythonScripts 'pip.exe'))
