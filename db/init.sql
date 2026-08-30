-- =============================================================================
-- E-Signature & Cryptographic Hash Chain Engine Initial Database (signature_db)
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DROP TABLE IF EXISTS "AuditLogEntries" CASCADE;
DROP TABLE IF EXISTS "SignerSteps" CASCADE;
DROP TABLE IF EXISTS "Envelopes" CASCADE;

-- 1. Envelopes (Immutable WORM lock & Final Hash verification)
CREATE TABLE "Envelopes" (
    "Id" SERIAL PRIMARY KEY,
    "EnvelopeCode" VARCHAR(50) NOT NULL UNIQUE,
    "Title" VARCHAR(255) NOT NULL,
    "Description" TEXT,
    "Status" VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, IN_PROGRESS, COMPLETED, VOIDED
    "OriginalDocumentBase64" TEXT NOT NULL,
    "CompletedDocumentBase64" TEXT,
    "CurrentDocumentHash" VARCHAR(100) NOT NULL,
    "IsWormLocked" BOOLEAN DEFAULT FALSE,
    "CreatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "CompletedAt" TIMESTAMP WITH TIME ZONE
);

-- 2. Signer Steps (Sequential signing workflow)
CREATE TABLE "SignerSteps" (
    "Id" SERIAL PRIMARY KEY,
    "EnvelopeId" INT NOT NULL REFERENCES "Envelopes"("Id") ON DELETE CASCADE,
    "SignerEmail" VARCHAR(150) NOT NULL,
    "SignerName" VARCHAR(150) NOT NULL,
    "Role" VARCHAR(100) NOT NULL,
    "StepOrder" INT NOT NULL,
    "Status" VARCHAR(50) DEFAULT 'PENDING', -- PENDING, CURRENT, SIGNED, DECLINED
    "SignatureImageBase64" TEXT,
    "SignedAt" TIMESTAMP WITH TIME ZONE,
    "SignerIpAddress" VARCHAR(50)
);

-- 3. Audit Log Entries (Cryptographic SHA-256 Hash Chain)
CREATE TABLE "AuditLogEntries" (
    "Id" SERIAL PRIMARY KEY,
    "EnvelopeId" INT NOT NULL REFERENCES "Envelopes"("Id") ON DELETE CASCADE,
    "SequenceNumber" INT NOT NULL,
    "Action" VARCHAR(100) NOT NULL,
    "ActorEmail" VARCHAR(150) NOT NULL,
    "Timestamp" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "PreviousHash" VARCHAR(100) NOT NULL,
    "EntryHash" VARCHAR(100) NOT NULL,
    "Details" TEXT
);

-- Seed Sample Active Envelope
INSERT INTO "Envelopes" ("Id", "EnvelopeCode", "Title", "Description", "Status", "OriginalDocumentBase64", "CurrentDocumentHash", "IsWormLocked") VALUES
(1, 'ENV-2026-8801', 'Enterprise Cloud Master Services Agreement (MSA)', 'Legal service agreement with Bangkok Retail Group', 'IN_PROGRESS', 'JVBERi0xLjQKJeLjz9MKNyAwIG9iago8PA...', 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0', FALSE)
ON CONFLICT ("Id") DO NOTHING;

INSERT INTO "SignerSteps" ("Id", "EnvelopeId", "SignerEmail", "SignerName", "Role", "StepOrder", "Status") VALUES
(1, 1, 'legal@enterprise.com', 'Nattawut In-house Counsel', 'LegalReviewer', 1, 'SIGNED'),
(2, 1, 'ceo@bangkokretail.co.th', 'Somchai Executive CEO', 'Signer', 2, 'CURRENT'),
(3, 1, 'compliance@enterprise.com', 'Pichai Compliance Officer', 'Approver', 3, 'PENDING')
ON CONFLICT ("Id") DO NOTHING;

INSERT INTO "AuditLogEntries" ("Id", "EnvelopeId", "SequenceNumber", "Action", "ActorEmail", "PreviousHash", "EntryHash", "Details") VALUES
(1, 1, 1, 'ENVELOPE_CREATED', 'system@enterprise.com', 'GENESIS_HASH_00000000000000000000000000000000000000000000000000000000', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'Envelope created and original PDF cryptographic SHA-256 fingerprint generated.')
ON CONFLICT ("Id") DO NOTHING;

SELECT setval(pg_get_serial_sequence('"Envelopes"', 'Id'), COALESCE(max("Id"), 1)) FROM "Envelopes";
SELECT setval(pg_get_serial_sequence('"SignerSteps"', 'Id'), COALESCE(max("Id"), 1)) FROM "SignerSteps";
SELECT setval(pg_get_serial_sequence('"AuditLogEntries"', 'Id'), COALESCE(max("Id"), 1)) FROM "AuditLogEntries";
