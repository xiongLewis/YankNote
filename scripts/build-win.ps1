<#
.SYNOPSIS
  Build and package Yank Note Community Edition for Windows x64 (NSIS installer, Portable EXE, ZIP).

.PARAMETER Target
  Packaging target: all (default), nsis, portable, or dir.

.PARAMETER SkipInstall
  Skip dependency installation.

.PARAMETER SkipDownloads
  Skip downloading optional Pandoc / PlantUML binaries (for offline builds).

.PARAMETER SkipRebuildPty
  Skip rebuilding node-pty native addon.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/build-win.ps1
  powershell -ExecutionPolicy Bypass -File scripts/build-win.ps1 -Target nsis -SkipDownloads
#>
param(
  [ValidateSet('all', 'nsis', 'portable', 'dir')]
  [string]$Target = 'all',
  [switch]$SkipInstall,
  [switch]$SkipDownloads,
  [switch]$SkipRebuildPty
)

$ErrorActionPreference = 'Stop'

function Assert-Command {
  param([string]$Name, [string]$Hint)
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Required command '$Name' not found. $Hint"
  }
}

Write-Host '=== Yank Note Community Edition - Windows x64 Build ===' -ForegroundColor Cyan

Assert-Command 'node' 'Install Node.js 20+ or 22 LTS (x64).'

$nodeVersion = (node -v).Trim()
Write-Host "Node.js: $nodeVersion"
$major = [int]($nodeVersion.TrimStart('v').Split('.')[0])
if ($major -lt 18) {
  throw "Node.js 18+ (recommended 22.x) is required, found $nodeVersion"
}

$pkgMgr = if (Get-Command 'yarn' -ErrorAction SilentlyContinue) { 'yarn' } else { 'npm' }
Write-Host "Package manager: $pkgMgr"

if (-not $SkipInstall) {
  Write-Host '[1/5] Installing dependencies...' -ForegroundColor Yellow
  $prevPSModulePath = $env:PSModulePath
  try {
    $env:PSModulePath = 'C:\Windows\System32\WindowsPowerShell\v1.0\Modules'
    if ($pkgMgr -eq 'yarn') {
      if (Test-Path 'yarn.lock') {
        yarn install --frozen-lockfile
      } else {
        yarn install
      }
    } elseif (Test-Path 'package-lock.json') {
      npm ci
    } else {
      npm install
    }
  } finally {
    $env:PSModulePath = $prevPSModulePath
  }
} else {
  Write-Host '[1/5] Skipping dependency installation.' -ForegroundColor DarkGray
}

if (-not $SkipRebuildPty) {
  Write-Host '[2/5] Rebuilding native module (node-pty) for Electron x64...' -ForegroundColor Yellow
  npx electron-rebuild -f -w node-pty --arch=x64
} else {
  Write-Host '[2/5] Skipping node-pty rebuild.' -ForegroundColor DarkGray
}

if (-not $SkipDownloads) {
  Write-Host '[3/5] Downloading bundled Pandoc & PlantUML helpers...' -ForegroundColor Yellow
  node scripts/download-pandoc.js
  node scripts/download-plantuml.js
} else {
  Write-Host '[3/5] Offline mode: skipping Pandoc & PlantUML downloads.' -ForegroundColor DarkGray
}

Write-Host '[4/5] Building renderer and Electron main process...' -ForegroundColor Yellow
npm run build

Write-Host "[5/5] Packaging Windows x64 artifacts (target: $Target)..." -ForegroundColor Yellow
switch ($Target) {
  'all'      { npx electron-builder --win --x64 -p never }
  'nsis'     { npx electron-builder --win nsis --x64 -p never }
  'portable' { npx electron-builder --win portable --x64 -p never }
  'dir'      { npx electron-builder --win --x64 --dir -p never }
}

$ptyNode = 'out/win-unpacked/resources/app.asar.unpacked/node_modules/node-pty/build/Release/pty.node'
if (-not (Test-Path $ptyNode)) {
  throw "Verification failed: expected native module missing at $ptyNode"
}

Write-Host ''
Write-Host '=== Build Complete ===' -ForegroundColor Green
Write-Host "Verified native PTY binary: $ptyNode"

$artifacts = Get-ChildItem -Path 'out' -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.exe', '.zip' }
if ($artifacts) {
  $sumLines = @()
  foreach ($file in $artifacts) {
    $hash = (Get-FileHash -Path $file.FullName -Algorithm SHA256).Hash.ToLower()
    $sizeMB = [math]::Round($file.Length / 1MB, 2)
    Write-Host ("  - {0} ({1} MB)  SHA256: {2}" -f $file.Name, $sizeMB, $hash)
    $sumLines += "$hash  $($file.Name)"
  }
  $sumLines | Set-Content -Path 'out/SHA256SUMS.txt' -Encoding UTF8
  Write-Host 'Checksums written to out/SHA256SUMS.txt'
}
