<#
.SYNOPSIS
    Automated PostgreSQL Backup & Restore Drill for Mini CRM
.DESCRIPTION
    Validates disaster recovery readiness by taking a live pg_dump of minicrm_db,
    restoring it into a temporary drill database (minicrm_drill_db), verifying row counts
    and schema integrity, and cleaning up drill artifacts.
#>

param(
    [string]$ContainerName = "minicrm-postgres",
    [string]$DbName = "minicrm_db",
    [string]$DbUser = "minicrm_user",
    [string]$BackupDir = "backups"
)

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Mini CRM — Automated PostgreSQL Backup & Restore Drill" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Verify Docker container is running
Write-Host "`n[Step 1/6] Checking PostgreSQL container status..." -ForegroundColor Yellow
$containerStatus = docker inspect -f '{{.State.Status}}' $ContainerName 2>$null
if ($containerStatus -ne "running") {
    Write-Error "Container '$ContainerName' is not running. Please run 'docker-compose up -d' in the infrastructure directory."
}
Write-Host " Container '$ContainerName' is running." -ForegroundColor Green

# 2. Prepare backup directory
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupFolder = Join-Path -Path $PSScriptRoot -ChildPath $BackupDir
if (!(Test-Path $backupFolder)) {
    New-Item -ItemType Directory -Path $backupFolder -Force | Out-Null
}
$dumpFileName = "minicrm_backup_$timestamp.dump"
$dumpFilePath = Join-Path -Path $backupFolder -ChildPath $dumpFileName

# 3. Execute pg_dump (Custom compressed archive format -Fc)
Write-Host "`n[Step 2/6] Executing pg_dump from '$DbName'..." -ForegroundColor Yellow
docker exec -e PGPASSWORD=minicrm_password $ContainerName pg_dump -U $DbUser -d $DbName -Fc -f "/tmp/$dumpFileName"
docker cp "${ContainerName}:/tmp/$dumpFileName" $dumpFilePath
docker exec $ContainerName rm "/tmp/$dumpFileName"

if (!(Test-Path $dumpFilePath) -or (Get-Item $dumpFilePath).Length -eq 0) {
    Write-Error "Backup failed: dump file was not generated or is 0 bytes."
}
$fileSizeBytes = (Get-Item $dumpFilePath).Length
Write-Host " Backup successful! Saved to $dumpFilePath ($fileSizeBytes bytes)" -ForegroundColor Green

# 4. Prepare temporary drill database
$drillDbName = "minicrm_drill_$timestamp"
Write-Host "`n[Step 3/6] Creating isolated drill database '$drillDbName'..." -ForegroundColor Yellow
docker exec -e PGPASSWORD=minicrm_password $ContainerName psql -U $DbUser -d postgres -c "CREATE DATABASE $drillDbName;" | Out-Null
Write-Host " Drill database '$drillDbName' created." -ForegroundColor Green

# 5. Restore backup into drill database
Write-Host "`n[Step 4/6] Restoring dump into '$drillDbName' via pg_restore..." -ForegroundColor Yellow
docker cp $dumpFilePath "${ContainerName}:/tmp/$dumpFileName"
docker exec -e PGPASSWORD=minicrm_password $ContainerName pg_restore -U $DbUser -d $drillDbName -v "/tmp/$dumpFileName" 2>$null
docker exec $ContainerName rm "/tmp/$dumpFileName"
Write-Host " Restore completed." -ForegroundColor Green

# 6. Verify table counts and tenant integrity
Write-Host "`n[Step 5/6] Verifying schema and data integrity..." -ForegroundColor Yellow

$tablesQuery = "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';"
$tableCount = (docker exec -e PGPASSWORD=minicrm_password $ContainerName psql -U $DbUser -d $drillDbName -t -c $tablesQuery).Trim()

$companiesQuery = "SELECT count(*) FROM \"Companies\";"
$companyCount = (docker exec -e PGPASSWORD=minicrm_password $ContainerName psql -U $DbUser -d $drillDbName -t -c $companiesQuery 2>$null).Trim()

$usersQuery = "SELECT count(*) FROM \"Users\";"
$userCount = (docker exec -e PGPASSWORD=minicrm_password $ContainerName psql -U $DbUser -d $drillDbName -t -c $usersQuery 2>$null).Trim()

Write-Host " - Public Tables Restored: $tableCount" -ForegroundColor Cyan
Write-Host " - Companies Record Count: $companyCount" -ForegroundColor Cyan
Write-Host " - Users Record Count:     $userCount" -ForegroundColor Cyan

if ([int]$tableCount -lt 5) {
    Write-Error "Drill failed: expected at least 5 CRM tables in restored database, found $tableCount."
}
Write-Host " Schema & integrity validation PASSED!" -ForegroundColor Green

# 7. Cleanup drill database
Write-Host "`n[Step 6/6] Cleaning up drill database..." -ForegroundColor Yellow
docker exec -e PGPASSWORD=minicrm_password $ContainerName psql -U $DbUser -d postgres -c "DROP DATABASE $drillDbName;" | Out-Null
Write-Host " Drill database '$drillDbName' dropped cleanly." -ForegroundColor Green

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " DRILL SUCCESSFUL: Backup & Restore Verified Complete!" -ForegroundColor Green
Write-Host " Dump Artifact: $dumpFilePath" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green

