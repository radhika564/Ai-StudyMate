import React, { useEffect, useState } from 'react';
import { Download, FileText, Upload } from 'lucide-react';
import { apiFetch } from '../services/api';
import type { DocumentSummaryData, StudyDocument } from '../types';

export function SummarizerPage() {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [subject, setSubject] = useState('Computer Science');
  const [activeDocName, setActiveDocName] = useState('');
  const [summary, setSummary] = useState<DocumentSummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ documents: StudyDocument[] }>('/api/documents')
      .then((res) => {
        setDocuments(res.documents);
        if (res.documents.length > 0) {
          setSelectedDocId(res.documents[0].id);
          loadExistingDocSummary(res.documents[0].id);
        }
      })
      .catch(() => null);
  }, []);

  const loadExistingDocSummary = async (docId: string) => {
    try {
      const res = await apiFetch<{ document: StudyDocument }>(`/api/documents/${docId}`);
      setActiveDocName(res.document.originalName);
      setSummary(res.document.summary || null);
    } catch {
      // ignore
    }
  };

  const handleSummarizeExisting = async () => {
    if (!selectedDocId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ summary: DocumentSummaryData; documentName: string }>(
        `/api/documents/${selectedDocId}/summarize`,
        { method: 'POST' }
      );
      setSummary(res.summary);
      setActiveDocName(res.documentName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to summarize PDF.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadAndSummarize = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('subject', subject);
    formData.append('files', file);

    try {
      const res = await apiFetch<{ document: StudyDocument; summary: DocumentSummaryData }>(
        '/api/documents/summarize-upload',
        {
          method: 'POST',
          body: formData,
          isMultipart: true,
        }
      );
      setDocuments((prev) => [res.document, ...prev]);
      setSelectedDocId(res.document.id);
      setActiveDocName(res.document.originalName);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload summarization failed.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleDownloadSummary = () => {
    if (!summary) return;
    const lines = [
      `AI StudyMate — PDF Summary: ${activeDocName}`,
      `Generated: ${new Date(summary.generatedAt).toLocaleString()}`,
      '',
      '=== COMPLETE SUMMARY ===',
      summary.completeSummary,
      '',
      '=== CHAPTER-WISE SUMMARIES ===',
      ...summary.chapterSummaries.map((c) => `${c.chapter}\n${c.summary}\n`),
      '=== IMPORTANT POINTS ===',
      ...summary.importantPoints.map((p) => `- ${p}`),
      '',
      '=== KEY DEFINITIONS ===',
      ...summary.keyDefinitions.map((d) => `${d.term}: ${d.definition}`),
      '',
      '=== IMPORTANT FORMULAS ===',
      ...(summary.importantFormulas.length
        ? summary.importantFormulas.map((f) => `${f.name}: ${f.formula} (${f.note})`)
        : ['No formulas extracted.']),
      '',
      '=== QUICK REVISION NOTES ===',
      ...summary.quickRevisionNotes.map((n) => `* ${n}`),
      '',
      '=== SHORT NOTES ===',
      summary.shortNotes,
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeDocName || 'study-summary').replace(/\.pdf$/i, '')}-summary.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sum-doc" className="block text-sm font-medium mb-1.5">
                Choose Uploaded PDF
              </label>
              <select
                id="sum-doc"
                value={selectedDocId}
                onChange={(e) => {
                  setSelectedDocId(e.target.value);
                  loadExistingDocSummary(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {documents.length === 0 && <option value="">No PDFs uploaded yet</option>}
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.originalName} ({d.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sum-subject" className="block text-sm font-medium mb-1.5">
                Subject (for new PDF upload)
              </label>
              <input
                id="sum-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSummarizeExisting}
              disabled={loading || !selectedDocId}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap"
            >
              {loading ? 'Summarizing...' : 'Generate Summary'}
            </button>

            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium cursor-pointer whitespace-nowrap">
              <Upload className="h-4 w-4" />
              <span>Upload New PDF</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={loading}
                onChange={handleUploadAndSummarize}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          Extracting text via PDF.js and generating structured study summary with Gemini...
        </div>
      ) : !summary ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <FileText className="h-8 w-8 text-blue-600 mx-auto" />
          <h3 className="font-display text-base font-semibold">No summary generated for this PDF yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click Generate Summary above or upload a new lecture PDF to extract key concepts, definitions, and revision notes.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {activeDocName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Summarized {new Date(summary.generatedAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
            >
              <Download className="h-4 w-4" />
              <span>Download Summary</span>
            </button>
          </div>

          {/* Complete Summary */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2">
            <h4 className="font-display text-base font-semibold">Complete Summary</h4>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {summary.completeSummary}
            </p>
          </section>

          {/* Chapter-wise Summary */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h4 className="font-display text-base font-semibold">Chapter-wise Breakdown</h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.chapterSummaries.map((ch, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <h5 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ch.chapter}
                  </h5>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {ch.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Important Points */}
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h4 className="font-display text-base font-semibold">Important Points</h4>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                {summary.importantPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </section>

            {/* Key Definitions */}
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h4 className="font-display text-base font-semibold">Key Definitions</h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.keyDefinitions.map((def, idx) => (
                  <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {def.term}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{def.definition}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Important Formulas */}
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h4 className="font-display text-base font-semibold">Important Formulas</h4>
              {summary.importantFormulas.length === 0 ? (
                <p className="text-sm text-slate-500">No mathematical formulas found in this PDF.</p>
              ) : (
                <div className="space-y-3">
                  {summary.importantFormulas.map((f, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1"
                    >
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {f.name}
                      </p>
                      <p className="font-mono text-sm text-blue-700 dark:text-blue-300">
                        {f.formula}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{f.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Quick Revision & Short Notes */}
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h4 className="font-display text-base font-semibold">Quick Revision &amp; Short Notes</h4>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                {summary.quickRevisionNotes.map((n, idx) => (
                  <li key={idx}>{n}</li>
                ))}
              </ul>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                  Exam Cram Short Note
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {summary.shortNotes}
                </p>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
