-- CreateTable
CREATE TABLE "dat_requirements" (
    "licenseClassCode" TEXT NOT NULL,
    "transmission" "Transmission" NOT NULL,
    "minKm" INTEGER NOT NULL,
    "minHours" INTEGER NOT NULL,
    "requiresNight" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dat_requirements_pkey" PRIMARY KEY ("licenseClassCode","transmission"),
    CONSTRAINT "dat_requirements_positive" CHECK ("minKm" > 0 AND "minHours" > 0)
);

-- AddForeignKey
ALTER TABLE "dat_requirements" ADD CONSTRAINT "dat_requirements_licenseClassCode_fkey" FOREIGN KEY ("licenseClassCode") REFERENCES "license_classes"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
