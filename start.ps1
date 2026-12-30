param([switch]$Build)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$local = Join-Path $PSScriptRoot '.local'
$jar = 'target/master-resume-0.1.0.jar'

if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe") -and -not (Get-Command java -ErrorAction SilentlyContinue)) {
    $jdk = Get-Item "$env:USERPROFILE\Downloads\eclipse-java-*\eclipse\plugins\org.eclipse.justj.openjdk.hotspot.jre.full.win32.x86_64_21*\jre" |
        Select-Object -First 1
    if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
}
if ($env:JAVA_HOME) { $env:Path = "$env:JAVA_HOME\bin;$env:Path" }
if (-not (Get-Command java -ErrorAction SilentlyContinue)) { throw 'Install Java 21 or set JAVA_HOME.' }

if ($Build -or -not (Test-Path $jar)) {
    $node = "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin"
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $env:Path = "$node;$env:Path" }
    if (Test-Path "$local\package\bin\npm-cli.js") {
        $env:npm_config_cache = "$local\npm-cache"
        $npm = 'node'
        $npmArgs = @("$local\package\bin\npm-cli.js", '--prefix', 'web')
    } else {
        $npm = 'npm.cmd'
        $npmArgs = @('--prefix', 'web')
    }
    if (-not (Test-Path 'web/node_modules') -or $Build) {
        & $npm @npmArgs ci --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'npm ci failed.' }
    }
    & $npm @npmArgs run build
    if ($LASTEXITCODE) { throw 'React build failed.' }
    if (Test-Path "$local\apache-maven-3.9.11\bin\mvn.cmd") {
        & "$local\apache-maven-3.9.11\bin\mvn.cmd" "-Dmaven.repo.local=$local\repository" package
    } else {
        & mvn.cmd package
    }
    if ($LASTEXITCODE) { throw 'Spring Boot build failed.' }
}

if (-not $env:RESUME_DB_URL -and (Test-Path "$local\data\PG_VERSION")) {
    $env:RESUME_DB_PASSWORD = [IO.File]::ReadAllText("$local\password")
    $pg = "$local\pgsql\bin\pg_ctl.exe"
    & $pg -D "$local\data" status
    if ($LASTEXITCODE -eq 3) {
        & $pg -D "$local\data" -l "$local\postgres.log" -o "-p 55432 -h 127.0.0.1" start
        if ($LASTEXITCODE) { throw 'PostgreSQL failed to start.' }
    } elseif ($LASTEXITCODE) { throw 'Could not check PostgreSQL status.' }
}
if (-not $env:RESUME_DB_PASSWORD) { throw 'Set RESUME_DB_PASSWORD for your local PostgreSQL database.' }
Write-Host 'Open http://127.0.0.1:8080 after Spring Boot starts.'
& java -jar $jar
