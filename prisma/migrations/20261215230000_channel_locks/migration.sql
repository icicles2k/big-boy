-- CreateTable
CREATE TABLE "ChannelLock" (
    "channelId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "previous" TEXT NOT NULL,
    "lockedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelLock_pkey" PRIMARY KEY ("channelId")
);

-- CreateIndex
CREATE INDEX "ChannelLock_guildId_idx" ON "ChannelLock"("guildId");
