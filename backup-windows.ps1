<#
.SYNOPSIS
  Respaldo automático diario (PostgreSQL + Fotos de evidencia) para Windows Server.
  Programar en Task Scheduler de Windows todos los días a las 02:00 AM.
#>

param(
    [string]$BackupRoot = "C:\Backups\CostaTransport",
    [int]$RetentionDays = 30
)

$ErrorActionPreference = "Stop"
$stamp = Get-Date -Format "yyyy-MM-dd_HH-mm"
$targetDir = Join-Path $BackupRoot $stamp
New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

Write-Host "[1/3] Respaldando base de datos PostgreSQL..."
$sqlFile = Join-Path $targetDir "costa_transport_$stamp.sql"
docker exec costa_transport_db pg_dump -U costa -d costa_transport > $sqlFile

Write-Host "[2/3] Respaldando fotografías de evidencia (/app/uploads)..."
$uploadsTar = Join-Path $targetDir "uploads_$stamp.tar.gz"
docker exec costa_transport_api tar -czf - -C /app uploads > $uploadsTar

Write-Host "[3/3] Comprimiendo respaldo y limpiando copias mayores a $RetentionDays días..."
$zipPath = Join-Path $BackupRoot "CostaTransport_Backup_$stamp.zip"
Compress-Archive -Path "$targetDir\*" -DestinationPath $zipPath -Force
Remove-Item -Recurse -Force $targetDir

Get-ChildItem -Path $BackupRoot -Filter "CostaTransport_Backup_*.zip" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } |
    Remove-Item -Force

Write-Host "Respaldo completado: $zipPath" -ForegroundColor Green
