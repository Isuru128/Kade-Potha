import app from './app.js';
import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { ensureCatalogSeeded } from './services/catalog.service.js';

const startServer = async () => {
  try {
    await connectDB();

    // Auto-seed the shared Sri Lankan product catalog once if empty
    ensureCatalogSeeded().catch((err) => {
      console.error('Catalog auto-seed warning:', err.message);
    });

    const server = app.listen(env.port, () => {
      console.log(`Server running on Port:${env.port}`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Closing server...`);
      server.close(async () => {
        await disconnectDB();
        console.log('Server closed.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
