import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Pinecone } from '@pinecone-database/pinecone';
import crypto from 'node:crypto';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getEnvConfig } from '../config/env.ts';
import { embedTexts } from '../ai/gemini.ts';
import type { DocumentChunk, DocumentPage, DocumentRecord } from '../services/store.ts';
import { cosineSimilarity } from '../utils/analyticsLogic.ts';

export async function extractPdfPages(buffer: Buffer): Promise<DocumentPage[]> {
  if (!buffer || buffer.length < 5) {
    throw new Error('The uploaded PDF file is empty.');
  }
  const header = buffer.subarray(0, 5).toString('ascii');
  if (!header.startsWith('%PDF-')) {
    throw new Error('Invalid PDF file format. Please upload a valid .pdf document.');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableWorker: true,
  } as any);

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;
  if (!pageCount || pageCount < 1) {
    throw new Error('The uploaded PDF contains no readable pages.');
  }

  const pages: DocumentPage[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    const page = await pdfDoc.getPage(p);
    const textContent = await page.getTextContent();
    const strings = textContent.items
      .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean);
    const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (pageText) {
      pages.push({ pageNumber: p, text: pageText });
    }
  }

  if (pages.length === 0) {
    throw new Error('No extractable text found in this PDF (it may be a scanned image without OCR).');
  }

  return pages;
}

export async function chunkPdfPages(pages: DocumentPage[]): Promise<Omit<DocumentChunk, 'embedding'>[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 900,
    chunkOverlap: 150,
  });

  const chunks: Omit<DocumentChunk, 'embedding'>[] = [];
  for (const page of pages) {
    const docs = await splitter.createDocuments([page.text]);
    for (const d of docs) {
      const content = d.pageContent.trim();
      if (content.length > 20) {
        chunks.push({
          chunkId: crypto.randomUUID(),
          pageNumber: page.pageNumber,
          text: content,
        });
      }
    }
  }
  return chunks;
}

export async function processAndIndexPdf(params: {
  userId: string;
  documentId: string;
  originalName: string;
  pages: DocumentPage[];
}): Promise<{ chunks: DocumentChunk[]; vectorBackend: string }> {
  const rawChunks = await chunkPdfPages(params.pages);
  // Limit embedding batch to 40 chunks per PDF to avoid excessive latency
  const limitedChunks = rawChunks.slice(0, 40);
  const embeddings = await embedTexts(limitedChunks.map((c) => c.text));

  const chunks: DocumentChunk[] = limitedChunks.map((c, idx) => ({
    ...c,
    embedding: embeddings[idx] || [],
  }));

  const env = getEnvConfig();
  let vectorBackend = 'gemini-embeddings-local';

  if (env.pineconeApiKey && env.pineconeIndex) {
    try {
      const pc = new Pinecone({ apiKey: env.pineconeApiKey });
      const index = pc.index(env.pineconeIndex);
      const ns = index.namespace(`student-${params.userId}`);
      await ns.upsert(
        chunks.map((c) => ({
          id: `${params.documentId}:${c.chunkId}`,
          values: c.embedding,
          metadata: {
            documentId: params.documentId,
            documentName: params.originalName,
            pageNumber: c.pageNumber,
            text: c.text,
          },
        })) as any
      );
      vectorBackend = 'pinecone';
    } catch (err) {
      console.warn('Pinecone upsert failed, using local Gemini embeddings:', err);
    }
  }

  return { chunks, vectorBackend };
}

export async function deletePineconeDocumentVectors(userId: string, documentId: string, chunkIds: string[]) {
  const env = getEnvConfig();
  if (!env.pineconeApiKey || !env.pineconeIndex || chunkIds.length === 0) return;
  try {
    const pc = new Pinecone({ apiKey: env.pineconeApiKey });
    const ns = pc.index(env.pineconeIndex).namespace(`student-${userId}`);
    await ns.deleteMany(chunkIds.map((id) => `${documentId}:${id}`));
  } catch (err) {
    console.warn('Pinecone vector delete warning:', err);
  }
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  question: string;
  documents: DocumentRecord[];
  topK?: number;
}): Promise<{ documentName: string; pageNumber: number; text: string; score: number }[]> {
  const topK = params.topK || 5;
  const env = getEnvConfig();
  const [queryEmbedding] = await embedTexts([params.question]);

  const docIds = new Set(params.documents.map((d) => d.id));
  const usesPinecone =
    Boolean(env.pineconeApiKey && env.pineconeIndex) &&
    params.documents.some((d) => d.vectorBackend === 'pinecone');

  if (usesPinecone) {
    try {
      const pc = new Pinecone({ apiKey: env.pineconeApiKey });
      const ns = pc.index(env.pineconeIndex).namespace(`student-${params.userId}`);
      const queryRes = await ns.query({
        vector: queryEmbedding,
        topK: topK * 2,
        includeMetadata: true,
      });
      const matches = (queryRes.matches || [])
        .filter((m) => m.metadata && docIds.has(String(m.metadata.documentId)))
        .slice(0, topK)
        .map((m) => ({
          documentName: String(m.metadata?.documentName || 'Document.pdf'),
          pageNumber: Number(m.metadata?.pageNumber || 1),
          text: String(m.metadata?.text || ''),
          score: Number(m.score || 0),
        }));
      if (matches.length > 0) return matches;
    } catch (err) {
      console.warn('Pinecone query failed, falling back to local cosine similarity:', err);
    }
  }

  // Ensure seeded or un-embedded chunks get embeddings if needed
  const candidates: { documentName: string; pageNumber: number; text: string; score: number }[] = [];
  const questionWords = params.question
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2);

  for (const doc of params.documents) {
    for (const chunk of doc.chunks) {
      let score = 0;
      if (chunk.embedding && chunk.embedding.length === queryEmbedding.length) {
        score = cosineSimilarity(queryEmbedding, chunk.embedding);
      } else {
        // Fallback lexical overlap for seeded chunks without precomputed vectors
        const lower = chunk.text.toLowerCase();
        const hits = questionWords.filter((w) => lower.includes(w)).length;
        score = questionWords.length > 0 ? hits / questionWords.length : 0.1;
      }
      candidates.push({
        documentName: doc.originalName,
        pageNumber: chunk.pageNumber,
        text: chunk.text,
        score,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, topK);
}
