# Builds the Dangme Android IME APK without Gradle (aapt2 + javac + d8 + apksigner).
# Usage:
#   powershell -ExecutionPolicy Bypass -File build-apk.ps1
# Optional:
#   -Sdk "C:\path\to\android-sdk" -Jdk "C:\path\to\jdk"

#   Defaults: $env:ANDROID_SDK_ROOT / $env:ANDROID_HOME and $env:JAVA_HOME,
#   falling back to ~/AndroidDev/sdk and ~/AndroidDev/jdk/current.

param(
    [string]$Sdk = $(if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } elseif ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $HOME "AndroidDev\sdk" }),
    [string]$Jdk = $(if ($env:JAVA_HOME) { $env:JAVA_HOME } else { Join-Path $HOME "AndroidDev\jdk\current" })
)

$ErrorActionPreference = "Stop"

$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BuildDir = Join-Path $AppDir "build-manual"
$BuildTools = Join-Path $Sdk (Join-Path "build-tools" "34.0.0")
$AndroidJar = Join-Path $Sdk (Join-Path "platforms" (Join-Path "android-34" "android.jar"))
$WindowsHost = ($env:OS -like "Windows_NT")

function Resolve-Tool([string]$Directory, [string[]]$Names) {
    foreach ($name in $Names) {
        $candidate = Join-Path $Directory $name
        if (Test-Path $candidate) { return $candidate }
    }
    return (Join-Path $Directory $Names[0])
}

$Aapt2 = Resolve-Tool $BuildTools @( $(if ($WindowsHost) { "aapt2.exe" } else { "aapt2" }), "aapt2.exe" )
$D8 = Resolve-Tool $BuildTools @( $(if ($WindowsHost) { "d8.bat" } else { "d8" }), "d8.bat", "d8" )
$ZipAlign = Resolve-Tool $BuildTools @( $(if ($WindowsHost) { "zipalign.exe" } else { "zipalign" }), "zipalign.exe" )
$ApkSigner = Resolve-Tool $BuildTools @( $(if ($WindowsHost) { "apksigner.bat" } else { "apksigner" }), "apksigner.bat", "apksigner" )
$Javac = Resolve-Tool (Join-Path $Jdk "bin") @( $(if ($WindowsHost) { "javac.exe" } else { "javac" }), "javac.exe" )

foreach ($tool in @($Aapt2, $D8, $ZipAlign, $ApkSigner, $AndroidJar, $Javac)) {
    if (-not (Test-Path $tool)) { throw "Missing build tool: $tool" }
}

$env:JAVA_HOME = $Jdk
$PathSeparator = if ($WindowsHost) { ";" } else { ":" }
$env:Path = (Join-Path $Jdk "bin") + $PathSeparator + $env:Path

function Quote-Arg([string]$value) {
    if ($value -match '\s') { return '"' + $value.Replace('"', '\"') + '"' }
    return $value
}

New-Item -ItemType Directory -Force $BuildDir | Out-Null
foreach ($p in @("classes", "dex", "gen", "apk-assets")) {
    $full = Join-Path $BuildDir $p
    if (Test-Path $full) { Remove-Item $full -Recurse -Force }
    New-Item -ItemType Directory -Force $full | Out-Null
}
foreach ($f in @("res.zip", "base.apk", "unsigned.apk", "aligned.apk", "app-debug.apk", "app-debug.apk.idsig")) {
    $full = Join-Path $BuildDir $f
    if (Test-Path $full) { Remove-Item $full -Force }
}

# Only the runtime suggestion index is bundled; the 84 MB full index is a source artifact.
Copy-Item (Join-Path $AppDir "app/src/main/assets/suggestions.json") (Join-Path $BuildDir "apk-assets/suggestions.json") -Force

Write-Host "1/6 Compiling resources..."
& $Aapt2 compile --dir (Join-Path $AppDir "app/src/main/res") -o (Join-Path $BuildDir "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "2/6 Linking base APK..."
& $Aapt2 link `
    -o (Join-Path $BuildDir "base.apk") `
    -I $AndroidJar `
    --manifest (Join-Path $BuildDir "AndroidManifest.xml") `
    -R (Join-Path $BuildDir "res.zip") `
    -A (Join-Path $BuildDir "apk-assets") `
    --java (Join-Path $BuildDir "gen") `
    --auto-add-overlay `
    --min-sdk-version 24 `
    --target-sdk-version 34
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3/6 Compiling Java..."
$sources = @(Get-ChildItem (Join-Path $AppDir "app/src/main/java") -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$sources += @(Get-ChildItem (Join-Path $BuildDir "gen") -Recurse -Filter R.java | ForEach-Object { $_.FullName })
# An argfile avoids Windows' command-line length limit with many generated R.java/class files.
$javacArgFile = Join-Path $BuildDir "javac-args.txt"
$javacArgs = @("-encoding", "UTF-8", "-source", "8", "-target", "8", "-Xlint:-options",
    "-bootclasspath", (Quote-Arg $AndroidJar), "-d", (Quote-Arg (Join-Path $BuildDir "classes")))
$javacArgs += @($sources | ForEach-Object { Quote-Arg $_ })
[System.IO.File]::WriteAllLines($javacArgFile, [string[]]$javacArgs)
& $Javac "@$javacArgFile"
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4/6 Dexing..."
$classFiles = @(Get-ChildItem (Join-Path $BuildDir "classes") -Recurse -Filter *.class | ForEach-Object { $_.FullName })
$d8ArgFile = Join-Path $BuildDir "d8-args.txt"
$d8Args = @("--min-api", "24", "--lib", (Quote-Arg $AndroidJar),
    "--output", (Quote-Arg (Join-Path $BuildDir "dex")))
$d8Args += @($classFiles | ForEach-Object { Quote-Arg $_ })
[System.IO.File]::WriteAllLines($d8ArgFile, [string[]]$d8Args)
& $D8 "@$d8ArgFile"
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "5/6 Packaging and aligning..."
Copy-Item (Join-Path $BuildDir "base.apk") (Join-Path $BuildDir "unsigned.apk") -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open((Join-Path $BuildDir "unsigned.apk"), "Update")
$entry = $zip.CreateEntry("classes.dex", [System.IO.Compression.CompressionLevel]::Optimal)
$out = $entry.Open()
$in = [System.IO.File]::OpenRead((Join-Path $BuildDir "dex/classes.dex"))
$in.CopyTo($out)
$in.Close()
$out.Close()
$zip.Dispose()

& $ZipAlign -f 4 (Join-Path $BuildDir "unsigned.apk") (Join-Path $BuildDir "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "6/6 Signing..."
& $ApkSigner sign `
    --ks (Join-Path $BuildDir "debug.keystore") `
    --ks-pass pass:android `
    --key-pass pass:android `
    --out (Join-Path $BuildDir "app-debug.apk") `
    (Join-Path $BuildDir "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

& $ApkSigner verify (Join-Path $BuildDir "app-debug.apk")
if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed" }

$apk = Get-Item (Join-Path $BuildDir "app-debug.apk")
$hash = (Get-FileHash $apk.FullName -Algorithm SHA256).Hash
Write-Host ""
Write-Host "Built:  $($apk.FullName)"
Write-Host "Size:   $($apk.Length) bytes"
Write-Host "SHA256: $hash"
exit 0
