-- CreateEnum
CREATE TYPE "InfractionType" AS ENUM ('WARN', 'NOTE', 'TIMEOUT', 'UNTIMEOUT', 'BAN', 'UNBAN');

-- CreateEnum
CREATE TYPE "InfractionSource" AS ENUM ('MANUAL', 'AUTOMOD');

-- CreateTable
CREATE TABLE "Infraction" (
    "id" VARCHAR(12) NOT NULL,
    "guildId" TEXT NOT NULL,
    "type" "InfractionType" NOT NULL,
    "source" "InfractionSource" NOT NULL DEFAULT 'MANUAL',
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "moderatorId" TEXT NOT NULL,
    "moderatorName" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "content" TEXT,
    "durationMs" BIGINT,
    "endsAt" TIMESTAMP(3),
    "endNotified" BOOLEAN NOT NULL DEFAULT false,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "Infraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErrorReport" (
    "id" UUID NOT NULL,
    "command" TEXT,
    "userId" TEXT,
    "guildId" TEXT,
    "channelId" TEXT,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ErrorReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Infraction_guildId_userId_idx" ON "Infraction"("guildId", "userId");

-- CreateIndex
CREATE INDEX "Infraction_expiresAt_idx" ON "Infraction"("expiresAt");

-- CreateIndex
CREATE INDEX "Infraction_type_endsAt_endNotified_idx" ON "Infraction"("type", "endsAt", "endNotified");

-- CreateIndex
CREATE INDEX "ErrorReport_createdAt_idx" ON "ErrorReport"("createdAt");
