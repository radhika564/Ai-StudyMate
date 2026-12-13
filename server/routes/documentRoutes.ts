import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { generateRagAnswer, summarizePdfWithGemini } from '../ai/gemini.ts';
import { type AuthenticatedRequest, aiRateLimiter, requireAuth } from '../middleware/auth.ts';
import {
  deletePineconeDocumentVectors,
  extractPdfPages,
  processAndIndexPdf,
  retrieveRelevantChunks,
} from '../rag/pdfProcessor.ts';
import { dbStore } from '../services/store.ts';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB per PDF
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files (.pdf) are supported.'));
    }
  },
});

function handleMulterUpload(req: any, res: any): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.array('files', 5)(req, res, (err: any) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const docs = await dbStore.listDocuments(req.user!.id);
    const list = docs.map((d) => ({
      id: d.id,
      originalName: d.originalName,
      subject: d.subject,
      fileSize: d.fileSize,
      pageCount: d.pageCount,
      chunkCount: d.chunks.length,
      status: d.status,
      vectorBackend: d.vectorBackend,
      hasSummary: Boolean(d.summary),
      createdAt: d.createdAt,
    }));
    res.json({ documents: list });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const doc = await dbStore.getDocument(String(req.params.id), req.user!.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    res.json({
      document: {
        id: doc.id,
        originalName: doc.originalName,
        subject: doc.subject,
        fileSize: doc.fileSize,
        pageCount: doc.pageCount,
        chunkCount: doc.chunks.length,
        status: doc.status,
        vectorBackend: doc.vectorBackend,
        pages: doc.pages,
        summary: doc.summary,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/upload', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    await handleMulterUpload(req, res);
    const files = (req as any).files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'Please select at least one PDF file to upload.' });
    }

    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim()
        : 'General';

    const uploaded = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const pages = await extractPdfPages(file.buffer);
        const tempDocId = crypto.randomUUID();
        const { chunks, vectorBackend } = await processAndIndexPdf({
          userId: req.user!.id,
          documentId: tempDocId,
          originalName: file.originalname,
          pages,
        });

        const saved = await dbStore.createDocument({
          userId: req.user!.id,
          originalName: file.originalname,
          subject,
          fileSize: file.size,
          pageCount: pages.length,
          status: 'ready',
          vectorBackend,
          pages,
          chunks,
          summary: null,
        });

        await dbStore.logActivity({
          userId: req.user!.id,
          type: 'pdf_upload',
          title: `Uploaded & indexed ${file.originalname} (${pages.length} pages)`,
          subject,
          metadata: { documentId: saved.id, chunkCount: chunks.length, vectorBackend },
        });

        uploaded.push({
          id: saved.id,
          originalName: saved.originalName,
          subject: saved.subject,
          fileSize: saved.fileSize,
          pageCount: saved.pageCount,
          chunkCount: saved.chunks.length,
          status: saved.status,
          vectorBackend: saved.vectorBackend,
          hasSummary: false,
          createdAt: saved.createdAt,
        });
      } catch (fileErr) {
        const msg = fileErr instanceof Error ? fileErr.message : 'PDF processing failed';
        errors.push(`${file.originalname}: ${msg}`);
      }
    }

    if (uploaded.length === 0) {
      return res.status(400).json({ error: errors.join(' | ') || 'PDF upload failed.' });
    }

    res.status(201).json({ documents: uploaded, warnings: errors });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload failed';
    res.status(400).json({ error: msg });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const doc = await dbStore.getDocument(String(req.params.id), req.user!.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    await deletePineconeDocumentVectors(
      req.user!.id,
      doc.id,
      doc.chunks.map((c) => c.chunkId)
    );
    await dbStore.deleteDocument(doc.id, req.user!.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/rag/ask', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { question, documentIds, history } = req.body || {};
    if (typeof question !== 'string' || question.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a question about your PDFs.' });
    }

    const allDocs = await dbStore.listDocuments(req.user!.id);
    const selectedDocs =
      Array.isArray(documentIds) && documentIds.length > 0
        ? allDocs.filter((d) => documentIds.includes(d.id))
        : allDocs;

    if (selectedDocs.length === 0) {
      return res.status(400).json({ error: 'Please upload or select at least one PDF document first.' });
    }

    const contexts = await retrieveRelevantChunks({
      userId: req.user!.id,
      question: question.trim(),
      documents: selectedDocs,
      topK: 5,
    });

    if (contexts.length === 0) {
      return res.json({
        answer: 'No indexed text chunks were found in the selected documents.',
        citations: [],
        followUpQuestions: [],
      });
    }

    const result = await generateRagAnswer({
      question: question.trim(),
      contexts,
      history: Array.isArray(history) ? history : [],
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'rag_query',
      title: `RAG Query: ${question.trim().slice(0, 60)}`,
      subject: selectedDocs[0]?.subject || 'General',
      metadata: { documentNames: selectedDocs.map((d) => d.originalName) },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/summarize', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const doc = await dbStore.getDocument(String(req.params.id), req.user!.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    const fullText = doc.pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
    const summaryRaw = await summarizePdfWithGemini({
      documentName: doc.originalName,
      subject: doc.subject,
      text: fullText,
    });

    const summary = {
      ...summaryRaw,
      generatedAt: new Date().toISOString(),
    };

    await dbStore.updateDocument(doc.id, req.user!.id, { summary });
    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'summary',
      title: `Summarized PDF: ${doc.originalName}`,
      subject: doc.subject,
      metadata: { documentId: doc.id },
    });

    res.json({ summary, documentName: doc.originalName, subject: doc.subject });
  } catch (err) {
    next(err);
  }
});

router.post('/summarize-upload', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    await handleMulterUpload(req, res);
    const files = (req as any).files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'Please select a PDF file to summarize.' });
    }
    const file = files[0];
    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim()
        : 'General';

    const pages = await extractPdfPages(file.buffer);
    const tempId = crypto.randomUUID();
    const { chunks, vectorBackend } = await processAndIndexPdf({
      userId: req.user!.id,
      documentId: tempId,
      originalName: file.originalname,
      pages,
    });

    const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
    const summaryRaw = await summarizePdfWithGemini({
      documentName: file.originalname,
      subject,
      text: fullText,
    });

    const summary = { ...summaryRaw, generatedAt: new Date().toISOString() };
    const saved = await dbStore.createDocument({
      userId: req.user!.id,
      originalName: file.originalname,
      subject,
      fileSize: file.size,
      pageCount: pages.length,
      status: 'ready',
      vectorBackend,
      pages,
      chunks,
      summary,
    });

    await dbStore.logActivity({
      userId: req.user!.id,
      type: 'summary',
      title: `Uploaded & summarized ${file.originalname}`,
      subject,
      metadata: { documentId: saved.id },
    });

    res.status(201).json({
      document: {
        id: saved.id,
        originalName: saved.originalName,
        subject: saved.subject,
        pageCount: saved.pageCount,
      },
      summary,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'PDF summarization failed';
    res.status(400).json({ error: msg });
  }
});

export default router;
