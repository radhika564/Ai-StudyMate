import React, { useEffect, useState } from 'react';
import { CheckSquare, Square, Trash2 } from 'lucide-react';
import { apiFetch } from '../services/api';
import type { StudyPlan } from '../types';

export function PlannerPage() {
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [weakTopics, setWeakTopics] = useState<string[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);

  const [planType, setPlanType] = useState<'daily' | 'weekly'>('weekly');
  const [subjects, setSubjects] = useState('Computer Science, Biology');
  const [topics, setTopics] = useState('');
  const [goals, setGoals] = useState('Prepare for midterm exams and strengthen weak quiz topics');
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ plans: StudyPlan[]; weakTopics: string[] }>('/api/planner')
      .then((res) => {
        setPlans(res.plans);
        setWeakTopics(res.weakTopics);
        if (res.plans.length > 0) setActivePlanId(res.plans[0].id);
      })
      .catch(() => null);
  }, []);

  const activePlan = plans.find((p) => p.id === activePlanId) || null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await apiFetch<{ plan: StudyPlan }>('/api/planner/generate', {
        method: 'POST',
        body: JSON.stringify({ planType, subjects, topics, goals, hoursPerDay }),
      });
      setPlans((prev) => [res.plan, ...prev]);
      setActivePlanId(res.plan.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (planId: string, taskId: string, currentCompleted: boolean) => {
    try {
      const res = await apiFetch<{ plan: StudyPlan }>(`/api/planner/${planId}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !currentCompleted }),
      });
      setPlans((prev) => prev.map((p) => (p.id === res.plan.id ? res.plan : p)));
    } catch {
      // ignore
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      await apiFetch(`/api/planner/${planId}`, { method: 'DELETE' });
      const remaining = plans.filter((p) => p.id !== planId);
      setPlans(remaining);
      if (activePlanId === planId) setActivePlanId(remaining[0]?.id || null);
    } catch {
      // ignore
    }
  };

  const completedCount = activePlan ? activePlan.tasks.filter((t) => t.completed).length : 0;
  const completionPct =
    activePlan && activePlan.tasks.length > 0
      ? Math.round((completedCount / activePlan.tasks.length) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-5">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold">Create AI Study Plan</h2>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPlanType('daily')}
              className={`py-1.5 text-xs font-medium rounded-md ${
                planType === 'daily'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Daily Plan
            </button>
            <button
              type="button"
              onClick={() => setPlanType('weekly')}
              className={`py-1.5 text-xs font-medium rounded-md ${
                planType === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly Plan
            </button>
          </div>

          {weakTopics.length > 0 && (
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 p-3 text-xs text-amber-900 dark:text-amber-200">
              Auto-prioritizing quiz weak topics: {weakTopics.join(', ')}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="plan-subjects" className="block text-xs font-medium mb-1">
              Subjects (comma-separated)
            </label>
            <input
              id="plan-subjects"
              type="text"
              required
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="plan-topics" className="block text-xs font-medium mb-1">
              Specific Focus Topics (optional)
            </label>
            <input
              id="plan-topics"
              type="text"
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              placeholder="e.g., Dynamic Programming, Cell Division"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="plan-hours" className="block text-xs font-medium mb-1">
              Study Hours Per Day
            </label>
            <input
              id="plan-hours"
              type="number"
              min={1}
              max={12}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="plan-goals" className="block text-xs font-medium mb-1">
              Learning Goals
            </label>
            <textarea
              id="plan-goals"
              rows={3}
              required
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            {generating ? 'Building Schedule...' : 'Generate Study Plan'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold">Saved Plans ({plans.length})</h3>
          {plans.map((p) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                activePlanId === p.id
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <button
                type="button"
                onClick={() => setActivePlanId(p.id)}
                className="flex-1 min-w-0 text-left"
              >
                <p className="text-sm font-medium truncate">{p.title}</p>
                <p className="text-xs text-slate-500 capitalize">
                  {p.planType} · {p.tasks.filter((t) => t.completed).length}/{p.tasks.length} tasks
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleDeletePlan(p.id)}
                aria-label={`Delete study plan ${p.title}`}
                className="p-1.5 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Schedule & Task Completion */}
      <div className="lg:col-span-8 space-y-6">
        {!activePlan ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
            Generate a daily or weekly study plan to track tasks and revision blocks.
          </div>
        ) : (
          <>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold">{activePlan.title}</h3>
                  <p className="text-xs text-slate-500">
                    {activePlan.subjects.join(' · ')} · {activePlan.planType} schedule
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Completion</p>
                  <p className="font-mono tabular-nums text-lg font-bold text-blue-600">
                    {completedCount}/{activePlan.tasks.length} ({completionPct}%)
                  </p>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            {activePlan.aiSuggestions.length > 0 && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2.5">
                <h4 className="font-display text-sm font-semibold">AI Study &amp; Revision Suggestions</h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {activePlan.aiSuggestions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h4 className="font-display text-base font-semibold">Scheduled Study Tasks</h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activePlan.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleToggleTask(activePlan.id, task.id, task.completed)}
                    className="w-full py-3.5 flex items-start justify-between gap-4 text-left hover:bg-slate-50/60 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {task.completed ? (
                        <CheckSquare className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            task.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {task.dayLabel} · {task.scheduledTime} · {task.subject} ({task.topic})
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
                      {task.durationMinutes} min
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
