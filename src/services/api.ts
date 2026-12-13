const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

function buildHeaders(extra?: Record<string, string>, isMultipart = false): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'AI-StudyMate',
    ...extra,
  };
  if (!isMultipart && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { isMultipart?: boolean } = {}
): Promise<T> {
  const { isMultipart = false, headers: customHeaders, ...rest } = options;
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...rest,
    headers: buildHeaders((customHeaders as Record<string, string>) || {}, isMultipart),
  });

  if (!response.ok) {
    let errMessage = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.error) errMessage = body.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(errMessage);
  }

  return response.json() as Promise<T>;
}

export async function downloadPdfReport(): Promise<void> {
  const response = await fetch(`${API_BASE}/api/reports/pdf`, {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(),
  });
  if (!response.ok) {
    throw new Error('Failed to generate PDF report.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'AI-StudyMate-Performance-Report.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function streamChatResponse(params: {
  sessionId: string;
  message: string;
  subject: string;
  explanationLevel: 'beginner' | 'intermediate' | 'advanced';
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}) {
  const response = await fetch(`${API_BASE}/api/chat/sessions/${params.sessionId}/stream`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(),
    body: JSON.stringify({
      message: params.message,
      subject: params.subject,
      explanationLevel: params.explanationLevel,
    }),
  });

  if (!response.ok || !response.body) {
    let errText = 'Unable to connect to AI Chatbot.';
    try {
      const data = await response.json();
      if (data?.error) errText = data.error;
    } catch {
      // ignore
    }
    params.onError(errText);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      try {
        const evt = JSON.parse(jsonStr);
        if (evt.type === 'chunk' && typeof evt.text === 'string') {
          params.onChunk(evt.text);
        } else if (evt.type === 'error') {
          params.onError(evt.error || 'Streaming error occurred.');
          return;
        } else if (evt.type === 'done') {
          params.onDone();
          return;
        }
      } catch {
        // ignore partial JSON chunks
      }
    }
  }
  params.onDone();
}
