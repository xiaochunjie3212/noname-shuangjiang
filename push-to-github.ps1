# 一键：登录 GitHub → 创建仓库 → 推送双将暗三三改动
# 用法：在 PowerShell 中执行
#   cd D:\ansansan\noname
#   .\push-to-github.ps1

$ErrorActionPreference = "Stop"
$RepoName = "noname-shuangjiang"   # 可改成你想要的仓库名
$Owner = "xiaochunjie3212"
$Gh = "C:\Program Files\GitHub CLI\gh.exe"
$Remote = "github"                # 不影响现有 origin(官方 noname)

Set-Location $PSScriptRoot

if (-not (Test-Path $Gh)) {
    Write-Host "未找到 gh，请先安装: winget install --id GitHub.cli -e"
    exit 1
}

Write-Host "==> 检查登录状态..."
& $Gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "==> 需要登录 GitHub（浏览器会打开，请用 $Owner 账号授权）..."
    & $Gh auth login --hostname github.com --git-protocol https --web
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$login = (& $Gh api user --jq .login).Trim()
Write-Host "==> 当前账号: $login"
if ($login -ne $Owner) {
    Write-Host "警告: 当前登录是 [$login]，目标账号是 [$Owner]。继续将推到 [$login/$RepoName]。"
    $Owner = $login
}

$full = "$Owner/$RepoName"
$exists = $false
& $Gh repo view $full 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { $exists = $true }

if (-not $exists) {
    Write-Host "==> 创建公开仓库 $full ..."
    & $Gh repo create $RepoName --public --description "无名杀 · 双将暗三三（基于 noname）" --source=. --remote=$Remote --push
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "完成: https://github.com/$full"
        exit 0
    }
    # 若 --source/--push 失败，走手动 remote + push
    Write-Host "==> 改用手动创建..."
    & $Gh repo create $RepoName --public --description "无名杀 · 双将暗三三（基于 noname）"
}

$url = "https://github.com/$full.git"
$hasRemote = (git remote 2>$null) -contains $Remote
if (-not $hasRemote) {
    Write-Host "==> 添加远程 $Remote -> $url"
    git remote add $Remote $url
} else {
    Write-Host "==> 更新远程 $Remote -> $url"
    git remote set-url $Remote $url
}

Write-Host "==> 推送 main（含立绘，可能较慢）..."
git push -u $Remote main
if ($LASTEXITCODE -ne 0) {
    Write-Host "推送失败。若提示大文件/超时，可重试本脚本。"
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "完成: https://github.com/$full"
Write-Host "说明: origin 仍指向官方 libnoname/noname；你的仓库在远程名 [$Remote]。"
