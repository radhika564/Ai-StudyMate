import PDFDocument from 'pdfkit';
import type { UserRecord } from '../services/store.ts';
import type { SubjectPerformanceItem } from '../utils/analyticsLogic.ts';

export async function generateStudentPerformanceReportPdf(params: {
  user: UserRecord;
  stats: {
    totalPdfs: number;
    totalQuestionsAsked: number;
    totalQuizzesCompleted: number;
    averageQuizScore: number;
    overallProgress: number;
    flashcardsReviewed: number;
    planCompletionRate: number;
  };
  subjectPerformance: SubjectPerformanceItem[];
  weakTopics: string[];
  strongTopics: string[];
  recentQuizzes: { title: string; subject: string; percentage: number; date: string }[];
  suggestions: string[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const buffers: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', (err) => reject(err));

    // Header
    doc.fontSize(20).fillColor('#0F172A').text('AI StudyMate — Student Performance Report');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#64748B')
      .text(`Generated on ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}`);
    doc.moveDown(0.8);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.8);

    // Student Profile
    doc.fontSize(13).fillColor('#0F172A').text('Student Information');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#334155');
    doc.text(`Name: ${params.user.name}`);
    doc.text(`Email: ${params.user.email}`);
    doc.text(`Major: ${params.user.major}  |  University: ${params.user.university}`);
    doc.text(`Study Goal: ${params.user.studyGoal}`);
    doc.moveDown(1);

    // Overall Progress Metrics
    doc.fontSize(13).fillColor('#0F172A').text('Learning Progress Summary');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#334155');
    doc.text(`Overall Learning Progress: ${params.stats.overallProgress}%`);
    doc.text(`Average Quiz Score: ${params.stats.averageQuizScore}%`);
    doc.text(`Total Quizzes Completed: ${params.stats.totalQuizzesCompleted}`);
    doc.text(`Total PDFs Uploaded: ${params.stats.totalPdfs}`);
    doc.text(`Total AI Tutor Questions Asked: ${params.stats.totalQuestionsAsked}`);
    doc.text(`Flashcards Reviewed: ${params.stats.flashcardsReviewed}`);
    doc.text(`Study Plan Task Completion: ${params.stats.planCompletionRate}%`);
    doc.moveDown(1);

    // Subject-wise performance
    doc.fontSize(13).fillColor('#0F172A').text('Subject-wise Performance');
    doc.moveDown(0.3);
    if (params.subjectPerformance.length === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No quiz attempts recorded yet.');
    } else {
      for (const s of params.subjectPerformance) {
        doc
          .fontSize(10)
          .fillColor('#334155')
          .text(`• ${s.subject}: ${s.averageScore}% average (${s.attempts} quiz attempts)`);
      }
    }
    doc.moveDown(1);

    // Strong & Weak Topics
    doc.fontSize(13).fillColor('#0F172A').text('Topic Mastery Analysis');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#16A34A').text('Strong Topics:');
    doc
      .fillColor('#334155')
      .text(params.strongTopics.length > 0 ? params.strongTopics.join(', ') : 'None identified yet.');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#DC2626').text('Weak Topics (Needs Practice):');
    doc
      .fillColor('#334155')
      .text(params.weakTopics.length > 0 ? params.weakTopics.join(', ') : 'No weak topics flagged.');
    doc.moveDown(1);

    // Recent Quiz History
    doc.fontSize(13).fillColor('#0F172A').text('Recent Quiz Attempts');
    doc.moveDown(0.3);
    if (params.recentQuizzes.length === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No completed quizzes yet.');
    } else {
      for (const q of params.recentQuizzes.slice(0, 8)) {
        doc.fontSize(10).fillColor('#334155').text(`• ${q.title} (${q.subject}) — ${q.percentage}% on ${q.date}`);
      }
    }
    doc.moveDown(1);

    // AI Improvement Suggestions
    doc.fontSize(13).fillColor('#0F172A').text('Personalized Improvement Recommendations');
    doc.moveDown(0.3);
    if (params.suggestions.length === 0) {
      doc
        .fontSize(10)
        .fillColor('#334155')
        .text('Complete additional topic quizzes and flashcards to unlock targeted recommendations.');
    } else {
      for (const tip of params.suggestions) {
        doc.fontSize(10).fillColor('#334155').text(`• ${tip}`);
        doc.moveDown(0.2);
      }
    }

    doc.end();
  });
}
