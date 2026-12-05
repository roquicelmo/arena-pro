-- Um atleta pode se inscrever como cabeceiro e como pezeiro na mesma prova (uma vez em cada categoria).

-- DropIndex
DROP INDEX "EventRegistration_eventId_athleteId_key";

-- CreateIndex
CREATE UNIQUE INDEX "EventRegistration_eventId_athleteId_category_key" ON "EventRegistration"("eventId", "athleteId", "category");
