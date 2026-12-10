import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle } from 'lucide-react';
import axios from 'axios';

interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

interface FormErrors {
  [key: string]: string;
}

interface SubmissionResult {
  success: boolean;
  message: string;
}

export const ContactPage: React.FC = () => {
  const [formData, setFormData] = useState<ContactFormData>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmissionResult | null>(null);

  const validateField = (name: string, value: string): string | null => {
    switch (name) {
      case 'name':
        if (!value.trim()) return 'Name is required';
        if (value.length > 255) return 'Name must be less than 255 characters';
        return null;
      case 'email':
        if (!value.trim()) return 'Email is required';
        if (!value.includes('@')) return 'Please enter a valid email address';
        if (value.length > 255) return 'Email must be less than 255 characters';
        return null;
      case 'subject':
        if (!value.trim()) return 'Subject is required';
        if (value.length > 255) return 'Subject must be less than 255 characters';
        return null;
      case 'message':
        if (!value.trim()) return 'Message is required';
        if (value.length < 10) return 'Message must be at least 10 characters';
        if (value.length > 5000) return 'Message must be less than 5000 characters';
        return null;
      default:
        return null;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    (Object.keys(formData) as (keyof ContactFormData)[]).forEach((field) => {
      const error = validateField(field, formData[field]);
      if (error) {
        newErrors[field] = error;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitResult(null);

    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1';
      const response = await axios.post<SubmissionResult>(`${apiBase}/contact`, formData, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });

      setSubmitResult({
        success: response.data.success,
        message: response.data.message,
      });

      // Reset form on success
      if (response.data.success) {
        setFormData({
          name: '',
          email: '',
          subject: '',
          message: '',
        });
      }
    } catch (error: any) {
      let message = 'An unexpected error occurred. Please try again.';
      if (error.response?.data?.error) {
        message = error.response.data.error;
      } else if (error.message) {
        message = error.message;
      }
      setSubmitResult({
        success: false,
        message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClasses = `
    w-full px-4 py-3 border rounded-lg transition-all duration-200
    bg-dt-surface border-dt-primary/20 text-dt-text
    focus:ring-2 focus:ring-dt-primary focus:border-transparent
    placeholder:text-dt-textSecondary
  `;

  const errorClasses = 'text-red-500 text-sm mt-1';

  return (
    <div className="min-h-screen bg-dt-bg pt-20 pb-12">
      <div className="max-w-2xl mx-auto px-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl md:text-5xl font-bold text-dt-text mb-4">
            Contact Us
          </h1>
          <p className="text-lg text-dt-textSecondary max-w-2xl mx-auto">
            Have questions or need help? Send us a message and we'll get back to you as soon as possible.
          </p>
        </motion.div>

        {/* Contact Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="bg-dt-elevated rounded-2xl p-6 md:p-8 shadow-lg border border-dt-primary/10"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Name Field */}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-dt-text mb-2">
                Full Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                className={inputClasses}
                placeholder="John Doe"
                disabled={isSubmitting}
                maxLength={255}
              />
              {errors.name && <div className={errorClasses}>{errors.name}</div>}
            </div>

            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-dt-text mb-2">
                Email Address <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className={inputClasses}
                placeholder="john@example.com"
                disabled={isSubmitting}
                maxLength={255}
              />
              {errors.email && <div className={errorClasses}>{errors.email}</div>}
            </div>

            {/* Subject Field */}
            <div>
              <label htmlFor="subject" className="block text-sm font-medium text-dt-text mb-2">
                Subject <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleInputChange}
                className={inputClasses}
                placeholder="Question about features, bug report, etc."
                disabled={isSubmitting}
                maxLength={255}
              />
              {errors.subject && <div className={errorClasses}>{errors.subject}</div>}
            </div>

            {/* Message Field */}
            <div>
              <label htmlFor="message" className="block text-sm font-medium text-dt-text mb-2">
                Message <span className="text-red-400">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleInputChange}
                className={`${inputClasses} resize-y min-h-[120px]`}
                placeholder="Please describe your inquiry in detail..."
                disabled={isSubmitting}
                maxLength={5000}
              />
              {errors.message && <div className={errorClasses}>{errors.message}</div>}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className={`
                w-full py-3 px-6 rounded-lg font-semibold text-white
                transition-all duration-200
                ${isSubmitting
                  ? 'bg-dt-primary/50 cursor-not-allowed'
                  : 'bg-dt-primary hover:bg-dt-primary/90 hover:scale-105 shadow-lg hover:shadow-dt-primary/20'
                }
              `}
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A8.014 8.014 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Sending Message...
                </span>
              ) : (
                'Send Message'
              )}
            </button>
          </form>

          {/* Success/Error Message */}
          <AnimatePresence>
            {submitResult && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className={`
                  mt-6 p-4 rounded-lg flex items-start gap-3
                  ${submitResult.success
                    ? 'bg-green-50/10 border border-green-500/20'
                    : 'bg-red-50/10 border border-red-500/20'
                  }
                `}
              >
                {submitResult.success ? (
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                )}
                <div>
                  <p className={`font-medium ${submitResult.success ? 'text-green-300' : 'text-red-300'}`}>
                    {submitResult.message}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};

export default ContactPage;