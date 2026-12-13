import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { ChatbotPage } from './pages/ChatbotPage';
import { DashboardPage } from './pages/DashboardPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { HistoryReportsPage } from './pages/HistoryReportsPage';
import { PlannerPage } from './pages/PlannerPage';
import { ProfilePage, SettingsPage } from './pages/ProfileSettingsPages';
import { QuizAttemptPage, QuizGeneratorPage, QuizResultPage } from './pages/QuizPages';
import { RagAssistantPage } from './pages/RagAssistantPage';
import { SummarizerPage } from './pages/SummarizerPage';
import type { AppRoute, Quiz } from './types';

function StudyMateShell() {
  const { user, loading } = useAuth();
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Loading AI StudyMate workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const handleStartQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setRoute('quiz-attempt');
  };

  const handleViewAttempt = (attemptId: string) => {
    setActiveAttemptId(attemptId);
    setRoute('quiz-result');
  };

  return (
    <DashboardLayout activeRoute={route} onNavigate={setRoute}>
      {route === 'dashboard' && <DashboardPage onNavigate={setRoute} />}
      {route === 'chatbot' && <ChatbotPage />}
      {route === 'rag' && <RagAssistantPage />}
      {route === 'quiz-generator' && (
        <QuizGeneratorPage onStartQuiz={handleStartQuiz} onViewAttempt={handleViewAttempt} />
      )}
      {route === 'quiz-attempt' && activeQuiz && (
        <QuizAttemptPage
          quiz={activeQuiz}
          onSubmitted={handleViewAttempt}
          onCancel={() => setRoute('quiz-generator')}
        />
      )}
      {route === 'quiz-attempt' && !activeQuiz && (
        <QuizGeneratorPage onStartQuiz={handleStartQuiz} onViewAttempt={handleViewAttempt} />
      )}
      {route === 'quiz-result' && activeAttemptId && (
        <QuizResultPage
          attemptId={activeAttemptId}
          onBackToGenerator={() => setRoute('quiz-generator')}
        />
      )}
      {route === 'summarizer' && <SummarizerPage />}
      {route === 'flashcards' && <FlashcardsPage />}
      {route === 'planner' && <PlannerPage />}
      {route === 'analytics' && <AnalyticsPage />}
      {route === 'history' && <HistoryReportsPage onViewAttempt={handleViewAttempt} />}
      {route === 'profile' && <ProfilePage />}
      {route === 'settings' && <SettingsPage />}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StudyMateShell />
    </AuthProvider>
  );
}
