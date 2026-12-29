import { createApp } from './app';
import { connectDatabase, isUsingMemoryDb } from './config/db';
import { env } from './config/env';
import { seedDatabase } from './scripts/seed';

async function bootstrap() {
  await connectDatabase();
  if (isUsingMemoryDb()) {
    await seedDatabase(false);
  }
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[WorkforcePulse API] Running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
