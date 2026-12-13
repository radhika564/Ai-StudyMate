import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import type { Quiz, QuizAttempt, StudyDocument } from '../types';

export function QuizGeneratorPage({
  onStartQuiz,
  onViewAttempt,
}: {
  onStartQuiz: (quiz: Quiz) => void;
  onViewAttempt: (attemptId: string) => void;
}) {
  const { user } = useAuth();
  const [sourceMode, setSourceMode] = useState<'topic' | 'pdf'>('topic');
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [documentId, setDocumentId] = useState('');
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    user?.preferences?.defaultQuizDifficulty || 'medium'
  );
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(5);

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ quizzes: Quiz[]; attempts: QuizAttempt[] }>('/api/quizzes'),
      apiFetch<{ documents: StudyDocument[] }>('/api/documents'),
    ])
      .then(([quizRes, docRes]) => {
        setQuizzes(quizRes.quizzes);
        setAttempts(quizRes.attempts);
        setDocuments(docRes.documents);
        if (docRes.documents.length > 0) setDocumentId(docRes.documents[0].id);
      })
      .catch(() => null);
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);

    try {
      const payload =
        sourceMode === 'pdf'
          ? { documentId, subject, difficulty, questionCount, timeLimitMinutes }
          : { subject, topic, difficulty, questionCount, timeLimitMinutes };

      const res = await apiFetch<{ quiz: Quiz }>('/api/quizzes/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setQuizzes((prev) => [res.quiz, ...prev]);
      onStartQuiz(res.quiz);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Quiz Generation Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold">Generate Timed Assessment</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create multiple-choice questions from an uploaded PDF or any academic topic.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSourceMode('topic')}
              className={`py-2 text-xs font-medium rounded-md transition-colors ${
                sourceMode === 'topic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Custom Topic
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('pdf')}
              className={`py-2 text-xs font-medium rounded-md transition-colors ${
                sourceMode === 'pdf'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              From Uploaded PDF
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="quiz-subject" className="block text-sm font-medium mb-1.5">
              Subject
            </label>
            <input
              id="quiz-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Computer Science, Biology, Calculus"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
          </div>

          {sourceMode === 'topic' ? (
            <div>
              <label htmlFor="quiz-topic" className="block text-sm font-medium mb-1.5">
                Topic
              </label>
              <input
                id="quiz-topic"
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Binary Search Trees, Photosynthesis"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="quiz-doc" className="block text-sm font-medium mb-1.5">
                Select Uploaded PDF
              </label>
              <select
                id="quiz-doc"
                required
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {documents.length === 0 && <option value="">No PDFs available</option>}
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.originalName} ({d.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="quiz-diff" className="block text-xs font-medium mb-1.5">
                Difficulty
              </label>
              <select
                id="quiz-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label htmlFor="quiz-count" className="block text-xs font-medium mb-1.5">
                Questions
              </label>
              <select
                id="quiz-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums"
              >
                <option value={3}>3</option>
                <option value={5}>5</option>
                <option value={8}>8</option>
                <option value={10}>10</option>
              </select>
            </div>
            <div>
              <label htmlFor="quiz-time" className="block text-xs font-medium mb-1.5">
                Timer (min)
              </label>
              <select
                id="quiz-time"
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums"
              >
                <option value={3}>3 min</option>
                <option value={5}>5 min</option>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={generating || (sourceMode === 'pdf' && !documentId)}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {generating ? 'Generating Quiz with Gemini...' : 'Generate & Start Quiz'}
          </button>
        </form>

        {/* Saved Quizzes & Attempt History */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Available Quizzes</h3>
            {quizzes.length === 0 ? (
              <p className="text-sm text-slate-500">No quizzes created yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {quizzes.slice(0, 5).map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{q.title}</p>
                      <p className="text-xs text-slate-500">
                        {q.subject} · {q.difficulty} · {q.questions.length} questions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartQuiz(q)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      Take Quiz
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Quiz Performance History</h3>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-500">Complete a quiz to track scores and weak topics.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                      <th className="py-2 pr-3 font-medium">Quiz</th>
                      <th className="py-2 px-3 font-medium">Subject</th>
                      <th className="py-2 px-3 font-medium text-right">Score</th>
                      <th className="py-2 pl-3 font-medium text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {attempts.map((a) => (
                      <tr key={a.id} className="h-11">
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                          {a.quizTitle}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{a.subject}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium">
                          {a.score}/{a.totalQuestions} ({a.percentage}%)
                        </td>
                        <td className="py-2 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onViewAttempt(a.id)}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700"
                          >
                            View Results
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function QuizAttemptPage({
  quiz,
  onSubmitted,
  onCancel,
}: {
  quiz: Quiz;
  onSubmitted: (attemptId: string) => void;
  onCancel: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(quiz.timeLimitSeconds || 300);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const answers = quiz.questions.map((q) => ({
        questionId: q.id,
        selectedIndex: selectedMap[q.id] ?? -1,
      }));
      const durationSeconds = Math.max(1, (quiz.timeLimitSeconds || 300) - secondsLeft);
      const res = await apiFetch<{ attempt: QuizAttempt }>(`/api/quizzes/${quiz.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, durationSeconds }),
      });
      onSubmitted(res.attempt.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (secondsLeft === 0 && !submitting) {
      handleSubmit();
    }
  }, [secondsLeft]);

  const currentQuestion = quiz.questions[currentIndex];
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const answeredCount = Object.keys(selectedMap).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">{quiz.title}</h2>
          <p className="text-xs text-slate-500">
            {quiz.subject} · {quiz.difficulty} · {answeredCount}/{quiz.questions.length} answered
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-sm font-semibold text-slate-800 dark:text-slate-200">
            <Clock className="h-4 w-4 text-blue-600" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Exit
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {currentQuestion && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              Question {currentIndex + 1} of {quiz.questions.length}
            </span>
            <span>Topic: {currentQuestion.topic}</span>
          </div>

          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {currentQuestion.question}
          </h3>

          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const selected = selectedMap[currentQuestion.id] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setSelectedMap((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                  }
                  className={`w-full text-left rounded-lg border px-4 py-3 text-sm transition-colors flex items-center gap-3 ${
                    selected
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 font-medium'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="font-mono text-xs w-6 h-6 rounded border border-current flex items-center justify-center shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Question Navigator & Previous/Next Controls */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-sm font-medium"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            <div className="flex flex-wrap gap-1.5">
              {quiz.questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Go to question ${idx + 1}`}
                  className={`h-8 w-8 rounded-md text-xs font-mono tabular-nums font-medium ${
                    idx === currentIndex
                      ? 'bg-blue-600 text-white'
                      : selectedMap[q.id] !== undefined
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            {currentIndex < quiz.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(quiz.questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium"
              >
                {submitting ? 'Submitting...' : 'Submit Quiz'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function QuizResultPage({
  attemptId,
  onBackToGenerator,
}: {
  attemptId: string;
  onBackToGenerator: () => void;
}) {
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ attempt: QuizAttempt; quiz: Quiz | null }>(`/api/quizzes/attempts/${attemptId}`)
      .then((res) => {
        setAttempt(res.attempt);
        setQuiz(res.quiz);
      })
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-slate-500">
        Loading quiz evaluation...
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 space-y-4">
        <p className="text-sm text-red-600">Quiz result not found.</p>
        <button
          type="button"
          onClick={onBackToGenerator}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
        >
          Back to Quiz Generator
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {attempt.subject} · {attempt.difficulty} · Completed{' '}
            {new Date(attempt.createdAt).toLocaleString()}
          </p>
          <h2 className="font-display text-xl font-bold mt-1">{attempt.quizTitle}</h2>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-xs text-slate-500">Final Score</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-blue-600">
              {attempt.score}/{attempt.totalQuestions} ({attempt.percentage}%)
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToGenerator}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap"
          >
            New Quiz
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Strong Topics
          </p>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
            {attempt.strongTopics.length > 0 ? attempt.strongTopics.join(' · ') : 'None yet'}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            Weak Topics for Revision
          </p>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
            {attempt.weakTopics.length > 0
              ? attempt.weakTopics.join(' · ')
              : 'No weak topics flagged in this quiz'}
          </p>
        </div>
      </div>

      {/* Answer Review */}
      <div className="space-y-4">
        <h3 className="font-display text-base font-semibold">Detailed Answer Explanations</h3>
        {(quiz?.questions || []).map((q, idx) => {
          const ans = attempt.answers.find((a) => a.questionId === q.id);
          const isCorrect = ans?.isCorrect;
          return (
            <div
              key={q.id}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {idx + 1}. {q.question}
                </p>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                    isCorrect
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Correct</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      <span>Incorrect</span>
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-slate-500">Your Answer: </span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {ans && ans.selectedIndex >= 0
                      ? q.options[ans.selectedIndex]
                      : 'Not answered'}
                  </span>
                </div>
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
                  <span className="text-emerald-700 dark:text-emerald-400">Correct Answer: </span>
                  <span className="font-medium text-emerald-900 dark:text-emerald-200">
                    {q.options[q.correctIndex]}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Explanation:{' '}
                </span>
                {q.explanation}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
