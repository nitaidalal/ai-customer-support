import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.config.js';
import { env } from './config/env.config.js';

let server;
let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.info(`${signal} received; shutting down`);

  const timeout = setTimeout(() => process.exit(1), 10000);
  timeout.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await mongoose.disconnect();
    clearTimeout(timeout);
    process.exit(0);
  } catch {
    console.error('Shutdown failed');
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

try {
  await connectDB();
  server = app.listen(env.PORT, () => {
    console.info(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
  server.on('error', async () => {
    console.error('HTTP server failed to listen; check the port and permissions');
    await mongoose.disconnect();
    process.exit(1);
  });
} catch {
  // Driver messages can include connection details; keep credentials out of logs.
  console.error('Startup failed: could not connect to MongoDB. Check MONGODB_URI, Atlas network access, and database credentials.');
  await mongoose.disconnect();
  process.exit(1);
}
