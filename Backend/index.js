const app = require('./src/app');
const { env, assertRequiredEnv } = require('./src/config/env');
const { prisma } = require('./src/lib/prisma');

if (require.main === module) {
  if (env.nodeEnv === 'production') {
    assertRequiredEnv();
  }

  const server = app.listen(env.port, () => {
    console.log(`ShopLite server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
