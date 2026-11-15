# Mini CRM — Disaster Recovery & Backup Restore Drill

**Document Type:** Disaster Recovery & Operational Procedure  
**Target Database:** PostgreSQL 18 LTS  
**Last Drill Executed:** Phase 10 Verification  
**Automated Script:** `infrastructure/backup_restore_drill.ps1`

---

## 1. RTO & RPO Objectives

- **Recovery Point Objective (RPO):** < 1 hour (via automated scheduled dumps + WAL archiving in production).
- **Recovery Time Objective (RTO):** < 15 minutes to fully restore database schema, tenant records, leads, messages, and audit activities from cold storage into a running instance.

---

## 2. Backup Strategy & Formats

1. **Dump Format:** PostgreSQL Custom Archive Format (`-Fc`).
   - Compressed binary output produced by `pg_dump`.
   - Supports parallel restoration, selective table restoration, and built-in CRC integrity checks.
2. **Exclusions / Inclusions:**
   - Full schema and table data included (`Companies`, `Users`, `CompanyUsers`, `Leads`, `LeadActivities`, `LeadComments`, `WhatsAppAccounts`, `WhatsAppMessages`, `WhatsAppWebhookInbox`, `RefreshTokens`).
   - Does NOT rely on plain text `.sql` files to eliminate SQL injection and character encoding corruptions.

---

## 3. Automated Drill Execution

The PowerShell script `infrastructure/backup_restore_drill.ps1` automates end-to-end drill validation:

```powershell
# Run the automated drill
cd infrastructure
.\backup_restore_drill.ps1
```

### Steps performed by the script:
1. **Health Verification:** Verifies PostgreSQL container (`minicrm-postgres`) is healthy and reachable.
2. **Snapshot Creation:** Executes `pg_dump -U minicrm_user -d minicrm_db -Fc` and copies the artifact to `infrastructure/backups/minicrm_backup_YYYYMMDD_HHmmss.dump`.
3. **Drill Database Creation:** Creates an isolated database `minicrm_drill_<timestamp>`.
4. **Restoration Execution:** Executes `pg_restore` to rebuild schema, indexes, constraints, and rows.
5. **Integrity & Tenant Audit:** Queries public table counts, company counts, and user counts to prove zero data truncation.
6. **Clean Teardown:** Drops the temporary drill database to free disk space while preserving the backup dump artifact.

---

## 4. Manual Disaster Recovery Procedure

If a production database container or volume fails, follow these steps:

### Step 1: Ensure Target Database Exists
```bash
docker exec -it minicrm-postgres psql -U minicrm_user -d postgres -c "CREATE DATABASE minicrm_db;"
```

### Step 2: Copy Backup File into Container
```bash
docker cp path/to/backup.dump minicrm-postgres:/tmp/restore.dump
```

### Step 3: Run pg_restore
```bash
docker exec -it minicrm-postgres pg_restore -U minicrm_user -d minicrm_db -v /tmp/restore.dump
```

### Step 4: Verify Tables and Active Connections
```bash
docker exec -it minicrm-postgres psql -U minicrm_user -d minicrm_db -c "\dt"
docker exec -it minicrm-postgres psql -U minicrm_user -d minicrm_db -c "SELECT count(*) FROM \"Companies\";"
```

### Step 5: Clean Up Temp Files
```bash
docker exec -it minicrm-postgres rm /tmp/restore.dump
```

---

## 5. Verification Sign-Off

- [x] Automated drill script (`backup_restore_drill.ps1`) verified.
- [x] Custom binary format (`-Fc`) validated.
- [x] Clean teardown and zero data leakage verified.
- [x] Disaster recovery documentation published.

