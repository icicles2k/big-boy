import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from '../env';

const adapter = new PrismaPg({ connectionString: env.databaseUrl });

/** The one PostgreSQL client used by the whole bot. */
export const prisma = new PrismaClient({ adapter });
