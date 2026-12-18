# FS Utilities

A Discord moderation bot built with **TypeScript**, **Sapphire Framework**, **discord.js**, **Prisma + PostgreSQL** (infractions, error reports) and **SQLite** (command cooldowns). Prefix commands only (default prefix `>`).

## Commands

- **Util:** `ping`, `stats`, `avatar`, `whois`, `reboot`, `selfharm`, `senddm`, `membercount`, `help` (plus `rule`)
- **Manager:** `addlink`, `rmlink`, `onwhitelist`, `viewlinks`, `approvelink`, `denylink`, `approvealllinks`, `denyalllinks`, `addword`, `rmword`, `onfilter`, `viewlist`, `approve`, `deny`, `approveall`, `denyall`, `rules`, `faqs`, `automods`, `filestrike`, `wipe`, `eval`
- **Moderation:** `warn` (+ shortcuts), `verbal`, `note`, `mute`, `unmute`, `duration`, `kick`, `ban`, `unban`, `warnings`, `case`, `reason`, `rmpunish`, `nickname`, `moderate`, `slowmode`, `purge`, `addrole`, `rmrole`
- **Alts:** `alt`, `clearalts`
- **Lockdowns:** `lock`, `unlock` (both support `--server`)
- **Afk:** `afk`, `resetafk`
- **Fun:** `bean`, `jigsaw`

## Features

- Automod modules (duplicates, links, emojis, walls of text, words) that can be switched on or off with `automods`, with escalation (warns -> mute -> ban)
- Links: members' links that are not whitelisted are removed and queued for staff to approve or deny; word suggestions from staff work the same way
- Every infraction is logged to a Discord channel, and removing an infraction (`rmpunish`) also lifts the mute or ban
- Centralized error handling: unexpected errors get a UUID, are logged to console + `logs/`, stored in PostgreSQL and (optionally) posted to an error channel
- Staff are identified by role IDs, owners by user IDs (all in `.env`)

## Setup (short version)

1. Install Node.js 22 LTS, PostgreSQL (with pgAdmin) and optionally Docker Desktop.
2. Copy `.env.example` to `.env` and fill it in.
3. `npm install`
4. `npx prisma migrate deploy`
5. `npm run dev` (or `docker compose up -d --build`)

In the Discord Developer Portal enable the **Server Members** and **Message Content** privileged intents.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Compile and start the bot |
| `npm run build` / `npm start` | Compile / run compiled code |
| `npm run typecheck` | Type-check without emitting |
| `npm run prisma:deploy` | Apply database migrations |
| `npm run prisma:studio` | Browse the database in the browser |

## Project layout

```
prisma/            schema + migrations
src/index.ts       entry point
src/commands/      moderation, util, fun, config commands
src/listeners/     ready, messageCreate (automod), error handlers
src/preconditions/ StaffOnly, OwnerOnly, SqliteCooldown
src/lib/           env, logging, database, errors, moderation services, automod
src/config/        automod limits, word lists, rules text
```
