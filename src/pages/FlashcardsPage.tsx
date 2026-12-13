import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCw, Trash2 } from 'lucide-react';
import { apiFetch } from '../services/api';
import type { FlashcardDeck, StudyDocument } from '../types';

export function FlashcardsPage() {
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [revisionOnly, setRevisionOnly] = useState(false);

  const [sourceMode, setSourceMode] = useState<'topic' | 'pdf'>('topic');
  const [documentId, setDocumentId] = useState('');
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ decks: FlashcardDeck[] }>('/api/flashcards'),
      apiFetch<{ documents: StudyDocument[] }>('/api/documents'),
    ])
      .then(([deckRes, docRes]) => {
        setDecks(deckRes.decks);
        if (deckRes.decks.length > 0) setActiveDeckId(deckRes.decks[0].id);
        setDocuments(docRes.documents);
        if (docRes.documents.length > 0) setDocumentId(docRes.documents[0].id);
      })
      .catch(() => null);
  }, []);

  const activeDeck = decks.find((d) => d.id === activeDeckId) || null;
  const visibleCards = activeDeck
    ? revisionOnly
      ? activeDeck.cards.filter((c) => c.difficultyRating !== 'easy')
      : activeDeck.cards
    : [];
  const safeIndex = visibleCards.length > 0 ? Math.min(cardIndex, visibleCards.length - 1) : 0;
  const currentCard = visibleCards[safeIndex] || null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const payload =
        sourceMode === 'pdf'
          ? { documentId, subject, count }
          : { subject, topic, count };
      const res = await apiFetch<{ deck: FlashcardDeck }>('/api/flashcards/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setDecks((prev) => [res.deck, ...prev]);
      setActiveDeckId(res.deck.id);
      setCardIndex(0);
      setFlipped(false);
      setRevisionOnly(false);
      setTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRateCard = async (rating: 'easy' | 'difficult') => {
    if (!activeDeck || !currentCard) return;
    try {
      const res = await apiFetch<{ deck: FlashcardDeck }>(
        `/api/flashcards/${activeDeck.id}/cards/${currentCard.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ difficultyRating: rating }),
        }
      );
      setDecks((prev) => prev.map((d) => (d.id === res.deck.id ? res.deck : d)));
      setFlipped(false);
      if (safeIndex < visibleCards.length - 1) {
        setCardIndex(safeIndex + 1);
      } else {
        setCardIndex(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save rating.');
    }
  };

  const handleDeleteDeck = async (id: string) => {
    try {
      await apiFetch(`/api/flashcards/${id}`, { method: 'DELETE' });
      const remaining = decks.filter((d) => d.id !== id);
      setDecks(remaining);
      if (activeDeckId === id) {
        setActiveDeckId(remaining[0]?.id || null);
        setCardIndex(0);
        setFlipped(false);
      }
    } catch {
      // ignore
    }
  };

  const easyCount = activeDeck
    ? activeDeck.cards.filter((c) => c.difficultyRating === 'easy').length
    : 0;
  const difficultCount = activeDeck
    ? activeDeck.cards.filter((c) => c.difficultyRating === 'difficult').length
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Generator & Saved Decks */}
      <div className="lg:col-span-4 space-y-5">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold">Generate Flashcard Deck</h2>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSourceMode('topic')}
              className={`py-1.5 text-xs font-medium rounded-md ${
                sourceMode === 'topic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Topic
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('pdf')}
              className={`py-1.5 text-xs font-medium rounded-md ${
                sourceMode === 'pdf'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Uploaded PDF
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="fc-subject" className="block text-xs font-medium mb-1">
              Subject
            </label>
            <input
              id="fc-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          {sourceMode === 'topic' ? (
            <div>
              <label htmlFor="fc-topic" className="block text-xs font-medium mb-1">
                Topic
              </label>
              <input
                id="fc-topic"
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Operating Systems Scheduling"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="fc-doc" className="block text-xs font-medium mb-1">
                Select PDF
              </label>
              <select
                id="fc-doc"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.originalName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="fc-count" className="block text-xs font-medium mb-1">
              Number of Cards
            </label>
            <select
              id="fc-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            >
              <option value={4}>4 cards</option>
              <option value={6}>6 cards</option>
              <option value={10}>10 cards</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={generating || (sourceMode === 'pdf' && !documentId)}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            {generating ? 'Generating Cards...' : 'Create Flashcards'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold">Saved Flashcard Decks ({decks.length})</h3>
          {decks.length === 0 ? (
            <p className="text-xs text-slate-500">No decks saved yet.</p>
          ) : (
            <div className="space-y-1.5">
              {decks.map((d) => (
                <div
                  key={d.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                    activeDeckId === d.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDeckId(d.id);
                      setCardIndex(0);
                      setFlipped(false);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-sm font-medium truncate">{d.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {d.subject} · {d.cards.length} cards
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDeck(d.id)}
                    aria-label={`Delete deck ${d.title}`}
                    className="p-1.5 rounded text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Interactive Flip Card Workspace */}
      <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between min-h-[520px]">
        {!activeDeck ? (
          <div className="my-auto text-center space-y-2">
            <h3 className="font-display text-base font-semibold">Select or generate a flashcard deck</h3>
            <p className="text-sm text-slate-500">
              Practice active recall with flip cards and mark cards as Easy or Difficult to focus revision.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold">{activeDeck.title}</h3>
                <p className="text-xs text-slate-500">
                  {easyCount} mastered (Easy) · {difficultCount} flagged Difficult ·{' '}
                  {activeDeck.cards.length} total cards
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRevisionOnly((prev) => !prev);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  revisionOnly
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {revisionOnly ? 'Revision Mode: Active' : 'Enable Revision Mode'}
              </button>
            </div>

            {visibleCards.length === 0 ? (
              <div className="my-auto text-center space-y-3 py-12">
                <p className="text-base font-semibold text-emerald-700 dark:text-emerald-400">
                  All cards in this deck are marked Easy!
                </p>
                <button
                  type="button"
                  onClick={() => setRevisionOnly(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
                >
                  Show All Cards
                </button>
              </div>
            ) : (
              <div className="my-auto py-6 space-y-6">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    Card {safeIndex + 1} of {visibleCards.length}
                  </span>
                  <span>
                    Status:{' '}
                    <strong className="text-slate-800 dark:text-slate-200 capitalize">
                      {currentCard?.difficultyRating}
                    </strong>
                  </span>
                </div>

                {/* Flip Card Button */}
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label={flipped ? 'Flip card to show question' : 'Flip card to reveal answer'}
                  className="w-full min-h-[240px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-8 text-center flex flex-col items-center justify-center gap-4 hover:border-blue-400 transition-colors"
                >
                  <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {flipped ? 'Answer' : 'Question'} — Click to flip
                  </span>
                  <p className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 max-w-xl leading-relaxed">
                    {flipped ? currentCard?.back : currentCard?.front}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Flip card</span>
                  </span>
                </button>

                {/* Rating & Navigation Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCardIndex((i) => (i > 0 ? i - 1 : visibleCards.length - 1))
                      }
                      aria-label="Previous flashcard"
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((i) => (i + 1) % visibleCards.length);
                        setFlipped(false);
                      }}
                      aria-label="Next flashcard"
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleRateCard('difficult')}
                      className="px-4 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-sm font-medium hover:bg-amber-100"
                    >
                      Mark Difficult
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateCard('easy')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                    >
                      Mark Easy
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
