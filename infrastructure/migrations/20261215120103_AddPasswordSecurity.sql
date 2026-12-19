START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    ALTER TABLE "Users" ADD "FailedLoginCount" integer NOT NULL DEFAULT 0;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    ALTER TABLE "Users" ADD "LockoutEndUtc" timestamp with time zone;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    ALTER TABLE "Users" ADD "MustChangePassword" boolean NOT NULL DEFAULT FALSE;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    ALTER TABLE "Users" ADD "PasswordChangedAt" timestamp with time zone;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    ALTER TABLE "Users" ADD "SecurityStamp" uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    CREATE TABLE "SecurityAuditEvents" (
        "Id" uuid NOT NULL,
        "EventType" character varying(50) NOT NULL,
        "UserId" uuid,
        "ActorUserId" uuid,
        "CompanyId" uuid,
        "Email" character varying(256),
        "IpAddress" character varying(100),
        "UserAgent" character varying(256),
        "Details" character varying(500),
        "CreatedAt" timestamp with time zone NOT NULL,
        CONSTRAINT "PK_SecurityAuditEvents" PRIMARY KEY ("Id")
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    CREATE INDEX "IX_SecurityAuditEvents_CreatedAt" ON "SecurityAuditEvents" ("CreatedAt");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    CREATE INDEX "IX_SecurityAuditEvents_UserId_EventType_CreatedAt" ON "SecurityAuditEvents" ("UserId", "EventType", "CreatedAt");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261215120103_AddPasswordSecurity') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20261215120103_AddPasswordSecurity', '10.0.15');
    END IF;
END $EF$;
COMMIT;

