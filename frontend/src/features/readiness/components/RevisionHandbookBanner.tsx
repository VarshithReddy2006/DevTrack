import React, { useState } from 'react';
import { BookOpen, Download, FileText, Loader2 } from 'lucide-react';
import {
  readinessService,
  type RevisionSubjectEntry,
} from '../../../services/readinessService';
import { triggerBlobDownload } from './ConceptWorkspaceShell';
import { RevisionNoteViewerModal, type RevisionModalTab } from './RevisionNoteViewerModal';

export interface RevisionHandbookBannerProps {
  subjects: RevisionSubjectEntry[];
  label?: string;
}

export const RevisionHandbookBanner: React.FC<RevisionHandbookBannerProps> = ({
  subjects,
  label = 'Revision PDF Handbook',
}) => {
  const [modalSubject, setModalSubject] = useState<RevisionSubjectEntry | null>(null);
  const [modalTab, setModalTab] = useState<RevisionModalTab>('notes');
  const [downloadingSlug, setDownloadingSlug] = useState<string | null>(null);

  if (subjects.length === 0) return null;

  const handleDownload = async (subject: RevisionSubjectEntry) => {
    if (downloadingSlug) return;
    try {
      setDownloadingSlug(subject.slug);
      const { blob, filename } = await readinessService.fetchRevisionNotePdf(
        subject.slug,
        'attachment'
      );
      triggerBlobDownload(blob, filename);
    } finally {
      setDownloadingSlug(null);
    }
  };

  const single = subjects.length === 1 ? subjects[0]! : null;

  return (
    <>
      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen size={16} className="text-indigo-700 shrink-0" aria-hidden="true" />
          {single ? (
            <div className="text-xs text-slate-800">
              <strong className="font-bold text-slate-900">{single.title} Handbook</strong>
              <span className="text-slate-600 ml-1.5">
                · {single.moduleCount} Modules · {single.pageCount} Pages · {single.qaCount} Q&amp;As
              </span>
            </div>
          ) : (
            <div className="text-xs font-bold text-slate-900">{label}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {single ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setModalSubject(single);
                  setModalTab('notes');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer"
              >
                <BookOpen size={13} aria-hidden="true" />
                View Notes
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalSubject(single);
                  setModalTab('pdf');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <FileText size={13} aria-hidden="true" />
                Preview PDF
              </button>
              <button
                type="button"
                disabled={downloadingSlug === single.slug}
                onClick={() => void handleDownload(single)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
              >
                {downloadingSlug === single.slug ? (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Download size={13} aria-hidden="true" />
                )}
                Download PDF
              </button>
            </>
          ) : (
            subjects.map((sub) => (
              <div
                key={sub.slug}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setModalSubject(sub);
                    setModalTab('pdf');
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-800 hover:bg-indigo-50 hover:text-indigo-800 transition-colors cursor-pointer"
                >
                  {sub.title} ({sub.pageCount}p)
                </button>
                <button
                  type="button"
                  disabled={downloadingSlug === sub.slug}
                  aria-label={`Download ${sub.title} PDF`}
                  onClick={() => void handleDownload(sub)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {downloadingSlug === sub.slug ? (
                    <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download size={12} aria-hidden="true" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <RevisionNoteViewerModal
        subject={modalSubject}
        initialTab={modalTab}
        onClose={() => setModalSubject(null)}
      />
    </>
  );
};
