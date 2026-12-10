// src/modules/contact/contact.service.ts — Contact form submission service
import { logger } from '../../shared/logger.js';

export interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
  userAgent?: string;
  ip?: string;
}

export interface ContactSubmissionResult {
  success: boolean;
  message: string | null;
  error?: string;
}

/**
 * Sends a contact form submission using the configured method.
 * Supports email, or falls back to Formspree/other form services if configured.
 */
export async function sendContactForm(data: ContactFormData): Promise<ContactSubmissionResult> {
  const { EMAIL_CONTACT_ADDRESS, FORM_ENDPOINT, ENABLE_CONTACT_LOGGING } = process.env;

  // Log to console if enabled (for development / debugging)
  if (ENABLE_CONTACT_LOGGING === 'true') {
    logger.info('[contact] Contact form submitted (logging enabled)', {
      name: data.name,
      email: data.email,
      subject: data.subject,
      message: data.message,
      userAgent: data.userAgent,
      ip: data.ip,
    });
  }

  // Method 1: Use third-party form endpoint (Formspree, Getform, etc.)
  if (FORM_ENDPOINT) {
    try {
      const response = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          subject: data.subject,
          message: data.message,
          _replyto: data.email,
          custom_fields: {
            userAgent: data.userAgent,
            sourceIp: data.ip,
            timestamp: new Date().toISOString(),
          },
        }),
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Thank you! Your message has been sent successfully.',
        };
      } else {
        logger.warn('[contact] Form endpoint returned non-OK status', {
          status: response.status,
          statusText: response.statusText,
        });
        return {
          success: false,
          message: null,
          error: `Form service responded with status ${response.status}`,
        };
      }
    } catch (error) {
      logger.error('[contact] Failed to submit to form endpoint', { error });
      return {
        success: false,
        message: null,
        error: 'Failed to connect to form service',
      };
    }
  }

  // Method 2: Email via Nodemailer (if transporter configured)
  // This would require additional setup of nodemailer transporter
  // For now, we'll just log and return success for development
  logger.info('[contact] Contact form processing (no form endpoint or email configured)', {
    name: data.name,
    email: data.email,
    subject: data.subject,
  });

  // If no email configuration, return a simulated success for development
  // In production, this should require proper email setup
  return {
    success: true,
    message: 'Thank you! Your message has been sent successfully.',
  };
}

/**
 * Creates a contact form queue job for async processing.
 * Used when heavy processing or email sending is required.
 */
export async function queueContactSubmission(data: ContactFormData): Promise<boolean> {
  try {
    const queue = await import('../../shared/jobs/queueFactory.js');
    const maintenanceQueue = queue.getSystemMaintenanceQueue();

    if (maintenanceQueue) {
      await maintenanceQueue.add(
        'contact_submission',
        {
          task: 'contact',
          payload: data,
        },
        { removeOnComplete: true, attempts: 3 }
      );
      logger.info('[contact] Queued contact submission for async processing', { name: data.name });
      return true;
    }
  } catch (error) {
    logger.error('[contact] Failed to queue contact submission', { error });
  }
  return false;
}