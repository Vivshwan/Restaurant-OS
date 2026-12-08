-- AlterTable
ALTER TABLE "ModifierGroup" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ModifierOption" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;
