$ProjectDir = $PSScriptRoot
$NodeExe = "C:\Program Files\nodejs\node.exe"
$CloudflaredExe = "C:\Program Files (x86)\cloudflared\cloudflared.exe"

if (-not (Test-Path $CloudflaredExe)) {
  $CloudflaredExe = "C:\Program Files\cloudflared\cloudflared.exe"
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  VONG XOAY DONG TIEN 3D - MULTIPLAYER ONLINE LAUNCHER" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Khoi dong Server Node.js neu port 3000 chua chay
$serverRunning = $false
try {
  $res = Invoke-RestMethod -Uri "http://localhost:3000/health" -TimeoutSec 2 -ErrorAction Stop
  if ($res.ok) { $serverRunning = $true }
} catch {}

if (-not $serverRunning) {
  Write-Host "[1/2] Dang bat Server Multiplayer (Node.js)..." -ForegroundColor Green
  Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "Set-Location '$ProjectDir'; & '$NodeExe' server/index.js"
  Start-Sleep -Seconds 2
} else {
  Write-Host "[1/2] Server Multiplayer da dang chay san o localhost:3000." -ForegroundColor Green
}

# 2. Mo duong ham Cloudflare Tunnel ra Internet
Write-Host "[2/2] Dang tao link HTTPS cong cong (doi 3-5 giay se thay link *.trycloudflare.com)..." -ForegroundColor Green
Write-Host "Luu y: Giu cua so nay mo trong suot luc 2 anh em choi game!" -ForegroundColor Yellow
Write-Host ""
& $CloudflaredExe tunnel --url http://localhost:3000 --no-autoupdate
