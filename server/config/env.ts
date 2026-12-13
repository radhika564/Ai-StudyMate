import crypto from 'node:crypto';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function getEnvConfig() {
  const rawGemini = (process.env.GEMINI_API_KEY || '').trim();
  const geminiApiKey = rawGemini === 'MY_GEMINI_API_KEY' ? '' : rawGemini;
  return {
    port: Number(process.env.PORT || 3000),
    nodeEnv: process.env.NODE_ENV || 'development',
    geminiApiKey,
    mongodbUri: (process.env.MONGODB_URI || '').trim(),
    pineconeApiKey: (process.env.PINECONE_API_KEY || '').trim(),
    pineconeIndex: (process.env.PINECONE_INDEX || 'ai-studymate-docs').trim(),
    sessionSecret: (process.env.SESSION_SECRET || '').trim() || EPHEMERAL_SESSION_SECRET,
    corsOrigins: (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
