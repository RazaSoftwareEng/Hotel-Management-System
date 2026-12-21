-- Staff sign-in roles are now only ADMIN and MANAGER.
-- Existing receptionist / housekeeping accounts become managers.
UPDATE "Staff" SET "role" = 'MANAGER' WHERE "role" IN ('RECEPTIONIST', 'HOUSEKEEPING');

ALTER TYPE "StaffRole" RENAME TO "StaffRole_old";
CREATE TYPE "StaffRole" AS ENUM ('ADMIN', 'MANAGER');
ALTER TABLE "Staff" ALTER COLUMN "role" TYPE "StaffRole" USING ("role"::text::"StaffRole");
DROP TYPE "StaffRole_old";
