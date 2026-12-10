// src/modules/contact/contact.routes.ts — Contact form submission endpoint
import { Router, type Response } from 'express';
import { z } from 'zod';
import { sanitizeRequest } from '../../middleware/validation.js';
import { logger } from '../../shared/logger.js';
import { sendContactForm } from './contact.service.js';

export const contactRoutes = Router();

// Validation schema for contact form
const ContactFormSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name must be less than 255 characters'),
  email: z.string().email('Please provide a valid email address').max(255, 'Email must be less than 255 characters'),
  subject: z.string().min(1, 'Subject is required').max(255, 'Subject must be less than 255 characters'),
  message: z.string().min(10, 'Message must be at least 10 characters').max(5000, 'Message must be less than 5000 characters'),
});

/**
 * POST /api/v1/contact
 * Submit a contact form message. Returns success confirmation to the user.
 * No authentication required - public endpoint for user inquiries.
 */
contactRoutes.post('/', sanitizeRequest, async (req, res: Response) => {
  const parseResult = ContactFormSchema.safeParse(req.body);

  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: parseResult.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  const { name, email, subject, message } = parseResult.data;

  try {
    const result = await sendContactForm({
      name,
      email,
      subject,
      message,
      userAgent: req.get('User-Agent') || 'Unknown',
      ip: req.ip || 'Unknown',
    });

    if (result.success) {
      logger.info('[contact] Message submitted successfully', { name, email, subject });
      return res.status(200).json({
        success: true,
        message: result.message || 'Thank you! Your message has been sent successfully.',
      });
    } else {
      logger.error('[contact] Failed to send message', { error: result.error });
      return res.status(500).json({
        success: false,
        error: 'Failed to send message. Please try again later.',
      });
    }
  } catch (error) {
    logger.error('[contact] Unexpected error processing contact form', { error });
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred. Please try again later.',
    });
  }
});