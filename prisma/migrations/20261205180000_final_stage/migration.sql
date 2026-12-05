-- CreateEnum
CREATE TYPE "RunStage" AS ENUM ('QUALIFYING', 'FINAL');

-- AlterTable
ALTER TABLE "Draw" ADD COLUMN     "finalCutTime" DECIMAL(8,3),
ADD COLUMN     "qualifyingClosedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Run" ADD COLUMN     "qualifyingRunId" TEXT,
ADD COLUMN     "stage" "RunStage" NOT NULL DEFAULT 'QUALIFYING';

-- CreateIndex
CREATE UNIQUE INDEX "Run_qualifyingRunId_key" ON "Run"("qualifyingRunId");

-- AddForeignKey
ALTER TABLE "Run" ADD CONSTRAINT "Run_qualifyingRunId_fkey" FOREIGN KEY ("qualifyingRunId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

