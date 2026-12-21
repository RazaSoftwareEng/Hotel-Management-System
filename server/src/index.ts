import { buildApp } from './app';
import { config } from './config';
import { prisma } from './db';
import { purgeExpiredSessions } from './plugins/auth';

const app = await buildApp();

const purge = () => purgeExpiredSessions().catch((err) => app.log.warn({ err }, 'session purge failed'));
const purgeTimer = setInterval(purge, 60 * 60 * 1000);
purgeTimer.unref();

async function shutdown(signal: string) {
  app.log.info(`${signal} received, shutting down`);
  clearInterval(purgeTimer);
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ port: config.PORT, host: config.HOST });
  void purge();
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
