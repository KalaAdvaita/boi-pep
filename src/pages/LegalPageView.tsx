import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { LegalPage } from '../types.ts';

interface LegalPageViewProps {
  slug: string;
}

export function LegalPageView({ slug }: LegalPageViewProps) {
  const { legalPages, navigate } = useStore();
  const [page, setPage] = useState<LegalPage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<LegalPage>(`/api/legal/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (active) {
          setPage(res);
          document.title = `${res.title} | BIO-PEP`;
        }
      })
      .catch(() => {
        if (active) setPage(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-10 px-4 sm:px-6">
        <div className="max-w-[1040px] mx-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
            {page?.title || 'Policy & Legal Information'}
          </h1>
          {page?.lastUpdated && (
            <p className="text-xs text-[#777777] mt-1.5">
              Last Updated: {page.lastUpdated}
            </p>
          )}
        </div>
      </div>

      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 items-start">
        <aside className="border border-[#E5E5E5] p-4 space-y-1">
          <p className="text-xs font-bold tracking-wider text-[#111111] px-2 pb-2">
            POLICIES &amp; COMPLIANCE
          </p>
          {legalPages.map((lp) => (
            <button
              key={lp.slug}
              type="button"
              onClick={() => navigate(`/legal/${lp.slug}`)}
              className={`w-full text-left px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                lp.slug === slug
                  ? 'bg-[#07558C] text-white'
                  : 'text-[#484848] hover:bg-[#F5F5F5]'
              }`}
            >
              {lp.title}
            </button>
          ))}
        </aside>

        <article className="md:col-span-3 border border-[#E5E5E5] p-6 sm:p-8 bg-white">
          {loading ? (
            <p className="text-sm text-[#777777]">Loading document...</p>
          ) : !page ? (
            <p className="text-sm text-[#777777]">Document not found.</p>
          ) : (
            <div className="text-sm text-[#484848] leading-relaxed whitespace-pre-line">
              {page.content}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
