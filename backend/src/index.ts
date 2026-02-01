import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { env } from './env.js';
import { healthRouter, v1Router } from './routes/index.js';
import { errorHandler, defaultLimiter } from './middleware/index.js';

export const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// Apply default rate limiting to all routes
app.use(defaultLimiter);

// Mount routers
app.use('/health', healthRouter);
app.use('/v1', v1Router);

// Error handler must be last
app.use(errorHandler);

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const port = env().PORT;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`presentpro-web-backend listening on http://localhost:${port}`);
  });
}
