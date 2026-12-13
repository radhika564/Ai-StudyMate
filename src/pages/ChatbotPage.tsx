import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { useAuth } from '../context/AuthContext';
import { apiFetch, streamChatResponse } from '../services/api';
import type { ChatMessage, ChatSession } from '../types';

const SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Biology',
  'Physics',
  'Chemistry',
  'Economics',
  'History',
  'General',
];

const STARTER_PROMPTS = [
  'Explain dynamic programming vs. greedy algorithms step by step.',
  'Walk me through solving a separable differential equation.',
  'Contrast mitosis and meiosis with practical examples.',
];

export function ChatbotPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [subject, setSubject] = useState('Computer Science');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>(
    user?.preferences?.defaultExplanationLevel || 'intermediate'
  );
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: ChatSession[] }>('/api/chat/sessions');
      setSessions(res.sessions);
      if (res.sessions.length > 0) {
        setActiveSessionId((prev) => prev || res.sessions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load chat history.');
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    let active = true;
    apiFetch<{ session: ChatSession; messages: ChatMessage[] }>(
      `/api/chat/sessions/${activeSessionId}/messages`
    )
      .then((res) => {
        if (active) {
          setMessages(res.messages);
          setSubject(res.session.subject || 'General');
          setLevel(res.session.explanationLevel || 'intermediate');
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load messages.');
      });
    return () => {
      active = false;
    };
  }, [activeSessionId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const handleNewChat = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ session: ChatSession }>('/api/chat/sessions', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Study Session', subject, explanationLevel: level }),
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.id);
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create chat session.');
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await apiFetch(`/api/chat/sessions/${id}`, { method: 'DELETE' });
      const remaining = sessions.filter((s) => s.id !== id);
      setSessions(remaining);
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0]?.id || null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session.');
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || isStreaming) return;
    setError(null);
    setInput('');

    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      const created = await apiFetch<{ session: ChatSession }>('/api/chat/sessions', {
        method: 'POST',
        body: JSON.stringify({ title: prompt.slice(0, 50), subject, explanationLevel: level }),
      });
      setSessions((prev) => [created.session, ...prev]);
      setActiveSessionId(created.session.id);
      targetSessionId = created.session.id;
    }

    const tempUserMsg: ChatMessage = {
      id: `tmp-${Date.now()}`,
      sessionId: targetSessionId,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setIsStreaming(true);
    setStreamingText('');

    let accumulated = '';
    await streamChatResponse({
      sessionId: targetSessionId,
      message: prompt,
      subject,
      explanationLevel: level,
      onChunk: (chunk) => {
        accumulated += chunk;
        setStreamingText(accumulated);
      },
      onDone: async () => {
        setIsStreaming(false);
        setStreamingText('');
        try {
          const updated = await apiFetch<{ session: ChatSession; messages: ChatMessage[] }>(
            `/api/chat/sessions/${targetSessionId}/messages`
          );
          setMessages(updated.messages);
          setSessions((prev) =>
            prev.map((s) => (s.id === updated.session.id ? updated.session : s))
          );
        } catch {
          // keep local state if refresh fails
        }
      },
      onError: (errMsg) => {
        setIsStreaming(false);
        setStreamingText('');
        setError(errMsg);
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[calc(100vh-10rem)]">
      {/* Sessions Sidebar */}
      <div className="lg:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col max-h-[420px] lg:max-h-[calc(100vh-10rem)]">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>New Chat</span>
        </button>

        <div className="mt-4 flex-1 overflow-y-auto space-y-1">
          <p className="px-2 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Chat History
          </p>
          {loadingSessions ? (
            <p className="px-2 py-4 text-xs text-slate-500">Loading sessions...</p>
          ) : sessions.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">
              No prior conversations yet. Start a new chat above.
            </p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                  activeSessionId === s.id
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSessionId(s.id)}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="text-sm font-medium truncate">{s.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {s.subject} · {s.explanationLevel}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(s.id)}
                  aria-label={`Delete conversation ${s.title}`}
                  className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Active Chat Area */}
      <div className="lg:col-span-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col max-h-[calc(100vh-10rem)]">
        {/* Controls Toolbar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor="chat-subject" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Subject
            </label>
            <select
              id="chat-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
            >
              {SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Explanation Depth"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
          >
            {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                  level === lvl
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 && !isStreaming ? (
            <div className="py-10 max-w-xl mx-auto text-center space-y-5">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Ask any academic question
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Get step-by-step explanations, practical examples, and follow-up guidance calibrated to your selected depth.
              </p>
              <div className="space-y-2 text-left">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white text-sm'
                      : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  ) : (
                    <MarkdownRenderer content={m.content} />
                  )}
                </div>
              </div>
            ))
          )}

          {isStreaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-xl px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                {streamingText ? (
                  <MarkdownRenderer content={streamingText} />
                ) : (
                  <p className="text-sm text-slate-500">Thinking through your question...</p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
        >
          <label htmlFor="chat-prompt" className="sr-only">
            Ask an academic question
          </label>
          <input
            id="chat-prompt"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about algorithms, calculus, biology, or any subject..."
            disabled={isStreaming}
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send question"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
