import { Router } from 'express';
import { z } from 'zod';
import { defaultLimiter } from '../middleware/rateLimit.js';
import { getSupabaseAdminClient } from '../supabase.js';

const ContactTopicEnum = z.enum([
  'feedback',
  'recommendation',
  'question',
  'support',
  'bug_report',
  'billing',
  'partnership',
  'other',
]);

const ContactPageContextEnum = z.enum([
  'landing',
  'pricing',
  'signup',
  'login',
  'other',
]);

const ContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  topic: ContactTopicEnum,
  pageContext: ContactPageContextEnum.optional(),
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(1).max(5000),
  desiredOutcome: z.string().trim().max(1000).optional(),
  source: z.string().trim().max(120).optional(),
});

export const contactRouter = Router();

contactRouter.post('/', defaultLimiter, async (req, res, next) => {
  try {
    const parsed = ContactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    const payload = parsed.data;
    const normalizedEmail = payload.email.toLowerCase();

    const { error } = await supabase
      .from('contact_inquiries')
      .insert({
        name: payload.name,
        email: normalizedEmail,
        topic: payload.topic,
        page_context: payload.pageContext || null,
        subject: payload.subject || null,
        message: payload.message,
        desired_outcome: payload.desiredOutcome || null,
        source: payload.source || null,
      });

    if (error) {
      throw error;
    }

    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('[Contact] Create entry error:', error);
    next(error);
  }
});
