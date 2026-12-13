import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  FileSearch,
  FileText,
  GraduationCap,
  Layers,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import type { AppRoute, DashboardResponse } from '../types';

export function DashboardPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<DashboardResponse>('/api/dashboard')
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6">
        <p className="text-sm text-red-700 dark:text-red-300">{error || 'Unable to load dashboard.'}</p>
      </div>
    );
  }

  const { stats, recentActivities, subjectPerformance, weakTopics, strongTopics } = data;

  const quickAccessItems: {
    route: AppRoute;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      route: 'chatbot',
      title: 'AI Chatbot',
      description: 'Ask step-by-step academic questions at Beginner, Intermediate, or Advanced depth.',
      icon: MessageSquare,
    },
    {
      route: 'rag',
      title: 'PDF RAG Assistant',
      description: 'Upload lecture PDFs and get answers cited with source file and page numbers.',
      icon: FileSearch,
    },
    {
      route: 'quiz-generator',
      title: 'AI Quiz Generator',
      description: 'Generate timed MCQs from uploaded PDFs or custom subjects with instant grading.',
      icon: GraduationCap,
    },
    {
      route: 'summarizer',
      title: 'PDF Summarizer',
      description: 'Extract chapter summaries, key definitions, formulas, and revision notes.',
      icon: FileText,
    },
    {
      route: 'flashcards',
      title: 'Flashcard Generator',
      description: 'Practice flip cards with Easy/Difficult tracking and focused revision mode.',
      icon: Layers,
    },
    {
      route: 'planner',
      title: 'AI Study Planner',
      description: 'Build daily or weekly study schedules tailored around your weak topics.',
      icon: CalendarDays,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={user?.avatarUrl || '/src/assets/images/avatar_student_alex_1797175798285.jpg'}
            alt={user?.name || 'Student'}
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 truncate">
              Welcome back, {user?.name || 'Student'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              {user?.major} · {user?.university}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
              Goal: {user?.studyGoal}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            <BarChart3 className="h-4 w-4" />
            <span>View Analytics</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('chatbot')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap"
          >
            <span>Ask AI Tutor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* KPI Metrics Strip */}
      <section aria-label="Learning Statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">PDFs Uploaded</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.totalPdfs}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Indexed for RAG &amp; Quizzes</p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Questions Asked</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.totalQuestionsAsked}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">AI Chatbot inquiries</p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quizzes Completed</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.totalQuizzesCompleted}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Evaluated attempts</p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Quiz Score</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.averageQuizScore}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.averageQuizScore >= 75 ? 'Strong mastery pace' : 'Room to improve'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Progress</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {stats.overallProgress}%
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all"
              style={{ width: `${stats.overallProgress}%` }}
            />
          </div>
        </div>
      </section>

      {/* Quick Access Modules */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Learning Workspace Modules
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stats.flashcardsReviewed} flashcards reviewed · {stats.completedTasks}/{stats.totalTasks} study tasks done
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickAccessItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="group text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:bg-blue-50 dark:group-hover:bg-blue-950/60 group-hover:text-blue-600">
                    <Icon className="h-4 w-4" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
                </div>
                <h4 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h4>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Split: Recent Activities & Topic Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Learning Activities
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              View Full History
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No activities recorded yet. Start by chatting with the AI Tutor or uploading a study PDF.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentActivities.map((act) => (
                <div key={act.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {act.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {act.subject} · {act.type.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {new Date(act.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Subject Mastery
            </h3>
            {subjectPerformance.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Complete a quiz to see subject-level mastery metrics.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {subjectPerformance.map((item) => (
                  <div key={item.subject} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.subject}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.averageScore}% ({item.attempts})
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${item.averageScore}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Focus Recommendations
            </h4>
            {weakTopics.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No weak topics flagged yet. Keep taking topic quizzes!
              </p>
            ) : (
              <div className="space-y-2">
                {weakTopics.map((w) => (
                  <div
                    key={w.topic}
                    className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span className="truncate">{w.topic}</span>
                    <span className="font-mono text-amber-700 dark:text-amber-400 shrink-0">
                      Needs review
                    </span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="mt-2 w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Build Study Plan for Weak Topics
                </button>
              </div>
            )}

            {strongTopics.length > 0 && (
              <div className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                Strongest: {strongTopics.map((s) => s.topic).join(' · ')}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
