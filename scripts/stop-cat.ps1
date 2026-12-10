$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root = Split-Path -Parent $PSScriptRoot
$stopScript = Join-Path $root 'scripts\stop-bridge-instance.mjs'

Write-Host '=== Antigravity QQ 猫猫 一键停止 ===' -ForegroundColor Cyan

if (Test-Path -LiteralPath $stopScript) {
    Write-Host '正在停止 QQ 猫猫桥接服务...'
    & node $stopScript
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[错误] 停止桥接失败（退出码 $LASTEXITCODE）。" -ForegroundColor Red
        exit $LASTEXITCODE
    }
} else {
    Write-Host "[警告] 未找到 $stopScript。" -ForegroundColor Yellow
}

Write-Host '[完成] QQ 猫猫桥接已安全停止（你的外部 OneBot 机器人进程不受影响）。' -ForegroundColor Green
exit 0
