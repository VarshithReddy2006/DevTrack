import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { usePageSeo } from '../../hooks/usePageSeo';
import axiosClient from '../../utils/axiosClient';

export const ContactPage: React.FC = () => {
  usePageSeo({
    title: 'Contact - DevTrack',
    description: 'Reach out to the DevTrack team for product inquiries, partnerships, or engineering roles.',
    path: '/contact',
  });
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(initialRole ? `Application: ${initialRole}` : 'General Studio Inquiry');
  const [message, setMessage] = useState(
    initialRole
      ? `Hello DevTrack team,\n\nI would love to introduce myself regarding the ${initialRole} role.`
      : ''
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const fields = { name: name.trim(), email: email.trim(), subject: topic.trim(), message: message.trim() };
    if (!fields.name || !fields.email || !fields.subject || fields.message.length < 10) {
      setSubmissionError('Complete all fields and enter a message of at least 10 characters.');
      return;
    }

    setSubmitting(true);
    setSubmissionError('');
    try {
      const { data } = await axiosClient.post<{ success: boolean }>('/contact', fields);
      if (!data.success) throw new Error('Contact delivery failed');
      setSubmitted(true);
    } catch {
      setSubmissionError('Your message could not be sent. Please try again or email studio@dev-track.app.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicPageLayout
      eyebrow="CONTACT DEVTRACK"
      title="Reach out with"
      italicEmphasis="clarity and purpose."
      subtitle="Whether introducing yourself for a builder role, sharing curriculum feedback, or asking about workspace security, write directly to our team."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="sd-glass-panel rounded-3xl p-7 space-y-4">
            <div className="w-10 h-10 rounded-2xl bg-[rgba(15,118,110,0.09)] flex items-center justify-center text-[#0F766E]">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#111315]">
              Direct Channels
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[#5A5E66]">
              Messages go straight to our engineering and curriculum team. No automated ticket loops.
            </p>
            <div className="pt-2 space-y-2.5 text-[14px]">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66]">
                  General & Curriculum
                </div>
                <div className="font-mono text-[#0F766E]">studio@dev-track.app</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66]">
                  Security Disclosures
                </div>
                <div className="font-mono text-[#0F766E]">security@dev-track.app</div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 sd-glass-panel rounded-[28px] p-7 sm:p-9">
          {submitted ? (
            <div className="py-10 text-center space-y-4" role="status">
              <div className="w-12 h-12 rounded-full bg-[rgba(15,118,110,0.1)] text-[#0F766E] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#111315]">
                Note received, {name}
              </h2>
              <p className="text-[15px] text-[#5A5E66] max-w-md mx-auto leading-relaxed">
                Thank you for writing in about <span className="font-medium text-[#111315]">{topic}</span>. We will reply to <span className="font-mono text-[#0F766E]">{email}</span> shortly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setMessage('');
                }}
                className="mt-2 px-5 py-2.5 rounded-full bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[13.5px] font-medium text-[#111315] hover:border-[rgba(15,118,110,0.3)] cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-[#111315]">Full Name</span>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Varshith Reddy"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[14px] text-[#111315] focus:outline-none focus:border-[#0F766E]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-[#111315]">Email Address</span>
                  <input
                    type="email"
                    required
                    maxLength={255}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[14px] text-[#111315] focus:outline-none focus:border-[#0F766E]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#111315]">Topic</span>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[14px] text-[#111315] focus:outline-none focus:border-[#0F766E]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#111315]">Message</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share context, links to projects you have shipped, or questions about the Studio..."
                  className="w-full px-4 py-3 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[14px] text-[#111315] focus:outline-none focus:border-[#0F766E] resize-y"
                />
              </label>

              {submissionError && <p role="alert" className="text-sm text-red-700">{submissionError}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="sd-gradient-bg inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-[14.5px] font-medium text-white shadow-[0_12px_28px_-10px_rgba(15,118,110,0.6)] hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Sending.' : 'Send Message'}</span>
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </PublicPageLayout>
  );
};

export default ContactPage;
