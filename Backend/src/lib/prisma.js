const { PrismaClient } = require('@prisma/client');
const { env } = require('../config/env');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__shoplitePrisma ||
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.__shoplitePrisma = prisma;
}

module.exports = { prisma };
