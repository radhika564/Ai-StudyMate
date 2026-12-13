import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { getEnvConfig } from '../config/env.ts';
import {
  UserModel,
  ChatSessionModel,
  ChatMessageModel,
  DocumentModel,
  QuizModel,
  QuizAttemptModel,
  FlashcardDeckModel,
  StudyPlanModel,
  LearningActivityModel,
} from '../models/schemas.ts';

export interface UserPreferences {
  theme: 'light' | 'dark';
  defaultExplanationLevel: 'beginner' | 'intermediate' | 'advanced';
  defaultQuizDifficulty: 'easy' | 'medium' | 'hard';
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  major: string;
  university: string;
  studyGoal: string;
  targetHoursPerWeek: number;
  avatarUrl: string;
  resetTokenHash: string | null;
  resetTokenExpiresAt: string | null;
  preferences: UserPreferences;
  createdAt: string;
}

export interface ChatSessionRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  explanationLevel: 'beginner' | 'intermediate' | 'advanced';
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageRecord {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface DocumentChunk {
  chunkId: string;
  pageNumber: number;
  text: string;
  embedding: number[];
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

export interface DocumentRecord {
  id: string;
  userId: string;
  originalName: string;
  subject: string;
  fileSize: number;
  pageCount: number;
  status: 'processing' | 'ready' | 'failed';
  vectorBackend: string;
  pages: DocumentPage[];
  chunks: DocumentChunk[];
  summary: DocumentSummaryData | null;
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

export interface QuizRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  topic: string;
  sourceDocumentId: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimitSeconds: number;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttemptAnswer {
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  topic: string;
}

export interface QuizAttemptRecord {
  id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  difficulty: string;
  answers: QuizAttemptAnswer[];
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

export interface FlashcardDeckRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  topic: string;
  sourceDocumentId: string | null;
  cards: FlashcardItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StudyTaskItem {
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

export interface StudyPlanRecord {
  id: string;
  userId: string;
  title: string;
  planType: 'daily' | 'weekly';
  subjects: string[];
  goals: string;
  weakTopicsUsed: string[];
  aiSuggestions: string[];
  tasks: StudyTaskItem[];
  createdAt: string;
}

export type ActivityType =
  | 'chat'
  | 'pdf_upload'
  | 'rag_query'
  | 'quiz'
  | 'summary'
  | 'flashcards'
  | 'study_plan'
  | 'report';

export interface LearningActivityRecord {
  id: string;
  userId: string;
  type: ActivityType;
  title: string;
  subject: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

let mongoConnected = false;
let mongoError: string | null = null;

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'memory'; error: string | null }> {
  const { mongodbUri } = getEnvConfig();
  if (!mongodbUri) {
    mongoConnected = false;
    mongoError = null;
    return { mode: 'memory', error: null };
  }
  try {
    await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 5000 });
    mongoConnected = true;
    mongoError = null;
    console.log('Connected to MongoDB Atlas');
    return { mode: 'mongodb', error: null };
  } catch (err) {
    mongoConnected = false;
    mongoError = err instanceof Error ? err.message : 'MongoDB connection failed';
    console.warn('MongoDB Atlas unavailable, using in-memory store:', mongoError);
    return { mode: 'memory', error: mongoError };
  }
}

export function getStorageStatus() {
  const env = getEnvConfig();
  return {
    databaseMode: mongoConnected ? 'mongodb-atlas' : 'in-memory-preview',
    mongodbConfigured: Boolean(env.mongodbUri),
    mongodbConnected: mongoConnected,
    mongodbError: mongoError,
    pineconeConfigured: Boolean(env.pineconeApiKey && env.pineconeIndex),
    pineconeIndex: env.pineconeIndex,
    geminiConfigured: Boolean(env.geminiApiKey),
  };
}

// In-memory store when MONGODB_URI is not configured
const memoryStore = {
  users: [] as UserRecord[],
  chatSessions: [] as ChatSessionRecord[],
  chatMessages: [] as ChatMessageRecord[],
  documents: [] as DocumentRecord[],
  quizzes: [] as QuizRecord[],
  quizAttempts: [] as QuizAttemptRecord[],
  flashcardDecks: [] as FlashcardDeckRecord[],
  studyPlans: [] as StudyPlanRecord[],
  activities: [] as LearningActivityRecord[],
};

function newId(): string {
  return crypto.randomUUID();
}

function toPlain<T>(doc: any): T {
  const obj = doc.toObject ? doc.toObject({ virtuals: false }) : { ...doc };
  if (obj._id) {
    obj.id = String(obj._id);
    delete obj._id;
  }
  delete obj.__v;
  if (obj.createdAt instanceof Date) obj.createdAt = obj.createdAt.toISOString();
  if (obj.updatedAt instanceof Date) obj.updatedAt = obj.updatedAt.toISOString();
  if (obj.resetTokenExpiresAt instanceof Date) obj.resetTokenExpiresAt = obj.resetTokenExpiresAt.toISOString();
  return obj as T;
}

export const dbStore = {
  // USERS
  async countUsers(): Promise<number> {
    if (mongoConnected) return UserModel.countDocuments();
    return memoryStore.users.length;
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (mongoConnected) {
      const doc = await UserModel.findOne({ email: normalized });
      return doc ? toPlain<UserRecord>(doc) : null;
    }
    return memoryStore.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id);
      return doc ? toPlain<UserRecord>(doc) : null;
    }
    return memoryStore.users.find((u) => u.id === id) || null;
  },

  async findUserByResetTokenHash(tokenHash: string): Promise<UserRecord | null> {
    if (mongoConnected) {
      const doc = await UserModel.findOne({ resetTokenHash: tokenHash });
      return doc ? toPlain<UserRecord>(doc) : null;
    }
    return memoryStore.users.find((u) => u.resetTokenHash === tokenHash) || null;
  },

  async createUser(data: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    if (mongoConnected) {
      const doc = await UserModel.create(data);
      return toPlain<UserRecord>(doc);
    }
    const record: UserRecord = { ...data, id: newId(), createdAt: new Date().toISOString() };
    memoryStore.users.push(record);
    return record;
  },

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return doc ? toPlain<UserRecord>(doc) : null;
    }
    const idx = memoryStore.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    memoryStore.users[idx] = { ...memoryStore.users[idx], ...patch };
    return memoryStore.users[idx];
  },

  // CHAT SESSIONS & MESSAGES
  async listChatSessions(userId: string): Promise<ChatSessionRecord[]> {
    if (mongoConnected) {
      const docs = await ChatSessionModel.find({ userId }).sort({ updatedAt: -1 });
      return docs.map((d) => toPlain<ChatSessionRecord>(d));
    }
    return memoryStore.chatSessions
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getChatSession(id: string, userId: string): Promise<ChatSessionRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ChatSessionModel.findOne({ _id: id, userId });
      return doc ? toPlain<ChatSessionRecord>(doc) : null;
    }
    return memoryStore.chatSessions.find((s) => s.id === id && s.userId === userId) || null;
  },

  async createChatSession(
    data: Omit<ChatSessionRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ChatSessionRecord> {
    if (mongoConnected) {
      const doc = await ChatSessionModel.create(data);
      return toPlain<ChatSessionRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: ChatSessionRecord = { ...data, id: newId(), createdAt: now, updatedAt: now };
    memoryStore.chatSessions.push(record);
    return record;
  },

  async updateChatSession(
    id: string,
    userId: string,
    patch: Partial<ChatSessionRecord>
  ): Promise<ChatSessionRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ChatSessionModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true }
      );
      return doc ? toPlain<ChatSessionRecord>(doc) : null;
    }
    const idx = memoryStore.chatSessions.findIndex((s) => s.id === id && s.userId === userId);
    if (idx === -1) return null;
    memoryStore.chatSessions[idx] = {
      ...memoryStore.chatSessions[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return memoryStore.chatSessions[idx];
  },

  async deleteChatSession(id: string, userId: string): Promise<boolean> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await ChatSessionModel.deleteOne({ _id: id, userId });
      await ChatMessageModel.deleteMany({ sessionId: id, userId });
      return res.deletedCount > 0;
    }
    const before = memoryStore.chatSessions.length;
    memoryStore.chatSessions = memoryStore.chatSessions.filter((s) => !(s.id === id && s.userId === userId));
    memoryStore.chatMessages = memoryStore.chatMessages.filter((m) => !(m.sessionId === id && m.userId === userId));
    return memoryStore.chatSessions.length < before;
  },

  async listChatMessages(sessionId: string, userId: string): Promise<ChatMessageRecord[]> {
    if (mongoConnected) {
      const docs = await ChatMessageModel.find({ sessionId, userId }).sort({ createdAt: 1 });
      return docs.map((d) => toPlain<ChatMessageRecord>(d));
    }
    return memoryStore.chatMessages
      .filter((m) => m.sessionId === sessionId && m.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async countUserQuestions(userId: string): Promise<number> {
    if (mongoConnected) {
      return ChatMessageModel.countDocuments({ userId, role: 'user' });
    }
    return memoryStore.chatMessages.filter((m) => m.userId === userId && m.role === 'user').length;
  },

  async createChatMessage(data: Omit<ChatMessageRecord, 'id' | 'createdAt'>): Promise<ChatMessageRecord> {
    if (mongoConnected) {
      const doc = await ChatMessageModel.create(data);
      return toPlain<ChatMessageRecord>(doc);
    }
    const record: ChatMessageRecord = { ...data, id: newId(), createdAt: new Date().toISOString() };
    memoryStore.chatMessages.push(record);
    return record;
  },

  // DOCUMENTS
  async listDocuments(userId: string): Promise<DocumentRecord[]> {
    if (mongoConnected) {
      const docs = await DocumentModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => toPlain<DocumentRecord>(d));
    }
    return memoryStore.documents
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getDocument(id: string, userId: string): Promise<DocumentRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await DocumentModel.findOne({ _id: id, userId });
      return doc ? toPlain<DocumentRecord>(doc) : null;
    }
    return memoryStore.documents.find((d) => d.id === id && d.userId === userId) || null;
  },

  async createDocument(data: Omit<DocumentRecord, 'id' | 'createdAt'>): Promise<DocumentRecord> {
    if (mongoConnected) {
      const doc = await DocumentModel.create(data);
      return toPlain<DocumentRecord>(doc);
    }
    const record: DocumentRecord = { ...data, id: newId(), createdAt: new Date().toISOString() };
    memoryStore.documents.push(record);
    return record;
  },

  async updateDocument(
    id: string,
    userId: string,
    patch: Partial<DocumentRecord>
  ): Promise<DocumentRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await DocumentModel.findOneAndUpdate({ _id: id, userId }, { $set: patch }, { new: true });
      return doc ? toPlain<DocumentRecord>(doc) : null;
    }
    const idx = memoryStore.documents.findIndex((d) => d.id === id && d.userId === userId);
    if (idx === -1) return null;
    memoryStore.documents[idx] = { ...memoryStore.documents[idx], ...patch };
    return memoryStore.documents[idx];
  },

  async deleteDocument(id: string, userId: string): Promise<boolean> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await DocumentModel.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const before = memoryStore.documents.length;
    memoryStore.documents = memoryStore.documents.filter((d) => !(d.id === id && d.userId === userId));
    return memoryStore.documents.length < before;
  },

  // QUIZZES & ATTEMPTS
  async listQuizzes(userId: string): Promise<QuizRecord[]> {
    if (mongoConnected) {
      const docs = await QuizModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => toPlain<QuizRecord>(d));
    }
    return memoryStore.quizzes
      .filter((q) => q.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getQuiz(id: string, userId: string): Promise<QuizRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await QuizModel.findOne({ _id: id, userId });
      return doc ? toPlain<QuizRecord>(doc) : null;
    }
    return memoryStore.quizzes.find((q) => q.id === id && q.userId === userId) || null;
  },

  async createQuiz(data: Omit<QuizRecord, 'id' | 'createdAt'>): Promise<QuizRecord> {
    if (mongoConnected) {
      const doc = await QuizModel.create(data);
      return toPlain<QuizRecord>(doc);
    }
    const record: QuizRecord = { ...data, id: newId(), createdAt: new Date().toISOString() };
    memoryStore.quizzes.push(record);
    return record;
  },

  async listQuizAttempts(userId: string): Promise<QuizAttemptRecord[]> {
    if (mongoConnected) {
      const docs = await QuizAttemptModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => toPlain<QuizAttemptRecord>(d));
    }
    return memoryStore.quizAttempts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getQuizAttempt(id: string, userId: string): Promise<QuizAttemptRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await QuizAttemptModel.findOne({ _id: id, userId });
      return doc ? toPlain<QuizAttemptRecord>(doc) : null;
    }
    return memoryStore.quizAttempts.find((a) => a.id === id && a.userId === userId) || null;
  },

  async createQuizAttempt(
    data: Omit<QuizAttemptRecord, 'id' | 'createdAt'>,
    customCreatedAt?: string
  ): Promise<QuizAttemptRecord> {
    if (mongoConnected) {
      const doc = await QuizAttemptModel.create({
        ...data,
        ...(customCreatedAt ? { createdAt: new Date(customCreatedAt) } : {}),
      });
      return toPlain<QuizAttemptRecord>(doc);
    }
    const record: QuizAttemptRecord = {
      ...data,
      id: newId(),
      createdAt: customCreatedAt || new Date().toISOString(),
    };
    memoryStore.quizAttempts.push(record);
    return record;
  },

  // FLASHCARDS
  async listFlashcardDecks(userId: string): Promise<FlashcardDeckRecord[]> {
    if (mongoConnected) {
      const docs = await FlashcardDeckModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => toPlain<FlashcardDeckRecord>(d));
    }
    return memoryStore.flashcardDecks
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getFlashcardDeck(id: string, userId: string): Promise<FlashcardDeckRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await FlashcardDeckModel.findOne({ _id: id, userId });
      return doc ? toPlain<FlashcardDeckRecord>(doc) : null;
    }
    return memoryStore.flashcardDecks.find((d) => d.id === id && d.userId === userId) || null;
  },

  async createFlashcardDeck(
    data: Omit<FlashcardDeckRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<FlashcardDeckRecord> {
    if (mongoConnected) {
      const doc = await FlashcardDeckModel.create(data);
      return toPlain<FlashcardDeckRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: FlashcardDeckRecord = { ...data, id: newId(), createdAt: now, updatedAt: now };
    memoryStore.flashcardDecks.push(record);
    return record;
  },

  async updateFlashcardDeck(
    id: string,
    userId: string,
    patch: Partial<FlashcardDeckRecord>
  ): Promise<FlashcardDeckRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await FlashcardDeckModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true }
      );
      return doc ? toPlain<FlashcardDeckRecord>(doc) : null;
    }
    const idx = memoryStore.flashcardDecks.findIndex((d) => d.id === id && d.userId === userId);
    if (idx === -1) return null;
    memoryStore.flashcardDecks[idx] = {
      ...memoryStore.flashcardDecks[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return memoryStore.flashcardDecks[idx];
  },

  async deleteFlashcardDeck(id: string, userId: string): Promise<boolean> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await FlashcardDeckModel.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const before = memoryStore.flashcardDecks.length;
    memoryStore.flashcardDecks = memoryStore.flashcardDecks.filter(
      (d) => !(d.id === id && d.userId === userId)
    );
    return memoryStore.flashcardDecks.length < before;
  },

  // STUDY PLANS
  async listStudyPlans(userId: string): Promise<StudyPlanRecord[]> {
    if (mongoConnected) {
      const docs = await StudyPlanModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => toPlain<StudyPlanRecord>(d));
    }
    return memoryStore.studyPlans
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getStudyPlan(id: string, userId: string): Promise<StudyPlanRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await StudyPlanModel.findOne({ _id: id, userId });
      return doc ? toPlain<StudyPlanRecord>(doc) : null;
    }
    return memoryStore.studyPlans.find((p) => p.id === id && p.userId === userId) || null;
  },

  async createStudyPlan(data: Omit<StudyPlanRecord, 'id' | 'createdAt'>): Promise<StudyPlanRecord> {
    if (mongoConnected) {
      const doc = await StudyPlanModel.create(data);
      return toPlain<StudyPlanRecord>(doc);
    }
    const record: StudyPlanRecord = { ...data, id: newId(), createdAt: new Date().toISOString() };
    memoryStore.studyPlans.push(record);
    return record;
  },

  async updateStudyPlan(
    id: string,
    userId: string,
    patch: Partial<StudyPlanRecord>
  ): Promise<StudyPlanRecord | null> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await StudyPlanModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true }
      );
      return doc ? toPlain<StudyPlanRecord>(doc) : null;
    }
    const idx = memoryStore.studyPlans.findIndex((p) => p.id === id && p.userId === userId);
    if (idx === -1) return null;
    memoryStore.studyPlans[idx] = { ...memoryStore.studyPlans[idx], ...patch };
    return memoryStore.studyPlans[idx];
  },

  async deleteStudyPlan(id: string, userId: string): Promise<boolean> {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await StudyPlanModel.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const before = memoryStore.studyPlans.length;
    memoryStore.studyPlans = memoryStore.studyPlans.filter((p) => !(p.id === id && p.userId === userId));
    return memoryStore.studyPlans.length < before;
  },

  // LEARNING ACTIVITIES
  async listActivities(userId: string, limit = 100): Promise<LearningActivityRecord[]> {
    if (mongoConnected) {
      const docs = await LearningActivityModel.find({ userId }).sort({ createdAt: -1 }).limit(limit);
      return docs.map((d) => toPlain<LearningActivityRecord>(d));
    }
    return memoryStore.activities
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },

  async logActivity(
    data: Omit<LearningActivityRecord, 'id' | 'createdAt'>,
    customCreatedAt?: string
  ): Promise<LearningActivityRecord> {
    if (mongoConnected) {
      const doc = await LearningActivityModel.create({
        ...data,
        ...(customCreatedAt ? { createdAt: new Date(customCreatedAt) } : {}),
      });
      return toPlain<LearningActivityRecord>(doc);
    }
    const record: LearningActivityRecord = {
      ...data,
      id: newId(),
      createdAt: customCreatedAt || new Date().toISOString(),
    };
    memoryStore.activities.push(record);
    return record;
  },
};
