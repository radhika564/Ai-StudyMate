import React, { useCallback, useEffect, useState } from 'react';
import { Eye, FileText, Send, Trash2, Upload, X } from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { apiFetch } from '../services/api';
import type { StudyDocument } from '../types';

interface RagTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: { documentName: string; pageNumber: number; snippet: string }[];
  followUpQuestions?: string[];
}

export function RagAssistantPage() {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [uploadSubject, setUploadSubject] = useState('Computer Science');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<StudyDocument | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [turns, setTurns] = useState<RagTurn[]>([]);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await apiFetch<{ documents: StudyDocument[] }>('/api/documents');
      setDocuments(res.documents);
      setSelectedDocIds((prev) =>
        prev.length > 0 ? prev : res.documents.map((d) => d.id)
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load documents.');
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadError(null);
    setUploadStatus('Extracting text with PDF.js, chunking, and generating Gemini embeddings...');

    const formData = new FormData();
    formData.append('subject', uploadSubject);
    Array.from(files).forEach((f) => formData.append('files', f));

    try {
      const res = await apiFetch<{ documents: StudyDocument[]; warnings?: string[] }>(
        '/api/documents/upload',
        {
          method: 'POST',
          body: formData,
          isMultipart: true,
        }
      );
      setDocuments((prev) => [...res.documents, ...prev]);
      setSelectedDocIds((prev) => [...res.documents.map((d) => d.id), ...prev]);
      setUploadStatus(
        `Indexed ${res.documents.length} PDF document(s) successfully.${
          res.warnings?.length ? ` Warnings: ${res.warnings.join('; ')}` : ''
        }`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'PDF upload failed.');
      setUploadStatus(null);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleOpenPreview = async (docId: string) => {
    setLoadingPreview(true);
    try {
      const res = await apiFetch<{ document: StudyDocument }>(`/api/documents/${docId}`);
      setPreviewDoc(res.document);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to preview PDF.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await apiFetch(`/api/documents/${docId}`, { method: 'DELETE' });
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      if (previewDoc?.id === docId) setPreviewDoc(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const askQuestion = async (qText?: string) => {
    const query = (qText ?? question).trim();
    if (!query || asking) return;
    setAskError(null);

    if (documents.length === 0) {
      setAskError('Please upload at least one PDF before asking a document question.');
      return;
    }

    setQuestion('');
    const userTurn: RagTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: query,
    };
    const nextHistory = [...turns, userTurn];
    setTurns(nextHistory);
    setAsking(true);

    try {
      const res = await apiFetch<{
        answer: string;
        citations: { documentName: string; pageNumber: number; snippet: string }[];
        followUpQuestions: string[];
      }>('/api/documents/rag/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: query,
          documentIds: selectedDocIds.length > 0 ? selectedDocIds : documents.map((d) => d.id),
          history: turns.map((t) => ({ role: t.role, content: t.content })),
        }),
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          followUpQuestions: res.followUpQuestions,
        },
      ]);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Failed to retrieve document answer.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel: Upload & Document Library */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Upload Study PDFs
            </h2>

            <div>
              <label htmlFor="rag-subject" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Document Subject
              </label>
              <input
                id="rag-subject"
                type="text"
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 p-5 cursor-pointer text-center transition-colors">
              <Upload className="h-5 w-5 text-blue-600 mb-2" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {uploading ? 'Indexing PDFs...' : 'Select one or multiple PDF files'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                PDF up to 15 MB · Extracted &amp; vector-indexed
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                multiple
                disabled={uploading}
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            {uploadStatus && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{uploadStatus}</p>
            )}
            {uploadError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {uploadError}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Your Indexed Documents ({documents.length})
              </h3>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No PDFs uploaded yet. Upload lecture slides or notes above.
              </p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {documents.map((doc) => {
                  const checked = selectedDocIds.includes(doc.id);
                  return (
                    <div
                      key={doc.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          id={`doc-check-${doc.id}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDocSelection(doc.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        <label
                          htmlFor={`doc-check-${doc.id}`}
                          className="flex-1 min-w-0 cursor-pointer"
                        >
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {doc.originalName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {doc.subject} · {doc.pageCount} pages · {doc.chunkCount} chunks
                          </p>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(doc.id)}
                          aria-label={`Preview ${doc.originalName}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          aria-label={`Delete ${doc.originalName}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Grounded RAG Q&A */}
        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col min-h-[560px] max-h-[calc(100vh-10rem)]">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Document-Grounded Q&amp;A
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Searching {selectedDocIds.length || documents.length} selected PDF(s) with Gemini embeddings &amp; citations
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {turns.length === 0 ? (
              <div className="py-12 max-w-lg mx-auto text-center space-y-4">
                <FileText className="h-8 w-8 text-blue-600 mx-auto" />
                <h3 className="font-display text-base font-semibold">
                  Ask questions from your uploaded PDFs
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Answers are grounded strictly in your selected PDF pages and include source file and page number references.
                </p>
                {documents.length > 0 && (
                  <div className="space-y-2 pt-2 text-left">
                    {[
                      'How does L1 Lasso differ from L2 Ridge regularization according to the notes?',
                      'What are the net ATP and NADH outputs of Glycolysis?',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => askQuestion(sample)}
                        className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-sm text-slate-700 dark:text-slate-300"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              turns.map((turn) => (
                <div key={turn.id} className="space-y-3">
                  <div className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 ${
                        turn.role === 'user'
                          ? 'bg-blue-600 text-white text-sm'
                          : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {turn.role === 'user' ? (
                        <p>{turn.content}</p>
                      ) : (
                        <MarkdownRenderer content={turn.content} />
                      )}
                    </div>
                  </div>

                  {turn.citations && turn.citations.length > 0 && (
                    <div className="pl-2 space-y-2">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Source References
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {turn.citations.map((cit, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1"
                          >
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {cit.documentName} · Page {cit.pageNumber}
                            </p>
                            <p className="text-slate-600 dark:text-slate-400 line-clamp-3">
                              {cit.snippet}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {turn.followUpQuestions && turn.followUpQuestions.length > 0 && (
                    <div className="pl-2 flex flex-wrap gap-2">
                      {turn.followUpQuestions.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          onClick={() => askQuestion(fq)}
                          className="text-left text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-300"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {asking && (
              <p className="text-sm text-slate-500">Retrieving matching passages and synthesizing answer...</p>
            )}
            {askError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
              >
                {askError}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
          >
            <label htmlFor="rag-question" className="sr-only">
              Ask a question about your PDFs
            </label>
            <input
              id="rag-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question based on your uploaded PDFs..."
              disabled={asking}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Ask PDF</span>
            </button>
          </form>
        </div>
      </div>

      {/* PDF Page Preview Modal */}
      {(previewDoc || loadingPreview) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PDF Document Preview"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[85vh] flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold truncate">
                  {previewDoc?.originalName || 'Loading PDF Preview...'}
                </h3>
                {previewDoc && (
                  <p className="text-xs text-slate-500">
                    {previewDoc.subject} · {previewDoc.pageCount} pages
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close PDF preview"
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {loadingPreview ? (
                <p className="text-sm text-slate-500">Loading extracted pages...</p>
              ) : (
                previewDoc?.pages?.map((p) => (
                  <div
                    key={p.pageNumber}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-1.5"
                  >
                    <p className="text-xs font-mono font-semibold text-blue-600">
                      Page {p.pageNumber}
                    </p>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {p.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
