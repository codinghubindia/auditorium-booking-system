import express, { Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.routes.js';
import venuesRoutes from './routes/venues.routes.js';
import availabilityRoutes from './routes/availability.routes.js';
import bookingsRoutes from './routes/bookings.routes.js';
import adminRoutes from './routes/admin.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import storageRoutes from './routes/storage.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import { errorHandler } from './middleware/error-handler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(): Express {
  const app = express();

  const allowedOrigin = process.env.CLIENT_ORIGIN;

  app.use(
    cors({
      origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
        // Allow requests with no origin (mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);
        if (!allowedOrigin || allowedOrigin === '*') return callback(null, true);
        const origins = allowedOrigin.split(',').map((o) => o.trim());
        // Support exact match, localhost dev servers, and deployment domains (Render, Vercel, Netlify, Cloudflare Pages)
        if (
          origins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('https://localhost:') ||
          origin.endsWith('.onrender.com') ||
          origin.endsWith('.vercel.app') ||
          origin.endsWith('.netlify.app') ||
          origin.endsWith('.pages.dev')
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json());
  app.use(cookieParser());

  // System Health Check (supports both /api/health and /health)
  app.get(['/api/health', '/health'], (_req, res) => {
    res.status(200).json({
      status: 'OK',
      uptimeSeconds: process.uptime(),
      timestamp: new Date().toISOString(),
      service: 'GAT VenueDesk API — Global Academy of Technology',
    });
  });

  // Core API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/venues', venuesRoutes);
  app.use('/api/availability', availabilityRoutes);
  app.use('/api/bookings', bookingsRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/admin/reports', reportsRoutes);
  app.use('/api/admin', storageRoutes);

  // Serve uploaded supporting documents (organized by department)
  const uploadsPath = path.resolve(process.cwd(), 'server/uploads');
  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsPath));

  // Serve static assets if client build exists (Full-stack Render deployment support)
  const clientDistCandidates = [
    path.resolve(__dirname, '../client/dist'),
    path.resolve(__dirname, '../../client/dist'),
  ];
  const clientDistPath = clientDistCandidates.find((dir) => fs.existsSync(dir));

  if (clientDistPath) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
