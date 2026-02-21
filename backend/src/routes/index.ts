import { Router } from 'express';
import { healthRouter } from './health.js';
import { sessionsRouter } from './sessions.js';
import { transcribeRouter } from './transcribe.js';
import { pdfRouter, ocrRouter } from './pdf.js';
import { coachRouter } from './coach.js';
import { sessionLabelRouter } from './sessionLabel.js';
import { insightsRouter } from './insights.js';
import { coachChatRouter } from './coachChat.js';
import { coachHistoryRouter } from './coachHistory.js';
import { interviewQuestionsRouter } from './interviewQuestions.js';
import { improvementsRouter } from './improvements.js';
import { profileRouter } from './profile.js';
import { billingRouter } from './billing.js';
import { adminRouter } from './admin.js';
import { waitlistRouter } from './waitlist.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireActivePaidAccess } from '../middleware/billingAccess.js';

export const v1Router = Router();

v1Router.use('/sessions', authMiddleware, requireActivePaidAccess, sessionsRouter);
v1Router.use('/transcribe', authMiddleware, requireActivePaidAccess, transcribeRouter);
v1Router.use('/extract-pdf', authMiddleware, requireActivePaidAccess, pdfRouter);
v1Router.use('/ocr-extract', authMiddleware, requireActivePaidAccess, ocrRouter);
v1Router.use('/coach-notes', authMiddleware, requireActivePaidAccess, coachRouter);
v1Router.use('/generate-session-label', authMiddleware, requireActivePaidAccess, sessionLabelRouter);
v1Router.use('/insights', authMiddleware, requireActivePaidAccess, insightsRouter);
v1Router.use('/profile', authMiddleware, profileRouter);
v1Router.use('/coach-chat', authMiddleware, requireActivePaidAccess, coachChatRouter);
v1Router.use('/coach-history', authMiddleware, requireActivePaidAccess, coachHistoryRouter);
// Legacy alias - frontend may use either path
v1Router.use('/coach-conversation', authMiddleware, requireActivePaidAccess, coachHistoryRouter);
v1Router.use('/interview-questions', authMiddleware, requireActivePaidAccess, interviewQuestionsRouter);
v1Router.use('/improvements', authMiddleware, requireActivePaidAccess, improvementsRouter);
v1Router.use('/billing', billingRouter);
v1Router.use('/waitlist', waitlistRouter);
v1Router.use('/admin', adminRouter);

v1Router.get('/version', (_req, res) => {
  res.json({ name: 'presentpro-web-backend', phase: 3 });
});

export { healthRouter };
