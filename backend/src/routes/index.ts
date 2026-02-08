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

export const v1Router = Router();

v1Router.use('/sessions', sessionsRouter);
v1Router.use('/transcribe', transcribeRouter);
v1Router.use('/extract-pdf', pdfRouter);
v1Router.use('/ocr-extract', ocrRouter);
v1Router.use('/coach-notes', coachRouter);
v1Router.use('/generate-session-label', sessionLabelRouter);
v1Router.use('/insights', insightsRouter);
v1Router.use('/profile', profileRouter);
v1Router.use('/coach-chat', coachChatRouter);
v1Router.use('/coach-history', coachHistoryRouter);
// Legacy alias - frontend may use either path
v1Router.use('/coach-conversation', coachHistoryRouter);
v1Router.use('/interview-questions', interviewQuestionsRouter);
v1Router.use('/improvements', improvementsRouter);
v1Router.use('/billing', billingRouter);

v1Router.get('/version', (_req, res) => {
  res.json({ name: 'presentpro-web-backend', phase: 3 });
});

export { healthRouter };
