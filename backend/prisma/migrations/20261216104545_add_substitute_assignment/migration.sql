-- CreateTable
CREATE TABLE "SubstituteAssignment" (
    "id" TEXT NOT NULL,
    "chiefId" TEXT NOT NULL,
    "substituteId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubstituteAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SubstituteAssignment_chiefId_startDate_endDate_idx" ON "SubstituteAssignment"("chiefId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "SubstituteAssignment_substituteId_idx" ON "SubstituteAssignment"("substituteId");

-- AddForeignKey
ALTER TABLE "SubstituteAssignment" ADD CONSTRAINT "SubstituteAssignment_chiefId_fkey" FOREIGN KEY ("chiefId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubstituteAssignment" ADD CONSTRAINT "SubstituteAssignment_substituteId_fkey" FOREIGN KEY ("substituteId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
