# Push shuangjiang work to your GitHub account
# Usage (in an EXTERNAL PowerShell window, not Cursor):
#   cd D:\ansansan\noname
#   powershell -ExecutionPolicy Bypass -File .\push-to-github.ps1
#
# If browser login times out, create a PAT first:
#   https://github.com/settings/tokens  (classic: repo scope)
#   then:
#   $env:GH_TOKEN = "ghp_xxxx"
#   powershell -ExecutionPolicy Bypass -File .\push-to-github.ps1

$ErrorActionPreference = "Continue"
$RepoName = "noname-shuangjiang"
$Owner = "xiaochunjie3212"
$Gh = "C:\Program Files\GitHub CLI\gh.exe"
$Remote = "github"

Set-Location $PSScriptRoot

if (-not (Test-Path $Gh)) {
    Write-Host "gh not found. Install with: winget install --id GitHub.cli -e"
    exit 1
}

Write-Host "==> Checking GitHub login..."
$authOk = $false
if ($env:GH_TOKEN) {
    Write-Host "==> Using GH_TOKEN from environment"
    $authOk = $true
} else {
    & $Gh auth status 1>$null 2>$null
    if ($LASTEXITCODE -eq 0) { $authOk = $true }
}

if (-not $authOk) {
    Write-Host "==> Please login (browser). Account: $Owner"
    Write-Host "If this hangs/timeout, Ctrl+C and use GH_TOKEN method (see script header)."
    & $Gh auth login --hostname github.com --git-protocol https --web
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Login failed. Try PAT:"
        Write-Host "  1) Open https://github.com/settings/tokens"
        Write-Host "  2) Generate classic token with repo scope"
        Write-Host "  3) `$env:GH_TOKEN = 'ghp_...' ; .\push-to-github.ps1"
        exit $LASTEXITCODE
    }
}

$login = (& $Gh api user --jq .login).Trim()
Write-Host "==> Logged in as: $login"
if ($login -ne $Owner) {
    Write-Host "Warning: expected $Owner, using $login instead."
    $Owner = $login
}

$full = "$Owner/$RepoName"
& $Gh repo view $full 1>$null 2>$null
$exists = ($LASTEXITCODE -eq 0)

if (-not $exists) {
    Write-Host "==> Creating public repo $full ..."
    & $Gh repo create $RepoName --public --description "noname shuangjiang mode"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Create repo failed."
        exit $LASTEXITCODE
    }
}

$url = "https://github.com/$full.git"
$remotes = @(git remote 2>$null)
if ($remotes -notcontains $Remote) {
    Write-Host "==> Adding remote $Remote -> $url"
    git remote add $Remote $url
} else {
    Write-Host "==> Updating remote $Remote -> $url"
    git remote set-url $Remote $url
}

# Prefer HTTPS with gh credential helper
& $Gh auth setup-git 1>$null 2>$null

Write-Host "==> Pushing main (images may take several minutes)..."
git push -u $Remote main
if ($LASTEXITCODE -ne 0) {
    Write-Host "Push failed. Re-run this script to retry."
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Done: https://github.com/$full"
Write-Host "Note: origin still points to official libnoname/noname; your remote is [$Remote]."
