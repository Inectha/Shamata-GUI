param(
  [switch]$AllE2E,
  [switch]$Unpacked,
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path
Push-Location $root

$results = @()
$overallFailed = $false

function Run-Gate {
  param(
    [string]$Name,
    [scriptblock]$Action
  )
  Write-Host "`n================================================================" -ForegroundColor Cyan
  Write-Host "  [GATE] $Name" -ForegroundColor Cyan
  Write-Host "================================================================" -ForegroundColor Cyan
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    & $Action
    $code = $LASTEXITCODE
    if ($null -eq $code) { $code = 0 }
    $sw.Stop()
    $status = if ($code -eq 0) { 'PASS' } else { 'FAIL' }
    if ($code -ne 0) { $script:overallFailed = $true }
    $script:results += [PSCustomObject]@{
      Gate = $Name
      Status = $status
      ExitCode = $code
      Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1)
    }
    if ($code -ne 0) {
      Write-Host "  -> FAILED ($Name, exit $code) in $([math]::Round($sw.Elapsed.TotalSeconds, 1))s" -ForegroundColor Red
    } else {
      Write-Host "  -> PASSED ($Name) in $([math]::Round($sw.Elapsed.TotalSeconds, 1))s" -ForegroundColor Green
    }
  } catch {
    $sw.Stop()
    $script:overallFailed = $true
    $script:results += [PSCustomObject]@{
      Gate = $Name
      Status = 'FAIL'
      ExitCode = 1
      Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1)
    }
    Write-Host "  -> EXCEPTION ($Name): $($_.Exception.Message)" -ForegroundColor Red
  }
}

try {
  Run-Gate '1. TypeScript Renderer (tsc --noEmit)' {
    & '.\node_modules\.bin\tsc.cmd' --noEmit
  }
  Run-Gate '2. TypeScript Electron (tsconfig.electron.json)' {
    & '.\node_modules\.bin\tsc.cmd' -p tsconfig.electron.json --noEmit
  }
  Run-Gate '3. TypeScript E2E (tsconfig.e2e.json)' {
    & '.\node_modules\.bin\tsc.cmd' -p tsconfig.e2e.json --noEmit
  }

  if (-not $SkipBuild) {
    Run-Gate '4. Production Build (npm run build)' {
      & npm.cmd run build
    }
  }

  Run-Gate '5. Unit & Contract Suite (npm test)' {
    & npm.cmd test
  }

  if ($Unpacked) {
    $env:SHAMATA_E2E_TARGET = 'unpacked'
  } else {
    Remove-Item Env:SHAMATA_E2E_TARGET -ErrorAction SilentlyContinue
  }

  if ($AllE2E) {
    Run-Gate '6. Complete Playwright E2E Suite (all specs)' {
      & npm.cmd run test:e2e
    }
  } else {
    Run-Gate '6. Exhaustive Click, Menu, Panel, Modal & Flow E2E Audit' {
      & npx.cmd playwright test tests/e2e/specs/23-exhaustive-click-and-flow-audit.spec.ts
    }
  }

  Run-Gate '7. Project Manager Status & Hygiene Audit' {
    & powershell -ExecutionPolicy Bypass -File '.\.agents\skills\project-manager\scripts\pm_status.ps1'
  }

  Write-Host "`n================================================================" -ForegroundColor Yellow
  Write-Host "  SHAMATA /test AUDIT SCORECARD" -ForegroundColor Yellow
  Write-Host "================================================================" -ForegroundColor Yellow
  $results | Format-Table -AutoSize

  if ($overallFailed) {
    Write-Host "OVERALL VERDICT: NO-GO (one or more gates failed)" -ForegroundColor Red
    exit 1
  } else {
    Write-Host "OVERALL VERDICT: GO (all gates passed)" -ForegroundColor Green
    exit 0
  }
} finally {
  Remove-Item Env:SHAMATA_E2E_TARGET -ErrorAction SilentlyContinue
  Pop-Location
}
