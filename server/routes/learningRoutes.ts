import { Router } from 'express';
import crypto from 'node:crypto';
import {
  generateAnalyticsSuggestionsWithGemini,
  generateFlashcardsWithGemini,
  generateQuizWithGemini,
  generateStudyPlanWithGemini,
} from '../ai/gemini.ts';
import { type AuthenticatedRequest, aiRateLimiter, requireAuth } from '../middleware/auth.ts';
import { generateStudentPerformanceReportPdf } from '../services/reportPdf.ts';
import { dbStore, getStorageStatus } from '../services/store.ts';
import {
  aggregateTopicStrengths,
  computeOverallProgress,
  computeSubjectPerformance,
  evaluateQuizAttempt,
} from '../utils/analyticsLogic.ts';

const router = Router();
router.use(requireAuth);

async function buildStudentMetrics(userId: string) {
  const [docs, questionsAsked, attempts, decks, plans, activities] = await Promise.all([
    dbStore.listDocuments(userId),
    dbStore.countUserQuestions(userId),
    dbStore.listQuizAttempts(userId),
    dbStore.listFlashcardDecks(userId),
    dbStore.listStudyPlans(userId),
    dbStore.listActivities(userId, 100),
  ]);

  const totalQuizzesCompleted = attempts.length;
  const averageQuizScore =
    totalQuizzesCompleted > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / totalQuizzesCompleted)
      : 0;

  const flashcardsReviewed = decks.reduce(
    (sum, d) => sum + d.cards.filter((c) => c.reviewCount > 0).length,
    0
  );

  const allTasks = plans.flatMap((p) => p.tasks);
  const completedTasks = allTasks.filter((t) => t.completed).length;
  const planCompletionRate =
    allTasks.length > 0 ? Math.round((completedTasks / allTasks.length) * 100) : 0;

  const overallProgress = computeOverallProgress({
    pdfCount: docs.length,
    questionsAsked,
    quizzesCompleted: totalQuizzesCompleted,
    averageQuizScore,
    flashcardsReviewed,
    planCompletionRate,
  });

  const subjectPerformance = computeSubjectPerformance(attempts);
  const { weakTopics, strongTopics } = aggregateTopicStrengths(attempts);

  return {
    docs,
    attempts,
    decks,
    plans,
    activities,
    stats: {
      totalPdfs: docs.length,
      totalQuestionsAsked: questionsAsked,
      totalQuizzesCompleted,
      averageQuizScore,
      overallProgress,
      flashcardsReviewed,
      totalFlashcards: decks.reduce((s, d) => s + d.cards.length, 0),
      planCompletionRate,
      completedTasks,
      totalTasks: allTasks.length,
      totalActivities: activities.length,
    },
    subjectPerformance,
    weakTopics,
    strongTopics,
  };
}

// DASHBOARD
router.get('/dashboard', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await buildStudentMetrics(req.user!.id);
    res.json({
      stats: data.stats,
      recentActivities: data.activities.slice(0, 8),
      subjectPerformance: data.subjectPerformance,
      weakTopics: data.weakTopics.slice(0, 5),
      strongTopics: data.strongTopics.slice(0, 5),
      recentAttempts: data.attempts.slice(0, 5),
    });
  } catch (err) {
    next(err);
  }
});

// QUIZZES
router.get('/quizzes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [quizzes, attempts] = await Promise.all([
      dbStore.listQuizzes(req.user!.id),
      dbStore.listQuizAttempts(req.user!.id),
    ]);
    res.json({ quizzes, attempts });
  } catch (err) {
    next(err);
  }
});

router.get('/quizzes/attempts/:attemptId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const attempt = await dbStore.getQuizAttempt(String(req.params.attemptId), req.user!.id);
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found.' });
    const quiz = await dbStore.getQuiz(attempt.quizId, req.user!.id);
    res.json({ attempt, quiz });
  } catch (err) {
    next(err);
  }
});

router.get('/quizzes/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const quiz = await dbStore.getQuiz(String(req.params.id), req.user!.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });
    res.json({ quiz });
  } catch (err) {
    next(err);
  }
});

router.post('/quizzes/generate', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { subject, topic, difficulty, questionCount, documentId, timeLimitMinutes } = req.body || {};
    const diff = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';
    const count = Math.max(3, Math.min(15, Number(questionCount) || 5));
    const minutes = Math.max(2, Math.min(45, Number(timeLimitMinutes) || 5));

    let sourceText: string | undefined;
    let sourceName: string | undefined;
    let resolvedSubject = typeof subject === 'string' && subject.trim() ? subject.trim() : 'General';
    let resolvedTopic = typeof topic === 'string' && topic.trim() ? topic.trim() : resolvedSubject;

    if (typeof documentId === 'string' && documentId.trim()) {
      const doc = await dbStore.getDocument(documentId.trim(), req.user!.id);
      if (!doc) return res.status(404).json({ error: 'Selected PDF document not found.' });
      sourceText = doc.pages.map((p) => p.text).join('\n\n');
      sourceName = doc.originalName;
      if (!subject) resolvedSubject = doc.subject;
      if (!topic) resolvedTopic = doc.originalName.replace(/\.pdf$/i, '');
    } else if (resolvedTopic.length < 2) {
      return res.status(400).json({ error: 'Please specify a topic or select an uploaded PDF.' });
    }

    const generated = await generateQuizWithGemini({
      subject: resolvedSubject,
      topic: resolvedTopic,
      difficulty: diff,
      questionCount: count,
      sourceText,
      sourceName,
    });

    const quiz = await dbStore.createQuiz({
      userId: req.user!.id,
      title: generated.title,
      subject: resolvedSubject,
      topic: resolvedTopic,
      sourceDocumentId: documentId || null,
      difficulty: diff,
      timeLimitSeconds: minutes * 60,
      questions: generated.questions.map((q) => ({
        id: crypto.randomUUID(),
        ...q,
      })),
    });

    res.status(201).json({ quiz });
  } catch (err) {
    next(err);
  }
});

router.post('/quizzes/:id/submit', async (req: AuthenticatedRequest, res, next) => {
  try {
    const quiz = await dbStore.getQuiz(String(req.params.id), req.user!.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

    const { answers, durationSeconds } = req.body || {};
    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'Submitted answers must be an array.' });
    }

    const evaluation = evaluateQuizAttempt(quiz.questions, answers);

    const attempt = await dbStore.createQuizAttempt({
      userId: req.user!.id,
      quizId: quiz.id,
      quizTitle: quiz.title,
      subject: quiz.subject,
      difficulty: quiz.difficulty,
      answers: evaluation.evaluatedAnswers,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      percentage: evaluation.percentage,
      durationSeconds: Math.max(0, Number(durationSeconds) || 0),
      weakTopics: evaluation.weakTopics,
      strongTopics: evaluation.strongTopics,
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'quiz',
      title: `Completed quiz: ${quiz.title} (${evaluation.percentage}%)`,
      subject: quiz.subject,
      metadata: {
        attemptId: attempt.id,
        score: evaluation.score,
        totalQuestions: evaluation.totalQuestions,
        percentage: evaluation.percentage,
      },
    });

    res.status(201).json({ attempt, quiz });
  } catch (err) {
    next(err);
  }
});

// FLASHCARDS
router.get('/flashcards', async (req: AuthenticatedRequest, res, next) => {
  try {
    const decks = await dbStore.listFlashcardDecks(req.user!.id);
    res.json({ decks });
  } catch (err) {
    next(err);
  }
});

router.post('/flashcards/generate', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { subject, topic, count, documentId } = req.body || {};
    const cardCount = Math.max(4, Math.min(20, Number(count) || 8));

    let sourceText: string | undefined;
    let sourceName: string | undefined;
    let resolvedSubject = typeof subject === 'string' && subject.trim() ? subject.trim() : 'General';
    let resolvedTopic = typeof topic === 'string' && topic.trim() ? topic.trim() : resolvedSubject;

    if (typeof documentId === 'string' && documentId.trim()) {
      const doc = await dbStore.getDocument(documentId.trim(), req.user!.id);
      if (!doc) return res.status(404).json({ error: 'Selected PDF document not found.' });
      sourceText = doc.pages.map((p) => p.text).join('\n\n');
      sourceName = doc.originalName;
      if (!subject) resolvedSubject = doc.subject;
      if (!topic) resolvedTopic = doc.originalName.replace(/\.pdf$/i, '');
    } else if (resolvedTopic.length < 2) {
      return res.status(400).json({ error: 'Please enter a topic or select an uploaded PDF.' });
    }

    const generated = await generateFlashcardsWithGemini({
      subject: resolvedSubject,
      topic: resolvedTopic,
      count: cardCount,
      sourceText,
      sourceName,
    });

    const deck = await dbStore.createFlashcardDeck({
      userId: req.user!.id,
      title: generated.title,
      subject: resolvedSubject,
      topic: resolvedTopic,
      sourceDocumentId: documentId || null,
      cards: generated.cards.map((c) => ({
        id: crypto.randomUUID(),
        front: c.front,
        back: c.back,
        difficultyRating: 'unrated',
        reviewCount: 0,
        lastReviewedAt: null,
      })),
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'flashcards',
      title: `Created flashcard deck: ${deck.title} (${deck.cards.length} cards)`,
      subject: resolvedSubject,
      metadata: { deckId: deck.id },
    });

    res.status(201).json({ deck });
  } catch (err) {
    next(err);
  }
});

router.patch('/flashcards/:deckId/cards/:cardId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deck = await dbStore.getFlashcardDeck(String(req.params.deckId), req.user!.id);
    if (!deck) return res.status(404).json({ error: 'Flashcard deck not found.' });

    const { difficultyRating } = req.body || {};
    if (!['easy', 'difficult', 'unrated'].includes(difficultyRating)) {
      return res.status(400).json({ error: 'Invalid difficulty rating.' });
    }

    const updatedCards = deck.cards.map((c) =>
      c.id === req.params.cardId
        ? {
            ...c,
            difficultyRating,
            reviewCount: c.reviewCount + 1,
            lastReviewedAt: new Date().toISOString(),
          }
        : c
    );

    const updated = await dbStore.updateFlashcardDeck(deck.id, req.user!.id, { cards: updatedCards });
    res.json({ deck: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/flashcards/:deckId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const ok = await dbStore.deleteFlashcardDeck(String(req.params.deckId), req.user!.id);
    if (!ok) return res.status(404).json({ error: 'Flashcard deck not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// STUDY PLANNER
router.get('/planner', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [plans, attempts] = await Promise.all([
      dbStore.listStudyPlans(req.user!.id),
      dbStore.listQuizAttempts(req.user!.id),
    ]);
    const { weakTopics } = aggregateTopicStrengths(attempts);
    res.json({ plans, weakTopics: weakTopics.map((w) => w.topic) });
  } catch (err) {
    next(err);
  }
});

router.post('/planner/generate', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { planType, subjects, topics, goals, hoursPerDay } = req.body || {};
    const type = planType === 'daily' ? 'daily' : 'weekly';
    const subjectList = Array.isArray(subjects)
      ? subjects.filter((s: unknown) => typeof s === 'string' && s.trim())
      : typeof subjects === 'string'
        ? subjects
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['General Studies'];

    if (subjectList.length === 0) {
      return res.status(400).json({ error: 'Please specify at least one study subject.' });
    }
    if (typeof goals !== 'string' || goals.trim().length < 4) {
      return res.status(400).json({ error: 'Please enter your study goal.' });
    }

    const topicList = Array.isArray(topics)
      ? topics
      : typeof topics === 'string'
        ? topics
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

    const attempts = await dbStore.listQuizAttempts(req.user!.id);
    const { weakTopics } = aggregateTopicStrengths(attempts);
    const weakTopicNames = weakTopics.map((w) => w.topic);

    const generated = await generateStudyPlanWithGemini({
      planType: type,
      subjects: subjectList,
      topics: topicList,
      goals: goals.trim(),
      hoursPerDay: Math.max(1, Math.min(12, Number(hoursPerDay) || 2)),
      weakTopics: weakTopicNames,
    });

    const plan = await dbStore.createStudyPlan({
      userId: req.user!.id,
      title: generated.title,
      planType: type,
      subjects: subjectList,
      goals: goals.trim(),
      weakTopicsUsed: weakTopicNames,
      aiSuggestions: generated.aiSuggestions,
      tasks: generated.tasks.map((t) => ({
        id: crypto.randomUUID(),
        ...t,
        completed: false,
        completedAt: null,
      })),
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'study_plan',
      title: `Generated ${type} study plan: ${plan.title}`,
      subject: subjectList[0] || 'General',
      metadata: { planId: plan.id, taskCount: plan.tasks.length },
    });

    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

router.patch('/planner/:planId/tasks/:taskId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const plan = await dbStore.getStudyPlan(String(req.params.planId), req.user!.id);
    if (!plan) return res.status(404).json({ error: 'Study plan not found.' });

    const { completed } = req.body || {};
    const nextCompleted = Boolean(completed);

    const tasks = plan.tasks.map((t) =>
      t.id === req.params.taskId
        ? {
            ...t,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : null,
          }
        : t
    );

    const updated = await dbStore.updateStudyPlan(plan.id, req.user!.id, { tasks });
    res.json({ plan: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/planner/:planId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const ok = await dbStore.deleteStudyPlan(String(req.params.planId), req.user!.id);
    if (!ok) return res.status(404).json({ error: 'Study plan not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// LEARNING ANALYTICS
router.get('/analytics', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await buildStudentMetrics(req.user!.id);

    const quizTrend = [...data.attempts]
      .reverse()
      .map((a, idx) => ({
        label: `Q${idx + 1}`,
        title: a.quizTitle,
        score: a.percentage,
        date: new Date(a.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      }));

    // Build last 7 days activity breakdown
    const dayMap = new Map<string, { day: string; activities: number; quizzes: number }>();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, {
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        activities: 0,
        quizzes: 0,
      });
    }
    for (const act of data.activities) {
      const key = act.createdAt.slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) {
        bucket.activities += 1;
        if (act.type === 'quiz') bucket.quizzes += 1;
      }
    }

    const activityDistributionMap = new Map<string, number>();
    for (const act of data.activities) {
      activityDistributionMap.set(act.type, (activityDistributionMap.get(act.type) || 0) + 1);
    }
    const activityDistribution = Array.from(activityDistributionMap.entries()).map(([type, count]) => ({
      name: type.replace('_', ' '),
      value: count,
    }));

    // Topic accuracy breakdown
    const topicPerfMap = new Map<string, { correct: number; total: number }>();
    for (const attempt of data.attempts) {
      for (const ans of attempt.answers || []) {
        const t = ans.topic || 'General';
        const cur = topicPerfMap.get(t) || { correct: 0, total: 0 };
        cur.total += 1;
        if (ans.isCorrect) cur.correct += 1;
        topicPerfMap.set(t, cur);
      }
    }
    const topicPerformance = Array.from(topicPerfMap.entries()).map(([topic, s]) => ({
      topic,
      accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      questions: s.total,
    }));

    res.json({
      stats: data.stats,
      quizTrend,
      weeklyActivity: Array.from(dayMap.values()),
      subjectPerformance: data.subjectPerformance,
      topicPerformance,
      activityDistribution,
      weakTopics: data.weakTopics,
      strongTopics: data.strongTopics,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/analytics/suggestions', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await buildStudentMetrics(req.user!.id);
    const result = await generateAnalyticsSuggestionsWithGemini({
      studentName: req.user!.name,
      averageScore: data.stats.averageQuizScore,
      totalQuizzes: data.stats.totalQuizzesCompleted,
      subjectBreakdown: data.subjectPerformance,
      weakTopics: data.weakTopics.map((w) => w.topic),
      strongTopics: data.strongTopics.map((s) => s.topic),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// HISTORY & REPORTS
router.get('/history', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const [activities, chatSessions, documents, quizAttempts, flashcardDecks, studyPlans] =
      await Promise.all([
        dbStore.listActivities(userId, 150),
        dbStore.listChatSessions(userId),
        dbStore.listDocuments(userId),
        dbStore.listQuizAttempts(userId),
        dbStore.listFlashcardDecks(userId),
        dbStore.listStudyPlans(userId),
      ]);

    res.json({
      activities,
      chatSessions,
      documents: documents.map((d) => ({
        id: d.id,
        originalName: d.originalName,
        subject: d.subject,
        pageCount: d.pageCount,
        hasSummary: Boolean(d.summary),
        createdAt: d.createdAt,
      })),
      quizAttempts,
      flashcardDecks,
      studyPlans,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/pdf', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await buildStudentMetrics(req.user!.id);

    const suggestions =
      data.weakTopics.length > 0
        ? data.weakTopics.map(
            (w) => `Prioritize practice quizzes and active recall on "${w.topic}" (flagged ${w.count}x).`
          )
        : ['Maintain regular spaced-repetition flashcard reviews across your active courses.'];

    const pdfBuffer = await generateStudentPerformanceReportPdf({
      user: req.user!,
      stats: data.stats,
      subjectPerformance: data.subjectPerformance,
      weakTopics: data.weakTopics.map((w) => w.topic),
      strongTopics: data.strongTopics.map((s) => s.topic),
      recentQuizzes: data.attempts.map((a) => ({
        title: a.quizTitle,
        subject: a.subject,
        percentage: a.percentage,
        date: new Date(a.createdAt).toLocaleDateString('en-US'),
      })),
      suggestions,
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'report',
      title: 'Downloaded Student Performance PDF Report',
      subject: 'Analytics',
      metadata: {},
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="AI-StudyMate-Performance-Report.pdf"');
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

router.get('/settings/status', (_req, res) => {
  res.json(getStorageStatus());
});

export default router;
