param(
  [string]$ApiBase = "http://127.0.0.1:3000",
  [string]$LmStudioUrl = "http://127.0.0.1:1234/v1/models",
  [switch]$RunWorkerOnce,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

Write-Host "=== ClipStudio V2 Windows GPU & Local LLM Worker Check ===" -ForegroundColor Cyan

# 1. Probe FFmpeg & NVIDIA NVENC availability
try {
  $ffVersion = (& ffmpeg -version 2>$null | Select-Object -First 1)
  $encoders = (& ffmpeg -hide_banner -encoders 2>$null | Select-String "h264_nvenc|libx264")
  Write-Host "[FFmpeg] $ffVersion" -ForegroundColor Green
  if ($encoders -match "h264_nvenc") {
    Write-Host "[GPU] h264_nvenc compiled and ready for Windows hardware encoding." -ForegroundColor Green
  } else {
    Write-Host "[CPU] Falling back to libx264 software encoder." -ForegroundColor Yellow
  }
} catch {
  Write-Warning "FFmpeg not found on PATH. Install FFmpeg 7+ to enable local 9:16 MP4 rendering."
}

# 2. Probe LM Studio local inference server
try {
  $lmResp = Invoke-RestMethod -Uri $LmStudioUrl -Method Get -TimeoutSec 3
  $models = ($lmResp.data | ForEach-Object { $_.id }) -join ", "
  Write-Host "[LM Studio] Reachable at $LmStudioUrl (Models: $models)" -ForegroundColor Green
} catch {
  Write-Warning "LM Studio not reachable at $LmStudioUrl. Start LM Studio Local Server on port 1234 for `$0 inference."
}

# 3. Probe ClipStudio V2 API Health
try {
  $health = Invoke-RestMethod -Uri "$ApiBase/api/health" -Method Get -TimeoutSec 3
  Write-Host "[ClipStudio V2] $($health.data.status) | WAL=$($health.data.sqliteWalMode) | DB=$($health.data.dbPath)" -ForegroundColor Green
} catch {
  Write-Warning "ClipStudio V2 server not reachable at $ApiBase. Start it with: npm.cmd run dev"
}

if ($RunWorkerOnce) {
  $env:CLIPSTUDIO_API_BASE = $ApiBase
  if ($DryRun) {
    & node scripts/run-clipper.mjs --dry-run
  } else {
    & node scripts/run-clipper.mjs
  }
}
