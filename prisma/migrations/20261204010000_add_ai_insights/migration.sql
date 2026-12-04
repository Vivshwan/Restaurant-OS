BEGIN;

CREATE TYPE "AiInsightPeriodType" AS ENUM ('WEEKLY', 'MONTHLY');

CREATE TABLE "AiInsight" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "periodType" "AiInsightPeriodType" NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "factsJson" JSONB NOT NULL,
    "insightsJson" JSONB NOT NULL,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiInsight_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiInsight_restaurantId_periodType_periodStart_periodEnd_key"
    ON "AiInsight"("restaurantId", "periodType", "periodStart", "periodEnd");
CREATE INDEX "AiInsight_restaurantId_createdAt_idx" ON "AiInsight"("restaurantId", "createdAt");

ALTER TABLE "AiInsight" ADD CONSTRAINT "AiInsight_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
