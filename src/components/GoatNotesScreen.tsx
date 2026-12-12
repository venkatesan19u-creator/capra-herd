import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Mic,
  MicOff,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { GoatProfile, HealthNote } from '../types';
import { analyzeClinicalNote } from '../utils/noteParser';

interface GoatNotesScreenProps {
  goat: GoatProfile;
  isLightTheme: boolean;
  themeBgColor: string;
  onClose: () => void;
  onAddNote: (goatId: string, note: HealthNote) => void;
  onUpdateNote: (goatId: string, note: HealthNote) => void;
  onDeleteNote: (goatId: string, noteId: string) => void;
}

interface EditorSnapshot {
  title: string;
  body: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function formatStandardMobileTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${day}/${month}/${year}, ${hours}:${minutes}`;
}

function deriveListTitle(note: HealthNote): string {
  if (note.title && note.title.trim()) return note.title.trim();
  const firstLine = note.text.split(/\r?\n/)[0]?.trim();
  return firstLine || 'Untitled Note';
}

function deriveListPreview(note: HealthNote): string {
  const lines = note.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (note.title && note.title.trim()) {
    return lines[0] || 'No additional text';
  }
  return lines[1] || lines[0] || 'No additional text';
}

export const GoatNotesScreen: React.FC<GoatNotesScreenProps> = ({
  goat,
  isLightTheme,
  themeBgColor,
  onClose,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const hasInitialNotes = goat.notes.length > 0;
  const [viewMode, setViewMode] = useState<'list' | 'editor'>(
    hasInitialNotes ? 'list' : 'editor'
  );
  const [openedDirectlyIntoEditor, setOpenedDirectlyIntoEditor] = useState(
    !hasInitialNotes
  );

  const [editingNote, setEditingNote] = useState<HealthNote | null>(null);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(
    null
  );

  // Editor state + Undo/Redo stack
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [draftTimestampISO, setDraftTimestampISO] = useState(() =>
    new Date().toISOString()
  );
  const [history, setHistory] = useState<EditorSnapshot[]>([
    { title: '', body: '' },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // English Voice-to-Text state (en-US)
  const [isListening, setIsListening] = useState(false);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [speechMessage, setSpeechMessage] = useState<string | null>(null);

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceRequestIdRef = useRef(0);
  const titleRef = useRef(title);
  const bodyRef = useRef(body);
  const historyRef = useRef(history);
  const historyIndexRef = useRef(historyIndex);

  titleRef.current = title;
  bodyRef.current = body;
  historyRef.current = history;
  historyIndexRef.current = historyIndex;

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const stopVoiceRecognition = () => {
    voiceRequestIdRef.current += 1;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimSpeech('');
  };

  useEffect(() => {
    return () => {
      voiceRequestIdRef.current += 1;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const sortedNotes = useMemo(
    () =>
      [...goat.notes].sort(
        (a, b) =>
          new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
      ),
    [goat.notes]
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;
  const charCount = body.length;
  const canSave = title.trim().length > 0 || body.trim().length > 0;

  const commitSnapshot = (nextTitle: string, nextBody: string) => {
    setTitle(nextTitle);
    setBody(nextBody);
    const sliced = historyRef.current.slice(0, historyIndexRef.current + 1);
    const last = sliced[sliced.length - 1];
    if (last && last.title === nextTitle && last.body === nextBody) return;
    const nextStack = [...sliced, { title: nextTitle, body: nextBody }].slice(-60);
    setHistory(nextStack);
    setHistoryIndex(nextStack.length - 1);
  };

  const insertRecognizedTextAtCursor = (spoken: string) => {
    const cleanSpoken = spoken.trim();
    if (!cleanSpoken) return;

    const currentBody = bodyRef.current;
    const textarea = bodyTextareaRef.current;
    const start =
      textarea && typeof textarea.selectionStart === 'number'
        ? textarea.selectionStart
        : currentBody.length;
    const end =
      textarea && typeof textarea.selectionEnd === 'number'
        ? textarea.selectionEnd
        : currentBody.length;

    const before = currentBody.slice(0, start);
    const after = currentBody.slice(end);
    const needsLeadingSpace =
      before.length > 0 && !/[\s\n]$/.test(before);
    const needsTrailingSpace =
      after.length > 0 && !/^[\s\n.,!?]/.test(after);

    const inserted = `${needsLeadingSpace ? ' ' : ''}${cleanSpoken}${
      needsTrailingSpace ? ' ' : ''
    }`;
    const nextBody = `${before}${inserted}${after}`;
    commitSnapshot(titleRef.current, nextBody);

    const nextCaret = before.length + inserted.length;
    requestAnimationFrame(() => {
      if (bodyTextareaRef.current) {
        bodyTextareaRef.current.focus();
        bodyTextareaRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const isEmbeddedIframe = () => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  };

  const startVoiceRecognition = async () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechMessage(
        'Voice typing is not supported in this browser. Use keyboard mic or type directly.'
      );
      return;
    }

    stopVoiceRecognition();
    const requestId = ++voiceRequestIdRef.current;
    setSpeechMessage(null);
    const inIframe = isEmbeddedIframe();

    // Explicitly request microphone access first so Android Chrome triggers the native prompt on HTTPS
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        if (voiceRequestIdRef.current !== requestId) return;
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setSpeechMessage('No microphone found on this device.');
        } else if (inIframe) {
          setSpeechMessage(
            'Mic is blocked inside preview mode — it will work automatically once deployed or opened in a full browser tab.'
          );
        } else {
          setSpeechMessage(
            'Microphone permission denied. Enable mic access in browser settings.'
          );
        }
        return;
      }
    }

    if (voiceRequestIdRef.current !== requestId) return;

    try {
      const recognition = new Ctor();
      recognition.lang = 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += `${transcript} `;
          } else {
            interimChunk += transcript;
          }
        }
        setInterimSpeech(interimChunk.trim());
        if (finalChunk.trim()) {
          insertRecognizedTextAtCursor(finalChunk);
        }
      };

      recognition.onerror = (event) => {
        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed'
        ) {
          setSpeechMessage(
            inIframe
              ? 'Mic is blocked inside preview mode — it will work automatically once deployed or opened in a full browser tab.'
              : 'Microphone permission denied. Enable mic access in browser settings.'
          );
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setSpeechMessage('Voice capture paused. Tap mic again to continue.');
        }
        setIsListening(false);
        setInterimSpeech('');
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimSpeech('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechMessage(
        inIframe
          ? 'Mic is blocked inside preview mode — it will work automatically once deployed or opened in a full browser tab.'
          : 'Could not start voice dictation.'
      );
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      stopVoiceRecognition();
    } else {
      void startVoiceRecognition();
    }
  };

  const handleUndo = () => {
    if (!canUndo) return;
    const targetIdx = historyIndex - 1;
    const snap = history[targetIdx];
    setHistoryIndex(targetIdx);
    setTitle(snap.title);
    setBody(snap.body);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const targetIdx = historyIndex + 1;
    const snap = history[targetIdx];
    setHistoryIndex(targetIdx);
    setTitle(snap.title);
    setBody(snap.body);
  };

  const openNewNoteEditor = () => {
    stopVoiceRecognition();
    const initial: EditorSnapshot = { title: '', body: '' };
    setEditingNote(null);
    setTitle('');
    setBody('');
    setDraftTimestampISO(new Date().toISOString());
    setHistory([initial]);
    setHistoryIndex(0);
    setOpenedDirectlyIntoEditor(false);
    setConfirmDeleteNoteId(null);
    setSpeechMessage(null);
    setViewMode('editor');
    setTimeout(() => bodyTextareaRef.current?.focus(), 40);
  };

  const openExistingNoteEditor = (note: HealthNote) => {
    stopVoiceRecognition();
    const initialTitle = note.title ?? '';
    const initialBody = note.text;
    setEditingNote(note);
    setTitle(initialTitle);
    setBody(initialBody);
    setDraftTimestampISO(note.timestampISO);
    setHistory([{ title: initialTitle, body: initialBody }]);
    setHistoryIndex(0);
    setOpenedDirectlyIntoEditor(false);
    setConfirmDeleteNoteId(null);
    setSpeechMessage(null);
    setViewMode('editor');
  };

  const handleEditorBack = () => {
    stopVoiceRecognition();
    if (openedDirectlyIntoEditor && goat.notes.length === 0) {
      onClose();
      return;
    }
    setEditingNote(null);
    setViewMode('list');
  };

  const handleSave = () => {
    stopVoiceRecognition();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle && !cleanBody) return;

    const nowISO = new Date().toISOString();
    const combinedForChart = [cleanTitle, cleanBody].filter(Boolean).join('\n');
    const analysis = analyzeClinicalNote(combinedForChart);

    if (editingNote) {
      onUpdateNote(goat.id, {
        ...editingNote,
        title: cleanTitle || undefined,
        text: cleanBody,
        timestampISO: nowISO,
        extractedLabel: analysis.extractedLabel,
        sentiment: analysis.sentiment,
        scoreImpact: analysis.scoreImpact,
      });
    } else {
      onAddNote(goat.id, {
        id: `note-${Date.now()}`,
        goatId: goat.id,
        title: cleanTitle || undefined,
        text: cleanBody,
        timestampISO: nowISO,
        extractedLabel: analysis.extractedLabel,
        sentiment: analysis.sentiment,
        scoreImpact: analysis.scoreImpact,
      });
    }

    setEditingNote(null);
    setOpenedDirectlyIntoEditor(false);
    setViewMode('list');
  };

  // High-contrast surface colors strictly synced with active light/dark/scenic theme
  const surfaceStyle = isLightTheme
    ? {
        backgroundImage:
          'linear-gradient(170deg, #F4F7FB 0%, #E4ECF5 55%, #D5E0EC 100%)',
        backgroundColor: themeBgColor || '#E5ECF4',
      }
    : !themeBgColor ||
        themeBgColor.toLowerCase() === '#06080b' ||
        themeBgColor.toLowerCase() === '#25313d'
      ? {
          backgroundImage:
            'linear-gradient(168deg, #4b6175 0%, #364758 34%, #25313d 68%, #18212b 100%)',
          backgroundColor: '#25313d',
        }
      : { backgroundColor: themeBgColor };
  const primaryText = isLightTheme ? 'text-[#111827]' : 'text-white';
  const secondaryText = isLightTheme ? 'text-[#4B5563]' : 'text-[#98A2B3]';
  const dividerBorder = isLightTheme
    ? 'border-slate-900/10'
    : 'border-white/12';
  const rowCardClass = isLightTheme
    ? 'bg-white/75 backdrop-blur-2xl border border-slate-900/12 shadow-sm hover:border-slate-900/25'
    : 'bg-white/[0.08] backdrop-blur-2xl border border-white/20 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.3)] hover:border-white/35';
  const iconBtnClass = isLightTheme
    ? 'text-[#111827] hover:bg-slate-900/8'
    : 'text-white hover:bg-white/10';
  const titlePlaceholderClass = isLightTheme
    ? 'placeholder:text-slate-400'
    : 'placeholder:text-white/35';
  const bodyPlaceholderClass = isLightTheme
    ? 'placeholder:text-slate-400'
    : 'placeholder:text-white/35';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${goat.rollNo} ${goat.name} Notes`}
      className={`fixed inset-0 z-50 flex flex-col ${primaryText}`}
      style={surfaceStyle}
    >
      {viewMode === 'list' ? (
        <>
          {/* Full-Screen Notes List Top Bar */}
          <header
            className={`flex items-center justify-between gap-2 px-4 py-3 border-b ${dividerBorder} shrink-0`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to goat card"
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${iconBtnClass}`}
              >
                <ArrowLeft className="h-5 w-5 stroke-[2]" />
              </button>
              <div className="min-w-0">
                <h2 className={`ios-title truncate text-base sm:text-lg font-semibold ${primaryText}`}>
                  {goat.rollNo} {goat.name} — Notes
                </h2>
                <p className={`text-[11px] font-light ${secondaryText} tabular-nums`}>
                  {sortedNotes.length}{' '}
                  {sortedNotes.length === 1 ? 'note' : 'notes'} saved
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewNoteEditor}
              className="ios-blue-btn flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-medium min-h-[44px] shrink-0 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 stroke-[2]" />
              <span>New Note</span>
            </button>
          </header>

          {/* Clean, Spacious Notes List */}
          <div className="flex-1 overflow-y-auto px-4 py-4 pb-safe">
            <div className="mx-auto max-w-2xl space-y-3">
              {sortedNotes.length === 0 ? (
                <div className="py-20 text-center space-y-4">
                  <p className={`text-sm font-medium ${secondaryText}`}>
                    No notes saved for {goat.rollNo} {goat.name} yet.
                  </p>
                  <button
                    type="button"
                    onClick={openNewNoteEditor}
                    className="ios-blue-btn inline-flex items-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold min-h-[46px]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Note</span>
                  </button>
                </div>
              ) : (
                sortedNotes.map((note) => {
                  const rowTitle = deriveListTitle(note);
                  const rowPreview = deriveListPreview(note);
                  const rowTime = formatStandardMobileTimestamp(note.timestampISO);

                  return (
                    <div
                      key={note.id}
                      onClick={() => openExistingNoteEditor(note)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openExistingNoteEditor(note);
                        }
                      }}
                      className={`flex items-start justify-between gap-3 rounded-[24px] p-4 transition cursor-pointer ${rowCardClass}`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className={`ios-title truncate text-base font-semibold ${primaryText}`}>
                          {rowTitle}
                        </h3>
                        <p className={`truncate text-sm font-normal ${secondaryText}`}>
                          {rowPreview}
                        </p>
                        <p
                          className={`pt-0.5 text-xs font-light tabular-nums ${secondaryText}`}
                        >
                          {rowTime}
                        </p>
                      </div>

                      <div
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {confirmDeleteNoteId === note.id ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteNote(goat.id, note.id);
                                setConfirmDeleteNoteId(null);
                              }}
                              className="rounded-full bg-[#FF453A] px-3 py-1.5 text-xs font-medium text-white min-h-[36px]"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteNoteId(null)}
                              className={`rounded-full px-2.5 py-1.5 text-xs font-medium min-h-[36px] ${
                                isLightTheme
                                  ? 'bg-slate-200 text-slate-900'
                                  : 'bg-white/12 text-white'
                              }`}
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNoteId(note.id)}
                            aria-label={`Delete note ${rowTitle}`}
                            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                              isLightTheme
                                ? 'text-slate-500 hover:bg-red-500/10 hover:text-[#FF453A]'
                                : 'text-[#9CA3AF] hover:bg-red-500/15 hover:text-[#FF453A]'
                            }`}
                          >
                            <Trash2 className="h-4 w-4 stroke-[2]" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Standard Phone Note Editor Top Bar: Back (Left) + Mic / Undo / Redo (Right) */}
          <header className="flex items-center justify-between gap-2 px-3 py-2.5 shrink-0">
            <button
              type="button"
              onClick={handleEditorBack}
              aria-label="Back"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${iconBtnClass}`}
            >
              <ArrowLeft className="h-5 w-5 stroke-[2]" />
            </button>

            <span className={`truncate text-xs font-medium ${secondaryText}`}>
              {goat.rollNo} {goat.name}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={
                  isListening
                    ? 'Stop voice typing'
                    : 'Start voice typing'
                }
                title={
                  speechSupported
                    ? 'Voice-to-Text (English)'
                    : 'Voice typing unavailable'
                }
                className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
                  isListening
                    ? 'ios-preserve-white bg-[#FF453A] text-white shadow-[0_0_16px_rgba(255,69,58,0.5)]'
                    : iconBtnClass
                }`}
              >
                {isListening ? (
                  <MicOff className="h-5 w-5 stroke-[2]" />
                ) : (
                  <Mic className="h-5 w-5 stroke-[2] text-[#0A84FF]" />
                )}
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label="Undo"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-30 ${iconBtnClass}`}
              >
                <Undo2 className="h-5 w-5 stroke-[2]" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                aria-label="Redo"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-30 ${iconBtnClass}`}
              >
                <Redo2 className="h-5 w-5 stroke-[2]" />
              </button>
            </div>
          </header>

          {/* Subtle Listening Status Strip (When Active) */}
          {(isListening || speechMessage) && (
            <div className="mx-auto w-full max-w-2xl px-5 pb-1 shrink-0">
              {isListening ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#0A84FF]/35 bg-[#0A84FF]/12 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mic className="h-3.5 w-3.5 shrink-0 text-[#FF453A] animate-pulse" />
                    <span className="font-semibold text-[#0A84FF] shrink-0">
                      Listening...
                    </span>
                    {interimSpeech && (
                      <span className={`truncate italic ${secondaryText}`}>
                        {interimSpeech}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={stopVoiceRecognition}
                    className="shrink-0 rounded-full bg-[#FF453A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FF453A]"
                  >
                    Stop
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#FF9F0A]">{speechMessage}</p>
              )}
            </div>
          )}

          {/* Distraction-Free Full-Height Note Editor Body */}
          <div className="flex-1 flex flex-col overflow-hidden px-5 pt-2 pb-4 mx-auto w-full max-w-2xl">
            <input
              type="text"
              value={title}
              onChange={(e) => commitSnapshot(e.target.value, body)}
              placeholder="Title"
              className={`ios-title w-full border-0 bg-transparent text-2xl sm:text-3xl font-semibold focus:outline-none ${primaryText} ${titlePlaceholderClass}`}
            />

            <p className={`mt-1.5 text-xs font-light tabular-nums ${secondaryText}`}>
              {formatStandardMobileTimestamp(draftTimestampISO)} | {charCount}{' '}
              {charCount === 1 ? 'character' : 'characters'}
            </p>

            <textarea
              ref={bodyTextareaRef}
              value={body}
              onChange={(e) => commitSnapshot(title, e.target.value)}
              placeholder="Start typing or tap the mic for voice notes..."
              className={`mt-4 flex-1 w-full resize-none border-0 bg-transparent text-base font-normal leading-relaxed focus:outline-none ${primaryText} ${bodyPlaceholderClass}`}
            />
          </div>

          {/* Anchored Bottom Full-Width Save Button */}
          <footer className="px-5 pb-5 pt-2 pb-safe mx-auto w-full max-w-2xl shrink-0">
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave}
              className="ios-blue-btn w-full min-h-[52px] rounded-full py-3.5 text-base font-semibold transition disabled:opacity-40"
            >
              Save
            </button>
          </footer>
        </>
      )}
    </div>
  );
};
