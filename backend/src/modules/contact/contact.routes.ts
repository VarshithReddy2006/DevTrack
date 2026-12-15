import { Router } from 'express';
import { z } from 'zod';
import { logger } from '../../shared/logger.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { sendContactForm } from './contact.service.js';

export const contactRoutes = Router();

const contactFormSchema = z.object({
  name: z.string().trim().min(1).max(255),
  email: z.string().trim().email().max(255),
  subject: z.string().trim().min(1).max(255),
  message: z.string().trim().min(10).max(5000),
});

const contactRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'contact',
  message: 'Too many contact submissions. Please try again later.',
});

contactRoutes.post('/', contactRateLimit, async (req, res) => {
  const form = contactFormSchema.safeParse(req.body);
  if (!form.success) {
    return res.status(400).json({ success: false, message: 'Please check your contact form fields.' });
  }

  const endpoint = process.env.FORM_ENDPOINT?.trim();
  if (!endpoint) {
    return res.status(503).json({ success: false, message: 'The contact form is temporarily unavailable.' });
  }

  try {
    await sendContactForm(endpoint, form.data);
    return res.json({ success: true });
  } catch (error) {
    logger.error('[contact] Delivery failed', { error });
    return res.status(502).json({ success: false, message: 'Your message could not be delivered. Please try again.' });
  }
});
