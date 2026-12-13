import crypto from 'node:crypto';
import { dbStore } from '../services/store.ts';
import { hashPassword } from '../utils/crypto.ts';

export const DEMO_STUDENT_EMAIL = 'alex.rivera@studymate.edu';
export const DEMO_STUDENT_PASSWORD = 'StudyMateDemo2026!';

export async function seedInitialDemoStudent() {
  const existing = await dbStore.findUserByEmail(DEMO_STUDENT_EMAIL);
  if (existing) return;

  const user = await dbStore.createUser({
    name: 'Alex Rivera',
    email: DEMO_STUDENT_EMAIL,
    passwordHash: hashPassword(DEMO_STUDENT_PASSWORD),
    major: 'Computer Science & Cognitive Systems',
    university: 'Pacific Institute of Technology',
    studyGoal: 'Maintain a 90%+ mastery across Machine Learning, Algorithms, and Cell Biology finals',
    targetHoursPerWeek: 16,
    avatarUrl: '/src/assets/images/avatar_student_alex_1797175798285.jpg',
    resetTokenHash: null,
    resetTokenExpiresAt: null,
    preferences: {
      theme: 'light',
      defaultExplanationLevel: 'intermediate',
      defaultQuizDifficulty: 'medium',
    },
  });

  // Seed 2 realistic academic PDFs with page-by-page text & chunks
  const mlDoc = await dbStore.createDocument({
    userId: user.id,
    originalName: 'Machine_Learning_Fundamentals_Ch1-3.pdf',
    subject: 'Computer Science',
    fileSize: 428500,
    pageCount: 3,
    status: 'ready',
    vectorBackend: 'gemini-embeddings-local',
    pages: [
      {
        pageNumber: 1,
        text: 'Chapter 1: Supervised Learning & Linear Models. Supervised learning learns a mapping f(x) -> y from labeled training pairs {(x_i, y_i)}. Linear regression minimizes the Mean Squared Error (MSE) objective L(w) = (1/n) * sum((y_i - w^T x_i)^2). Gradient descent iteratively updates parameters via w := w - alpha * grad(L(w)), where alpha is the learning rate.',
      },
      {
        pageNumber: 2,
        text: 'Chapter 2: Regularization & Bias-Variance Tradeoff. Overfitting occurs when a model captures training noise and generalizes poorly to unseen data. Ridge (L2) regularization adds lambda * ||w||_2^2 to the loss, shrinking weights smoothly. Lasso (L1) regularization adds lambda * ||w||_1 and encourages sparse feature selection. Cross-validation partitions data into k folds to estimate generalization error.',
      },
      {
        pageNumber: 3,
        text: 'Chapter 3: Neural Networks & Backpropagation. Multi-layer perceptrons compose linear transformations with non-linear activation functions such as ReLU(z) = max(0, z) or Sigmoid(z) = 1 / (1 + exp(-z)). Backpropagation applies the chain rule of calculus from the output loss backwards to compute exact gradients with respect to each layer weight matrix. Dropout prevents co-adaptation of neurons during training.',
      },
    ],
    chunks: [
      {
        chunkId: crypto.randomUUID(),
        pageNumber: 1,
        text: 'Supervised learning learns a mapping f(x) -> y from labeled training pairs. Linear regression minimizes Mean Squared Error (MSE) L(w) = (1/n) * sum((y_i - w^T x_i)^2). Gradient descent updates parameters via w := w - alpha * grad(L(w)), where alpha is the learning rate.',
        embedding: [],
      },
      {
        chunkId: crypto.randomUUID(),
        pageNumber: 2,
        text: 'Overfitting occurs when a model captures training noise and generalizes poorly. Ridge (L2) regularization adds lambda * ||w||_2^2 to shrink weights smoothly. Lasso (L1) adds lambda * ||w||_1 for sparse feature selection. K-fold cross-validation estimates generalization error.',
        embedding: [],
      },
      {
        chunkId: crypto.randomUUID(),
        pageNumber: 3,
        text: 'Multi-layer perceptrons compose linear layers with non-linear activations like ReLU(z) = max(0, z) and Sigmoid(z) = 1 / (1 + exp(-z)). Backpropagation applies the chain rule backwards to compute exact parameter gradients. Dropout prevents co-adaptation.',
        embedding: [],
      },
    ],
    summary: {
      completeSummary:
        'These three chapters introduce core supervised learning foundations: optimizing linear models with MSE and gradient descent, controlling generalization through L1/L2 regularization and k-fold cross-validation, and training multi-layer neural networks via non-linear activations, backpropagation, and dropout.',
      chapterSummaries: [
        {
          chapter: 'Chapter 1: Supervised Learning & Linear Models',
          summary:
            'Defines labeled supervised mapping f(x) -> y, the MSE objective, and iterative parameter updates via gradient descent.',
        },
        {
          chapter: 'Chapter 2: Regularization & Bias-Variance Tradeoff',
          summary:
            'Explains overfitting vs. generalization and contrasts L2 Ridge weight shrinkage with L1 Lasso sparsity and k-fold cross-validation.',
        },
        {
          chapter: 'Chapter 3: Neural Networks & Backpropagation',
          summary:
            'Covers MLP composition, ReLU and Sigmoid activation functions, chain-rule backpropagation, and dropout regularization.',
        },
      ],
      importantPoints: [
        'Gradient descent steps opposite the gradient scaled by learning rate alpha.',
        'L1 (Lasso) yields sparse weights; L2 (Ridge) shrinks weights smoothly.',
        'Non-linear activations are mandatory so stacked layers do not collapse into a single linear transform.',
        'Backpropagation efficiently computes layer gradients via the chain rule.',
      ],
      keyDefinitions: [
        {
          term: 'Overfitting',
          definition: 'When a model memorizes noise in training data and loses accuracy on unseen test samples.',
        },
        {
          term: 'Backpropagation',
          definition: 'Reverse-mode application of the chain rule to compute loss gradients across network layers.',
        },
      ],
      importantFormulas: [
        {
          name: 'Mean Squared Error',
          formula: 'L(w) = (1/n) * sum((y_i - w^T x_i)^2)',
          note: 'Standard regression loss function',
        },
        {
          name: 'Gradient Descent Update',
          formula: 'w := w - alpha * grad(L(w))',
          note: 'alpha denotes the step size / learning rate',
        },
        {
          name: 'ReLU Activation',
          formula: 'ReLU(z) = max(0, z)',
          note: 'Prevents vanishing gradients for positive pre-activations',
        },
      ],
      quickRevisionNotes: [
        'MSE -> Regression; Gradient Descent -> Optimization',
        'L1 -> Sparsity; L2 -> Smooth shrinkage',
        'ReLU -> max(0, z); Dropout -> Regularizes hidden units',
      ],
      shortNotes:
        'Supervised learning pairs gradient-based optimization with regularization (L1/L2, dropout) to balance training fit and unseen generalization.',
      generatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  });

  const bioDoc = await dbStore.createDocument({
    userId: user.id,
    originalName: 'Cellular_Respiration_&_ATP_Synthesis.pdf',
    subject: 'Biology',
    fileSize: 312400,
    pageCount: 2,
    status: 'ready',
    vectorBackend: 'gemini-embeddings-local',
    pages: [
      {
        pageNumber: 1,
        text: 'Page 1: Glycolysis Overview. Glycolysis takes place in the cytosol and converts one 6-carbon glucose molecule into two 3-carbon pyruvate molecules. It produces a net gain of 2 ATP and 2 NADH per glucose. Phosphofructokinase (PFK) is the key allosteric regulatory enzyme.',
      },
      {
        pageNumber: 2,
        text: 'Page 2: Citric Acid Cycle & Oxidative Phosphorylation. Inside the mitochondrial matrix, pyruvate is oxidized to acetyl-CoA, feeding the Citric Acid (Krebs) Cycle to generate NADH and FADH2. In the inner mitochondrial membrane, the Electron Transport Chain pumps protons into the intermembrane space, driving ATP Synthase to yield approximately 28 to 32 ATP per glucose.',
      },
    ],
    chunks: [
      {
        chunkId: crypto.randomUUID(),
        pageNumber: 1,
        text: 'Glycolysis occurs in the cytosol, splitting one glucose into two pyruvate molecules with a net yield of 2 ATP and 2 NADH. Phosphofructokinase (PFK) serves as the primary allosteric pacemaker enzyme.',
        embedding: [],
      },
      {
        chunkId: crypto.randomUUID(),
        pageNumber: 2,
        text: 'Pyruvate converts to acetyl-CoA in the mitochondrial matrix to power the Citric Acid Cycle. The Electron Transport Chain along the inner mitochondrial membrane builds a proton gradient that powers ATP Synthase.',
        embedding: [],
      },
    ],
    summary: null,
  });

  // Seed Chat Session
  const chatSession = await dbStore.createChatSession({
    userId: user.id,
    title: 'Understanding Bias-Variance Tradeoff',
    subject: 'Computer Science',
    explanationLevel: 'intermediate',
  });
  await dbStore.createChatMessage({
    sessionId: chatSession.id,
    userId: user.id,
    role: 'user',
    content: 'Can you explain the difference between L1 Lasso and L2 Ridge regularization with an example?',
  });
  await dbStore.createChatMessage({
    sessionId: chatSession.id,
    userId: user.id,
    role: 'assistant',
    content:
      '### L1 (Lasso) vs. L2 (Ridge) Regularization\n\nBoth methods penalize large model weights to prevent overfitting, but they behave differently geometrically:\n\n1. **L2 (Ridge)** adds λ · Σ w_j². Because the penalty grows quadratically, it shrinks all weights smoothly toward zero without forcing them to exactly zero.\n2. **L1 (Lasso)** adds λ · Σ |w_j|. The sharp corners of the diamond constraint cause irrelevant feature weights to become **exactly 0**, performing automatic feature selection.\n\n**Practical Example:** If you predict house prices using 50 features where only 6 matter, Lasso zeros out the 44 noisy features while Ridge keeps small non-zero weights on all 50.',
  });

  // Seed Quizzes & Attempts across past days for rich Analytics charts
  const mlQuiz = await dbStore.createQuiz({
    userId: user.id,
    title: 'Machine Learning Regularization & Backprop',
    subject: 'Computer Science',
    topic: 'Neural Networks',
    sourceDocumentId: mlDoc.id,
    difficulty: 'medium',
    timeLimitSeconds: 300,
    questions: [
      {
        id: 'seed-q1',
        question: 'Which regularization method encourages sparse weights by setting irrelevant coefficients to zero?',
        options: ['L2 Ridge', 'L1 Lasso', 'Batch Normalization', 'Momentum'],
        correctIndex: 1,
        explanation: 'L1 Lasso adds an absolute-value penalty that drives non-informative feature weights to zero.',
        topic: 'Regularization',
      },
      {
        id: 'seed-q2',
        question: 'What calculus rule underlies backpropagation across neural network layers?',
        options: ['LHopital Rule', 'Chain Rule', 'Integration by Parts', 'Bayes Rule'],
        correctIndex: 1,
        explanation: 'Backpropagation propagates partial derivatives backwards via the chain rule.',
        topic: 'Backpropagation',
      },
      {
        id: 'seed-q3',
        question: 'What does ReLU(z) output for z = -3.5?',
        options: ['-3.5', '0', '3.5', '1'],
        correctIndex: 1,
        explanation: 'ReLU(z) = max(0, z), so negative inputs map to 0.',
        topic: 'Activation Functions',
      },
    ],
  });

  const dayMs = 24 * 60 * 60 * 1000;
  const attemptsSeed = [
    {
      daysAgo: 5,
      quizId: mlQuiz.id,
      quizTitle: 'Linear Models & Gradient Descent',
      subject: 'Computer Science',
      difficulty: 'easy',
      score: 4,
      totalQuestions: 5,
      percentage: 80,
      weakTopics: ['Learning Rate Schedules'],
      strongTopics: ['MSE Objective', 'Gradient Descent'],
    },
    {
      daysAgo: 3,
      quizId: mlQuiz.id,
      quizTitle: 'Cellular Respiration & ATP Pathways',
      subject: 'Biology',
      difficulty: 'medium',
      score: 4,
      totalQuestions: 5,
      percentage: 80,
      weakTopics: ['Oxidative Phosphorylation'],
      strongTopics: ['Glycolysis', 'Citric Acid Cycle'],
    },
    {
      daysAgo: 1,
      quizId: mlQuiz.id,
      quizTitle: 'Machine Learning Regularization & Backprop',
      subject: 'Computer Science',
      difficulty: 'medium',
      score: 2,
      totalQuestions: 3,
      percentage: 67,
      weakTopics: ['Backpropagation'],
      strongTopics: ['Regularization', 'Activation Functions'],
    },
  ];

  for (const a of attemptsSeed) {
    const createdAt = new Date(Date.now() - a.daysAgo * dayMs).toISOString();
    await dbStore.createQuizAttempt({
      userId: user.id,
      quizId: a.quizId,
      quizTitle: a.quizTitle,
      subject: a.subject,
      difficulty: a.difficulty,
      answers: [
        { questionId: 'seed-q1', selectedIndex: 1, correctIndex: 1, isCorrect: true, topic: 'Regularization' },
        { questionId: 'seed-q2', selectedIndex: 0, correctIndex: 1, isCorrect: false, topic: 'Backpropagation' },
        { questionId: 'seed-q3', selectedIndex: 1, correctIndex: 1, isCorrect: true, topic: 'Activation Functions' },
      ],
      score: a.score,
      totalQuestions: a.totalQuestions,
      percentage: a.percentage,
      durationSeconds: 185,
      weakTopics: a.weakTopics,
      strongTopics: a.strongTopics,
    }, createdAt);
    await dbStore.logActivity(
      {
        userId: user.id,
        type: 'quiz',
        title: `Completed quiz: ${a.quizTitle} (${a.percentage}%)`,
        subject: a.subject,
        metadata: { percentage: a.percentage, score: a.score, totalQuestions: a.totalQuestions },
      },
      createdAt
    );
  }

  // Seed Flashcard Deck
  await dbStore.createFlashcardDeck({
    userId: user.id,
    title: 'Machine Learning Core Concepts',
    subject: 'Computer Science',
    topic: 'Supervised Learning & Neural Nets',
    sourceDocumentId: mlDoc.id,
    cards: [
      {
        id: crypto.randomUUID(),
        front: 'What is the purpose of L2 (Ridge) regularization?',
        back: 'It adds lambda * ||w||_2^2 to the loss function, shrinking large weights smoothly to reduce overfitting.',
        difficultyRating: 'easy',
        reviewCount: 2,
        lastReviewedAt: new Date(Date.now() - dayMs).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        front: 'Why do neural networks require non-linear activation functions like ReLU?',
        back: 'Without non-linearity, multiple stacked linear layers collapse mathematically into a single linear transformation.',
        difficultyRating: 'easy',
        reviewCount: 2,
        lastReviewedAt: new Date(Date.now() - dayMs).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        front: 'How does Dropout prevent co-adaptation during training?',
        back: 'It randomly sets a fraction of hidden neuron activations to zero on each training step, forcing redundant representations.',
        difficultyRating: 'difficult',
        reviewCount: 1,
        lastReviewedAt: new Date(Date.now() - dayMs).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        front: 'What is the net ATP and NADH yield of Glycolysis per glucose?',
        back: '2 net ATP and 2 NADH, plus 2 pyruvate molecules in the cytosol.',
        difficultyRating: 'unrated',
        reviewCount: 0,
        lastReviewedAt: null,
      },
    ],
  });

  // Seed Weekly Study Plan
  await dbStore.createStudyPlan({
    userId: user.id,
    title: 'Finals Week Focused Revision Plan',
    planType: 'weekly',
    subjects: ['Computer Science', 'Biology'],
    goals: 'Strengthen Backpropagation & Oxidative Phosphorylation while reviewing core ML concepts.',
    weakTopicsUsed: ['Backpropagation', 'Oxidative Phosphorylation'],
    aiSuggestions: [
      'Schedule a 45-minute derivation drill for chain-rule backpropagation before attempting hard quizzes.',
      'Use active-recall flashcards for Electron Transport Chain complexes and proton gradients.',
      'Re-run a 5-question quiz on Backpropagation in 48 hours to confirm retention above 85%.',
    ],
    tasks: [
      {
        id: crypto.randomUUID(),
        dayLabel: 'Monday',
        subject: 'Computer Science',
        topic: 'Backpropagation',
        title: 'Trace chain-rule gradients on a 2-layer MLP',
        durationMinutes: 45,
        scheduledTime: '09:00 AM',
        completed: true,
        completedAt: new Date(Date.now() - 2 * dayMs).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        dayLabel: 'Tuesday',
        subject: 'Biology',
        topic: 'Oxidative Phosphorylation',
        title: 'Review Electron Transport Chain & ATP Synthase notes',
        durationMinutes: 40,
        scheduledTime: '02:00 PM',
        completed: true,
        completedAt: new Date(Date.now() - dayMs).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        dayLabel: 'Wednesday',
        subject: 'Computer Science',
        topic: 'Regularization',
        title: 'Compare L1 vs L2 loss contours and run practice quiz',
        durationMinutes: 35,
        scheduledTime: '10:30 AM',
        completed: false,
        completedAt: null,
      },
      {
        id: crypto.randomUUID(),
        dayLabel: 'Thursday',
        subject: 'Biology',
        topic: 'Glycolysis',
        title: 'Active-recall flashcard session on metabolic enzymes',
        durationMinutes: 30,
        scheduledTime: '04:00 PM',
        completed: false,
        completedAt: null,
      },
    ],
  });

  // Log supporting activities
  await dbStore.logActivity(
    {
      userId: user.id,
      type: 'pdf_upload',
      title: `Uploaded ${mlDoc.originalName}`,
      subject: 'Computer Science',
      metadata: { documentId: mlDoc.id, pages: 3 },
    },
    new Date(Date.now() - 4 * dayMs).toISOString()
  );
  await dbStore.logActivity(
    {
      userId: user.id,
      type: 'pdf_upload',
      title: `Uploaded ${bioDoc.originalName}`,
      subject: 'Biology',
      metadata: { documentId: bioDoc.id, pages: 2 },
    },
    new Date(Date.now() - 3 * dayMs).toISOString()
  );
  await dbStore.logActivity(
    {
      userId: user.id,
      type: 'chat',
      title: 'Asked AI Tutor: L1 Lasso vs. L2 Ridge regularization',
      subject: 'Computer Science',
      metadata: { sessionId: chatSession.id },
    },
    new Date(Date.now() - 2 * dayMs).toISOString()
  );
}
