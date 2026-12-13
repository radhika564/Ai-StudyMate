import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import type { UserProfile } from '../types';

export function ProfilePage() {
  const { user, updateLocalUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [major, setMajor] = useState(user?.major || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [studyGoal, setStudyGoal] = useState(user?.studyGoal || '');
  const [targetHoursPerWeek, setTargetHoursPerWeek] = useState(user?.targetHoursPerWeek || 12);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          major,
          university,
          studyGoal,
          targetHoursPerWeek: Number(targetHoursPerWeek),
        }),
      });
      updateLocalUser(res.user);
      setMessage('Student profile saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex items-center gap-5">
        <img
          src={user?.avatarUrl || '/src/assets/images/avatar_student_alex_1797175798285.jpg'}
          alt={user?.name || 'Student'}
          referrerPolicy="no-referrer"
          className="h-16 w-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
        />
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {user?.name}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user?.email} · Joined{' '}
            {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US') : ''}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Academic Profile &amp; Goals
        </h3>

        {message && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium mb-1.5">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="profile-hours" className="block text-sm font-medium mb-1.5">
              Target Study Hours / Week
            </label>
            <input
              id="profile-hours"
              type="number"
              min={1}
              max={80}
              value={targetHoursPerWeek}
              onChange={(e) => setTargetHoursPerWeek(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="profile-major" className="block text-sm font-medium mb-1.5">
              Major / Academic Track
            </label>
            <input
              id="profile-major"
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="profile-univ" className="block text-sm font-medium mb-1.5">
              University / Institution
            </label>
            <input
              id="profile-univ"
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profile-goal" className="block text-sm font-medium mb-1.5">
            Semester Learning Goal
          </label>
          <textarea
            id="profile-goal"
            rows={3}
            value={studyGoal}
            onChange={(e) => setStudyGoal(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function SettingsPage() {
  const { user, updateLocalUser } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark'>(user?.preferences?.theme || 'light');
  const [defaultExplanationLevel, setDefaultExplanationLevel] = useState<
    'beginner' | 'intermediate' | 'advanced'
  >(user?.preferences?.defaultExplanationLevel || 'intermediate');
  const [defaultQuizDifficulty, setDefaultQuizDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    user?.preferences?.defaultQuizDifficulty || 'medium'
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [status, setStatus] = useState<{
    databaseMode: string;
    mongodbConfigured: boolean;
    mongodbConnected: boolean;
    pineconeConfigured: boolean;
    pineconeIndex: string;
    geminiConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    apiFetch('/api/settings/status')
      .then(setStatus)
      .catch(() => null);
  }, []);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefMessage(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          preferences: {
            theme,
            defaultExplanationLevel,
            defaultQuizDifficulty,
          },
        }),
      });
      updateLocalUser(res.user);
      setPrefMessage('Preferences updated.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    setPwError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwMessage(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <form
        onSubmit={handleSavePrefs}
        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Workspace &amp; Learning Preferences
        </h2>

        {prefMessage && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
            {prefMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pref-theme" className="block text-sm font-medium mb-1.5">
              Appearance
            </label>
            <select
              id="pref-theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-level" className="block text-sm font-medium mb-1.5">
              Default Tutor Depth
            </label>
            <select
              id="pref-level"
              value={defaultExplanationLevel}
              onChange={(e) =>
                setDefaultExplanationLevel(
                  e.target.value as 'beginner' | 'intermediate' | 'advanced'
                )
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-diff" className="block text-sm font-medium mb-1.5">
              Default Quiz Difficulty
            </label>
            <select
              id="pref-diff"
              value={defaultQuizDifficulty}
              onChange={(e) =>
                setDefaultQuizDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Security &amp; Password
        </h3>
        {pwMessage && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
            {pwMessage}
          </div>
        )}
        {pwError && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
            {pwError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pw-current" className="block text-sm font-medium mb-1.5">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-sm font-medium mb-1.5">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
          >
            Update Password
          </button>
        </div>
      </form>

      {status && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Backend Service Configuration
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Gemini AI SDK</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {status.geminiConfigured ? 'Configured (Server-side)' : 'Missing GEMINI_API_KEY'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">MongoDB Atlas</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {status.mongodbConnected
                  ? 'Connected'
                  : status.mongodbConfigured
                    ? 'Configured (fallback active)'
                    : 'Preview store active (set MONGODB_URI for Atlas)'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Pinecone Vector DB</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {status.pineconeConfigured
                  ? `Connected (${status.pineconeIndex})`
                  : 'Local Gemini embeddings active (set PINECONE_API_KEY)'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
