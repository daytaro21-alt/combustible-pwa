<#
.SYNOPSIS
  Instalador y actualizador todo-en-uno para el Servidor Windows de Costa Transport E.I.R.L.
  Levanta PostgreSQL 16 + API Node.js + PWA Nginx + (Opcional) Cloudflare Tunnel HTTPS.
#>

$ErrorActionPreference = "Stop"

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "  Costa Transport E.I.R.L. - Despliegue en Servidor Corporativo" -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

# 1. Verificar Docker
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Docker no está instalado o no está en el PATH." -ForegroundColor Red
    Write-Host "Instala Docker Desktop (o Rancher Desktop) en el servidor Windows y reinicia esta ventana." -ForegroundColor Yellow
    exit 1
}

try {
    docker info | Out-Null
} catch {
    Write-Host "[ERROR] El motor de Docker no está iniciado. Abre Docker Desktop y espera a que muestre 'Engine running'." -ForegroundColor Red
    exit 1
}

function New-RandomHex([int]$bytes) {
    $buffer = New-Object byte[] $bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buffer)
    return ($buffer | ForEach-Object { $_.ToString("x2") }) -join ""
}

# 2. Generar .env seguro si no existe
if (-not (Test-Path ".env")) {
    Write-Host "[1/3] Generando archivo .env con claves criptográficas aleatorias..." -ForegroundColor Green
    $pgPass = New-RandomHex 16
    $jwtKey = New-RandomHex 32

    $tunnelToken = Read-Host "Pega tu CLOUDFLARE_TUNNEL_TOKEN (o presiona ENTER para dejarlo solo en red local por ahora)"

    @"
APP_PORT=8080
POSTGRES_PASSWORD=$pgPass
JWT_SECRET=$jwtKey
ADMIN_EMAIL=daytaro21@hotmail.com
ADMIN_INITIAL_PASSWORD=CostaAdmin2026!
FIELD_EMAIL=daytaro21@gmail.com
FIELD_INITIAL_PASSWORD=CostaCampo2026!
CLOUDFLARE_TUNNEL_TOKEN=$tunnelToken
"@ | Set-Content -Path ".env" -Encoding UTF8

    Write-Host "  -> Archivo .env creado correctamente." -ForegroundColor Green
} else {
    Write-Host "[1/3] Usando archivo .env existente." -ForegroundColor Yellow
}

# Leer variables clave desde .env
$envLines = Get-Content ".env" | Where-Object { $_ -and -not $_.StartsWith("#") }
$envMap = @{}
foreach ($line in $envLines) {
    $parts = $line -split "=", 2
    if ($parts.Length -eq 2) {
        $envMap[$parts[0].Trim()] = $parts[1].Trim()
    }
}

$appPort = if ($envMap["APP_PORT"]) { $envMap["APP_PORT"] } else { "8080" }
$hasTunnel = -not [string]::IsNullOrWhiteSpace($envMap["CLOUDFLARE_TUNNEL_TOKEN"])

# 3. Construir y levantar contenedores
Write-Host "[2/3] Compilando e iniciando contenedores (PostgreSQL + API + PWA)..." -ForegroundColor Green
if ($hasTunnel) {
    Write-Host "  -> Cloudflare Tunnel detectado: activando acceso HTTPS seguro para celulares en ruta." -ForegroundColor Cyan
    docker compose --profile tunnel up -d --build
} else {
    docker compose up -d --build
}

# 4. Obtener IP local LAN del servidor
$localIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.InterfaceAlias -notlike "*vEthernet*" } |
    Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $localIp) { $localIp = "localhost" }

Write-Host ""
Write-Host "==================================================================" -ForegroundColor Green
Write-Host "  SISTEMA ACTIVO EN EL SERVIDOR DE COSTA TRANSPORT E.I.R.L." -ForegroundColor Green
Write-Host "==================================================================" -ForegroundColor Green
Write-Host "  Acceso local en este servidor: http://localhost:$appPort"
Write-Host "  Acceso en red de oficina LAN:  http://${localIp}:$appPort"
if ($hasTunnel) {
    Write-Host "  Acceso externo (Celulares 4G): https://tu-subdominio.tudominio.com (vía Cloudflare Tunnel)" -ForegroundColor Cyan
} else {
    Write-Host "  Acceso externo HTTPS:          Pendiente (agrega CLOUDFLARE_TUNNEL_TOKEN en .env y vuelve a ejecutar este script)" -ForegroundColor Yellow
}
Write-Host ""
Write-Host "  Credenciales iniciales creadas:" -ForegroundColor White
Write-Host "    Administrador: daytaro21@hotmail.com  /  CostaAdmin2026!"
Write-Host "    Campo:         daytaro21@gmail.com    /  CostaCampo2026!"
Write-Host "==================================================================" -ForegroundColor Green
