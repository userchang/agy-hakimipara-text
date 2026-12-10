param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$openScript = Join-Path $PSScriptRoot 'open-console.mjs'

Write-Host '=== AGY哈基米控制台 · HAKIMI☆PARA 一键启动 ===' -ForegroundColor Cyan

if (-not (Test-Path -LiteralPath $openScript)) {
    Write-Host "[错误] 未找到启动脚本: $openScript" -ForegroundColor Red
    exit 1
}

$nodeArgs = @($openScript)
if ($NoBrowser) {
    $nodeArgs += '--no-browser'
}

& node @nodeArgs
if ($LASTEXITCODE -ne 0) {
    Write-Host "[错误] 启动失败（退出码 $LASTEXITCODE），请确认本机已安装 Node.js >= 22.13.0 并已执行 npm install。" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host '[完成] 桥接服务已在后台守护运行，数据隔离存储于 ~/.gemini/agy-hakimipara（或自定义重定向目录）。' -ForegroundColor Green
exit 0
