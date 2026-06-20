$ErrorActionPreference = "Stop"

$mobileRoot = Split-Path -Parent $PSScriptRoot
$easArgs = $args

if (-not $easArgs -or $easArgs.Count -eq 0) {
  Write-Error "No EAS arguments provided. Example: .\scripts\eas-build.ps1 build --profile development --platform android"
  exit 1
}

& node (Join-Path $PSScriptRoot "eas-build.mjs") @easArgs
