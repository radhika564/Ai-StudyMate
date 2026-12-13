import { Router } from 'express';
import { formatGeminiError, streamAcademicChat } from '../ai/gemini.ts';
import { type AuthenticatedRequest, aiRateLimiter, requireAuth } from '../middleware/auth.ts';
import { dbStore } from '../services/store.ts';

const router = Router();
router.use(requireAuth);

router.get('/sessions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const sessions = await dbStore.listChatSessions(req.user!.id);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

router.post('/sessions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { title, subject, explanationLevel } = req.body || {};
    const session = await dbStore.createChatSession({
      userId: req.user!.id,
      title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : 'New Study Session',
      subject: typeof subject === 'string' && subject.trim() ? subject.trim() : 'General',
      explanationLevel: ['beginner', 'intermediate', 'advanced'].includes(explanationLevel)
        ? explanationLevel
        : 'intermediate',
    });
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await dbStore.deleteChatSession(String(req.params.id), req.user!.id);
    if (!deleted) return res.status(404).json({ error: 'Chat session not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/sessions/:id/messages', async (req: AuthenticatedRequest, res, next) => {
  try {
    const session = await dbStore.getChatSession(String(req.params.id), req.user!.id);
    if (!session) return res.status(404).json({ error: 'Chat session not found.' });
    const messages = await dbStore.listChatMessages(session.id, req.user!.id);
    res.json({ session, messages });
  } catch (err) {
    next(err);
  }
});

router.post('/sessions/:id/stream', aiRateLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const session = await dbStore.getChatSession(String(req.params.id), userId);
    if (!session) return res.status(404).json({ error: 'Chat session not found.' });

    const { message, subject, explanationLevel } = req.body || {};
    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Please enter a question to send.' });
    }

    const level = ['beginner', 'intermediate', 'advanced'].includes(explanationLevel)
      ? explanationLevel
      : session.explanationLevel;
    const activeSubject = typeof subject === 'string' && subject.trim() ? subject.trim() : session.subject;

    const priorMessages = await dbStore.listChatMessages(session.id, userId);

    // Save user message first
    await dbStore.createChatMessage({
      sessionId: session.id,
      userId,
      role: 'user',
      content: message.trim(),
    });

    // Update session title on first message
    if (priorMessages.length === 0) {
      const cleanTitle = message.trim().slice(0, 52) + (message.trim().length > 52 ? '...' : '');
      await dbStore.updateChatSession(session.id, userId, {
        title: cleanTitle,
        subject: activeSubject,
        explanationLevel: level,
      });
    } else {
      await dbStore.updateChatSession(session.id, userId, {
        subject: activeSubject,
        explanationLevel: level,
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const fullAnswer = await streamAcademicChat({
        history: priorMessages.map((m) => ({ role: m.role, content: m.content })),
        message: message.trim(),
        subject: activeSubject,
        explanationLevel: level,
        onChunk: (chunkText) => {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
        },
      });

      const assistantMsg = await dbStore.createChatMessage({
        sessionId: session.id,
        userId,
        role: 'assistant',
        content: fullAnswer,
      });

      await dbStore.logActivity({
        userId,
        type: 'chat',
        title: `Asked AI Tutor: ${message.trim().slice(0, 60)}`,
        subject: activeSubject,
        metadata: { sessionId: session.id, level },
      });

      res.write(`data: ${JSON.stringify({ type: 'done', message: assistantMsg })}\n\n`);
      res.end();
    } catch (aiErr) {
      const errMsg = formatGeminiError(aiErr);
      res.write(`data: ${JSON.stringify({ type: 'error', error: errMsg })}\n\n`);
      res.end();
    }
  } catch (err) {
    next(err);
  }
});

export default router;
