[CmdletBinding()]
param(
  [string]$AppRoot = ''
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($AppRoot)) {
  $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
  $AppRoot = (Resolve-Path (Join-Path $scriptDir '..\..\..\..')).Path
}

$findings = New-Object System.Collections.Generic.List[object]

function Add-Finding {
  param(
    [ValidateSet('P0', 'P1', 'P2', 'INFO')]
    [string]$Severity,
    [string]$Dimension,
    [string]$Message
  )
  $findings.Add([pscustomobject]@{
    Severity  = $Severity
    Dimension = $Dimension
    Message   = $Message
  })
}

function Resolve-ExactCaseRelativePath {
  param(
    [string]$BaseDir,
    [string]$RelPath
  )
  $clean = $RelPath -replace '#.*$', '' -replace '\?.*$', ''
  if ([string]::IsNullOrWhiteSpace($clean)) { return @{ Exists = $true; ExactCase = $true; FullPath = $BaseDir } }
  $segments = $clean -split '[\\/]' | Where-Object { $_ -ne '' -and $_ -ne '.' }
  $curr = (Resolve-Path $BaseDir).Path
  $exact = $true
  foreach ($seg in $segments) {
    if ($seg -eq '..') {
      $parent = Split-Path -Path $curr -Parent
      if (-not $parent) { return @{ Exists = $false; ExactCase = $false; FullPath = '' } }
      $curr = $parent
      continue
    }
    if (-not (Test-Path -LiteralPath $curr -PathType Container)) {
      return @{ Exists = $false; ExactCase = $false; FullPath = '' }
    }
    $entries = Get-ChildItem -LiteralPath $curr -Force -ErrorAction SilentlyContinue
    $ciMatch = $entries | Where-Object { $_.Name -ieq $seg } | Select-Object -First 1
    if (-not $ciMatch) {
      return @{ Exists = $false; ExactCase = $false; FullPath = (Join-Path $curr $seg) }
    }
    if ($ciMatch.Name -cne $seg) {
      $exact = $false
    }
    $curr = $ciMatch.FullName
  }
  return @{ Exists = $true; ExactCase = $exact; FullPath = $curr }
}

$pkgPath = Join-Path $AppRoot 'package.json'
$pkg = Get-Content -LiteralPath $pkgPath -Raw -Encoding UTF8 | ConvertFrom-Json
$version = [string]$pkg.version
$badgeVersion = $version -replace '-', '--'

Write-Host '===================================================================='
Write-Host ("Shamata /github-audit — App v{0}" -f $version)
Write-Host ("Root: {0}" -f $AppRoot)
Write-Host '===================================================================='

# ---------------------------------------------------------------------------
# 1. Repo & Root Hygiene + Community Standards
# ---------------------------------------------------------------------------
$dim1 = 'Repo Hygiene & Community'
$requiredFiles = @(
  'LICENSE',
  'THIRD_PARTY_LICENSES.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'README.md',
  'CHANGELOG.md',
  'USER_GUIDE.md',
  'SUPPORTED_EBOARDS.md',
  '.gitignore',
  '.github\dependabot.yml',
  '.github\pull_request_template.md',
  '.github\ISSUE_TEMPLATE\bug_report.yml',
  '.github\ISSUE_TEMPLATE\feature_request.yml',
  '.github\ISSUE_TEMPLATE\eboard_trace.yml',
  '.github\ISSUE_TEMPLATE\config.yml'
)
foreach ($rel in $requiredFiles) {
  if (-not (Test-Path -LiteralPath (Join-Path $AppRoot $rel))) {
    Add-Finding -Severity 'P0' -Dimension $dim1 -Message ("Missing required community/repo file: {0}" -f $rel)
  }
}

$gitignoreText = if (Test-Path -LiteralPath (Join-Path $AppRoot '.gitignore')) {
  Get-Content -LiteralPath (Join-Path $AppRoot '.gitignore') -Raw -Encoding UTF8
} else { '' }
foreach ($pattern in @('node_modules/', 'dist/', 'release/', 'test-results/')) {
  if ($gitignoreText -notmatch [regex]::Escape($pattern)) {
    Add-Finding -Severity 'P1' -Dimension $dim1 -Message (".gitignore is missing '{0}'" -f $pattern)
  }
}

$secretFiles = Get-ChildItem -LiteralPath $AppRoot -Force -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '^\.env(\.|$)|secret|lichess\.local\.toml|\.lichess_token' }
foreach ($sf in $secretFiles) {
  Add-Finding -Severity 'P0' -Dimension $dim1 -Message ("Potential secret file in repo root: {0}" -f $sf.Name)
}

$docsInternalNotes = @(Get-ChildItem -LiteralPath (Join-Path $AppRoot 'docs') -File -Filter '*.md' -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '^(TEAM_GRILL|SHAMATA_2_0_1|SHAMATA_EBOARD|E-board|shamata-v2-1)' })
if ($docsInternalNotes.Count -gt 0) {
  Add-Finding -Severity 'P2' -Dimension $dim1 -Message ("docs/ root has {0} internal meeting/research markdown files (consider archiving under docs/internal/ or docs/archive/)" -f $docsInternalNotes.Count)
}

# ---------------------------------------------------------------------------
# 2. CI/CD, Security & Release Mechanics
# ---------------------------------------------------------------------------
$dim2 = 'Workflows & Security'
$wfDir = Join-Path $AppRoot '.github\workflows'
$wfFiles = Get-ChildItem -LiteralPath $wfDir -Filter '*.yml' -File -ErrorAction SilentlyContinue
foreach ($wf in $wfFiles) {
  $text = Get-Content -LiteralPath $wf.FullName -Raw -Encoding UTF8
  if ($text -notmatch '(?m)^permissions\s*:') {
    Add-Finding -Severity 'P0' -Dimension $dim2 -Message ("{0}: missing explicit top-level permissions: block" -f $wf.Name)
  }
  if ($text -match 'macos-14') {
    Add-Finding -Severity 'P0' -Dimension $dim2 -Message ("{0}: uses retired macos-14 runner label (use macos-15)" -f $wf.Name)
  }
  if ($text -match 'macos-latest') {
    Add-Finding -Severity 'P1' -Dimension $dim2 -Message ("{0}: uses floating macos-latest label (pin macos-15 + continue-on-error)" -f $wf.Name)
  }
  if ($wf.Name -eq 'ci.yml' -or $wf.Name -eq 'engine-push-build.yml') {
    if ($text -match 'macos-15' -and $text -notmatch "continue-on-error:\s*\$\{\{\s*matrix\.os == 'macos-15'\s*\}\}") {
      Add-Finding -Severity 'P1' -Dimension $dim2 -Message ("{0}: macos-15 matrix job lacks continue-on-error guard against Apple Silicon queue timeouts" -f $wf.Name)
    }
  }
  if ($wf.Name -in @('ci.yml', 'release.yml', 'engine-push-build.yml')) {
    if ($text -notmatch 'Trademark') {
      Add-Finding -Severity 'P0' -Dimension $dim2 -Message ("{0}: missing Trademark Compliance Guard" -f $wf.Name)
    }
    if ($text -notmatch 'Hotlink|hotlink') {
      Add-Finding -Severity 'P1' -Dimension $dim2 -Message ("{0}: missing Zero-Hotlink Guard" -f $wf.Name)
    }
  }
  if ($wf.Name -eq 'release.yml') {
    if ($text -notmatch ("default:\s*'v{0}'" -f [regex]::Escape($version))) {
      Add-Finding -Severity 'P1' -Dimension $dim2 -Message ("release.yml: workflow_dispatch default tag does not match v{0}" -f $version)
    }
    if ($text -notmatch 'Shamata-Setup-\*-win-x64\.exe' -or $text -notmatch 'SHA256SUMS\.txt') {
      Add-Finding -Severity 'P0' -Dimension $dim2 -Message 'release.yml: missing 4-asset Windows contract or SHA256SUMS.txt assertion'
    }
  }
  if ($wf.Name -eq 'pages.yml') {
    if ($text -match 'actions/upload-pages-artifact@v[1-4]\b' -or $text -match 'actions/deploy-pages@v[1-4]\b') {
      Add-Finding -Severity 'P0' -Dimension $dim2 -Message 'pages.yml: outdated Pages action version breaks artifact lookup under Node 24; upgrade upload-pages-artifact & deploy-pages to @v5'
    }
  }
}

# Live dynamic trademark scan across key public/source files
$tmPattern = 'shred' + 'der|fri' + 'tz'
$scanTargets = @(Get-ChildItem -Path (Join-Path $AppRoot 'src'), (Join-Path $AppRoot 'electron') -Include *.ts,*.tsx,*.css,*.html -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
foreach ($doc in @('README.md', 'USER_GUIDE.md', 'CHANGELOG.md', 'package.json', 'docs\site\index.html', 'docs\site\app.js')) {
  $p = Join-Path $AppRoot $doc
  if (Test-Path -LiteralPath $p) { $scanTargets += $p }
}
$tmHits = Select-String -LiteralPath $scanTargets -Pattern $tmPattern -CaseSensitive:$false -ErrorAction SilentlyContinue
if ($tmHits) {
  foreach ($h in $tmHits) {
    Add-Finding -Severity 'P0' -Dimension $dim2 -Message ("Protected trademark hit: {0}:{1}" -f $h.Path, $h.LineNumber)
  }
}

# Zero-hotlink live check
$hlPattern = 'images\.chesscomfiles\.com|@ultrachess/pieces'
$hlHits = Select-String -LiteralPath $scanTargets -Pattern $hlPattern -CaseSensitive:$false -ErrorAction SilentlyContinue
if ($hlHits) {
  foreach ($h in $hlHits) {
    Add-Finding -Severity 'P0' -Dimension $dim2 -Message ("External hotlink hit: {0}:{1}" -f $h.Path, $h.LineNumber)
  }
}

# Runtime deps cap check
$runtimeDepCount = @($pkg.dependencies.PSObject.Properties).Count
if ($runtimeDepCount -gt 7) {
  Add-Finding -Severity 'P1' -Dimension $dim2 -Message ("package.json runtime dependencies = {0} (exceeds 7 cap)" -f $runtimeDepCount)
}

# ---------------------------------------------------------------------------
# 3. Documentation, Version & Link Parity
# ---------------------------------------------------------------------------
$dim3 = 'Docs, Versions & Links'
$readmePath = Join-Path $AppRoot 'README.md'
$readmeText = Get-Content -LiteralPath $readmePath -Raw -Encoding UTF8
$changelogText = Get-Content -LiteralPath (Join-Path $AppRoot 'CHANGELOG.md') -Raw -Encoding UTF8
$userGuideText = Get-Content -LiteralPath (Join-Path $AppRoot 'USER_GUIDE.md') -Raw -Encoding UTF8
$siteHtmlPath = Join-Path $AppRoot 'docs\site\index.html'
$siteHtmlText = Get-Content -LiteralPath $siteHtmlPath -Raw -Encoding UTF8
$siteJsText = Get-Content -LiteralPath (Join-Path $AppRoot 'docs\site\app.js') -Raw -Encoding UTF8
$bugTemplateText = Get-Content -LiteralPath (Join-Path $AppRoot '.github\ISSUE_TEMPLATE\bug_report.yml') -Raw -Encoding UTF8

if ($readmeText -notmatch ("badge/version-{0}-" -f [regex]::Escape($badgeVersion))) {
  Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("README.md version badge does not match {0}" -f $version)
}
if ($readmeText -notmatch [regex]::Escape("Shamata-Setup-$version-win-x64.exe")) {
  Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("README.md missing download reference Shamata-Setup-{0}-win-x64.exe" -f $version)
}
if ($readmeText -match 'Inectha/Shamata-Chess-Engine') {
  Add-Finding -Severity 'P0' -Dimension $dim3 -Message 'README.md references legacy repo Inectha/Shamata-Chess-Engine'
}
if ($readmeText -match 'https://github\.com/Inectha/Shamata(?![-A-Za-z0-9_])') {
  Add-Finding -Severity 'P1' -Dimension $dim3 -Message 'README.md contains non-canonical Inectha/Shamata URL (use Inectha/Shamata-GUI)'
}
if ($changelogText -notmatch ("## \[{0}\]" -f [regex]::Escape($version))) {
  Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("CHANGELOG.md missing section [{0}]" -f $version)
}
if ($userGuideText -notmatch [regex]::Escape("(v$version)")) {
  Add-Finding -Severity 'P1' -Dimension $dim3 -Message ("USER_GUIDE.md title does not reference (v{0})" -f $version)
}
if ($siteHtmlText -notmatch [regex]::Escape("v$version")) {
  Add-Finding -Severity 'P1' -Dimension $dim3 -Message ("docs/site/index.html does not reference v{0}" -f $version)
}
if ($siteJsText -notmatch [regex]::Escape("v$version")) {
  Add-Finding -Severity 'P1' -Dimension $dim3 -Message ("docs/site/app.js does not reference v{0}" -f $version)
}
if ($bugTemplateText -notmatch [regex]::Escape($version)) {
  Add-Finding -Severity 'P1' -Dimension $dim3 -Message (".github/ISSUE_TEMPLATE/bug_report.yml placeholder does not mention {0}" -f $version)
}

# Verify E2E spec count parity in README.md if mentioned
$e2eSpecCount = @(Get-ChildItem -LiteralPath (Join-Path $AppRoot 'tests\e2e\specs') -Filter '*.spec.ts' -File -ErrorAction SilentlyContinue).Count
if ($readmeText -match '`\s*(\d+)\s*`\s*Playwright Electron E2E spec') {
  $readmeE2eCount = [int]$Matches[1]
  if ($readmeE2eCount -ne $e2eSpecCount) {
    Add-Finding -Severity 'P1' -Dimension $dim3 -Message ("README.md claims {0} Playwright E2E spec(s), but tests/e2e/specs has {1}" -f $readmeE2eCount, $e2eSpecCount)
  }
}

# Verify Vitest file count parity in README.md if mentioned
$vitestFileCount = @(Get-ChildItem -Path (Join-Path $AppRoot 'src'), (Join-Path $AppRoot 'electron') -Include *.test.ts,*.test.tsx -Recurse -File -ErrorAction SilentlyContinue).Count
if ($readmeText -match '`\s*(\d+)\s*`\s*Vitest suites') {
  $readmeVitestCount = [int]$Matches[1]
  if ($readmeVitestCount -ne $vitestFileCount) {
    Add-Finding -Severity 'P1' -Dimension $dim3 -Message ("README.md claims {0} Vitest suites, but repo has {1}" -f $readmeVitestCount, $vitestFileCount)
  }
}

# Relative & case-sensitive link check in README.md
$mdLinks = New-Object System.Collections.Generic.List[string]
foreach ($m in [regex]::Matches($readmeText, '\]\(([^)]+)\)')) { $mdLinks.Add($m.Groups[1].Value.Trim()) }
foreach ($m in [regex]::Matches($readmeText, '(?:src|srcset|href)="([^"]+)"')) { $mdLinks.Add($m.Groups[1].Value.Trim()) }
$checkedMd = @{}
foreach ($lnk in $mdLinks) {
  if ($lnk -match '^(https?:|mailto:|#|data:)') { continue }
  if ($checkedMd.ContainsKey($lnk)) { continue }
  $checkedMd[$lnk] = $true
  $res = Resolve-ExactCaseRelativePath -BaseDir $AppRoot -RelPath $lnk
  if (-not $res.Exists) {
    Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("README.md broken relative link: {0}" -f $lnk)
  } elseif (-not $res.ExactCase) {
    Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("README.md case-mismatch link (breaks on Linux): {0}" -f $lnk)
  }
}

# Stale release/ artifact check
$releaseDir = Join-Path $AppRoot 'release'
if (Test-Path -LiteralPath $releaseDir) {
  $relArtifacts = Get-ChildItem -LiteralPath $releaseDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^Shamata-.*\.(exe|zip|blockmap|AppImage|deb|dmg)$' }
  foreach ($art in $relArtifacts) {
    if ($art.Name -notmatch [regex]::Escape($version)) {
      Add-Finding -Severity 'P0' -Dimension $dim3 -Message ("Stale release artifact in release/: {0} (expected v{1})" -f $art.Name, $version)
    }
  }
}

# ---------------------------------------------------------------------------
# 4. Visual Assets & Sample Exports Hygiene
# ---------------------------------------------------------------------------
$dim4 = 'Visuals & Sample Exports'
$combinedRefs = $readmeText + "`n" + $siteHtmlText + "`n" + $siteJsText
$ssDir = Join-Path $AppRoot 'docs\screenshots'
if (Test-Path -LiteralPath $ssDir) {
  $ssFiles = Get-ChildItem -LiteralPath $ssDir -Recurse -File -ErrorAction SilentlyContinue
  foreach ($f in $ssFiles) {
    if ($combinedRefs -notmatch [regex]::Escape($f.Name)) {
      Add-Finding -Severity 'P2' -Dimension $dim4 -Message ("Unreferenced screenshot/asset in docs/screenshots/: {0}" -f $f.Name)
    }
  }
}

# Verify docs/site/assets matches docs/samples and docs/screenshots/samples by SHA-256
$siteAssetsDir = Join-Path $AppRoot 'docs\site\assets'
if (Test-Path -LiteralPath $siteAssetsDir) {
  foreach ($srcDirName in @('docs\samples', 'docs\screenshots\samples')) {
    $srcDir = Join-Path $AppRoot $srcDirName
    if (-not (Test-Path -LiteralPath $srcDir)) { continue }
    $srcFiles = Get-ChildItem -LiteralPath $srcDir -File -ErrorAction SilentlyContinue
    foreach ($sf in $srcFiles) {
      $mirror = Join-Path $siteAssetsDir $sf.Name
      if (-not (Test-Path -LiteralPath $mirror)) {
        Add-Finding -Severity 'P1' -Dimension $dim4 -Message ("docs/site/assets/ missing sample asset: {0}" -f $sf.Name)
      } else {
        $h1 = (Get-FileHash -LiteralPath $sf.FullName -Algorithm SHA256).Hash
        $h2 = (Get-FileHash -LiteralPath $mirror -Algorithm SHA256).Hash
        if ($h1 -ne $h2) {
          Add-Finding -Severity 'P1' -Dimension $dim4 -Message ("Sample asset hash drift between {0}\{1} and docs\site\assets\{1}" -f $srcDirName, $sf.Name)
        }
      }
    }
  }
}

# Check sample PDFs were generated for current version (text heuristic on raw header if uncompressed/meta)
$sampleNames = @(
  'docs\samples\Shamata-Game-Analysis-Sample.pdf',
  'docs\samples\Shamata-Scouting-Dossier-Sample.pdf',
  'docs\samples\Shamata-Coach-Worksheet-Sample.pdf',
  'docs\samples\Shamata-Museum-Card-Sample.png'
)
foreach ($sn in $sampleNames) {
  $sp = Join-Path $AppRoot $sn
  if (-not (Test-Path -LiteralPath $sp)) {
    Add-Finding -Severity 'P0' -Dimension $dim4 -Message ("Missing sample export: {0}" -f $sn)
  } elseif ((Get-Item -LiteralPath $sp).Length -lt 4096) {
    Add-Finding -Severity 'P0' -Dimension $dim4 -Message ("Sample export looks corrupt/too small: {0}" -f $sn)
  }
}

# ---------------------------------------------------------------------------
# 5. Concept Alignment & Target Audience Conversion
# ---------------------------------------------------------------------------
$dim5 = 'Audience & Concept Fit'
$showcaseIdx = $readmeText.IndexOf('## Showcase')
$playerSection = if ($showcaseIdx -gt 0) { $readmeText.Substring(0, $showcaseIdx) } else { $readmeText }
$jargonPattern = 'tension_cp|own_gap|volatility_cp|cand\.theme|root_nodes|motifTagger|<SafeMarkdown|SPDX|time_pressure|limit_strength|piece_eval|tb_hit'
$jargonMatches = [regex]::Matches($playerSection, $jargonPattern)
if ($jargonMatches.Count -gt 0) {
  $uniqueJargon = ($jargonMatches | ForEach-Object { $_.Value } | Sort-Object -Unique) -join ', '
  Add-Finding -Severity 'P1' -Dimension $dim5 -Message ("README.md player-facing hero/What's New contains raw internal jargon: {0}" -f $uniqueJargon)
}
if ($readmeText -match '58\.3M pure-RL self-play games' -or $siteHtmlText -match '58\.3M pure-RL self-play games') {
  Add-Finding -Severity 'P1' -Dimension $dim5 -Message "Factual copy drift: '58.3M pure-RL self-play games' should read 'positions'"
}
if ($readmeText -notmatch 'See the best move') {
  Add-Finding -Severity 'P1' -Dimension $dim5 -Message 'README.md missing canonical tagline ("See the best move — and the human move.")'
}

# ---------------------------------------------------------------------------
# 6. GitHub Pages (docs/site/) & Companion Engine (..\Shamata-NNUE)
# ---------------------------------------------------------------------------
$dim6 = 'GitHub Pages & Engine'
if ($siteHtmlText -notmatch 'http-equiv="Content-Security-Policy"') {
  Add-Finding -Severity 'P0' -Dimension $dim6 -Message 'docs/site/index.html missing Content-Security-Policy meta tag'
}
if ($siteHtmlText -notmatch 'rel="icon"') {
  Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'docs/site/index.html missing favicon link'
}
if ($siteHtmlText -notmatch 'property="og:title"' -or $siteHtmlText -notmatch 'property="og:image"') {
  Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'docs/site/index.html missing Open Graph meta tags (og:title / og:image)'
}
if ($siteHtmlText -match 'https://github\.com/Inectha/Shamata(?![-A-Za-z0-9_])') {
  Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'docs/site/index.html contains non-canonical Inectha/Shamata URL'
}
if ($siteJsText -notmatch 'ArrowRight' -or $siteJsText -notmatch 'ArrowLeft') {
  Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'docs/site/app.js interactive tablist missing ArrowLeft/ArrowRight keyboard navigation'
}

# Check relative links in docs/site/index.html
$siteDir = Join-Path $AppRoot 'docs\site'
$siteLinks = New-Object System.Collections.Generic.List[string]
foreach ($m in [regex]::Matches($siteHtmlText, '(?:src|href)="([^"]+)"')) { $siteLinks.Add($m.Groups[1].Value.Trim()) }
$checkedSite = @{}
foreach ($lnk in $siteLinks) {
  if ($lnk -match '^(https?:|mailto:|#|data:)') { continue }
  if ($checkedSite.ContainsKey($lnk)) { continue }
  $checkedSite[$lnk] = $true
  $res = Resolve-ExactCaseRelativePath -BaseDir $siteDir -RelPath $lnk
  if (-not $res.Exists) {
    Add-Finding -Severity 'P0' -Dimension $dim6 -Message ("docs/site/index.html broken relative link: {0}" -f $lnk)
  } elseif (-not $res.ExactCase) {
    Add-Finding -Severity 'P0' -Dimension $dim6 -Message ("docs/site/index.html case-mismatch link (breaks on Pages): {0}" -f $lnk)
  }
}

# Optional companion Shamata-NNUE audit (graceful inside Windows sandbox)
$nnueRoot = Join-Path (Split-Path -Path $AppRoot -Parent) 'Shamata-NNUE'
try {
  if (Test-Path -LiteralPath $nnueRoot -ErrorAction Stop) {
    $nnueReadmePath = Join-Path $nnueRoot 'README.md'
    $nnueReadme = Get-Content -LiteralPath $nnueReadmePath -Raw -Encoding UTF8 -ErrorAction Stop
    foreach ($m in [regex]::Matches($nnueReadme, '\]\(([^)]+)\)')) {
      $nl = $m.Groups[1].Value.Trim()
      if ($nl -match '^(https?:|mailto:|#|data:)') { continue }
      $nres = Resolve-ExactCaseRelativePath -BaseDir $nnueRoot -RelPath $nl
      if (-not $nres.Exists) {
        Add-Finding -Severity 'P0' -Dimension $dim6 -Message ("Shamata-NNUE README.md broken link: {0}" -f $nl)
      } elseif (-not $nres.ExactCase) {
        Add-Finding -Severity 'P0' -Dimension $dim6 -Message ("Shamata-NNUE README.md case-mismatch link (breaks on Linux): {0}" -f $nl)
      }
    }
    $nnueCiPath = Join-Path $nnueRoot '.github\workflows\ci.yml'
    if (Test-Path -LiteralPath $nnueCiPath) {
      $nnueCi = Get-Content -LiteralPath $nnueCiPath -Raw -Encoding UTF8
      if ($nnueCi -match 'macos-15' -and $nnueCi -notmatch 'continue-on-error:') {
        Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'Shamata-NNUE ci.yml macos-15 job lacks continue-on-error guard'
      }
    }
    $nnuePagesPath = Join-Path $nnueRoot 'Docs\index.html'
    if (Test-Path -LiteralPath $nnuePagesPath) {
      $nnuePages = Get-Content -LiteralPath $nnuePagesPath -Raw -Encoding UTF8
      if ($nnuePages -match 'https://github\.com/Inectha/Shamata(?![-A-Za-z0-9_])') {
        Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'Shamata-NNUE Docs/index.html contains legacy Inectha/Shamata link (use Inectha/Shamata-GUI)'
      }
      if ($nnuePages -notmatch 'Content-Security-Policy') {
        Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'Shamata-NNUE Docs/index.html missing Content-Security-Policy meta tag'
      }
      if ($nnuePages -notmatch 'property="og:title"') {
        Add-Finding -Severity 'P1' -Dimension $dim6 -Message 'Shamata-NNUE Docs/index.html missing Open Graph meta tags'
      }
    }
    $nnueLogoJpg = Join-Path $nnueRoot 'assets\shamata-nnue-logo.jpg'
    if (Test-Path -LiteralPath $nnueLogoJpg) {
      $kb = [int]((Get-Item -LiteralPath $nnueLogoJpg).Length / 1024)
      Add-Finding -Severity 'P2' -Dimension $dim6 -Message ("Shamata-NNUE assets/shamata-nnue-logo.jpg ({0} KB) sits alongside .png — verify if duplicate" -f $kb)
    }
  } else {
    Add-Finding -Severity 'INFO' -Dimension $dim6 -Message 'Companion ..\Shamata-NNUE folder not present.'
  }
} catch {
  Add-Finding -Severity 'INFO' -Dimension $dim6 -Message 'Companion ..\Shamata-NNUE skipped by sandbox boundary (inspect via read_file or outside sandbox).'
}

# ---------------------------------------------------------------------------
# Summary Output
# ---------------------------------------------------------------------------
$dims = @($dim1, $dim2, $dim3, $dim4, $dim5, $dim6)
Write-Host ''
Write-Host '=== SCORECARD ==='
Write-Host ('{0,-28} {1,-7} {2,4} {3,4} {4,4}' -f 'Dimension', 'Status', 'P0', 'P1', 'P2')
Write-Host ('-' * 52)
foreach ($d in $dims) {
  $df = @($findings | Where-Object { $_.Dimension -eq $d })
  $c0 = @($df | Where-Object { $_.Severity -eq 'P0' }).Count
  $c1 = @($df | Where-Object { $_.Severity -eq 'P1' }).Count
  $c2 = @($df | Where-Object { $_.Severity -eq 'P2' }).Count
  $st = if ($c0 -gt 0) { 'FAIL' } elseif ($c1 -gt 0) { 'WARN' } else { 'PASS' }
  Write-Host ('{0,-28} {1,-7} {2,4} {3,4} {4,4}' -f $d, $st, $c0, $c1, $c2)
}

Write-Host ''
Write-Host '=== FINDINGS ==='
if ($findings.Count -eq 0) {
  Write-Host '0 findings — CLEAN.'
} else {
  foreach ($f in $findings) {
    Write-Host ("[{0}] ({1}) {2}" -f $f.Severity, $f.Dimension, $f.Message)
  }
}

$totalP0 = @($findings | Where-Object { $_.Severity -eq 'P0' }).Count
$totalP1 = @($findings | Where-Object { $_.Severity -eq 'P1' }).Count
$totalP2 = @($findings | Where-Object { $_.Severity -eq 'P2' }).Count
Write-Host ''
Write-Host ("TOTAL: P0={0}, P1={1}, P2={2} | Verdict: {3}" -f $totalP0, $totalP1, $totalP2, $(if ($totalP0 -gt 0) { 'NO-GO (fix P0s)' } elseif ($totalP1 -gt 0) { 'WARN (address P1s)' } else { 'GO' }))

if ($totalP0 -gt 0) { exit 1 }
exit 0
