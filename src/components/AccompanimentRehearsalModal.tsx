import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Eye,
  EyeOff,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { AccompanimentCue, AccompanimentMode, SongItem } from '../types/worship';
import {
  deleteAccompanimentAudio,
  findNextCue,
  formatAccompanimentTime,
  loadAccompanimentAudioUrl,
  normalizeAccompanimentCues,
  resolveCueAtTime,
  saveAccompanimentAudio,
} from '../services/accompanimentStorage';
import { expandSongSlidesWithArrangement } from '../services/chordTransposer';
import {
  AUDIO_FILE_ACCEPT,
  detectMediaKind,
  ensureTypedBlob,
} from '../services/mediaFormats';

interface AccompanimentRehearsalModalProps {
  song: SongItem;
  onClose: () => void;
  onUpdateAccompaniment: (
    songId: string,
    updates: {
      accompanimentAudioId?: string;
      accompanimentFileName?: string;
      accompanimentCues?: AccompanimentCue[];
      accompanimentMode?: AccompanimentMode;
    }
  ) => void;
  onProjectSlideLive?: (song: SongItem, slideIndex: number) => void;
  isTourActive?: boolean;
}

export const AccompanimentRehearsalModal: React.FC<AccompanimentRehearsalModalProps> = ({
  song,
  onClose,
  onUpdateAccompaniment,
  onProjectSlideLive,
  isTourActive = false,
}) => {
  const arrangedSlides = useMemo(
    () => expandSongSlidesWithArrangement(song.slides, song.arrangement),
    [song.slides, song.arrangement]
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);
  const selectedSlideIndexRef = useRef<number>(0);
  selectedSlideIndexRef.current = selectedSlideIndex;

  const [projectLive, setProjectLive] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);

  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [draftCues, setDraftCues] = useState<AccompanimentCue[]>([]);
  const [isDraggingAudio, setIsDraggingAudio] = useState<boolean>(false);

  const mode: AccompanimentMode = song.accompanimentMode || 'manual';
  const savedCues = useMemo(
    () => normalizeAccompanimentCues(song.accompanimentCues || []),
    [song.accompanimentCues]
  );
  const displayedCues = isRecording ? draftCues : savedCues;
  const hasTrack = Boolean(song.accompanimentAudioId && audioUrl);

  // Clamp selected slide index if arrangement/slides change
  useEffect(() => {
    if (arrangedSlides.length === 0) {
      setSelectedSlideIndex(0);
    } else if (selectedSlideIndex >= arrangedSlides.length) {
      setSelectedSlideIndex(arrangedSlides.length - 1);
    }
  }, [arrangedSlides.length, selectedSlideIndex]);

  // Project live to screens whenever enabled and slide changes
  useEffect(() => {
    if (projectLive && onProjectSlideLive) {
      onProjectSlideLive(song, selectedSlideIndex);
    }
  }, [projectLive, selectedSlideIndex, song, onProjectSlideLive]);

  // Load persisted audio blob from IndexedDB when song's accompanimentAudioId changes
  useEffect(() => {
    let cancelled = false;
    const audioId = song.accompanimentAudioId;

    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    setAudioUrl(null);
    setAudioError(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    if (!audioId) {
      return;
    }

    setAudioLoading(true);
    loadAccompanimentAudioUrl(audioId)
      .then((res) => {
        if (cancelled) {
          if (res?.url) URL.revokeObjectURL(res.url);
          return;
        }
        if (res) {
          activeObjectUrlRef.current = res.url;
          setAudioUrl(res.url);
        } else {
          setAudioError('Saved backing track was not found locally. Please re-attach the audio file.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAudioError('Could not load saved backing track from storage.');
        }
      })
      .finally(() => {
        if (!cancelled) setAudioLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [song.accompanimentAudioId]);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
    };
  }, []);

  // Keep audio element volume synced
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume, audioUrl]);

  // Auto-advance slides cleanly during Rehearsed playback
  useEffect(() => {
    if (mode !== 'rehearsed' || !isPlaying || isRecording || savedCues.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      const el = audioRef.current;
      if (!el || el.paused) return;
      const t = el.currentTime;
      setCurrentTime(t);
      const resolved = resolveCueAtTime(savedCues, t);
      if (resolved) {
        const targetIdx = Math.max(0, Math.min(resolved.slideIndex, Math.max(0, arrangedSlides.length - 1)));
        if (targetIdx !== selectedSlideIndexRef.current) {
          setSelectedSlideIndex(targetIdx);
        }
      }
    }, 65);

    return () => window.clearInterval(timer);
  }, [mode, isPlaying, isRecording, savedCues, arrangedSlides.length]);

  const navigateToSlide = useCallback(
    (nextIndex: number) => {
      if (arrangedSlides.length === 0) return;
      const clamped = Math.max(0, Math.min(nextIndex, arrangedSlides.length - 1));
      setSelectedSlideIndex(clamped);

      if (isRecording) {
        const t = Number((audioRef.current?.currentTime ?? currentTime).toFixed(2));
        setDraftCues((prev) =>
          normalizeAccompanimentCues([...prev, { slideIndex: clamped, timeSec: t }])
        );
      }
    },
    [arrangedSlides.length, isRecording, currentTime]
  );

  // Modal keyboard shortcuts (Space/Arrows advance slides, Escape closes modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTourActive) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        navigateToSlide(selectedSlideIndexRef.current + 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        navigateToSlide(selectedSlideIndexRef.current - 1);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < arrangedSlides.length) {
          e.preventDefault();
          navigateToSlide(idx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [arrangedSlides.length, isTourActive, navigateToSlide, onClose]);

  const attachAudioFile = async (file: File) => {
    if (detectMediaKind(file) !== 'audio') {
      setAudioError('Unsupported audio format. Please select an .mp3, .wav, .aac, .m4a, or .flac file.');
      return;
    }

    setAudioError(null);
    setAudioLoading(true);
    try {
      const typedBlob = ensureTypedBlob(file);
      const audioId = song.accompanimentAudioId || `accomp-${song.id}-${Date.now()}`;
      await saveAccompanimentAudio(audioId, typedBlob, file.name);
      const objectUrl = URL.createObjectURL(typedBlob);
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      activeObjectUrlRef.current = objectUrl;
      setAudioUrl(objectUrl);
      setIsPlaying(false);
      setCurrentTime(0);
      onUpdateAccompaniment(song.id, {
        accompanimentAudioId: audioId,
        accompanimentFileName: file.name,
      });
    } catch {
      setAudioError('Failed to save backing track locally.');
    } finally {
      setAudioLoading(false);
    }
  };

  const handleAttachAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await attachAudioFile(file);
  };

  const handleRemoveTrack = async () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setIsRecording(false);
    setCurrentTime(0);
    setDuration(0);
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    setAudioUrl(null);
    if (song.accompanimentAudioId) {
      try {
        await deleteAccompanimentAudio(song.accompanimentAudioId);
      } catch {
        // Best-effort IndexedDB cleanup
      }
    }
    onUpdateAccompaniment(song.id, {
      accompanimentAudioId: undefined,
      accompanimentFileName: undefined,
    });
  };

  const handleTogglePlay = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    setAudioError(null);

    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      return;
    }

    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setAudioError('Browser blocked audio playback. Click Play again or verify the audio file.');
    }
  };

  const handleRestart = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    if (mode === 'rehearsed' && savedCues.length > 0 && !isRecording) {
      const resolved = resolveCueAtTime(savedCues, 0);
      setSelectedSlideIndex(resolved ? resolved.slideIndex : 0);
    } else {
      setSelectedSlideIndex(0);
    }
  };

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(nextSec, duration || 0));
    if (audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
    setCurrentTime(clamped);
    if (mode === 'rehearsed' && !isRecording && savedCues.length > 0) {
      const resolved = resolveCueAtTime(savedCues, clamped);
      if (resolved) {
        setSelectedSlideIndex(
          Math.max(0, Math.min(resolved.slideIndex, Math.max(0, arrangedSlides.length - 1)))
        );
      }
    }
  };

  const handleStartRecording = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    setAudioError(null);
    const startSec = Number((el.currentTime || 0).toFixed(2));
    setDraftCues([{ slideIndex: selectedSlideIndex, timeSec: startSec }]);
    setIsRecording(true);
    onUpdateAccompaniment(song.id, { accompanimentMode: 'rehearsed' });
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setAudioError('Could not start playback for rehearsal recording.');
      }
    }
  };

  const handleStopAndSaveRecording = () => {
    const cleaned = normalizeAccompanimentCues(draftCues);
    setIsRecording(false);
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    onUpdateAccompaniment(song.id, {
      accompanimentCues: cleaned,
      accompanimentMode: 'rehearsed',
    });
  };

  const handleStampCurrentSlide = () => {
    const t = Number((audioRef.current?.currentTime ?? currentTime).toFixed(2));
    if (isRecording) {
      setDraftCues((prev) =>
        normalizeAccompanimentCues([...prev, { slideIndex: selectedSlideIndex, timeSec: t }])
      );
    } else {
      const next = normalizeAccompanimentCues([
        ...savedCues,
        { slideIndex: selectedSlideIndex, timeSec: t },
      ]);
      onUpdateAccompaniment(song.id, {
        accompanimentCues: next,
        accompanimentMode: 'rehearsed',
      });
    }
  };

  const handleNudgeCue = (cueIdx: number, deltaSec: number) => {
    const target = savedCues[cueIdx];
    if (!target) return;
    const updated = savedCues.map((c, idx) =>
      idx === cueIdx
        ? { ...c, timeSec: Number(Math.max(0, c.timeSec + deltaSec).toFixed(2)) }
        : c
    );
    onUpdateAccompaniment(song.id, {
      accompanimentCues: normalizeAccompanimentCues(updated),
    });
  };

  const handleDeleteCue = (cueIdx: number) => {
    const updated = savedCues.filter((_, idx) => idx !== cueIdx);
    onUpdateAccompaniment(song.id, { accompanimentCues: updated });
  };

  const handleClearCues = () => {
    onUpdateAccompaniment(song.id, { accompanimentCues: [] });
  };

  const activeSlide = arrangedSlides[selectedSlideIndex] || arrangedSlides[0];
  const activeCueResolution = useMemo(
    () => (mode === 'rehearsed' && !isRecording ? resolveCueAtTime(savedCues, currentTime) : null),
    [mode, isRecording, savedCues, currentTime]
  );
  const nextCueInfo = useMemo(
    () => (mode === 'rehearsed' && !isRecording && isPlaying ? findNextCue(savedCues, currentTime) : null),
    [mode, isRecording, isPlaying, savedCues, currentTime]
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-6xl max-h-[92vh] bg-booth-900 border rounded-2xl shadow-2xl flex flex-col overflow-hidden transition ${
          isDraggingAudio ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-booth-700'
        }`}
        onClick={(e) => e.stopPropagation()}
        onDragEnter={(e) => {
          if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingAudio(true);
        }}
        onDragOver={(e) => {
          if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          if (!isDraggingAudio) setIsDraggingAudio(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDraggingAudio(false);
          }
        }}
        onDrop={(e) => {
          if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingAudio(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) {
            void attachAudioFile(dropped);
          }
        }}
      >
        {isDraggingAudio && (
          <div className="px-4 py-2.5 bg-emerald-950/90 border-b-2 border-dashed border-emerald-400 text-center text-xs font-bold text-emerald-200">
            Drop Audio File (.mp3, .wav, .aac, .m4a, .flac) to Attach Backing Track
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept={AUDIO_FILE_ACCEPT}
          onChange={handleAttachAudio}
          className="hidden"
        />

        {audioUrl && (
          <audio
            ref={audioRef}
            src={audioUrl}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              setDuration(Number.isFinite(d) ? d : 0);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onEnded={() => {
              setIsPlaying(false);
              if (isRecording) {
                handleStopAndSaveRecording();
              }
            }}
            onError={() => {
              setIsPlaying(false);
              setAudioError('Audio playback error. Verify the file format is supported by your browser.');
            }}
          />
        )}

        {/* Header */}
        <div className="px-4 py-3 bg-booth-950 border-b border-booth-800 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <Music className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  {song.title}
                </h2>
                <span className="px-2 py-0.5 rounded bg-booth-800 border border-booth-700 text-[10px] font-bold text-amber-300">
                  Key: {song.musicalKey || 'C'}
                </span>
                {song.bpm ? (
                  <span className="px-2 py-0.5 rounded bg-booth-800 border border-booth-700 text-[10px] font-semibold text-slate-300">
                    {song.bpm} BPM
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Accompaniment & Rehearsal Studio • {arrangedSlides.length} slides
                {song.author ? ` • ${song.author}` : ''}
              </p>
            </div>
          </div>

          <div data-tour="modal-accomp-modes" className="flex items-center gap-2 flex-wrap">
            {/* Mode Switch */}
            <div className="inline-flex rounded-lg bg-booth-900 border border-booth-700 p-0.5">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => onUpdateAccompaniment(song.id, { accompanimentMode: 'manual' })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                  mode === 'manual'
                    ? 'bg-amber-500 text-black'
                    : 'text-slate-300 hover:text-white disabled:opacity-50'
                }`}
                title="Manual Mode — Play music while you shift slides manually"
              >
                Manual
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => onUpdateAccompaniment(song.id, { accompanimentMode: 'rehearsed' })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                  mode === 'rehearsed'
                    ? 'bg-emerald-500 text-black'
                    : 'text-slate-300 hover:text-white disabled:opacity-50'
                }`}
                title="Rehearsed Mode — Auto-shift slides automatically at recorded timeline cues"
              >
                Rehearsed ({savedCues.length})
              </button>
            </div>

            {/* Project Live Toggle */}
            <button
              type="button"
              onClick={() => setProjectLive((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                projectLive
                  ? 'bg-emerald-600/25 border-emerald-500/70 text-emerald-200'
                  : 'bg-booth-800 hover:bg-booth-700 border-booth-700 text-slate-300'
              }`}
              title={
                projectLive
                  ? 'Live Projection ON — Slide shifts inside this modal also project to Live View & Output screens'
                  : 'Private Rehearsal — Slide changes stay inside this modal until you toggle Live Projection ON'
              }
            >
              {projectLive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{projectLive ? 'Live Screens: ON' : 'Private Rehearsal'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-slate-300 hover:text-white border border-booth-700"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Transport & Scrubber Strip */}
        <div className="px-4 py-3 bg-booth-900/95 border-b border-booth-800 flex flex-col gap-2.5 shrink-0">
          {audioError && (
            <div className="px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/50 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{audioError}</span>
              <button
                type="button"
                onClick={() => setAudioError(null)}
                className="text-rose-300 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Backing Track Controls */}
            <div data-tour="modal-accomp-audio" className="flex items-center gap-2 min-w-0 flex-wrap">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={audioLoading}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center gap-1.5 transition shrink-0 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{hasTrack ? 'Replace Audio' : 'Attach Audio'}</span>
              </button>

              {song.accompanimentFileName && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-booth-850 border border-booth-700 text-xs text-slate-200 max-w-[240px]">
                  <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate" title={song.accompanimentFileName}>
                    {song.accompanimentFileName}
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveTrack}
                    className="p-0.5 text-slate-400 hover:text-rose-400 shrink-0"
                    title="Remove backing track"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}

              {!song.accompanimentFileName && (
                <span className="text-[11px] text-slate-400">
                  Drag & drop audio or click Attach Audio (.mp3, .wav, .aac, .m4a, .flac)
                </span>
              )}
            </div>

            {/* Playback & Rehearsal Recording Controls */}
            <div data-tour="modal-accomp-transport" className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={!hasTrack}
                onClick={handleRestart}
                className="p-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-slate-200 border border-booth-700 disabled:opacity-40"
                title="Restart track from 0:00"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={!hasTrack}
                onClick={handleTogglePlay}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-40 ${
                  isPlaying
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-booth-700 hover:bg-booth-600 text-white'
                }`}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              {!isRecording ? (
                <button
                  type="button"
                  disabled={!hasTrack}
                  onClick={handleStartRecording}
                  className="px-3 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/60 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-40"
                  title="Record Rehearsal — Play track and shift slides when lyrics enter to save cue timestamps"
                >
                  <Circle className="w-3 h-3 fill-rose-400 text-rose-400" />
                  <span>Record Rehearsal</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopAndSaveRecording}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 animate-pulse"
                >
                  <Square className="w-3 h-3 fill-white" />
                  <span>Stop & Save ({draftCues.length})</span>
                </button>
              )}

              {hasTrack && (
                <button
                  type="button"
                  onClick={handleStampCurrentSlide}
                  className="px-2.5 py-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 border border-booth-700 text-emerald-300 text-xs font-semibold flex items-center gap-1"
                  title="Stamp current slide at current track timestamp"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Stamp Cue</span>
                </button>
              )}

              <div className="hidden sm:flex items-center gap-1.5 pl-1">
                <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-20 accent-amber-500 cursor-pointer"
                  aria-label="Backing track volume"
                />
              </div>
            </div>
          </div>

          {/* Timeline Scrubber with Cue Markers */}
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-slate-300 w-11 text-right shrink-0">
              {formatAccompanimentTime(currentTime)}
            </span>

            <div className="relative flex-1 h-5 flex items-center">
              <div className="absolute inset-x-0 h-1.5 bg-booth-800 rounded-full overflow-hidden pointer-events-none">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    isRecording
                      ? 'bg-rose-500'
                      : mode === 'rehearsed'
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'
                  }`}
                  style={{
                    width: duration > 0 ? `${Math.min(100, (currentTime / duration) * 100)}%` : '0%',
                  }}
                />
              </div>

              {/* Cue Marker Ticks */}
              {duration > 0 &&
                displayedCues.map((cue, idx) => {
                  const leftPct = Math.max(0, Math.min(100, (cue.timeSec / duration) * 100));
                  return (
                    <span
                      key={`${cue.slideIndex}-${cue.timeSec}-${idx}`}
                      className="absolute top-0.5 w-1 h-4 rounded-full bg-emerald-400/90 pointer-events-none"
                      style={{ left: `calc(${leftPct}% - 2px)` }}
                    />
                  );
                })}

              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.05}
                disabled={!hasTrack || duration <= 0}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="relative z-10 w-full opacity-0 cursor-pointer h-5"
                aria-label="Seek backing track timeline"
              />
            </div>

            <span className="text-[11px] font-mono text-slate-400 w-11 shrink-0">
              {formatAccompanimentTime(duration)}
            </span>

            {/* Live Status Pill */}
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-booth-850 border border-booth-700 text-[11px] shrink-0">
              {isRecording ? (
                <>
                  <Radio className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                  <span className="text-rose-200 font-semibold">
                    Recording — press Space / click slide on lyric entry
                  </span>
                </>
              ) : mode === 'rehearsed' && nextCueInfo ? (
                <>
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-200 font-semibold">
                    Next:{' '}
                    {arrangedSlides[nextCueInfo.cue.slideIndex]?.tag ||
                      `Slide ${nextCueInfo.cue.slideIndex + 1}`}{' '}
                    in {nextCueInfo.secondsRemaining.toFixed(1)}s
                  </span>
                </>
              ) : mode === 'rehearsed' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-slate-300">
                    {savedCues.length > 0
                      ? `Auto-advance armed (${savedCues.length} cues)`
                      : 'Record rehearsal cues to enable auto-shift'}
                  </span>
                </>
              ) : (
                <span className="text-amber-300 font-medium">
                  Manual Mode — Space / → shifts slides
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left 8 Cols: Active Slide Monitor + Clickable Slide Grid */}
          <div className="lg:col-span-8 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-booth-800 overflow-y-auto p-4 gap-4">
            {/* Active Slide Stage Preview */}
            <div className="rounded-xl bg-gradient-to-br from-booth-950 via-slate-950 to-booth-900 border border-booth-700 p-5 flex flex-col gap-4 shadow-inner">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                    {activeSlide?.tag || `Slide ${selectedSlideIndex + 1}`}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    Slide {selectedSlideIndex + 1} of {arrangedSlides.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={selectedSlideIndex <= 0}
                    onClick={() => navigateToSlide(selectedSlideIndex - 1)}
                    className="px-2.5 py-1 rounded-lg bg-booth-800 hover:bg-booth-700 text-slate-200 border border-booth-700 text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedSlideIndex >= arrangedSlides.length - 1}
                    onClick={() => navigateToSlide(selectedSlideIndex + 1)}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center gap-1 disabled:opacity-40"
                  >
                    <span>{isRecording ? 'Next & Stamp' : 'Next'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="min-h-[140px] flex flex-col items-center justify-center text-center px-3 py-4">
                {activeSlide && activeSlide.lines.length > 0 ? (
                  activeSlide.lines.map((line, i) => (
                    <p
                      key={i}
                      className="text-lg sm:text-2xl font-bold text-white leading-relaxed drop-shadow"
                    >
                      {line}
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-slate-500 italic">No lyrics on this slide</p>
                )}
              </div>
            </div>

            {/* Slide Deck Grid */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Song Slides ({arrangedSlides.length}) — Click or press Space / 1-9
                </span>
                {isRecording && (
                  <span className="text-[11px] font-semibold text-rose-300">
                    Clicking any slide stamps its cue time
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {arrangedSlides.map((slide, idx) => {
                  const isCurrent = idx === selectedSlideIndex;
                  const cueTimes = displayedCues.filter((c) => c.slideIndex === idx);
                  return (
                    <button
                      key={`${slide.id}-${idx}`}
                      type="button"
                      onClick={() => navigateToSlide(idx)}
                      className={`text-left p-2.5 rounded-xl border transition flex flex-col gap-1.5 ${
                        isCurrent
                          ? isRecording
                            ? 'bg-rose-950/50 border-rose-500 ring-1 ring-rose-500/60'
                            : 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-booth-850 hover:bg-booth-800 border-booth-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            isCurrent
                              ? isRecording
                                ? 'bg-rose-500 text-white'
                                : 'bg-amber-500 text-black'
                              : 'bg-booth-800 text-amber-300'
                          }`}
                        >
                          {idx + 1}. {slide.tag || `Slide ${idx + 1}`}
                        </span>
                        {cueTimes.length > 0 && (
                          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                            {formatAccompanimentTime(cueTimes[0].timeSec)}
                            {cueTimes.length > 1 ? ` +${cueTimes.length - 1}` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-200 line-clamp-2 leading-snug">
                        {slide.lines.join(' / ') || '(Instrumental / Empty)'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Recorded Cues Timeline */}
          <div data-tour="modal-accomp-cues" className="lg:col-span-4 flex flex-col min-h-0 bg-booth-950/60">
            <div className="px-4 py-3 border-b border-booth-800 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Recorded Timeline Cues ({displayedCues.length})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Click a cue to jump there; fine-tune timing by ±0.5s
                </p>
              </div>
              {!isRecording && savedCues.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCues}
                  className="px-2 py-1 rounded bg-booth-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 border border-booth-700 text-[11px] font-semibold"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {displayedCues.length === 0 ? (
                <div className="p-4 rounded-xl bg-booth-900/80 border border-dashed border-booth-700 text-xs text-slate-400 space-y-2">
                  <p className="font-semibold text-slate-200">How Rehearsed Auto-Shift works:</p>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                    <li>
                      Click <strong className="text-amber-300">Attach Audio</strong> to load your
                      instrumental or backing track.
                    </li>
                    <li>
                      Press <strong className="text-rose-300">Record Rehearsal</strong> — the track
                      starts playing.
                    </li>
                    <li>
                      Press <strong className="text-white">Space / →</strong> (or click slides) right
                      when each verse/chorus enters.
                    </li>
                    <li>
                      Press <strong className="text-rose-300">Stop & Save</strong>. Next time you play
                      in <strong className="text-emerald-300">Rehearsed</strong> mode, slides shift
                      automatically at those timestamps!
                    </li>
                  </ol>
                </div>
              ) : (
                displayedCues.map((cue, idx) => {
                  const slide = arrangedSlides[cue.slideIndex];
                  const isActiveCue = activeCueResolution?.cueIndex === idx;
                  return (
                    <div
                      key={`${cue.slideIndex}-${cue.timeSec}-${idx}`}
                      className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                        isActiveCue
                          ? 'bg-emerald-950/60 border-emerald-500/70'
                          : 'bg-booth-900 border-booth-800 hover:border-booth-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!isRecording) {
                            handleSeek(cue.timeSec);
                          }
                          setSelectedSlideIndex(
                            Math.max(0, Math.min(cue.slideIndex, Math.max(0, arrangedSlides.length - 1)))
                          );
                        }}
                        className="min-w-0 flex-1 text-left flex items-center gap-2.5"
                      >
                        <span className="px-2 py-1 rounded bg-booth-850 border border-booth-700 font-mono text-[11px] font-bold text-emerald-300 shrink-0">
                          {formatAccompanimentTime(cue.timeSec)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100 truncate">
                            {cue.slideIndex + 1}. {slide?.tag || `Slide ${cue.slideIndex + 1}`}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {slide?.lines?.[0] || '(No lyrics)'}
                          </div>
                        </div>
                      </button>

                      {!isRecording && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleNudgeCue(idx, -0.5)}
                            className="p-1 rounded bg-booth-850 hover:bg-booth-700 text-slate-300 border border-booth-700"
                            title="Shift cue 0.5s earlier"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeCue(idx, 0.5)}
                            className="p-1 rounded bg-booth-850 hover:bg-booth-700 text-slate-300 border border-booth-700"
                            title="Shift cue 0.5s later"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCue(idx)}
                            className="p-1 rounded bg-booth-850 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-booth-700"
                            title="Delete cue"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
