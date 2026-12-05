$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = (Resolve-Path (Join-Path $here '..')).Path
$out = Join-Path $here 'out'
$dist = Join-Path $root 'frontend-react\dist\index.html'
if (!(Test-Path $dist)) {
    Push-Location (Join-Path $root 'frontend-react')
    npm install --no-audit --no-fund
    npm run build
    Pop-Location
}
New-Item -ItemType Directory -Force -Path $out | Out-Null
javac -d $out (Join-Path $here 'src\BarakaServer.java')
$env:BARAKA_ROOT = $root
$env:BARAKA_DATA = Join-Path $here 'data.json'
$env:PORT = if ($env:PORT) { $env:PORT } else { '8090' }
Write-Host "Starting Baraka Java API on port $env:PORT"
Set-Location $here
java -cp $out BarakaServer
