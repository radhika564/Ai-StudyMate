export type AppRoute =
  | 'dashboard'
  | 'chatbot'
  | 'rag'
  | 'quiz-generator'
  | 'quiz-attempt'
  | 'quiz-result'
  | 'summarizer'
  | 'flashcards'
  | 'planner'
  | 'analytics'
  | 'history'
  | 'profile'
  | 'settings';

export interface UserPreferences {
  theme: 'light' | 'dark';
  defaultExplanationLevel: 'beginner' | 'intermediate' | 'advanced';
  defaultQuizDifficulty: 'easy' | 'medium' | 'hard';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  major: string;
  university: string;
  studyGoal: string;
  targetHoursPerWeek: number;
  avatarUrl: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  subject: string;
  explanationLevel: 'beginner' | 'intermediate' | 'advanced';
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface DocumentSummaryData {
  completeSummary: string;
  chapterSummaries: { chapter: string; summary: string }[];
  importantPoints: string[];
  keyDefinitions: { term: string; definition: string }[];
  importantFormulas: { name: string; formula: string; note: string }[];
  quickRevisionNotes: string[];
  shortNotes: string;
  generatedAt: string;
}

export interface StudyDocument {
  id: string;
  originalName: string;
  subject: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
  status: 'processing' | 'ready' | 'failed';
  vectorBackend: string;
  hasSummary?: boolean;
  pages?: { pageNumber: number; text: string }[];
  summary?: DocumentSummaryData | null;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface Quiz {
  id: string;
  title: string;
  subject: string;
  topic: string;
  sourceDocumentId: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimitSeconds: number;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  difficulty: string;
  answers: {
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    topic: string;
  }[];
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  weakTopics: string[];
  strongTopics: string[];
  createdAt: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  difficultyRating: 'unrated' | 'easy' | 'difficult';
  reviewCount: number;
  lastReviewedAt: string | null;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  topic: string;
  sourceDocumentId: string | null;
  cards: FlashcardItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StudyTask {
  id: string;
  dayLabel: string;
  subject: string;
  topic: string;
  title: string;
  durationMinutes: number;
  scheduledTime: string;
  completed: boolean;
  completedAt: string | null;
}

export interface StudyPlan {
  id: string;
  title: string;
  planType: 'daily' | 'weekly';
  subjects: string[];
  goals: string;
  weakTopicsUsed: string[];
  aiSuggestions: string[];
  tasks: StudyTask[];
  createdAt: string;
}

export interface LearningActivity {
  id: string;
  type: 'chat' | 'pdf_upload' | 'rag_query' | 'quiz' | 'summary' | 'flashcards' | 'study_plan' | 'report';
  title: string;
  subject: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardResponse {
  stats: {
    totalPdfs: number;
    totalQuestionsAsked: number;
    totalQuizzesCompleted: number;
    averageQuizScore: number;
    overallProgress: number;
    flashcardsReviewed: number;
    totalFlashcards: number;
    planCompletionRate: number;
    completedTasks: number;
    totalTasks: number;
    totalActivities: number;
  };
  recentActivities: LearningActivity[];
  subjectPerformance: { subject: string; averageScore: number; attempts: number }[];
  weakTopics: { topic: string; count: number }[];
  strongTopics: { topic: string; count: number }[];
  recentAttempts: QuizAttempt[];
}
