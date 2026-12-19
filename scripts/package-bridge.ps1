#requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$source = Join-Path $repo 'apps\extension\.output\chrome-mv3'
$manifest = Get-Content -Raw -LiteralPath (Join-Path $source 'manifest.json') | ConvertFrom-Json
$hash = [Security.Cryptography.SHA256]::Create()
$bytes = $hash.ComputeHash([Convert]::FromBase64String($manifest.key))
$id = -join ($bytes[0..15] | ForEach-Object {
    [char](97 + ($_ -shr 4))
    [char](97 + ($_ -band 15))
})
if ($id -ne 'gegdkpoikeoneailhjnjejbbjnnklbab' -or $manifest.manifest_version -ne 3 -or
    $manifest.permissions -notcontains 'nativeMessaging') { throw 'Unexpected extension identity or permissions.' }
$sha = git -C $repo rev-parse HEAD
if ($LASTEXITCODE -or $sha -notmatch '^[a-f0-9]{40}$') { throw 'No source revision.' }
if (git -C $repo status --porcelain) { throw 'Build and package a clean feature commit.' }
$out = Join-Path $repo 'dist'
[void][IO.Directory]::CreateDirectory($out)
$zip = Join-Path $out "echotab-chrome-mv3-$($sha.Substring(0,12)).zip"
if (Test-Path -LiteralPath $zip) { throw 'Package already exists. Use a fresh output directory.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($source, $zip)
$sum = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash.ToLowerInvariant()
"$sum  $([IO.Path]::GetFileName($zip))" | Set-Content -Encoding Ascii -LiteralPath "$zip.sha256"
Write-Output "$sha $zip $sum"
