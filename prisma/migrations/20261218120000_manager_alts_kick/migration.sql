-- AlterEnum
ALTER TYPE "InfractionType" ADD VALUE 'KICK';

-- CreateTable
CREATE TABLE "LinkWhitelist" (
    "domain" TEXT NOT NULL,
    "addedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LinkWhitelist_pkey" PRIMARY KEY ("domain")
);

-- CreateTable
CREATE TABLE "PendingLink" (
    "id" VARCHAR(12) NOT NULL,
    "guildId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingWord" (
    "id" VARCHAR(12) NOT NULL,
    "guildId" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "severity" "WordSeverity" NOT NULL DEFAULT 'FILTERED',
    "suggestedBy" TEXT NOT NULL,
    "suggestedByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AltLink" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "altId" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AltLink_pkey" PRIMARY KEY ("guildId","userId","altId")
);

-- CreateTable
CREATE TABLE "Rule" (
    "guildId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "Rule_pkey" PRIMARY KEY ("guildId","number")
);

-- CreateTable
CREATE TABLE "Faq" (
    "guildId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,

    CONSTRAINT "Faq_pkey" PRIMARY KEY ("guildId","number")
);

-- CreateTable
CREATE TABLE "AutomodSetting" (
    "guildId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "AutomodSetting_pkey" PRIMARY KEY ("guildId","module")
);

-- CreateIndex
CREATE INDEX "PendingLink_guildId_idx" ON "PendingLink"("guildId");

-- CreateIndex
CREATE INDEX "PendingWord_guildId_idx" ON "PendingWord"("guildId");

-- CreateIndex
CREATE INDEX "AltLink_guildId_altId_idx" ON "AltLink"("guildId", "altId");
