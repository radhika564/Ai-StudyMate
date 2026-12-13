import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../services/api';

interface AnalyticsPayload {
  stats: {
    overallProgress: number;
    averageQuizScore: number;
    totalQuizzesCompleted: number;
    totalActivities: number;
    planCompletionRate: number;
  };
  quizTrend: { label: string; title: string; score: number; date: string }[];
  weeklyActivity: { day: string; activities: number; quizzes: number }[];
  subjectPerformance: { subject: string; averageScore: number; attempts: number }[];
  topicPerformance: { topic: string; accuracy: number; questions: number }[];
  activityDistribution: { name: string; value: number }[];
  weakTopics: { topic: string; count: number }[];
  strongTopics: { topic: string; count: number }[];
}

const CHART_COLORS = ['#2563EB', '#16A34A', '#D97706', '#0891B2', '#64748B', '#DC2626'];

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState<{
    summary: string;
    recommendations: { topic: string; action: string; priority: 'high' | 'medium' }[];
  } | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsPayload>('/api/analytics')
      .then(setData)
      .catch((err) => setErrMsg(err instanceof Error ? err.message : 'Unable to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  const handleGenerateSuggestions = async () => {
    setLoadingSuggestions(true);
    setErrMsg(null);
    try {
      const res = await apiFetch<{
        summary: string;
        recommendations: { topic: string; action: string; priority: 'high' | 'medium' }[];
      }>('/api/analytics/suggestions', { method: 'POST' });
      setSuggestions(res);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to generate AI suggestions.');
    } finally {
      setLoadingSuggestions(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-slate-500">
        Loading learning analytics...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-red-600">
        {errMsg || 'Analytics unavailable.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500">Overall Learning Progress</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-600">
            {data.stats.overallProgress}%
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500">Average Quiz Score</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold">
            {data.stats.averageQuizScore}%
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500">Total Study Activities</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold">
            {data.stats.totalActivities}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500">Study Plan Completion</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold">
            {data.stats.planCompletionRate}%
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Line Chart: Quiz Performance */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Quiz Score Progression</h2>
          {data.quizTrend.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              Complete quizzes to visualize score progression over time.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quizTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (%)"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Bar Chart: Subject-wise Scores */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Subject-wise Average Scores</h2>
          {data.subjectPerformance.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              No subject quiz data recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.subjectPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="averageScore" name="Avg Score (%)" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Bar Chart: Weekly Activity */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Weekly Learning Activity</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="activities" name="Total Activities" fill="#0F172A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Pie Chart: Activity Distribution */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Module Engagement Mix</h2>
          {data.activityDistribution.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">No learning activities yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.activityDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={75}
                    label
                  >
                    {data.activityDistribution.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Topic-wise Performance & AI Improvement Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold">Topic-wise Mastery</h3>
          {data.topicPerformance.length === 0 ? (
            <p className="text-sm text-slate-500">Take quizzes to populate topic accuracy.</p>
          ) : (
            <div className="space-y-3">
              {data.topicPerformance.map((tp) => (
                <div key={tp.topic} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {tp.topic}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {tp.accuracy}% ({tp.questions} Qs)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        tp.accuracy >= 70 ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                      style={{ width: `${tp.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <p>
              <strong className="text-emerald-700 dark:text-emerald-400">Strong Topics: </strong>
              {data.strongTopics.map((s) => s.topic).join(' · ') || 'None yet'}
            </p>
            <p>
              <strong className="text-amber-700 dark:text-amber-400">Weak Topics: </strong>
              {data.weakTopics.map((w) => w.topic).join(' · ') || 'None flagged'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold">AI Improvement Suggestions</h3>
              <p className="text-xs text-slate-500">
                Generated from your real quiz scores, weak topics, and study history.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateSuggestions}
              disabled={loadingSuggestions}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-medium"
            >
              {loadingSuggestions ? 'Analyzing...' : 'Generate AI Insights'}
            </button>
          </div>

          {errMsg && <p className="text-xs text-red-600">{errMsg}</p>}

          {!suggestions ? (
            <p className="text-sm text-slate-500 py-6">
              Click Generate AI Insights to receive personalized coaching based on your current performance metrics.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {suggestions.summary}
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {suggestions.recommendations.map((rec, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {rec.topic}
                      </span>
                      <span
                        className={`font-medium uppercase ${
                          rec.priority === 'high' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      >
                        {rec.priority} priority
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{rec.action}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
