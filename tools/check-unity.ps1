param([string]$EditorData = 'C:\Program Files\Unity\Hub\Editor\6000.7.0f1\Editor\Data')
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$oldMonoPath = $env:MONO_PATH
try {
    New-Item -ItemType Directory -Force .cache | Out-Null
    $managed = Join-Path $EditorData 'Managed\UnityEngine'
    $env:MONO_PATH = $managed
    $compiler = Get-ChildItem "$EditorData\DotNetSdk\sdk\*\Roslyn\bincore\csc.dll" | Select-Object -First 1
    $references = Get-ChildItem "$managed\UnityEngine*.dll","$EditorData\NetStandard\ref\2.1.0\netstandard.dll" |
        ForEach-Object { '/reference:' + $_.FullName }
    $sources = Get-ChildItem Unity/Assets/*.cs | ForEach-Object FullName
    function Invoke-SilkCompiler {
        & "$EditorData\DotNetSdk\dotnet.exe" $compiler.FullName /nologo /nostdlib /langversion:9 $references $sources @args
        if ($LASTEXITCODE -ne 0) { throw 'C# compilation failed' }
    }
    Invoke-SilkCompiler /target:library /out:.cache/Player.dll
    $references += Get-ChildItem "$managed\UnityEditor*.dll" | ForEach-Object { '/reference:' + $_.FullName }
    $sources += Get-ChildItem Unity/Assets/Editor/*.cs | ForEach-Object FullName
    Invoke-SilkCompiler /define:UNITY_EDITOR /out:.cache/Checks.exe tools/SilkChecks.cs
    & "$EditorData\MonoBleedingEdge\bin\mono.exe" .cache/Checks.exe
    if ($LASTEXITCODE -ne 0) { throw 'Managed checks failed' }
} finally {
    $env:MONO_PATH = $oldMonoPath
    Pop-Location
}
