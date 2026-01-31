import { Router } from 'express';
import { healthRouter } from './health.js';
import { sessionsRouter } from './sessions.js';

export const v1Router = Router();

v1Router.use('/sessions', sessionsRouter);

v1Router.get('/version', (_req, res) => {
  res.json({ name: 'presentpro-web-backend', phase: 3 });
});

export { healthRouter };
