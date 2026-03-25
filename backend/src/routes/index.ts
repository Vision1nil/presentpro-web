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
import { aiScenariosRouter } from './aiScenarios.js';
import { generatedDrillsRouter } from './generatedDrills.js';
import { publicDecaCatalogRouter } from './publicDecaCatalog.js';
import { improvementsRouter } from './improvements.js';
import { profileRouter } from './profile.js';
import { billingRouter } from './billing.js';
import { adminRouter } from './admin.js';
import { contactRouter } from './contact.js';
import { demoRouter } from './demo.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireActivePaidAccess } from '../middleware/billingAccess.js';
import { requireDemoSetupAccess } from '../middleware/demoSetupAccess.js';
import { privateNoStore } from '../middleware/privateNoStore.js';

export const v1Router = Router();

v1Router.use('/sessions', authMiddleware, requireActivePaidAccess, privateNoStore, sessionsRouter);
v1Router.use('/demo/sessions', authMiddleware, privateNoStore, sessionsRouter);
v1Router.use('/transcribe', authMiddleware, requireActivePaidAccess, privateNoStore, transcribeRouter);
v1Router.use('/demo/transcribe', authMiddleware, requireDemoSetupAccess, privateNoStore, transcribeRouter);
v1Router.use('/extract-pdf', authMiddleware, requireActivePaidAccess, privateNoStore, pdfRouter);
v1Router.use('/ocr-extract', authMiddleware, requireActivePaidAccess, privateNoStore, ocrRouter);
v1Router.use('/demo/ocr-extract', authMiddleware, requireDemoSetupAccess, privateNoStore, ocrRouter);
v1Router.use('/coach-notes', authMiddleware, requireActivePaidAccess, privateNoStore, coachRouter);
v1Router.use('/demo/coach-notes', authMiddleware, requireDemoSetupAccess, privateNoStore, coachRouter);
v1Router.use('/generate-session-label', authMiddleware, requireActivePaidAccess, privateNoStore, sessionLabelRouter);
v1Router.use('/insights', authMiddleware, requireActivePaidAccess, privateNoStore, insightsRouter);
v1Router.use('/profile', authMiddleware, privateNoStore, profileRouter);
v1Router.use('/coach-chat', authMiddleware, requireActivePaidAccess, privateNoStore, coachChatRouter);
v1Router.use('/demo/coach-chat', authMiddleware, requireDemoSetupAccess, privateNoStore, coachChatRouter);
v1Router.use('/coach-history', authMiddleware, requireActivePaidAccess, privateNoStore, coachHistoryRouter);
v1Router.use('/demo/coach-history', authMiddleware, requireDemoSetupAccess, privateNoStore, coachHistoryRouter);
// Legacy alias - frontend may use either path
v1Router.use('/coach-conversation', authMiddleware, requireActivePaidAccess, privateNoStore, coachHistoryRouter);
v1Router.use('/interview-questions', authMiddleware, requireActivePaidAccess, privateNoStore, interviewQuestionsRouter);
v1Router.use('/ai-scenarios', authMiddleware, requireActivePaidAccess, privateNoStore, aiScenariosRouter);
v1Router.use('/generated-drills', authMiddleware, requireActivePaidAccess, privateNoStore, generatedDrillsRouter);
v1Router.use('/deca-catalog', publicDecaCatalogRouter);
v1Router.use('/improvements', authMiddleware, requireActivePaidAccess, privateNoStore, improvementsRouter);
v1Router.use('/billing', privateNoStore, billingRouter);
v1Router.use('/demo', authMiddleware, privateNoStore, demoRouter);
v1Router.use('/contact', contactRouter);
v1Router.use('/admin', adminRouter);

v1Router.get('/version', (_req, res) => {
  res.json({ name: 'presentpro-web-backend', phase: 3 });
});

export { healthRouter };
