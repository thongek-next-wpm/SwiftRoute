import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db/database.js';
import { createAuthRouter } from './routes/auth.js';
import { createOrdersRouter } from './routes/orders.js';
import { createDispatchRouter } from './routes/dispatch.js';
import { createWarehouseRouter } from './routes/warehouse.js';
import { createDriverRouter } from './routes/driver.js';
import { createFinanceRouter } from './routes/finance.js';
import { createUsersRouter } from './routes/users.js';
import { createIntegrationsRouter, createOpenApiRouter } from './routes/integrations.js';
import { createMapsRouter } from './routes/maps.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(db) {
  const database = db ?? createDatabase();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'SwiftRoute Logistics API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(database));
  app.use('/api/orders', createOrdersRouter(database));
  app.use('/api/dispatch', createDispatchRouter(database));
  app.use('/api/warehouse', createWarehouseRouter(database));
  app.use('/api/driver', createDriverRouter(database));
  app.use('/api/finance', createFinanceRouter(database));
  app.use('/api/users', createUsersRouter(database));
  app.use('/api/integrations', createIntegrationsRouter(database));
  app.use('/api/maps', createMapsRouter(database));
  app.use('/api/v1', createOpenApiRouter(database));

  return { app, db: database };
}
