import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateQuizAttempt,
  cosineSimilarity,
  computeSubjectPerformance,
  aggregateTopicStrengths,
  computeOverallProgress,
} from './analyticsLogic.ts';

test('evaluateQuizAttempt scores answers and identifies weak and strong topics', () => {
  const questions = [
    {
      id: 'q1',
      question: 'What is gradient descent?',
      options: ['Optimizer', 'Loss', 'Layer', 'Activation'],
      correctIndex: 0,
      explanation: 'Gradient descent minimizes loss iteratively.',
      topic: 'Optimization',
    },
    {
      id: 'q2',
      question: 'What is ReLU?',
      options: ['Optimizer', 'Activation Function', 'Regularizer', 'Metric'],
      correctIndex: 1,
      explanation: 'ReLU outputs max(0, x).',
      topic: 'Neural Networks',
    },
    {
      id: 'q3',
      question: 'Which prevents overfitting?',
      options: ['Dropout', 'Increasing epochs blindly', 'Removing data', 'None'],
      correctIndex: 0,
      explanation: 'Dropout randomly zeroes activations during training.',
      topic: 'Neural Networks',
    },
  ];

  const result = evaluateQuizAttempt(questions, [
    { questionId: 'q1', selectedIndex: 1 }, // wrong -> Optimization weak
    { questionId: 'q2', selectedIndex: 1 }, // correct
    { questionId: 'q3', selectedIndex: 0 }, // correct -> Neural Networks strong
  ]);

  assert.equal(result.score, 2);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.percentage, 67);
  assert.deepEqual(result.weakTopics, ['Optimization']);
  assert.deepEqual(result.strongTopics, ['Neural Networks']);
});

test('cosineSimilarity computes exact similarity scores', () => {
  assert.equal(Math.round(cosineSimilarity([1, 0, 0], [1, 0, 0]) * 1000), 1000);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([], []), 0);
});

test('computeSubjectPerformance averages scores per subject', () => {
  const perf = computeSubjectPerformance([
    { subject: 'Biology', percentage: 80, weakTopics: [], strongTopics: ['Cells'], createdAt: '2026-12-01' },
    { subject: 'Biology', percentage: 90, weakTopics: [], strongTopics: ['ATP'], createdAt: '2026-12-02' },
    { subject: 'Calculus', percentage: 60, weakTopics: ['Integrals'], strongTopics: [], createdAt: '2026-12-03' },
  ]);

  assert.equal(perf.length, 2);
  assert.equal(perf[0].subject, 'Biology');
  assert.equal(perf[0].averageScore, 85);
  assert.equal(perf[0].attempts, 2);
  assert.equal(perf[1].subject, 'Calculus');
  assert.equal(perf[1].averageScore, 60);
});

test('aggregateTopicStrengths separates weak and strong topics cleanly', () => {
  const { weakTopics, strongTopics } = aggregateTopicStrengths([
    { subject: 'CS', percentage: 65, weakTopics: ['Recursion', 'Trees'], strongTopics: ['Arrays'], createdAt: '2026-12-01' },
    { subject: 'CS', percentage: 75, weakTopics: ['Recursion'], strongTopics: ['Arrays', 'Trees'], createdAt: '2026-12-02' },
  ]);

  assert.equal(weakTopics[0].topic, 'Recursion');
  assert.equal(weakTopics[0].count, 2);
  assert.equal(strongTopics[0].topic, 'Arrays');
});

test('computeOverallProgress stays bounded between 0 and 100', () => {
  assert.equal(
    computeOverallProgress({
      pdfCount: 0,
      questionsAsked: 0,
      quizzesCompleted: 0,
      averageQuizScore: 0,
      flashcardsReviewed: 0,
      planCompletionRate: 0,
    }),
    0
  );
  assert.equal(
    computeOverallProgress({
      pdfCount: 10,
      questionsAsked: 50,
      quizzesCompleted: 10,
      averageQuizScore: 100,
      flashcardsReviewed: 30,
      planCompletionRate: 100,
    }),
    100
  );
});
