param([string]$Destination = 'C:\Git\movies-rpg')
$ErrorActionPreference = 'Stop'
$source = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$target = [IO.Path]::GetFullPath($Destination).TrimEnd('\')
if ($source -ieq $target -or $source.StartsWith($target+'\',[StringComparison]::OrdinalIgnoreCase) -or $target.StartsWith($source+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Extract the ZIP outside the destination repository first.' }
if (!(Test-Path -LiteralPath (Join-Path $source 'package.json'))) { throw 'Source package is incomplete.' }
if (Test-Path -LiteralPath $target) {
  $pkg = Join-Path $target 'package.json'
  if (!(Test-Path -LiteralPath $pkg) -or (Get-Content -Raw -LiteralPath $pkg | ConvertFrom-Json).name -ne 'movies-rpg') { throw 'Destination is not a Movies RPG project.' }
}
Write-Host "Source: $source"
Write-Host "Destination: $target"
Write-Host 'Existing Character Studio, model files, .git and package-lock.json will be preserved.'
if ((Read-Host 'Type YES to update') -cne 'YES') { Write-Host 'Cancelled.'; exit 0 }
$preserveStudio = Test-Path -LiteralPath (Join-Path $target 'tools\character-studio')
$backup = $target + '-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
$updated = 0
$skipped = 0
Get-ChildItem -LiteralPath $source -Force -Recurse -File | ForEach-Object {
  $relative = $_.FullName.Substring($source.Length+1)
  if ($relative -match '^(\.git|node_modules|dist|release)(\\|$)' -or $relative -eq 'package-lock.json') { $skipped++; return }
  if ($preserveStudio -and $relative.StartsWith('tools\character-studio\',[StringComparison]::OrdinalIgnoreCase)) { $skipped++; return }
  $dest = Join-Path $target $relative
  if (Test-Path -LiteralPath $dest) {
    if ($relative.StartsWith('public\assets\characters\',[StringComparison]::OrdinalIgnoreCase)) { $skipped++; return }
    if ((Get-FileHash -LiteralPath $_.FullName).Hash -eq (Get-FileHash -LiteralPath $dest).Hash) { $skipped++; return }
    $saved = Join-Path $backup $relative
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $saved) | Out-Null
    Copy-Item -LiteralPath $dest -Destination $saved
  }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest) | Out-Null
  Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
  $updated++
}
Write-Host "Updated: $updated; preserved/unchanged: $skipped"
if (Test-Path -LiteralPath $backup) { Write-Host "Backup: $backup" }
Write-Host 'Now copy hero.glb into public\assets\characters\civilian-male and run SETUP.bat, then START.bat.'
