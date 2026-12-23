const env = require('./config/env');
const { connectDB, getDbMode } = require('./config/db');
const { createApp } = require('./app');
const { seedDatabase } = require('./seed/seedData');

async function bootstrap() {
  await connectDB();

  // Auto-seed when using in-memory dev DB so everything is ready immediately
  if (getDbMode() === 'memory') {
    await seedDatabase({ log: true });
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[server] IMovies API listening on http://localhost:${env.port}`);
    console.log(
      `[server] DB: ${getDbMode()} | Payment: ${
        env.hasRazorpay ? 'razorpay_test' : env.demoPaymentMode ? 'demo' : 'unconfigured'
      } | Cloudinary: ${env.hasCloudinary ? 'on' : 'placeholder'} | SMTP: ${
        env.hasSmtp ? 'on' : 'console-preview'
      }`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err.message);
  process.exit(1);
});
