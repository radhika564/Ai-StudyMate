# AI StudyMate — AI Student Learning Assistant

AI StudyMate is an intelligent student learning, RAG document Q&A, quiz assessment, study planning, and analytics platform powered by **React + Tailwind CSS**, **Node.js + Express**, **MongoDB Atlas**, **PDF.js + LangChain.js + Pinecone**, **Google Gemini API (`@google/genai`)**, **Recharts**, and **PDFKit**.

## Features

1. **Authentication & Profile**: Scrypt password hashing, HMAC-signed `HttpOnly` + Bearer sessions, registration, login, password reset flow, and student profile/preferences.
2. **Student Dashboard**: Live KPIs (PDFs uploaded, questions asked, quizzes completed, average score, overall learning progress), subject mastery, weak-topic highlights, and recent activities.
3. **AI Chatbot**: Multi-turn academic tutoring with Beginner, Intermediate, and Advanced explanation depths, subject selection, session history, and Server-Sent Events (SSE) streaming.
4. **PDF RAG Assistant**: Multi-PDF upload, `pdfjs-dist` text extraction, LangChain `RecursiveCharacterTextSplitter` chunking, `gemini-embedding-2` vectors stored in Pinecone (isolated per student namespace) or local vector fallback, page preview, and citation-backed answers with PDF source and page numbers.
5. **AI Quiz Generator**: Timed MCQs generated from uploaded PDFs or custom topics, Easy/Medium/Hard difficulty, automatic grading, per-question explanations, and weak-topic detection.
6. **PDF Summarizer**: Structured complete summary, chapter-wise breakdown, key points, definitions, formulas, and downloadable quick revision notes.
7. **Flashcard Generator**: Flip-card active recall decks from PDFs or topics, Easy/Difficult rating, and Revision Mode.
8. **AI Study Planner**: Daily and weekly schedules prioritizing weak topics from quiz performance, with task completion tracking.
9. **Learning Analytics**: Recharts line, bar, and pie visualizations paired with Gemini-powered improvement suggestions.
10. **History & PDFKit Reports**: Unified activity history and downloadable PDF performance reports generated with PDFKit.

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `GEMINI_API_KEY` (required for all AI features and embeddings)
- `MONGODB_URI` (MongoDB Atlas connection string; if omitted in local preview, an in-memory store with demo student data is active)
- `PINECONE_API_KEY` and `PINECONE_INDEX` (optional for preview; enables Pinecone vector storage with per-student namespaces)
- `CORS_ORIGINS` (comma-separated allowed origins when deploying frontend on Vercel and backend on Render)

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build & Production

```bash
npm run build
npm start
```

### Deployment (Vercel + Render)

- **Backend (Render)**: Deploy this repository as a Node.js web service with build command `npm install && npm run build` and start command `npm start`. Set `GEMINI_API_KEY`, `MONGODB_URI`, `PINECONE_API_KEY`, `PINECONE_INDEX`, and `CORS_ORIGINS`.
- **Frontend (Vercel)**: Deploy with Vite (`npm run build`, output `dist`) and set `VITE_API_URL` to your Render backend URL.
