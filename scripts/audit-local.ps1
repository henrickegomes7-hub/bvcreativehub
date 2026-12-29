param([string] $Browser = "C:/Program Files/Google/Chrome/Application/chrome.exe")
$ErrorActionPreference = "Stop"
if (!(Test-Path -LiteralPath $Browser -PathType Leaf)) { throw "Informe o caminho de Chrome ou Edge com -Browser." }
$lab = Join-Path ([IO.Path]::GetTempPath()) ("bvh-lab-" + [guid]::NewGuid().ToString("N"))
New-Item -Type Directory -Path $lab | Out-Null
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$started = $false
$previousLab = $env:BV_AUDIT_LAB
$previousBrowser = $env:BV_AUDIT_BROWSER
Push-Location $root
try {
  npm.cmd install --prefix $lab embedded-postgres@17.5.0-beta.15 playwright-core@1.66.1 --ignore-scripts --no-audit --no-fund
  if ($LASTEXITCODE) { throw "Falha ao preparar o laboratorio." }
  $bin = Join-Path $lab "node_modules/@embedded-postgres/windows-x64/native/bin"
  [IO.File]::WriteAllText((Join-Path $lab "pgpass"), [guid]::NewGuid().ToString("N"))
  & "$bin/initdb.exe" -D "$lab/pgdata" -U bv_lab --no-locale -E UTF8 -A scram-sha-256 "--pwfile=$lab/pgpass"
  if ($LASTEXITCODE) { throw "Falha ao inicializar o cluster novo." }
  & "$bin/pg_ctl.exe" -D "$lab/pgdata" -l "$lab/server.log" -o "-h 127.0.0.1 -p 55371" -w start
  if ($LASTEXITCODE) { throw "O cluster isolado falhou ao iniciar. Confira a porta 55371." }
  $started = $true
  $env:BV_AUDIT_LAB = $lab
  $env:BV_AUDIT_BROWSER = $Browser
  npm.cmd run build
  if ($LASTEXITCODE) { throw "Falha no build." }
  node --import tsx scripts/audit-local.mjs
  if ($LASTEXITCODE) { throw "Falha no roteiro de integracao." }
} finally {
  Pop-Location
  $env:BV_AUDIT_LAB = $previousLab
  $env:BV_AUDIT_BROWSER = $previousBrowser
  if ($started) {
    & "$bin/pg_ctl.exe" -D "$lab/pgdata" -m fast -w stop
    if ($LASTEXITCODE) { throw "Confira o processo PostgreSQL do laboratorio antes de remover a pasta." }
  }
  $target = (Resolve-Path -LiteralPath $lab).Path
  $temp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
  if ([IO.Path]::GetDirectoryName($target) -eq $temp -and [IO.Path]::GetFileName($target) -match '^bvh-lab-[a-f0-9]{32}$') {
    Remove-Item -LiteralPath $target -Recurse -Force
  }
}
