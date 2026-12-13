import { Router } from 'express';
import { dbStore, type UserRecord } from '../services/store.ts';
import {
  generateOpaqueToken,
  hashPassword,
  hashResetToken,
  signSessionToken,
  verifyPassword,
} from '../utils/crypto.ts';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  optionalAuth,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth.ts';

const router = Router();

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    major: user.major,
    university: user.university,
    studyGoal: user.studyGoal,
    targetHoursPerWeek: user.targetHoursPerWeek,
    avatarUrl: user.avatarUrl,
    preferences: user.preferences,
    createdAt: user.createdAt,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, major, university } = req.body || {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = await dbStore.findUserByEmail(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = await dbStore.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password),
      major: typeof major === 'string' && major.trim() ? major.trim() : 'General Studies',
      university:
        typeof university === 'string' && university.trim() ? university.trim() : 'University Student',
      studyGoal: 'Build consistent study habits and master upcoming exams',
      targetHoursPerWeek: 12,
      avatarUrl: '/src/assets/images/avatar_student_alex_1797175798285.jpg',
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      preferences: {
        theme: 'light',
        defaultExplanationLevel: 'intermediate',
        defaultQuizDifficulty: 'medium',
      },
    });

    const token = signSessionToken(user.id, user.email);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({ error: 'Please enter your password.' });
    }

    const user = await dbStore.findUserByEmail(email.trim());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signSessionToken(user.id, user.email);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

router.get('/me', optionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: sanitizeUser(req.user) });
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = await dbStore.findUserByEmail(email.trim());
    if (user) {
      const token = generateOpaqueToken(16);
      await dbStore.updateUser(user.id, {
        resetTokenHash: hashResetToken(token),
        resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
    }

    res.json({
      message:
        'If an account exists for that email, password reset instructions have been issued. Configure an SMTP provider in production to deliver reset links via email.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, resetToken, newPassword } = req.body || {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (typeof resetToken !== 'string' || resetToken.trim().length < 8) {
      return res.status(400).json({ error: 'A valid reset token is required.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const tokenHash = hashResetToken(resetToken.trim());
    const user = await dbStore.findUserByResetTokenHash(tokenHash);
    if (
      !user ||
      user.email !== email.trim().toLowerCase() ||
      !user.resetTokenExpiresAt ||
      Date.now() > new Date(user.resetTokenExpiresAt).getTime()
    ) {
      return res.status(400).json({ error: 'Invalid or expired reset token.' });
    }

    await dbStore.updateUser(user.id, {
      passwordHash: hashPassword(newPassword),
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    });

    res.json({ message: 'Password has been reset successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const { name, major, university, studyGoal, targetHoursPerWeek, preferences } = req.body || {};
    const patch: Partial<UserRecord> = {};

    if (typeof name === 'string' && name.trim().length >= 2) patch.name = name.trim();
    if (typeof major === 'string' && major.trim()) patch.major = major.trim();
    if (typeof university === 'string' && university.trim()) patch.university = university.trim();
    if (typeof studyGoal === 'string' && studyGoal.trim()) patch.studyGoal = studyGoal.trim();
    if (typeof targetHoursPerWeek === 'number' && targetHoursPerWeek >= 1 && targetHoursPerWeek <= 80) {
      patch.targetHoursPerWeek = Math.round(targetHoursPerWeek);
    }
    if (preferences && typeof preferences === 'object') {
      patch.preferences = {
        theme: preferences.theme === 'dark' ? 'dark' : 'light',
        defaultExplanationLevel: ['beginner', 'intermediate', 'advanced'].includes(
          preferences.defaultExplanationLevel
        )
          ? preferences.defaultExplanationLevel
          : req.user.preferences.defaultExplanationLevel,
        defaultQuizDifficulty: ['easy', 'medium', 'hard'].includes(preferences.defaultQuizDifficulty)
          ? preferences.defaultQuizDifficulty
          : req.user.preferences.defaultQuizDifficulty,
      };
    }

    const updated = await dbStore.updateUser(req.user.id, patch);
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    if (!verifyPassword(currentPassword, req.user.passwordHash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    await dbStore.updateUser(req.user.id, { passwordHash: hashPassword(newPassword) });
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
