-- Local / dev mock data: one org, one project, three users (super admin, manager, developer).
-- Password for all accounts: test1234 (bcrypt 12 rounds).
-- Bcrypt hashes must use dollar-quoting ($bch$...$bch$): plain '-quoted strings break because PostgreSQL
-- treats `$tag$` inside `$2b$12$...` as dollar-quote boundaries.
-- Idempotent: safe to re-run (ON CONFLICT DO NOTHING).

INSERT INTO "Organization" ("id", "name", "slug", "createdAt", "updatedAt")
VALUES (
  'f0000001-0000-4000-8000-000000000001'::uuid,
  'Acme Test Org',
  'acme-test-org',
  NOW(),
  NOW()
)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "User" ("id", "email", "passwordHash", "isSuperAdmin", "createdAt", "updatedAt")
VALUES
  (
    'f0000010-0000-4000-8000-000000000001'::uuid,
    'superadmin@local.test',
    $bch$$2b$12$pyFBDHBv712QWl8/K61rKOCmQ1tpu5w8nU6d2sU4QLO9yu2aTVb4C$bch$,
    true,
    NOW(),
    NOW()
  ),
  (
    'f0000011-0000-4000-8000-000000000001'::uuid,
    'manager@local.test',
    $bch$$2b$12$pyFBDHBv712QWl8/K61rKOCmQ1tpu5w8nU6d2sU4QLO9yu2aTVb4C$bch$,
    false,
    NOW(),
    NOW()
  ),
  (
    'f0000012-0000-4000-8000-000000000001'::uuid,
    'dev@local.test',
    $bch$$2b$12$pyFBDHBv712QWl8/K61rKOCmQ1tpu5w8nU6d2sU4QLO9yu2aTVb4C$bch$,
    false,
    NOW(),
    NOW()
  )
ON CONFLICT ("email") DO NOTHING;

INSERT INTO "OrganizationMember" ("id", "userId", "organizationId", "role", "createdAt")
VALUES
  (
    'f0000020-0000-4000-8000-000000000001'::uuid,
    'f0000010-0000-4000-8000-000000000001'::uuid,
    'f0000001-0000-4000-8000-000000000001'::uuid,
    'ADMIN',
    NOW()
  ),
  (
    'f0000020-0000-4000-8000-000000000002'::uuid,
    'f0000011-0000-4000-8000-000000000001'::uuid,
    'f0000001-0000-4000-8000-000000000001'::uuid,
    'ADMIN',
    NOW()
  ),
  (
    'f0000020-0000-4000-8000-000000000003'::uuid,
    'f0000012-0000-4000-8000-000000000001'::uuid,
    'f0000001-0000-4000-8000-000000000001'::uuid,
    'ADMIN',
    NOW()
  )
ON CONFLICT ("userId", "organizationId") DO NOTHING;

INSERT INTO "Project" (
  "id",
  "name",
  "slug",
  "description",
  "stack",
  "language",
  "framework",
  "codeStyle",
  "constraints",
  "organizationId",
  "createdById",
  "createdAt",
  "webhookSecret"
)
VALUES (
  'f0000002-0000-4000-8000-000000000001'::uuid,
  'Test Project',
  'test-project',
  'Seeded project for local testing',
  ARRAY[]::TEXT[],
  'TypeScript',
  'Fastify',
  '',
  '',
  'f0000001-0000-4000-8000-000000000001'::uuid,
  'f0000010-0000-4000-8000-000000000001'::uuid,
  NOW(),
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "ProjectMembership" ("id", "userId", "projectId", "role", "createdAt", "updatedAt")
VALUES
  (
    'f0000030-0000-4000-8000-000000000001'::uuid,
    'f0000011-0000-4000-8000-000000000001'::uuid,
    'f0000002-0000-4000-8000-000000000001'::uuid,
    'MANAGER',
    NOW(),
    NOW()
  ),
  (
    'f0000030-0000-4000-8000-000000000002'::uuid,
    'f0000012-0000-4000-8000-000000000001'::uuid,
    'f0000002-0000-4000-8000-000000000001'::uuid,
    'DEVELOPER',
    NOW(),
    NOW()
  ),
  (
    'f0000030-0000-4000-8000-000000000003'::uuid,
    'f0000010-0000-4000-8000-000000000001'::uuid,
    'f0000002-0000-4000-8000-000000000001'::uuid,
    'MANAGER',
    NOW(),
    NOW()
  )
ON CONFLICT ("userId", "projectId") DO NOTHING;
