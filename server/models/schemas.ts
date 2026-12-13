import mongoose from 'mongoose';

const { Schema, model, models } = mongoose;

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    major: { type: String, default: 'Computer Science' },
    university: { type: String, default: 'State University' },
    studyGoal: { type: String, default: 'Master core coursework and prepare for finals' },
    targetHoursPerWeek: { type: Number, default: 14 },
    avatarUrl: { type: String, default: '/src/assets/images/avatar_student_alex_1797175798285.jpg' },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
    preferences: {
      theme: { type: String, default: 'light' },
      defaultExplanationLevel: { type: String, default: 'intermediate' },
      defaultQuizDifficulty: { type: String, default: 'medium' },
    },
  },
  { timestamps: true }
);

const ChatSessionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, default: 'General' },
    explanationLevel: { type: String, default: 'intermediate' },
  },
  { timestamps: true }
);

const ChatMessageSchema = new Schema(
  {
    sessionId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

const DocumentSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    originalName: { type: String, required: true },
    subject: { type: String, default: 'General' },
    fileSize: { type: Number, required: true },
    pageCount: { type: Number, required: true },
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'ready' },
    vectorBackend: { type: String, default: 'gemini-embeddings' },
    pages: [
      {
        pageNumber: { type: Number, required: true },
        text: { type: String, required: true },
      },
    ],
    chunks: [
      {
        chunkId: { type: String, required: true },
        pageNumber: { type: Number, required: true },
        text: { type: String, required: true },
        embedding: { type: [Number], default: [] },
      },
    ],
    summary: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const QuizSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    topic: { type: String, required: true },
    sourceDocumentId: { type: String, default: null },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    timeLimitSeconds: { type: Number, default: 300 },
    questions: [
      {
        id: { type: String, required: true },
        question: { type: String, required: true },
        options: { type: [String], required: true },
        correctIndex: { type: Number, required: true },
        explanation: { type: String, required: true },
        topic: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

const QuizAttemptSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    quizId: { type: String, required: true },
    quizTitle: { type: String, required: true },
    subject: { type: String, required: true },
    difficulty: { type: String, required: true },
    answers: [
      {
        questionId: { type: String, required: true },
        selectedIndex: { type: Number, required: true },
        correctIndex: { type: Number, required: true },
        isCorrect: { type: Boolean, required: true },
        topic: { type: String, required: true },
      },
    ],
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    percentage: { type: Number, required: true },
    durationSeconds: { type: Number, default: 0 },
    weakTopics: { type: [String], default: [] },
    strongTopics: { type: [String], default: [] },
  },
  { timestamps: true }
);

const FlashcardDeckSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    topic: { type: String, required: true },
    sourceDocumentId: { type: String, default: null },
    cards: [
      {
        id: { type: String, required: true },
        front: { type: String, required: true },
        back: { type: String, required: true },
        difficultyRating: { type: String, enum: ['unrated', 'easy', 'difficult'], default: 'unrated' },
        reviewCount: { type: Number, default: 0 },
        lastReviewedAt: { type: String, default: null },
      },
    ],
  },
  { timestamps: true }
);

const StudyPlanSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    planType: { type: String, enum: ['daily', 'weekly'], default: 'weekly' },
    subjects: { type: [String], default: [] },
    goals: { type: String, required: true },
    weakTopicsUsed: { type: [String], default: [] },
    aiSuggestions: { type: [String], default: [] },
    tasks: [
      {
        id: { type: String, required: true },
        dayLabel: { type: String, required: true },
        subject: { type: String, required: true },
        topic: { type: String, required: true },
        title: { type: String, required: true },
        durationMinutes: { type: Number, required: true },
        scheduledTime: { type: String, required: true },
        completed: { type: Boolean, default: false },
        completedAt: { type: String, default: null },
      },
    ],
  },
  { timestamps: true }
);

const LearningActivitySchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ['chat', 'pdf_upload', 'rag_query', 'quiz', 'summary', 'flashcards', 'study_plan', 'report'],
      required: true,
    },
    title: { type: String, required: true },
    subject: { type: String, default: 'General' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const UserModel = models.User || model('User', UserSchema);
export const ChatSessionModel = models.ChatSession || model('ChatSession', ChatSessionSchema);
export const ChatMessageModel = models.ChatMessage || model('ChatMessage', ChatMessageSchema);
export const DocumentModel = models.Document || model('Document', DocumentSchema);
export const QuizModel = models.Quiz || model('Quiz', QuizSchema);
export const QuizAttemptModel = models.QuizAttempt || model('QuizAttempt', QuizAttemptSchema);
export const FlashcardDeckModel = models.FlashcardDeck || model('FlashcardDeck', FlashcardDeckSchema);
export const StudyPlanModel = models.StudyPlan || model('StudyPlan', StudyPlanSchema);
export const LearningActivityModel = models.LearningActivity || model('LearningActivity', LearningActivitySchema);
