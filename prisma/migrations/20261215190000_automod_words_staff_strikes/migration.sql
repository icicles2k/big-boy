-- CreateEnum
CREATE TYPE "WordSeverity" AS ENUM ('FILTERED', 'SEVERE');

-- CreateTable
CREATE TABLE "AutomodWord" (
    "word" TEXT NOT NULL,
    "severity" "WordSeverity" NOT NULL DEFAULT 'FILTERED',
    "addedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomodWord_pkey" PRIMARY KEY ("word")
);

-- CreateTable
CREATE TABLE "StaffStrike" (
    "id" VARCHAR(12) NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "issuerId" TEXT NOT NULL,
    "issuerName" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "cleared" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffStrike_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffStrike_guildId_userId_idx" ON "StaffStrike"("guildId", "userId");
