import dotenv from 'dotenv';
import { app } from './app.js';
import { connectToDatabase, closeDatabaseConnection } from './lib/mongodb.js';

dotenv.config();

const PORT = parseInt(process.env.PORT || '5000', 10);
const HOST = '0.0.0.0';

async function bootstrap() {
  try {
    console.log('[STARTUP] Connecting to MongoDB Atlas cluster...');
    const { db } = await connectToDatabase();
    console.log(`[STARTUP] Connected to database: ${db.databaseName}`);

    const server = app.listen(PORT, HOST, () => {
      console.log(`====================================================`);
      console.log(` GAT VENUEDESK — PRODUCTION API SERVER`);
      console.log(` Bound on:        http://${HOST}:${PORT}`);
      console.log(` Health check:    http://${HOST}:${PORT}/api/health`);
      console.log(` Environment:     ${process.env.NODE_ENV || 'development'}`);
      console.log(` Timezone:        ${process.env.APP_TIMEZONE || 'Asia/Kolkata'}`);
      console.log(` Ready for Render deployment`);
      console.log(`====================================================`);
    });

    // Graceful shutdown handling
    const handleShutdown = async (signal: string) => {
      console.log(`\n[SHUTDOWN] Received ${signal}. Terminating HTTP server and releasing database connections...`);
      server.close(async () => {
        try {
          await closeDatabaseConnection();
          console.log('[SHUTDOWN] Database pool closed. Graceful shutdown complete.');
          process.exit(0);
        } catch (err) {
          console.error('[SHUTDOWN_ERROR] Error closing database connection:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('[STARTUP_FAILED] Could not bootstrap backend server:', error);
    process.exit(1);
  }
}

bootstrap();

