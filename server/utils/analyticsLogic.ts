export interface QuizQuestionItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface SubmittedAnswerItem {
  questionId: string;
  selectedIndex: number;
}

export interface EvaluatedAnswerItem {
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  topic: string;
}

export interface QuizEvaluationResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  evaluatedAnswers: EvaluatedAnswerItem[];
  weakTopics: string[];
  strongTopics: string[];
}

export function evaluateQuizAttempt(
  questions: QuizQuestionItem[],
  answers: SubmittedAnswerItem[]
): QuizEvaluationResult {
  const answerMap = new Map<string, number>();
  for (const ans of answers) {
    answerMap.set(ans.questionId, ans.selectedIndex);
  }

  let score = 0;
  const topicStats = new Map<string, { correct: number; total: number }>();

  const evaluatedAnswers: EvaluatedAnswerItem[] = questions.map((q) => {
    const selectedIndex = answerMap.has(q.id) ? (answerMap.get(q.id) as number) : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;

    const topicName = (q.topic || 'General').trim();
    const existing = topicStats.get(topicName) || { correct: 0, total: 0 };
    existing.total += 1;
    if (isCorrect) existing.correct += 1;
    topicStats.set(topicName, existing);

    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      topic: topicName,
    };
  });

  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  const weakTopics: string[] = [];
  const strongTopics: string[] = [];

  for (const [topic, stat] of topicStats.entries()) {
    const rate = stat.total > 0 ? stat.correct / stat.total : 0;
    if (rate < 0.7) {
      weakTopics.push(topic);
    } else {
      strongTopics.push(topic);
    }
  }

  return {
    score,
    totalQuestions,
    percentage,
    evaluatedAnswers,
    weakTopics,
    strongTopics,
  };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

export interface AttemptSummaryInput {
  subject: string;
  percentage: number;
  weakTopics: string[];
  strongTopics: string[];
  createdAt: string;
}

export interface SubjectPerformanceItem {
  subject: string;
  averageScore: number;
  attempts: number;
}

export function computeSubjectPerformance(attempts: AttemptSummaryInput[]): SubjectPerformanceItem[] {
  const map = new Map<string, { totalPct: number; count: number }>();
  for (const attempt of attempts) {
    const subj = (attempt.subject || 'General').trim();
    const entry = map.get(subj) || { totalPct: 0, count: 0 };
    entry.totalPct += attempt.percentage;
    entry.count += 1;
    map.set(subj, entry);
  }
  return Array.from(map.entries())
    .map(([subject, { totalPct, count }]) => ({
      subject,
      averageScore: Math.round(totalPct / count),
      attempts: count,
    }))
    .sort((a, b) => b.averageScore - a.averageScore);
}

export function aggregateTopicStrengths(attempts: AttemptSummaryInput[]): {
  weakTopics: { topic: string; count: number }[];
  strongTopics: { topic: string; count: number }[];
} {
  const weakMap = new Map<string, number>();
  const strongMap = new Map<string, number>();

  for (const attempt of attempts) {
    for (const t of attempt.weakTopics || []) {
      weakMap.set(t, (weakMap.get(t) || 0) + 1);
    }
    for (const t of attempt.strongTopics || []) {
      strongMap.set(t, (strongMap.get(t) || 0) + 1);
    }
  }

  // If a topic appears more recently/strongly as weak than strong, keep in weak
  const weakTopics = Array.from(weakMap.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count);

  const strongTopics = Array.from(strongMap.entries())
    .filter(([topic, count]) => (weakMap.get(topic) || 0) < count)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count);

  return { weakTopics, strongTopics };
}

export function computeOverallProgress(params: {
  pdfCount: number;
  questionsAsked: number;
  quizzesCompleted: number;
  averageQuizScore: number;
  flashcardsReviewed: number;
  planCompletionRate: number;
}): number {
  const {
    pdfCount,
    questionsAsked,
    quizzesCompleted,
    averageQuizScore,
    flashcardsReviewed,
    planCompletionRate,
  } = params;

  const docScore = Math.min(pdfCount / 3, 1) * 15;
  const engagementScore = Math.min(questionsAsked / 10, 1) * 15;
  const quizVolumeScore = Math.min(quizzesCompleted / 4, 1) * 20;
  const quizMasteryScore = (Math.max(0, Math.min(averageQuizScore, 100)) / 100) * 25;
  const flashcardScore = Math.min(flashcardsReviewed / 12, 1) * 10;
  const plannerScore = (Math.max(0, Math.min(planCompletionRate, 100)) / 100) * 15;

  return Math.round(
    docScore + engagementScore + quizVolumeScore + quizMasteryScore + flashcardScore + plannerScore
  );
}
