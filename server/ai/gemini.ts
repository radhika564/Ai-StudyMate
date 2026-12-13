import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getEnvConfig } from '../config/env.ts';

function getAiClient(): GoogleGenAI {
  const { geminiApiKey } = getEnvConfig();
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed');
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('UNAUTHENTICATED')) {
    return 'Your Gemini API key is missing or invalid. Please check or select a valid key in Settings > Secrets.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'Gemini API permission denied. Please verify your API key in Settings > Secrets.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'Gemini API rate limit or quota reached. Please wait a moment or check your billing tier in Settings > Secrets.';
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return 'Requested Gemini model is currently unavailable.';
  }
  return raw;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getAiClient();
  const vectors: number[][] = [];
  // Batch one by one or in small groups for reliable response shapes
  for (const text of texts) {
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text,
    });
    const values = res.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Failed to generate embedding vector from Gemini API');
    }
    vectors.push(values);
  }
  return vectors;
}

export async function streamAcademicChat(params: {
  history: { role: 'user' | 'assistant'; content: string }[];
  message: string;
  subject: string;
  explanationLevel: 'beginner' | 'intermediate' | 'advanced';
  onChunk: (chunkText: string) => void;
}): Promise<string> {
  const ai = getAiClient();

  const levelGuidance =
    params.explanationLevel === 'beginner'
      ? 'Explain in clear, accessible beginner terms with everyday analogies, minimal jargon, and gentle step-by-step scaffolding.'
      : params.explanationLevel === 'advanced'
        ? 'Provide rigorous, university-level depth with formal definitions, edge cases, complexity/mathematical nuance, and deeper theoretical context.'
        : 'Provide balanced intermediate explanations: clear conceptual intuition followed by structured step-by-step reasoning and practical examples.';

  const systemInstruction = `You are AI StudyMate, an expert academic tutor for university and high school students.
Subject focus: ${params.subject || 'General Academics'}.
Pedagogical depth: ${levelGuidance}
Always structure your responses clearly with:
1. Direct core answer
2. Step-by-step explanation
3. Concrete practical example or application
4. A short follow-up prompt the student could explore next.
Use clean Markdown formatting and readable Unicode math symbols (e.g., λ, Σ, α, x², √) instead of raw LaTeX $...$ syntax.`;

  const contents = [
    ...params.history.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    {
      role: 'user',
      parts: [{ text: params.message }],
    },
  ];

  const thinkingLevel =
    params.explanationLevel === 'advanced' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;

  const stream = await ai.models.generateContentStream({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel },
    },
  });

  let fullText = '';
  for await (const chunk of stream) {
    const t = chunk.text || '';
    if (t) {
      fullText += t;
      params.onChunk(t);
    }
  }
  return fullText;
}

export async function generateRagAnswer(params: {
  question: string;
  contexts: { documentName: string; pageNumber: number; text: string; score: number }[];
  history: { role: 'user' | 'assistant'; content: string }[];
}): Promise<{
  answer: string;
  citations: { documentName: string; pageNumber: number; snippet: string }[];
  followUpQuestions: string[];
}> {
  const ai = getAiClient();

  const contextBlock = params.contexts
    .map(
      (c, i) =>
        `[Excerpt ${i + 1} | Source: "${c.documentName}" | Page ${c.pageNumber}]\n${c.text}`
    )
    .join('\n\n---\n\n');

  const historyText = params.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Student' : 'Assistant'}: ${h.content}`)
    .join('\n');

  const prompt = `${historyText ? `Previous conversation:\n${historyText}\n\n` : ''}Document Excerpts:\n${contextBlock}\n\nStudent Question: ${params.question}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction: `You are the AI StudyMate PDF RAG Assistant.
CRITICAL RULES:
- Answer ONLY using facts explicitly supported by the provided Document Excerpts.
- Do NOT invent external document claims. If the excerpts do not contain enough information to answer the question, state clearly what is missing from the uploaded documents.
- Cite the exact PDF source name and page number inline (e.g., [Source.pdf, p. 3]).
- Also propose 2-3 helpful document-grounded follow-up questions.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: 'Clear, grounded answer citing the source PDF name and page numbers.',
          },
          usedExcerptIndices: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description: '1-based indices of excerpts directly used to answer the question.',
          },
          followUpQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-3 relevant follow-up questions grounded in the document.',
          },
        },
        required: ['answer', 'usedExcerptIndices', 'followUpQuestions'],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    answer?: string;
    usedExcerptIndices?: number[];
    followUpQuestions?: string[];
  };

  const usedSet = new Set(parsed.usedExcerptIndices || []);
  const cited = params.contexts
    .filter((_, idx) => usedSet.size === 0 || usedSet.has(idx + 1))
    .map((c) => ({
      documentName: c.documentName,
      pageNumber: c.pageNumber,
      snippet: c.text.slice(0, 220) + (c.text.length > 220 ? '...' : ''),
    }));

  return {
    answer: parsed.answer || 'I could not find relevant details in the uploaded PDFs.',
    citations: cited,
    followUpQuestions: (parsed.followUpQuestions || []).slice(0, 3),
  };
}

export async function generateQuizWithGemini(params: {
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionCount: number;
  sourceText?: string;
  sourceName?: string;
}): Promise<{
  title: string;
  questions: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    topic: string;
  }[];
}> {
  const ai = getAiClient();
  const prompt = params.sourceText
    ? `Generate a ${params.difficulty} multiple-choice quiz with exactly ${params.questionCount} questions strictly based on the following uploaded document ("${params.sourceName || 'Study PDF'}") for subject "${params.subject}":\n\n${params.sourceText.slice(0, 18000)}`
    : `Generate a ${params.difficulty} multiple-choice academic quiz with exactly ${params.questionCount} questions on the subject "${params.subject}" focusing on topic "${params.topic}".`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction: `You are an expert academic assessment designer. Create accurate, unambiguous multiple-choice questions with 4 distinct options (indices 0-3), a verified correctIndex, a clear pedagogical explanation for why the correct answer works, and a concise specific sub-topic tag (2-4 words) for analytics tracking.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
                topic: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanation', 'topic'],
            },
          },
        },
        required: ['title', 'questions'],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    title?: string;
    questions?: {
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      topic: string;
    }[];
  };

  return {
    title: parsed.title || `${params.topic || params.subject} Assessment`,
    questions: (parsed.questions || []).slice(0, params.questionCount).map((q) => ({
      question: q.question,
      options: q.options.slice(0, 4),
      correctIndex: Math.max(0, Math.min(3, q.correctIndex)),
      explanation: q.explanation,
      topic: q.topic || params.topic || params.subject,
    })),
  };
}

export async function summarizePdfWithGemini(params: {
  documentName: string;
  subject: string;
  text: string;
}) {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze and summarize the following academic document ("${params.documentName}", subject: ${params.subject}):\n\n${params.text.slice(0, 24000)}`,
    config: {
      systemInstruction: `You are an expert academic summarizer for students. Extract structured, study-ready material grounded strictly in the provided text. If no mathematical formulas appear in the document, return an empty array for importantFormulas rather than inventing formulas.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          completeSummary: { type: Type.STRING },
          chapterSummaries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                chapter: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: ['chapter', 'summary'],
            },
          },
          importantPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyDefinitions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ['term', 'definition'],
            },
          },
          importantFormulas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                formula: { type: Type.STRING },
                note: { type: Type.STRING },
              },
              required: ['name', 'formula', 'note'],
            },
          },
          quickRevisionNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
          shortNotes: { type: Type.STRING },
        },
        required: [
          'completeSummary',
          'chapterSummaries',
          'importantPoints',
          'keyDefinitions',
          'importantFormulas',
          'quickRevisionNotes',
          'shortNotes',
        ],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return JSON.parse((response.text || '{}').trim());
}

export async function generateFlashcardsWithGemini(params: {
  subject: string;
  topic: string;
  count: number;
  sourceText?: string;
  sourceName?: string;
}): Promise<{
  title: string;
  cards: { front: string; back: string }[];
}> {
  const ai = getAiClient();
  const prompt = params.sourceText
    ? `Create ${params.count} active-recall flashcards strictly from "${params.sourceName || 'Uploaded PDF'}" (subject: ${params.subject}):\n\n${params.sourceText.slice(0, 18000)}`
    : `Create ${params.count} active-recall study flashcards for subject "${params.subject}" and topic "${params.topic}".`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Design concise, high-retention Q&A flashcards. Front should be a focused question or concept prompt; back should be a crisp, accurate explanation.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          cards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                front: { type: Type.STRING },
                back: { type: Type.STRING },
              },
              required: ['front', 'back'],
            },
          },
        },
        required: ['title', 'cards'],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    title?: string;
    cards?: { front: string; back: string }[];
  };
  return {
    title: parsed.title || `${params.topic || params.subject} Flashcards`,
    cards: (parsed.cards || []).slice(0, params.count),
  };
}

export async function generateStudyPlanWithGemini(params: {
  planType: 'daily' | 'weekly';
  subjects: string[];
  topics: string[];
  goals: string;
  hoursPerDay: number;
  weakTopics: string[];
}): Promise<{
  title: string;
  aiSuggestions: string[];
  tasks: {
    dayLabel: string;
    subject: string;
    topic: string;
    title: string;
    durationMinutes: number;
    scheduledTime: string;
  }[];
}> {
  const ai = getAiClient();
  const prompt = `Create a ${params.planType} personalized study & revision schedule.
Subjects: ${params.subjects.join(', ')}
Focus Topics: ${params.topics.join(', ') || 'Core syllabus'}
Student Goals: ${params.goals}
Available Study Time: ${params.hoursPerDay} hours/day
Identified Weak Topics from Quiz Performance (prioritize these!): ${params.weakTopics.join(', ') || 'None flagged yet'}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Build an actionable, realistic study and spaced-repetition revision plan. For weekly plans distribute tasks across Monday through Sunday; for daily plans organize focused blocks across Morning, Afternoon, and Evening. Include 3-4 tailored AI study suggestions addressing the student weak topics.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          aiSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          tasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dayLabel: { type: Type.STRING },
                subject: { type: Type.STRING },
                topic: { type: Type.STRING },
                title: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
                scheduledTime: { type: Type.STRING },
              },
              required: ['dayLabel', 'subject', 'topic', 'title', 'durationMinutes', 'scheduledTime'],
            },
          },
        },
        required: ['title', 'aiSuggestions', 'tasks'],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim());
  return {
    title: parsed.title || `${params.planType === 'daily' ? 'Daily' : 'Weekly'} Study Plan`,
    aiSuggestions: parsed.aiSuggestions || [],
    tasks: parsed.tasks || [],
  };
}

export async function generateAnalyticsSuggestionsWithGemini(params: {
  studentName: string;
  averageScore: number;
  totalQuizzes: number;
  subjectBreakdown: { subject: string; averageScore: number; attempts: number }[];
  weakTopics: string[];
  strongTopics: string[];
}): Promise<{
  summary: string;
  recommendations: { topic: string; action: string; priority: 'high' | 'medium' }[];
}> {
  const ai = getAiClient();
  const prompt = `Student: ${params.studentName}
Average Quiz Score: ${params.averageScore}% across ${params.totalQuizzes} completed quizzes.
Subject Performance: ${JSON.stringify(params.subjectBreakdown)}
Weak Topics: ${params.weakTopics.join(', ') || 'None yet'}
Strong Topics: ${params.strongTopics.join(', ') || 'None yet'}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Provide concise, concrete, personalized academic coaching recommendations grounded strictly in the student performance metrics above.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                action: { type: Type.STRING },
                priority: { type: Type.STRING },
              },
              required: ['topic', 'action', 'priority'],
            },
          },
        },
        required: ['summary', 'recommendations'],
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    summary?: string;
    recommendations?: { topic: string; action: string; priority: string }[];
  };

  return {
    summary: parsed.summary || 'Keep practicing consistently across your subjects.',
    recommendations: (parsed.recommendations || []).map((r) => ({
      topic: r.topic,
      action: r.action,
      priority: r.priority === 'high' ? 'high' : 'medium',
    })),
  };
}
