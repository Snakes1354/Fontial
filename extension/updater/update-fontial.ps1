# Fontial updater: downloads the newest Fontial from GitHub into this Fontial folder.
# Fontial notices its files changed and reloads itself within a minute. Your settings are
# kept: they live in Chrome, not in these files.
param([switch]$Quiet)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Folder = Split-Path -Parent $PSScriptRoot           # the folder that holds manifest.json
$Log = Join-Path $PSScriptRoot 'update-log.txt'
$Status = Join-Path $Folder 'update-status.json'
$ManifestUrl = 'https://raw.githubusercontent.com/Snakes1354/Fontial/HEAD/extension/manifest.json'
$ZipUrl = 'https://github.com/Snakes1354/Fontial/raw/HEAD/fontial-extension.zip'

function Say($msg) {
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Add-Content -Path $Log -Encoding UTF8
  if (-not $Quiet) { Write-Host $msg }
}
function Save-Status($result, $version, $latest) {
  $o = [ordered]@{ lastRun = (Get-Date).ToUniversalTime().ToString('o'); result = $result; version = $version; latest = $latest; auto = [bool]$Quiet }
  ($o | ConvertTo-Json -Compress) | Set-Content -Path $Status -Encoding UTF8
}

# keep the log small
if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 200KB) { Get-Content $Log -Tail 200 | Set-Content $Log -Encoding UTF8 }

$local = $null
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $local = (Get-Content (Join-Path $Folder 'manifest.json') -Raw | ConvertFrom-Json).version
  $remote = (Invoke-RestMethod -UseBasicParsing -Uri ($ManifestUrl + '?t=' + [DateTime]::UtcNow.Ticks)).version
  if (-not $remote) { throw 'Could not read the latest version from GitHub.' }

  if ([version]$remote -le [version]$local) {
    Say "Fontial is up to date (version $local)."
    Save-Status 'up-to-date' $local $remote
    exit 0
  }

  Say "Updating Fontial from $local to $remote..."
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('fontial-update-' + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp 'fontial.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $ZipUrl -OutFile $zip
    $out = Join-Path $tmp 'files'
    Expand-Archive -Path $zip -DestinationPath $out -Force
    $newManifest = Join-Path $out 'manifest.json'
    if (-not (Test-Path $newManifest)) { throw 'The download did not contain Fontial.' }
    $newVersion = (Get-Content $newManifest -Raw | ConvertFrom-Json).version

    # copy every file, and manifest.json last: Fontial reloads when the manifest changes,
    # so by then all the other new files are already in place
    Get-ChildItem -Path $out -Recurse -File | Where-Object { $_.FullName -ne $newManifest } | ForEach-Object {
      $rel = $_.FullName.Substring($out.Length).TrimStart('\', '/')
      $dest = Join-Path $Folder $rel
      $destDir = Split-Path -Parent $dest
      if (-not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
      Copy-Item -Path $_.FullName -Destination $dest -Force
    }
    Copy-Item -Path $newManifest -Destination (Join-Path $Folder 'manifest.json') -Force
    Say "Done! Fontial is now version $newVersion. It will reload itself in Chrome within a minute."
    Save-Status 'updated' $newVersion $remote
  } finally {
    Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
  exit 0
} catch {
  Say "Update failed: $($_.Exception.Message)"
  Save-Status ('failed: ' + $_.Exception.Message) $local $null
  exit 1
}
