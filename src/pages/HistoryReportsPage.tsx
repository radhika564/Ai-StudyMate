import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch, downloadPdfReport } from '../services/api';
import type {
  ChatSession,
  FlashcardDeck,
  LearningActivity,
  QuizAttempt,
  StudyDocument,
  StudyPlan,
} from '../types';

interface HistoryPayload {
  activities: LearningActivity[];
  chatSessions: ChatSession[];
  documents: StudyDocument[];
  quizAttempts: QuizAttempt[];
  flashcardDecks: FlashcardDeck[];
  studyPlans: StudyPlan[];
}

type HistoryTab = 'all' | 'chats' | 'pdfs' | 'quizzes' | 'flashcards' | 'plans';

export function HistoryReportsPage({
  onViewAttempt,
}: {
  onViewAttempt: (attemptId: string) => void;
}) {
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [tab, setTab] = useState<HistoryTab>('all');
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<HistoryPayload>('/api/history')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load history.'));
  }, []);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setError(null);
    try {
      await downloadPdfReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download PDF report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Learning History &amp; PDF Reports</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Review every chat, uploaded PDF, quiz attempt, flashcard deck, and download your official PDFKit report.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Generating PDF...' : 'Download Performance PDF'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/60 dark:bg-slate-800 w-fit">
        {(
          [
            { id: 'all', label: 'All Activities' },
            { id: 'quizzes', label: 'Quizzes' },
            { id: 'pdfs', label: 'PDFs' },
            { id: 'chats', label: 'Chats' },
            { id: 'flashcards', label: 'Flashcards' },
            { id: 'plans', label: 'Study Plans' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-slate-500">
          Loading activity records...
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          {tab === 'all' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.activities.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">No activities recorded yet.</p>
              ) : (
                data.activities.map((a) => (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {a.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.subject} · {a.type.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'quizzes' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.quizAttempts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">No quiz attempts yet.</p>
              ) : (
                data.quizAttempts.map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">{q.quizTitle}</p>
                      <p className="text-xs text-slate-500">
                        {q.subject} · {q.score}/{q.totalQuestions} ({q.percentage}%) ·{' '}
                        {new Date(q.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewAttempt(q.id)}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      View Result
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'pdfs' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.documents.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{d.originalName}</p>
                    <p className="text-xs text-slate-500">
                      {d.subject} · {d.pageCount} pages · {d.hasSummary ? 'Summarized' : 'Indexed'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {new Date(d.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {tab === 'chats' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.chatSessions.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {c.subject} · {c.explanationLevel}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {new Date(c.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {tab === 'flashcards' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.flashcardDecks.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {d.subject} · {d.cards.length} cards
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {new Date(d.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {tab === 'plans' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.studyPlans.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.planType} · {p.tasks.filter((t) => t.completed).length}/{p.tasks.length} tasks done
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
