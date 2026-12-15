import React, { useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';

export function ContactPage() {
  const { settings, currentPath } = useStore();
  const params = new URLSearchParams(currentPath.split('?')[1] || '');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(params.get('subject') || 'General Inquiry');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setStatus({ type: 'success', text: res.message });
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-10 px-4 sm:px-6">
        <div className="max-w-[1040px] mx-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
            Contact BIO-PEP
          </h1>
          <p className="text-sm text-[#777777] mt-1">
            Submit customer support, product documentation, or institutional wholesale inquiries.
          </p>
        </div>
      </div>

      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="space-y-5 border border-[#E5E5E5] bg-[#F5F5F5] p-6 h-fit">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Direct Contact Details
          </h2>
          {settings?.contactEmail || settings?.contactPhone || settings?.contactAddress ? (
            <div className="space-y-3 text-sm text-[#484848]">
              {settings.contactAddress && (
                <div>
                  <p className="text-xs font-bold text-[#111111]">Address</p>
                  <p>{settings.contactAddress}</p>
                </div>
              )}
              {settings.contactEmail && (
                <div>
                  <p className="text-xs font-bold text-[#111111]">Email</p>
                  <p>{settings.contactEmail}</p>
                </div>
              )}
              {settings.contactPhone && (
                <div>
                  <p className="text-xs font-bold text-[#111111]">Phone</p>
                  <p>{settings.contactPhone}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#777777] leading-relaxed">
              Direct phone, email, and business address details can be configured by the store administrator in Website Settings. Use the inquiry form to reach our team directly.
            </p>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-2 border border-[#E5E5E5] p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-[#111111]">
            Send a Message
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#484848] mb-1">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#484848] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#484848] mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#484848] mb-1">
              Message *
            </label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
            />
          </div>

          {status && (
            <p
              className={`text-xs p-3 border ${
                status.type === 'success'
                  ? 'bg-[#F5F5F5] border-[#07558C] text-[#123B5B]'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {status.text}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold px-7 py-3 cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}
