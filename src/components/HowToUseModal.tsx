import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  ListMusic,
  Monitor,
  MousePointerClick,
  Music,
  Pause,
  Play,
  QrCode,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Type,
  Wifi,
  X,
} from 'lucide-react';
import { PC_TOUR_TOPICS, PcTourTopicId } from './LiveInterfaceTourOverlay';

interface HowToUseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAndroidSetup?: () => void;
  onStartLiveTour?: (topicId?: PcTourTopicId) => void;
  platform?: 'pc' | 'android';
}

type GuideTab = 'tour' | 'elements' | 'workflows' | 'android-connect';

interface SceneStepInfo {
  title: string;
  subtitle: string;
}

const SCENE_TITLES: Array<{ id: number; label: string; badge: string }> = [
  { id: 0, label: '1. App Layout Map', badge: 'PC' },
  { id: 1, label: '2. Go Live & Panic Keys', badge: 'PC' },
  { id: 2, label: '3. QR & Scan PC Connect', badge: 'PC + Android' },
  { id: 3, label: '4. Android Control & Add', badge: 'Android' },
  { id: 4, label: '5. Dual Bible Display', badge: 'NEW' },
  { id: 5, label: '6. Accompaniment & Drag-Drop', badge: 'NEW' },
];

export const HowToUseModal: React.FC<HowToUseModalProps> = ({
  isOpen,
  onClose,
  onOpenAndroidSetup,
  onStartLiveTour,
  platform = 'pc',
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('tour');
  const [sceneIndex, setSceneIndex] = useState<number>(platform === 'android' ? 2 : 0);
  const [stepTick, setStepTick] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) return;
    setSceneIndex(platform === 'android' ? 2 : 0);
    setStepTick(0);
    setIsPlaying(true);
  }, [isOpen, platform]);

  // Auto-advance animated step inside current scene (and cycle cleanly when playing)
  useEffect(() => {
    if (!isOpen || activeTab !== 'tour' || !isPlaying) return;
    const timer = window.setInterval(() => {
      setStepTick((prev) => {
        if (prev >= 3) {
          setSceneIndex((s) => (s + 1) % SCENE_TITLES.length);
          return 0;
        }
        return prev + 1;
      });
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isOpen, activeTab, isPlaying]);

  if (!isOpen) return null;

  const scene0Steps: SceneStepInfo[] = [
    {
      title: 'Top Control Bar',
      subtitle:
        'Dropdown Menus (File, Output, View, Tools, Help), Panic Buttons [B/L/C], 2nd & 3rd Screen launchers, and the Android APK + QR button.',
    },
    {
      title: 'Left Resource Library (Songs • Bible • Media • Themes)',
      subtitle:
        'Search worship songs or offline 66-book Bible verses, pick motion backgrounds, play worship pads, or edit projection themes.',
    },
    {
      title: 'Center Preview, Live & Program Monitors',
      subtitle:
        'Inspect songs safely in Preview, double-click to project Live, and monitor the exact 2nd Screen output (with Song Title & Book Chapter:Verse).',
    },
    {
      title: 'Right Service Schedule & Countdown Alerts',
      subtitle:
        'Build your ordered Run-of-Show playlist, reorder items, save/load schedule files, start service countdown timers, and send Stage Alerts.',
    },
  ];

  const scene1Steps: SceneStepInfo[] = [
    {
      title: 'Step 1 — Click a Song or Verse to Preview Safely',
      subtitle:
        'Single-clicking any song lets you inspect lyrics and verses in Preview without changing what the congregation currently sees.',
    },
    {
      title: 'Step 2 — Double-Click or Press "Go Live" to Project',
      subtitle:
        'Only the active slide highlights green (ON AIR). Your 2nd Monitor displays lyrics cleanly along with the Song Title or Book Chapter:Verse.',
    },
    {
      title: 'Step 3 — Emergency Panic [B] Blackout & [L] Logo',
      subtitle:
        'Press [B] to black out the screen instantly, or [L] to display your Sanctuary Logo during transitions and altar calls.',
    },
    {
      title: 'Step 4 — [C] Clear Text & [Esc] Restore',
      subtitle:
        'Press [C] to hide lyrics while keeping motion backgrounds playing, or [Esc] to restore normal live projection immediately.',
    },
  ];

  const scene2Steps: SceneStepInfo[] = [
    {
      title: 'Step 1 — Open "Android APK" on Windows & Scan QR',
      subtitle:
        'Click Android APK in the top-right bar. Scan the QR code with your phone camera (on the same Wi-Fi) or download the .apk directly.',
    },
    {
      title: 'Step 2 — Allow Firewall & Same Wi-Fi Check',
      subtitle:
        'Keep both devices on the same Wi-Fi network. Click "Allow Port in Windows Firewall" and accept the Windows admin prompt once.',
    },
    {
      title: 'Step 3 — Tap "Scan PC" on Android 3rd Monitor',
      subtitle:
        'Native UDP broadcast and multi-threaded Wi-Fi scanning automatically locate your laptop in seconds (or enter PC IP manually).',
    },
    {
      title: 'Step 4 — Connected Notification on Both PC & Android!',
      subtitle:
        'As soon as the link locks in, both Windows Studio and Android show a green "Connected" notification banner and sync live.',
    },
  ];

  const scene3Steps: SceneStepInfo[] = [
    {
      title: 'Step 1 — Stage Confidence 3rd Monitor View',
      subtitle:
        'Worship leaders & band see large ON AIR lyrics, chord charts, UP NEXT slide, service countdown timer, and clock.',
    },
    {
      title: 'Step 2 — Tap "NEXT SLIDE" or Any Slide Card',
      subtitle:
        'Control the Windows PC and 2nd Monitor projector wirelessly from anywhere in the sanctuary with zero-latency Wi-Fi commands.',
    },
    {
      title: 'Step 3 — Open "Song / Bible" Tab to Add to Schedule',
      subtitle:
        'Pick any Book, Chapter & Verse (or search/create a Song) on Android and tap + Schedule or Go Live.',
    },
    {
      title: 'Step 4 — Instant Sync Straight to PC Schedule & Projector',
      subtitle:
        'Your newly added Bible passage or worship song appears in the PC Service Schedule immediately and projects live to the 2nd Monitor!',
    },
  ];

  const scene4Steps: SceneStepInfo[] = [
    {
      title: 'Step 1 — Open Bible Tab & Select Primary Translation',
      subtitle:
        'Pick your main Scripture translation (such as NIV, KJV, ESV, or NASB) in the first dropdown at the top of the Bible tab.',
    },
    {
      title: 'Step 2 — Enable "+ 2nd" Secondary Translation (e.g. + TLAB 1905)',
      subtitle:
        'Switch the second dropdown from "+ 2nd: Off" to "+ TLAB 1905" (or "+ MBB 1901"). Every verse card immediately previews both translations stacked together.',
    },
    {
      title: 'Step 3 — Search Passage & Click + Schedule or Go Live',
      subtitle:
        'Type a reference like "John 3:16" (or Shift+Click / Select Range for multiple verses), then click + Schedule or Go Live (or double-click any verse).',
    },
    {
      title: 'Step 4 — Stacked Dual-Bible Projection on 2nd & 3rd Screens',
      subtitle:
        'Both translations project cleanly at once: Primary on top in white, Secondary below in italic gold, with combined label "John 3:16 (NIV + TLAB 1905)". Set "+ 2nd: Off" anytime to return to single-Bible mode.',
    },
  ];

  const scene5Steps: SceneStepInfo[] = [
    {
      title: 'Step 1 — Click "Accomp" on Any Song Card',
      subtitle:
        'Open Accompaniment & Rehearsal Studio straight from any song in your Song List. Single-click a song for Preview, or double-click a song to go Live.',
    },
    {
      title: 'Step 2 — Drag & Drop or Attach Backing Audio',
      subtitle:
        'Attach or drag & drop .mp3, .wav, .aac, .m4a, or .flac files onto the studio modal to store backing tracks offline per song.',
    },
    {
      title: 'Step 3 — Record Rehearsal Cues with Space / →',
      subtitle:
        'Click Record Rehearsal and press Space / → (or click slides) as each lyric enters, then press Stop & Save (or click Stamp Cue anytime).',
    },
    {
      title: 'Step 4 — Auto-Shift in Rehearsed Mode & Drag-Drop Media',
      subtitle:
        'In Rehearsed mode, slides shift automatically at recorded cue timestamps (with ±0.5s fine-tuning). Outside the studio, drag & drop photos, videos, or audio onto Media or Audio/Pad.',
    },
  ];

  const allStepLists = [scene0Steps, scene1Steps, scene2Steps, scene3Steps, scene4Steps, scene5Steps];
  const currentStepInfo = allStepLists[sceneIndex][stepTick % 4];

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center p-2.5 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] bg-booth-900 border-2 border-amber-500/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-booth-950 via-booth-900 to-sky-950/40 border-b border-booth-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-black text-white text-sm sm:text-base truncate">
                FreeWorship Tour Center &amp; How to Use Guide
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                All animated video tours, live on-interface voice tours, UI map, and workflow guides in one place
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onStartLiveTour && (
              <button
                type="button"
                onClick={() => onStartLiveTour('essentials')}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Live UI Tour (Voice)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-booth-800 text-slate-400 hover:text-white flex items-center justify-center transition"
              title="Close Guide"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-2 bg-booth-950 border-b border-booth-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('tour')}
            className={`px-3 py-2 rounded-t-lg text-xs font-bold border-b-2 flex items-center gap-1.5 transition shrink-0 ${
              activeTab === 'tour'
                ? 'border-amber-400 text-amber-300 bg-booth-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>All Video &amp; Live Tours</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('elements')}
            className={`px-3 py-2 rounded-t-lg text-xs font-bold border-b-2 flex items-center gap-1.5 transition shrink-0 ${
              activeTab === 'elements'
                ? 'border-amber-400 text-amber-300 bg-booth-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>UI Map &amp; Elements</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('workflows')}
            className={`px-3 py-2 rounded-t-lg text-xs font-bold border-b-2 flex items-center gap-1.5 transition shrink-0 ${
              activeTab === 'workflows'
                ? 'border-emerald-400 text-emerald-300 bg-booth-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>PC &amp; Android Workflows</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('android-connect')}
            className={`px-3 py-2 rounded-t-lg text-xs font-bold border-b-2 flex items-center gap-1.5 transition shrink-0 ${
              activeTab === 'android-connect'
                ? 'border-sky-400 text-sky-300 bg-booth-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Connect Android to PC</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs text-slate-200 leading-relaxed">
          {/* ================= TAB 1: ANIMATED INTERACTIVE VISUAL TOUR ================= */}
          {activeTab === 'tour' && (
            <div className="space-y-3.5">
              {/* Live On-Interface Topic Tour Launcher (PC Desktop) */}
              {onStartLiveTour && platform === 'pc' && (
                <div className="bg-gradient-to-br from-emerald-950/50 via-booth-950 to-sky-950/35 border border-emerald-500/40 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Live On-Interface Voice Tours (Choose a Topic)</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Spotlights real buttons, opens tabs/modals automatically, and narrates step by step.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {PC_TOUR_TOPICS.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => onStartLiveTour(topic.id)}
                        className={`p-2.5 rounded-lg bg-booth-900/90 hover:bg-booth-800 border text-left flex flex-col justify-between gap-1.5 transition group ${
                          topic.badge === 'New'
                            ? 'border-emerald-500/60 hover:border-emerald-400'
                            : 'border-booth-700 hover:border-amber-400/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-black text-white group-hover:text-amber-300 leading-tight">
                            {topic.shortLabel}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {topic.badge === 'New' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black text-[9px] font-black uppercase">
                                NEW
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase">
                              {topic.steps.length}
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                          {topic.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Scene Selector Pills + Playback Controls */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {SCENE_TITLES.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setSceneIndex(sc.id);
                        setStepTick(0);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 transition ${
                        sceneIndex === sc.id
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                          : 'bg-booth-950 text-slate-300 border-booth-700 hover:border-slate-500'
                      }`}
                    >
                      <span>{sc.label}</span>
                      <span
                        className={`px-1 py-0.2 text-[9px] font-black uppercase ${
                          sceneIndex === sc.id
                            ? 'bg-black/20 text-slate-950'
                            : 'bg-booth-800 text-amber-300'
                        }`}
                      >
                        {sc.badge}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-booth-950 border border-booth-800 p-1">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="px-2 py-1 bg-booth-850 hover:bg-booth-800 text-amber-300 font-bold text-[11px] flex items-center gap-1"
                    title={isPlaying ? 'Pause Auto-Play' : 'Resume Auto-Play'}
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStepTick((t) => (t + 3) % 4)}
                    className="p-1 bg-booth-850 hover:bg-booth-800 text-slate-300"
                    title="Previous Step"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStepTick((t) => (t + 1) % 4)}
                    className="p-1 bg-booth-850 hover:bg-booth-800 text-slate-300"
                    title="Next Step"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Animated Visual Stage Canvas */}
              <div className="bg-black border-2 border-booth-700 p-3 sm:p-4 space-y-3 shadow-inner">
                {/* SCENE 0: UI LAYOUT MAP SPOTLIGHT */}
                {sceneIndex === 0 && (
                  <div className="space-y-2.5">
                    {/* Top Control Bar */}
                    <div
                      onClick={() => {
                        setStepTick(0);
                        setIsPlaying(false);
                      }}
                      className={`p-2 border-2 transition-all duration-300 cursor-pointer flex items-center justify-between gap-2 text-[10px] ${
                        stepTick === 0
                          ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/20 scale-[1.01]'
                          : 'border-booth-800 bg-booth-900/90 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-slate-200">
                        <span className="text-cyan-400 font-black">FREEWORSHIP</span>
                        <span className="px-1.5 py-0.5 bg-booth-800">File</span>
                        <span className="px-1.5 py-0.5 bg-booth-800">Output</span>
                        <span className="px-1.5 py-0.5 bg-booth-800">View</span>
                        <span className="px-1.5 py-0.5 bg-booth-800">Tools</span>
                        <span className="px-1.5 py-0.5 bg-emerald-500/25 text-emerald-300 border border-emerald-500/50">
                          Help
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="px-1.5 py-0.5 bg-red-600/30 border border-red-500/50 text-red-200 font-bold">
                          Blackout [B]
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-500/30 border border-amber-500/50 text-amber-200 font-bold">
                          Logo [L]
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                          2nd Screen
                        </span>
                        <span className="px-1.5 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold">
                          Android APK
                        </span>
                      </div>
                    </div>

                    {/* 3-Column Booth Body */}
                    <div className="grid grid-cols-12 gap-2.5 min-h-[210px]">
                      {/* Left Library */}
                      <div
                        onClick={() => {
                          setStepTick(1);
                          setIsPlaying(false);
                        }}
                        className={`col-span-3 border-2 p-2.5 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
                          stepTick === 1
                            ? 'border-emerald-400 bg-emerald-500/10 shadow-lg shadow-emerald-500/20 scale-[1.02]'
                            : 'border-booth-800 bg-booth-900/80 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-black uppercase text-emerald-300">
                            Left Library
                          </div>
                          <div className="grid grid-cols-2 gap-1 text-[9px] font-bold">
                            <span className="p-1 bg-amber-500 text-black text-center">Songs</span>
                            <span className="p-1 bg-booth-800 text-slate-300 text-center">Bible</span>
                            <span className="p-1 bg-booth-800 text-slate-300 text-center">Media</span>
                            <span className="p-1 bg-booth-800 text-slate-300 text-center">Themes</span>
                          </div>
                          <div className="p-1.5 bg-booth-950 border border-booth-800 text-[9px] text-slate-300 space-y-1">
                            <div className="truncate font-bold text-white">♪ Amazing Grace</div>
                            <div className="truncate text-slate-400">♪ Great Is Thy...</div>
                            <div className="truncate text-emerald-300">John 3:16 (KJV)</div>
                          </div>
                        </div>
                        <div className="text-[9px] text-emerald-300 font-bold flex items-center gap-1">
                          <MousePointerClick className="w-3 h-3" />
                          <span>Click = Preview • 2x = Live</span>
                        </div>
                      </div>

                      {/* Center Workspace */}
                      <div
                        onClick={() => {
                          setStepTick(2);
                          setIsPlaying(false);
                        }}
                        className={`col-span-6 border-2 p-2.5 flex flex-col justify-between gap-2 transition-all duration-300 cursor-pointer ${
                          stepTick === 2
                            ? 'border-sky-400 bg-sky-500/10 shadow-lg shadow-sky-500/20 scale-[1.01]'
                            : 'border-booth-800 bg-booth-900/80 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="grid grid-cols-2 gap-2 flex-1">
                          <div className="border border-amber-500/50 bg-booth-950 p-2 space-y-1">
                            <div className="text-[9px] font-black text-amber-400 uppercase">
                              Preview Deck
                            </div>
                            <div className="p-1.5 bg-amber-500/15 border border-amber-400 text-[9px] text-white">
                              Verse 1 • Safe Check
                            </div>
                            <div className="p-1.5 bg-booth-900 border border-booth-800 text-[9px] text-slate-400">
                              Chorus
                            </div>
                          </div>
                          <div className="border border-emerald-500/60 bg-booth-950 p-2 space-y-1">
                            <div className="text-[9px] font-black text-emerald-400 uppercase">
                              Live Deck
                            </div>
                            <div className="p-1.5 bg-emerald-500/25 border-2 border-emerald-400 text-[9px] text-white font-bold">
                              ON AIR • Verse 1
                            </div>
                            <div className="p-1.5 bg-booth-900 border border-booth-800 text-[9px] text-slate-400">
                              Verse 2 (No Highlight)
                            </div>
                          </div>
                        </div>

                        <div className="border border-emerald-500/40 bg-gradient-to-r from-slate-900 to-sky-950/60 p-2 flex items-center justify-between">
                          <div>
                            <div className="text-[9px] font-black text-emerald-300 uppercase">
                              Program Live Output (2nd Screen)
                            </div>
                            <div className="text-[10px] text-white font-bold">
                              ♪ Amazing Grace • Verse 1
                            </div>
                          </div>
                          <Monitor className="w-5 h-5 text-emerald-400" />
                        </div>
                      </div>

                      {/* Right Schedule */}
                      <div
                        onClick={() => {
                          setStepTick(3);
                          setIsPlaying(false);
                        }}
                        className={`col-span-3 border-2 p-2.5 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
                          stepTick === 3
                            ? 'border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/20 scale-[1.02]'
                            : 'border-booth-800 bg-booth-900/80 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-black uppercase text-amber-300">
                            Right Schedule
                          </div>
                          <div className="space-y-1 text-[9px]">
                            <div className="p-1 bg-booth-950 border border-emerald-500 text-white font-bold truncate">
                              1. Amazing Grace
                            </div>
                            <div className="p-1 bg-booth-950 border border-booth-800 text-slate-300 truncate">
                              2. Psalms 23:1–6
                            </div>
                            <div className="p-1 bg-booth-950 border border-booth-800 text-slate-400 truncate">
                              3. Sermon Notes
                            </div>
                          </div>
                        </div>
                        <div className="p-1.5 bg-booth-950 border border-booth-800 text-[9px] text-amber-300 font-mono text-center">
                          Timer 05:00 • Alerts
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SCENE 1: PC LIVE PROJECTION & PANIC CONTROLS */}
                {sceneIndex === 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center min-h-[245px]">
                    {/* Simulated Operator Click Panel */}
                    <div className="md:col-span-5 bg-booth-900 border border-booth-700 p-3 space-y-2.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Operator Control Demo
                      </div>

                      <div
                        className={`p-2 border transition-all duration-300 ${
                          stepTick === 0
                            ? 'border-amber-400 bg-amber-500/15 animate-fw-tap'
                            : 'border-booth-800 bg-booth-950'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-amber-300">1. Preview Song Slide</span>
                          <Eye className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <p className="text-[10px] text-slate-300 mt-0.5">
                          Amazing grace how sweet the sound...
                        </p>
                      </div>

                      <div
                        className={`p-2 border flex items-center justify-between transition-all duration-300 ${
                          stepTick === 1
                            ? 'border-emerald-400 bg-emerald-500/20 animate-fw-tap'
                            : 'border-booth-800 bg-booth-950'
                        }`}
                      >
                        <span className="text-[10px] font-black text-emerald-300">
                          2. Double-Click / Go Live
                        </span>
                        <span className="px-2 py-0.5 bg-emerald-500 text-black font-black text-[9px]">
                          ON AIR
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1 text-[9px] font-black text-center">
                        <div
                          className={`p-1.5 border transition-all ${
                            stepTick === 2
                              ? 'bg-red-600 text-white border-red-300 animate-pulse'
                              : 'bg-booth-950 text-slate-400 border-booth-800'
                          }`}
                        >
                          <EyeOff className="w-3 h-3 mx-auto mb-0.5" />
                          [B]
                        </div>
                        <div
                          className={`p-1.5 border transition-all ${
                            stepTick === 2
                              ? 'bg-amber-500 text-black border-amber-200 animate-pulse'
                              : 'bg-booth-950 text-slate-400 border-booth-800'
                          }`}
                        >
                          <Sparkles className="w-3 h-3 mx-auto mb-0.5" />
                          [L]
                        </div>
                        <div
                          className={`p-1.5 border transition-all ${
                            stepTick === 3
                              ? 'bg-sky-500 text-black border-sky-200 animate-pulse'
                              : 'bg-booth-950 text-slate-400 border-booth-800'
                          }`}
                        >
                          <Type className="w-3 h-3 mx-auto mb-0.5" />
                          [C]
                        </div>
                        <div
                          className={`p-1.5 border transition-all ${
                            stepTick === 3
                              ? 'bg-emerald-500 text-black border-emerald-200'
                              : 'bg-booth-950 text-slate-400 border-booth-800'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3 mx-auto mb-0.5" />
                          [Esc]
                        </div>
                      </div>
                    </div>

                    {/* Arrow Link */}
                    <div className="md:col-span-1 flex justify-center">
                      <ArrowRight
                        className={`w-6 h-6 transition-transform duration-300 ${
                          stepTick >= 1 ? 'text-emerald-400 translate-x-1' : 'text-slate-600'
                        }`}
                      />
                    </div>

                    {/* Simulated 2nd Monitor Projector Screen */}
                    <div className="md:col-span-6 relative h-[210px] border-2 border-emerald-500/70 bg-gradient-to-br from-slate-900 via-sky-950 to-amber-950/60 p-4 flex flex-col justify-center items-center text-center overflow-hidden shadow-2xl">
                      {/* Song Title / Reference Badge */}
                      {stepTick !== 2 && (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-black/55 border border-white/20 text-[10px] font-bold text-white flex items-center gap-1">
                          <Music className="w-3 h-3 text-amber-400" />
                          <span>Amazing Grace (Chains Are Gone)</span>
                        </div>
                      )}

                      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-black text-emerald-300 uppercase">
                        2nd Monitor Output
                      </div>

                      {stepTick === 0 && (
                        <div className="text-slate-400 text-xs italic animate-fade-in">
                          Previous Slide Still Showing Safely...
                        </div>
                      )}

                      {stepTick === 1 && (
                        <div className="space-y-1 animate-fade-in">
                          <p className="text-sm sm:text-base font-black text-white drop-shadow">
                            Amazing grace how sweet the sound
                          </p>
                          <p className="text-sm sm:text-base font-black text-white drop-shadow">
                            That saved a wretch like me
                          </p>
                        </div>
                      )}

                      {stepTick === 2 && (
                        <div className="space-y-2 animate-fade-in">
                          <div className="w-12 h-12 mx-auto bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center">
                            <Sparkles className="w-6 h-6 text-amber-300 animate-spin" />
                          </div>
                          <div className="text-xs font-black tracking-widest text-amber-300 uppercase">
                            LOGO MODE ACTIVE [L] / BLACKOUT [B]
                          </div>
                        </div>
                      )}

                      {stepTick === 3 && (
                        <div className="space-y-1.5 animate-fade-in">
                          <div className="text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                            Background Motion Playing • Lyrics Cleared [C] → Restored [Esc]
                          </div>
                          <p className="text-sm font-black text-emerald-200">
                            I once was lost, but now am found
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SCENE 2: QR CODE & ANDROID WI-FI CONNECTION */}
                {sceneIndex === 2 && (
                  <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center min-h-[245px]">
                    {/* Windows Laptop Card */}
                    <div className="md:col-span-4 bg-booth-900 border-2 border-sky-500/60 p-3 space-y-2 relative">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-sky-300 flex items-center gap-1">
                          <Monitor className="w-3.5 h-3.5" /> Windows PC Host
                        </span>
                        <span className="text-[9px] font-mono text-amber-300">192.168.1.50:5174</span>
                      </div>

                      <div className="p-2 bg-booth-950 border border-booth-800 flex items-center justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold text-emerald-300">
                            1. Click Android APK
                          </div>
                          <div className="text-[9px] text-slate-400">
                            Scan QR or Allow Firewall
                          </div>
                        </div>
                        <div
                          className={`p-1.5 bg-white transition-transform duration-300 ${
                            stepTick === 0 ? 'scale-110 ring-2 ring-emerald-400' : ''
                          }`}
                        >
                          <QrCode className="w-8 h-8 text-black" />
                        </div>
                      </div>

                      <div
                        className={`p-1.5 border text-[9px] font-bold flex items-center gap-1.5 ${
                          stepTick === 1
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-booth-950 border-booth-800 text-slate-400'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>TCP 5174/5173 + UDP 41234 Allowed</span>
                      </div>

                      {stepTick === 3 && (
                        <div className="p-1.5 bg-emerald-950 border border-emerald-400 text-emerald-200 text-[10px] font-black flex items-center gap-1.5 animate-fade-in">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>3rd Monitor (Android) Connected!</span>
                        </div>
                      )}
                    </div>

                    {/* Animated Wi-Fi & UDP Discovery Bridge */}
                    <div className="md:col-span-3 flex flex-col items-center justify-center gap-2 py-2">
                      <div className="relative flex items-center justify-center">
                        <div
                          className={`absolute w-10 h-10 rounded-full border-2 border-emerald-400 ${
                            stepTick >= 1 ? 'animate-fw-radar' : 'opacity-0'
                          }`}
                        />
                        <div className="w-9 h-9 bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-emerald-300">
                          <Wifi className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Packet Bar */}
                      <div className="w-full h-2 bg-booth-900 border border-booth-700 overflow-hidden relative">
                        <div
                          className={`h-full w-1/3 bg-gradient-to-r from-amber-400 to-emerald-400 ${
                            stepTick >= 2 ? 'animate-fw-packet' : 'opacity-30'
                          }`}
                        />
                      </div>

                      <div className="text-[9px] font-mono uppercase tracking-wider text-center text-emerald-300 font-bold">
                        {stepTick === 0 && 'QR -> Download APK'}
                        {stepTick === 1 && 'Same Wi-Fi + Firewall'}
                        {stepTick === 2 && 'UDP Discover + Scan...'}
                        {stepTick === 3 && '0ms Live Sync Active!'}
                      </div>
                    </div>

                    {/* Android Phone Card */}
                    <div className="md:col-span-4 bg-booth-900 border-2 border-amber-500/60 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1">
                          <Smartphone className="w-3.5 h-3.5" /> Android 3rd Monitor
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-bold ${
                            stepTick === 3
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {stepTick === 3 ? 'LIVE SYNCED' : 'CONNECTING'}
                        </span>
                      </div>

                      <div className="p-2 bg-booth-950 border border-booth-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-amber-300">
                          {stepTick >= 2 ? '192.168.1.50:5174' : 'PC IP...'}
                        </span>
                        <span
                          className={`px-2 py-1 text-[9px] font-black transition-all ${
                            stepTick === 2
                              ? 'bg-emerald-500 text-black animate-fw-tap'
                              : 'bg-booth-800 text-emerald-300'
                          }`}
                        >
                          Scan PC
                        </span>
                      </div>

                      {stepTick === 3 ? (
                        <div className="p-2 bg-emerald-950 border border-emerald-400 text-emerald-200 text-[10px] font-black flex items-center gap-1.5 animate-fade-in">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Successfully Connected to Windows PC!</span>
                        </div>
                      ) : (
                        <div className="p-2 bg-booth-950 border border-booth-800 text-[10px] text-slate-400">
                          Ready for Stage Confidence &amp; Remote Control
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SCENE 3: ANDROID STAGE CONTROL + ADD SONGS/BIBLE */}
                {sceneIndex === 3 && (
                  <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center min-h-[245px]">
                    {/* Android Controller Mockup */}
                    <div className="md:col-span-5 bg-booth-900 border-2 border-emerald-500/60 p-3 space-y-2">
                      <div className="flex items-center justify-between border-b border-booth-800 pb-1.5">
                        <span className="text-[10px] font-black uppercase text-emerald-300">
                          Android 3rd Monitor + Remote
                        </span>
                        <span className="text-[9px] font-mono text-amber-300">Chords: G | C/G</span>
                      </div>

                      <div className="grid grid-cols-4 gap-1 text-[9px] font-bold text-center">
                        <span
                          className={`p-1 border ${
                            stepTick <= 1
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-booth-800 bg-booth-950 text-slate-400'
                          }`}
                        >
                          Slides
                        </span>
                        <span className="p-1 border border-booth-800 bg-booth-950 text-slate-400">
                          Schedule
                        </span>
                        <span
                          className={`p-1 border ${
                            stepTick >= 2
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                              : 'border-booth-800 bg-booth-950 text-slate-400'
                          }`}
                        >
                          Song / Bible
                        </span>
                        <span className="p-1 border border-booth-800 bg-booth-950 text-slate-400">
                          Tools
                        </span>
                      </div>

                      {stepTick <= 1 ? (
                        <div className="space-y-1.5">
                          <div className="p-2 bg-emerald-950/50 border border-emerald-500 text-[10px] text-white font-bold">
                            ON AIR: Amazing grace how sweet the sound
                          </div>
                          <div
                            className={`py-2 text-center font-black text-[10px] bg-emerald-500 text-black ${
                              stepTick === 1 ? 'animate-fw-tap' : ''
                            }`}
                          >
                            TAP: NEXT SLIDE (LIVE) →
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5 animate-fade-in">
                          <div className="p-2 bg-booth-950 border border-emerald-400 text-[10px] text-emerald-200 flex items-center justify-between">
                            <span>John 3:16 (KJV) / New Song</span>
                            <span className="px-1.5 py-0.5 bg-emerald-500 text-black font-black text-[9px] animate-fw-tap">
                              + Schedule / Go Live
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bidirectional Sync Indicator */}
                    <div className="md:col-span-2 flex flex-col items-center justify-center gap-1.5">
                      <div className="w-full h-2 bg-booth-900 border border-booth-700 overflow-hidden relative">
                        <div className="h-full w-1/2 bg-emerald-400 animate-fw-packet" />
                      </div>
                      <span className="text-[9px] font-mono text-emerald-300 font-bold text-center">
                        REMOTE ACTION SYNC
                      </span>
                      <div className="w-full h-2 bg-booth-900 border border-booth-700 overflow-hidden relative">
                        <div className="h-full w-1/2 bg-amber-400 animate-fw-packet-reverse" />
                      </div>
                    </div>

                    {/* PC Schedule & 2nd Monitor Result */}
                    <div className="md:col-span-4 bg-booth-900 border-2 border-amber-500/60 p-3 space-y-2">
                      <div className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1">
                        <Tv className="w-3.5 h-3.5" /> PC Schedule &amp; 2nd Screen
                      </div>
                      <div className="space-y-1 text-[9px]">
                        <div className="p-1.5 bg-booth-950 border border-booth-800 text-slate-300">
                          1. Amazing Grace
                        </div>
                        {stepTick >= 3 && (
                          <div className="p-1.5 bg-emerald-950/60 border border-emerald-400 text-emerald-200 font-bold animate-fade-in">
                            2. John 3:16 (KJV) — Added Live!
                          </div>
                        )}
                      </div>
                      <div className="p-2 bg-black border border-emerald-500/50 text-center">
                        <div className="text-[9px] text-amber-300 font-bold">
                          {stepTick >= 3 ? 'John 3:16 (KJV)' : 'Amazing Grace'}
                        </div>
                        <div className="text-[10px] text-white font-semibold mt-0.5">
                          {stepTick === 0 && 'Verse 1 Showing Live'}
                          {stepTick === 1 && 'Verse 2 Projected Instantly!'}
                          {stepTick === 2 && 'Adding Passage from Phone...'}
                          {stepTick === 3 && 'For God so loved the world...'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SCENE 4: DUAL (BILINGUAL) BIBLE DISPLAY VIDEO TOUR */}
                {sceneIndex === 4 && (
                  <div className="space-y-2.5 min-h-[245px]">
                    {/* Simulated Video Tour Player Progress Strip */}
                    <div className="flex items-center justify-between gap-2 bg-booth-950 border border-booth-800 px-2.5 py-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 bg-emerald-500 text-black font-black text-[9px] uppercase tracking-wider shrink-0">
                          VIDEO TOUR
                        </span>
                        <span className="text-[10px] font-bold text-slate-200 truncate">
                          Dual (Bilingual) Bible Display • Frame {(stepTick % 4) + 1} of 4
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="w-20 sm:w-28 h-1.5 bg-booth-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-500"
                            style={{ width: `${(((stepTick % 4) + 1) / 4) * 100}%` }}
                          />
                        </div>
                        {onStartLiveTour && platform === 'pc' && (
                          <button
                            type="button"
                            onClick={() => onStartLiveTour('dual-bible')}
                            className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[9px] flex items-center gap-1 transition"
                            title="Walk through the live buttons in the Bible tab with voice narration"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>Live Spotlight</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
                      {/* Left 6 cols: Simulated Bible Lookup Bar & Dual-Language Verse Preview */}
                      <div className="md:col-span-6 bg-booth-900 border-2 border-booth-700 p-3 space-y-2.5 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Left Panel • Bible Tab (66 Books Offline)</span>
                          </div>

                          {/* Simulated Primary + Secondary Dropdown + Search Input */}
                          <div className="flex items-center gap-1 text-[10px]">
                            <div
                              onClick={() => {
                                setStepTick(0);
                                setIsPlaying(false);
                              }}
                              className={`px-2 py-1.5 rounded border font-bold cursor-pointer transition ${
                                stepTick === 0
                                  ? 'border-amber-400 bg-amber-500 text-black scale-105 shadow'
                                  : 'border-booth-700 bg-booth-950 text-amber-300'
                              }`}
                            >
                              NIV ▾
                            </div>

                            <div
                              onClick={() => {
                                setStepTick(1);
                                setIsPlaying(false);
                              }}
                              className={`px-2 py-1.5 rounded border font-bold cursor-pointer transition ${
                                stepTick === 1
                                  ? 'border-emerald-400 bg-emerald-500 text-black scale-105 shadow animate-fw-tap'
                                  : stepTick >= 1
                                  ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-300'
                                  : 'border-booth-700 bg-booth-950 text-slate-400'
                              }`}
                            >
                              {stepTick >= 1 ? '+ TLAB 1905 ▾' : '+ 2nd: Off ▾'}
                            </div>

                            <div
                              onClick={() => {
                                setStepTick(2);
                                setIsPlaying(false);
                              }}
                              className={`flex-1 px-2 py-1.5 rounded border font-mono truncate cursor-pointer transition ${
                                stepTick === 2
                                  ? 'border-sky-400 bg-sky-950/50 text-white'
                                  : 'border-booth-700 bg-booth-950 text-slate-300'
                              }`}
                            >
                              {stepTick >= 2 ? 'John 3:16' : 'Search verse or book...'}
                            </div>
                          </div>

                          {/* Simulated Dual Verse Browser Card */}
                          <div className="p-2.5 rounded-lg bg-booth-950 border border-booth-800 space-y-1.5">
                            <div className="flex items-center justify-between text-[9px]">
                              <span className="font-bold text-emerald-300">John 3:16 (NIV)</span>
                              {stepTick >= 2 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                                  ✓ Selected
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-200 leading-snug">
                              For God so loved the world that he gave his one and only Son...
                            </p>
                            {stepTick >= 1 ? (
                              <p className="text-[10px] text-amber-200/95 italic pt-1 border-t border-booth-800 leading-snug animate-fade-in">
                                <span className="not-italic font-bold text-[9px] text-amber-400 mr-1">
                                  [TLAB 1905]
                                </span>
                                Sapagka&apos;t gayon na lamang ang pagsinta ng Dios sa sanglibutan...
                              </p>
                            ) : (
                              <p className="text-[9px] text-slate-500 italic pt-1 border-t border-booth-800">
                                Single-language mode — select &ldquo;+ 2nd&rdquo; to preview secondary translation
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Simulated Schedule / Go Live Action Row */}
                        <div className="flex items-center justify-end gap-1.5">
                          <span
                            className={`px-2 py-1 rounded text-[9px] font-bold border ${
                              stepTick === 2
                                ? 'bg-booth-800 border-amber-400 text-amber-300'
                                : 'bg-booth-950 border-booth-700 text-slate-300'
                            }`}
                          >
                            + John 3:16
                          </span>
                          <span
                            onClick={() => {
                              setStepTick(3);
                              setIsPlaying(false);
                            }}
                            className={`px-2.5 py-1 rounded text-[9px] font-black cursor-pointer transition ${
                              stepTick >= 2
                                ? 'bg-emerald-500 text-black shadow animate-fw-tap'
                                : 'bg-booth-800 text-slate-300'
                            }`}
                          >
                            Go Live →
                          </span>
                        </div>
                      </div>

                      {/* Right 6 cols: Simulated 2nd Screen Projector & 3rd Stage Monitor Output */}
                      <div
                        onClick={() => {
                          setStepTick(3);
                          setIsPlaying(false);
                        }}
                        className={`md:col-span-6 border-2 p-3 flex flex-col justify-between gap-2 cursor-pointer transition ${
                          stepTick === 3
                            ? 'bg-gradient-to-br from-slate-950 via-booth-950 to-emerald-950/35 border-emerald-400 shadow-lg shadow-emerald-500/20'
                            : 'bg-black/90 border-booth-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="font-black uppercase text-emerald-300 flex items-center gap-1">
                            <Tv className="w-3.5 h-3.5" />
                            <span>2nd Screen Projector &amp; 3rd Monitor</span>
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-black uppercase ${
                              stepTick >= 2
                                ? 'bg-emerald-500 text-black'
                                : 'bg-booth-800 text-slate-400'
                            }`}
                          >
                            {stepTick >= 2 ? 'DUAL ON AIR' : 'STANDBY'}
                          </span>
                        </div>

                        <div className="flex-1 rounded-lg bg-gradient-to-b from-slate-900 to-black border border-white/15 p-3 flex flex-col items-center justify-center text-center space-y-2">
                          {stepTick >= 2 ? (
                            <div className="space-y-1.5 animate-fade-in">
                              <p className="text-[11px] font-bold text-white leading-snug">
                                16 For God so loved the world that he gave his one and only Son...
                              </p>
                              <div className="pt-1.5 border-t border-white/20">
                                <p className="text-[10px] font-semibold italic text-amber-200 leading-snug">
                                  16 Sapagka&apos;t gayon na lamang ang pagsinta ng Dios sa sanglibutan, na ibinigay niya ang kaniyang bugtong na Anak...
                                </p>
                              </div>
                              <div className="text-[9px] font-bold text-amber-400 pt-0.5">
                                John 3:16 (NIV + TLAB 1905)
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1 text-slate-400">
                              <p className="text-[11px] font-semibold text-white">
                                16 For God so loved the world that he gave his one and only Son...
                              </p>
                              <div className="text-[9px] text-amber-300">John 3:16 (NIV)</div>
                              <div className="text-[9px] text-slate-500 pt-1">
                                Turn on &ldquo;+ 2nd&rdquo; to stack a 2nd translation underneath
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="text-[9px] text-slate-300 flex items-center justify-between">
                          <span>Switch &ldquo;+ 2nd: Off&rdquo; anytime for single-Bible slides</span>
                          <span className="text-emerald-300 font-bold">NIV + TLAB 1905</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SCENE 5: ACCOMPANIMENT STUDIO & DRAG-DROP VIDEO TOUR */}
                {sceneIndex === 5 && (
                  <div className="space-y-2.5 min-h-[245px]">
                    <div className="flex items-center justify-between gap-2 bg-booth-950 border border-booth-800 px-2.5 py-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 bg-amber-500 text-black font-black text-[9px] uppercase tracking-wider shrink-0">
                          VIDEO TOUR
                        </span>
                        <span className="text-[10px] font-bold text-slate-200 truncate">
                          Accompaniment Rehearsal Studio &amp; Drag-Drop Media • Frame {(stepTick % 4) + 1} of 4
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="w-20 sm:w-28 h-1.5 bg-booth-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400 transition-all duration-500"
                            style={{ width: `${(((stepTick % 4) + 1) / 4) * 100}%` }}
                          />
                        </div>
                        {onStartLiveTour && platform === 'pc' && (
                          <button
                            type="button"
                            onClick={() => onStartLiveTour('accompaniment-rehearsal')}
                            className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[9px] flex items-center gap-1 transition"
                            title="Walk through the live buttons with voice narration"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>Live Spotlight</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
                      {/* Left 5 cols: Song Card Accomp Button & Library Drag-Drop */}
                      <div className="md:col-span-5 bg-booth-900 border-2 border-booth-700 p-3 space-y-2.5 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1.5">
                            <Music className="w-3.5 h-3.5" />
                            <span>Song List Card &amp; Media Dropzones</span>
                          </div>
                          <div
                            onClick={() => {
                              setStepTick(0);
                              setIsPlaying(false);
                            }}
                            className={`p-2.5 rounded-lg border cursor-pointer transition space-y-1.5 ${
                              stepTick === 0
                                ? 'bg-booth-950 border-amber-400 shadow'
                                : 'bg-booth-950/80 border-booth-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold text-white truncate">
                                Amazing Grace (Key: G)
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border flex items-center gap-1 ${
                                  stepTick === 0
                                    ? 'bg-emerald-500 text-black border-emerald-300 animate-fw-tap'
                                    : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                                }`}
                              >
                                ♪ Accomp {stepTick >= 2 ? '4' : ''}
                              </span>
                            </div>
                            <div className="text-[9px] text-slate-400">
                              Click = Preview • Double-click = Go Live
                            </div>
                          </div>

                          <div
                            onClick={() => {
                              setStepTick(3);
                              setIsPlaying(false);
                            }}
                            className={`p-2 rounded-lg border border-dashed text-[9px] cursor-pointer transition ${
                              stepTick === 3
                                ? 'border-sky-400 bg-sky-950/30 text-sky-200 font-bold'
                                : 'border-booth-700 bg-booth-950/50 text-slate-400'
                            }`}
                          >
                            Drag &amp; drop images/videos onto <strong>Media</strong> or audio tracks onto <strong>Audio/Pad</strong>
                          </div>
                        </div>
                      </div>

                      {/* Right 7 cols: Accompaniment Studio Timeline & Cues */}
                      <div className="md:col-span-7 bg-booth-900 border-2 border-booth-700 p-3 space-y-2.5 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-1.5 text-[9px]">
                          <span className="font-black uppercase text-emerald-300">
                            Accompaniment &amp; Rehearsal Studio
                          </span>
                          <div className="flex items-center gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                stepTick >= 2 ? 'bg-emerald-500 text-black' : 'bg-amber-500 text-black'
                              }`}
                            >
                              {stepTick >= 2 ? 'Rehearsed Mode' : 'Manual Mode'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-booth-950 border border-booth-700 text-slate-300">
                              Private Rehearsal
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-[9px] flex-wrap">
                          <span
                            onClick={() => {
                              setStepTick(1);
                              setIsPlaying(false);
                            }}
                            className={`px-2 py-1 rounded font-bold cursor-pointer ${
                              stepTick === 1
                                ? 'bg-amber-400 text-black animate-fw-tap'
                                : 'bg-booth-950 border border-booth-700 text-amber-300'
                            }`}
                          >
                            {stepTick >= 1 ? '♪ Track Attached (.mp3/.wav/.flac)' : '+ Attach / Drop Audio'}
                          </span>
                          <span
                            onClick={() => {
                              setStepTick(2);
                              setIsPlaying(false);
                            }}
                            className={`px-2 py-1 rounded font-bold cursor-pointer ${
                              stepTick === 2
                                ? 'bg-rose-600 text-white animate-pulse'
                                : 'bg-rose-950/60 border border-rose-500/40 text-rose-200'
                            }`}
                          >
                            {stepTick === 2 ? '● Recording Space / →' : '● Record Rehearsal'}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                          {[
                            { tag: '1. Verse 1', time: '0:08' },
                            { tag: '2. Chorus', time: '0:34' },
                            { tag: '3. Verse 2', time: '1:02' },
                          ].map((cue, cIdx) => (
                            <div
                              key={cue.tag}
                              className={`p-1.5 rounded border ${
                                stepTick >= 2 && cIdx === (stepTick === 3 ? 1 : 0)
                                  ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold'
                                  : 'bg-booth-950 border-booth-800 text-slate-300'
                              }`}
                            >
                              <div className="truncate">{cue.tag}</div>
                              <div className="font-mono text-emerald-300">
                                {stepTick >= 2 ? cue.time : '--:--'}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="text-[9px] text-slate-300 flex items-center justify-between">
                          <span>Fine-tune cue timings by ±0.5s or Stamp Cue live</span>
                          <span className="text-emerald-300 font-bold">
                            {stepTick === 3 ? 'Auto-shift Ready' : 'Space / → Stamps Cue'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Animated Step Caption & Progress Dots */}
                <div className="pt-2.5 border-t border-booth-800 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-amber-300">
                      {currentStepInfo.title}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {currentStepInfo.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {[0, 1, 2, 3].map((dot) => (
                      <button
                        key={dot}
                        type="button"
                        onClick={() => {
                          setStepTick(dot);
                          setIsPlaying(false);
                        }}
                        className={`h-2 transition-all ${
                          stepTick === dot
                            ? 'w-6 bg-amber-400'
                            : 'w-2 bg-booth-700 hover:bg-booth-500'
                        }`}
                        title={`Step ${dot + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: UI MAP & ELEMENTS ================= */}
          {activeTab === 'elements' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-100">
                FreeWorship Studio uses a 4-zone booth console layout designed for fast worship projection: <strong>Top Control Bar</strong>, <strong>Left Library</strong>, <strong>Center Preview &amp; Live Workspace</strong>, and <strong>Right Service Schedule</strong>.
              </div>

              <div className="bg-booth-950 border border-booth-800 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Monitor className="w-4 h-4 text-emerald-400" />
                  <span>Top Control Bar (Header)</span>
                </h3>
                <ul className="space-y-2">
                  <li>
                    <strong className="text-amber-300">Dropdown Menus (File • Output • View • Tools • Help) [Top-Left]:</strong>{' '}
                    Save/Load service schedules (<code>.fws</code>/<code>.json</code>), import/export backups, configure Display &amp; Text Boundaries, switch layout/theme, open Android Setup, or open this <strong>How to Use</strong> manual.
                  </li>
                  <li>
                    <strong className="text-red-400">Live Panic Deck (Blackout [B] • Logo [L] • Clear [C] • Restore [Esc]) [Top-Center]:</strong>{' '}
                    Emergency overrides for the 2nd monitor projector. <strong>Blackout</strong> cuts screen to pure black; <strong>Logo</strong> displays your church logo &amp; motion background; <strong>Clear</strong> hides lyrics/scripture while keeping the background moving; <strong>Restore</strong> resumes normal output.
                  </li>
                  <li>
                    <strong className="text-emerald-300">2nd Screen &amp; 3rd Screen Buttons [Top-Right]:</strong>{' '}
                    Launches fullscreen borderless output windows onto your church projector (Screen 2) and hardware stage monitor (Screen 3).
                  </li>
                  <li>
                    <strong className="text-sky-300">Android APK Button [Top-Right]:</strong>{' '}
                    Quick access to download/save the <code>.apk</code> installer file, scan the QR code from your Android phone over Wi-Fi, view your PC&apos;s Wi-Fi IP address, and configure Windows Firewall.
                  </li>
                  <li>
                    <strong className="text-slate-100">OBS Overlay (<Radio className="w-3 h-3 inline text-sky-400" />) &amp; Layout Switchers (Split / Live / Prev) [Top-Right]:</strong>{' '}
                    Opens a transparent lower-thirds window for OBS/vMix livestreaming, and switches the center workspace between Side-by-Side (Preview &amp; Live), Live Only, or Preview Only.
                  </li>
                </ul>
              </div>

              <div className="bg-booth-950 border border-booth-800 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Music className="w-4 h-4 text-amber-400" />
                  <span>Left Panel — Resource Library</span>
                </h3>
                <ul className="space-y-2">
                  <li>
                    <strong className="text-amber-300">Songs Tab:</strong>{' '}
                    Search your worship song bank (including track filename or <code>rehearsed</code>), click <strong>Accomp</strong> on any song card to open the Accompaniment &amp; Rehearsal Studio, single-click to inspect in <strong>Preview</strong>, double-click to project live immediately, or click <strong>+ Schedule</strong> / drag into the right-hand Run-of-Show.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Bible Tab:</strong>{' '}
                    Offline 66-book multi-translation Scripture engine (<code>KJV</code>, <code>NIV</code>, <code>NASB</code>, <code>ESV</code>, <code>MBB 1901</code>, plus custom XML/JSON imports). Filter by Book/Chapter or type shorthand like <code>John 3:16-18</code>, select verses, and send to Schedule or Project Live.
                  </li>
                  <li>
                    <strong className="text-sky-300">Media Tab:</strong>{' '}
                    Built-in motion loops, dark gradients, drag-and-drop image (<code>.jpg/.png/.gif/.webp/.svg</code>) and video (<code>.mp4/.mov/.mkv/.avi/.webm</code>) importing, and Default Sanctuary Logo selection. Drag media directly onto schedule items or assign defaults for songs and scripture.
                  </li>
                  <li>
                    <strong className="text-purple-300">Audio Tab:</strong>{' '}
                    Built-in 12-key cathedral worship pads plus drag-and-drop multi-track audio player (<code>.mp3/.wav/.aac/.m4a/.flac</code>) with smooth 3-second fade-out.
                  </li>
                  <li>
                    <strong className="text-pink-300">Themes Tab:</strong>{' '}
                    Customize fonts, sizes, outlines/shadows, text boundary rectangles, lower-thirds bands, slide transitions, and upload your custom church logo for the <code>[L]</code> Logo screen.
                  </li>
                </ul>
              </div>

              <div className="bg-booth-950 border border-booth-800 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Tv className="w-4 h-4 text-sky-400" />
                  <span>Center Panel — Preview, Live &amp; Output Monitors</span>
                </h3>
                <ul className="space-y-2">
                  <li>
                    <strong className="text-amber-300">Preview Deck:</strong>{' '}
                    Browse slides of any song from your library safely before going live. Single-click previews locally; <strong>double-click</strong> or click <strong>Go Live</strong> to push to the 2nd monitor projector.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Live Deck:</strong>{' '}
                    Displays all slides of the currently active item. Only the currently projected slide is highlighted in green (<strong>ON AIR</strong>). Use <strong>Jump</strong> buttons, <strong>Prev/Next</strong>, live quick-edit, or <strong>+ Quick Slide</strong>.
                  </li>
                  <li>
                    <strong className="text-white">Bottom Program Live &amp; Preview Monitors:</strong>{' '}
                    The left monitor shows the exact live image sent to the <strong>2nd Monitor (Projector)</strong>, including the <strong>Song Title</strong> or <strong>Book Chapter:Verse</strong> overlay.
                  </li>
                </ul>
              </div>

              <div className="bg-booth-950 border border-booth-800 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-booth-800 pb-2">
                  <ListMusic className="w-4 h-4 text-amber-400" />
                  <span>Right Panel — Service Schedule &amp; Stage Alerts</span>
                </h3>
                <ul className="space-y-2">
                  <li>
                    <strong className="text-amber-300">Service Schedule (Run-of-Show):</strong>{' '}
                    Holds your ordered Sunday service flow. Reorder items, click any item to cue it into Live, or save/load the schedule from <strong>File &gt; Save / Load Schedule</strong>.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Stage Countdown &amp; Nursery Alerts (Bottom-Right):</strong>{' '}
                    Start/pause the service countdown timer and send messages directly to the 3rd Stage Monitor (or Urgent notices onto the main projector).
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ================= TAB 3: HOW TO USE PC & ANDROID ================= */}
          {activeTab === 'workflows' && (
            <div className="space-y-4">
              <div className="bg-booth-950 border border-emerald-500/30 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-black text-emerald-300 flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Monitor className="w-4 h-4" />
                  <span>Using the Windows Desktop Studio App</span>
                </h3>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    <strong>Open Output Screens:</strong> Click <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">2nd Screen</span> in the top-right bar to send fullscreen projection to your church projector/TV.
                  </li>
                  <li>
                    <strong>Build Your Service Schedule:</strong> Go to the <strong>Songs</strong> or <strong>Bible</strong> tab on the left, pick items, and click <strong>+ Schedule</strong> (or drag and drop into the right panel). Save schedules anytime with <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">Ctrl+S</kbd>.
                  </li>
                  <li>
                    <strong>Preview Before Projecting:</strong> Single-click any song in the library to view its lyrics in <strong>Preview</strong> without interrupting what is currently live. Double-click a slide (or click <strong>Go Live</strong>) when ready.
                  </li>
                  <li>
                    <strong>Operate Live Slides:</strong> Click any slide in the <strong>Live</strong> deck or press <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">Space</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">→</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">←</kbd>. The 2nd monitor automatically displays the active lyrics/verse along with the <strong>Song Title</strong> or <strong>Book Chapter:Verse</strong>.
                  </li>
                  <li>
                    <strong>Spontaneous Changes &amp; Panic Keys:</strong> Press <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono">B</kbd> (Blackout), <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono">L</kbd> (Logo), <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono">C</kbd> (Clear Text), or <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono">Esc</kbd> (Restore).
                  </li>
                </ol>
              </div>

              <div className="bg-booth-950 border border-sky-500/30 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-black text-sky-300 flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Music className="w-4 h-4" />
                  <span>Using Accompaniment &amp; Rehearsal Studio + Drag-and-Drop Media</span>
                </h3>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    <strong>Open Accomp Studio:</strong> Click the <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">Accomp</span> button directly on any song card in the Song List.
                  </li>
                  <li>
                    <strong>Attach or Drag &amp; Drop Track:</strong> Drag &amp; drop an audio file (<code>.mp3</code>, <code>.wav</code>, <code>.aac</code>, <code>.m4a</code>, <code>.flac</code>) onto the studio modal (or click <strong>Attach Audio</strong>).
                  </li>
                  <li>
                    <strong>Record Rehearsal Cues:</strong> Click <strong>Record Rehearsal</strong> and press <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">Space</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">→</kbd> when each lyric enters, then press <strong>Stop &amp; Save</strong>.
                  </li>
                  <li>
                    <strong>Play in Rehearsed Mode &amp; Drag-Drop Library Media:</strong> In <strong>Rehearsed</strong> mode, slides auto-shift at your saved timestamps (fine-tune cues by <code>±0.5s</code>; toggle <strong>Live Screens: ON</strong> when ready). Outside the modal, drag &amp; drop photos, videos, or audio files straight onto the <strong>Media</strong> or <strong>Audio/Pad</strong> panels.
                  </li>
                </ol>
              </div>

              <div className="bg-booth-950 border border-emerald-500/30 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-black text-emerald-300 flex items-center gap-2 border-b border-booth-800 pb-2">
                  <BookOpen className="w-4 h-4" />
                  <span>Using Dual (Bilingual) Bible Display</span>
                </h3>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    <strong>Pick Primary Translation:</strong> Open the <strong>Bible</strong> tab and select your main version (e.g. <code>NIV</code> or <code>KJV</code>) in the left dropdown.
                  </li>
                  <li>
                    <strong>Enable &ldquo;+ 2nd&rdquo; Translation:</strong> Change the second dropdown from <code>+ 2nd: Off</code> to <code>+ TLAB 1905</code> or <code>+ MBB 1901</code>. Both languages preview together on every verse card.
                  </li>
                  <li>
                    <strong>Search &amp; Select Range:</strong> Type <code>John 3:16</code> or use <strong>Select Range</strong> / <kbd className="px-1.5 py-0.5 rounded bg-booth-800 font-mono text-amber-300">Shift+Click</kbd>.
                  </li>
                  <li>
                    <strong>Schedule or Project Live:</strong> Click <strong>+ Schedule</strong> or <strong>Go Live</strong> (or double-click a verse). Both translations stack automatically on the 2nd Screen projector and 3rd Stage Monitor.
                  </li>
                </ol>
              </div>

              <div className="bg-booth-950 border border-amber-500/30 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-black text-amber-300 flex items-center gap-2 border-b border-booth-800 pb-2">
                  <Smartphone className="w-4 h-4" />
                  <span>Using the Android 3rd Monitor &amp; Remote App</span>
                </h3>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    <strong>Choose Your View Mode:</strong> Switch between <strong>3rd Monitor + Remote</strong>, <strong>Full 3rd Monitor</strong> (for singers/band showing Current Slide, Chords, Up Next, Timer &amp; Clock), or <strong>Full Controller</strong>.
                  </li>
                  <li>
                    <strong>Control Projector Slides Remotely:</strong> Use <strong>PREV SLIDE</strong> / <strong>NEXT SLIDE (LIVE)</strong> or tap any slide card in <strong>Slides</strong>. You can also trigger <strong>Blackout</strong>, <strong>Logo</strong>, <strong>Clear Text</strong>, and <strong>Restore</strong>.
                  </li>
                  <li>
                    <strong>Navigate Schedule Items:</strong> Open the <strong>Schedule</strong> tab to switch the active live song or scripture, or remove items.
                  </li>
                  <li>
                    <strong>Add Songs &amp; Bible Verses Remotely:</strong> Tap <strong>Song / Bible</strong> (or click <strong>+ Add Song / Bible</strong> inside Schedule). Search PC songs, create a custom song, or pick Book/Chapter/Verse + Translation—then tap <strong>+ Schedule</strong> or <strong>Go Live</strong>.
                  </li>
                  <li>
                    <strong>Timer &amp; Stage Alerts:</strong> Use the <strong>Tools</strong> tab to control the countdown timer or send stage/nursery alerts.
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* ================= TAB 4: CONNECT ANDROID TO PC ================= */}
          {activeTab === 'android-connect' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-100 flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1 flex-1 min-w-[240px]">
                  <div className="font-black text-sky-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Zero-Cloud Local Wi-Fi Sync (Port 5174)</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    No internet required—your Android device connects directly to this PC over your local church Wi-Fi router or hotspot.
                  </p>
                </div>
                {onOpenAndroidSetup && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAndroidSetup();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Open Android APK &amp; QR Hub</span>
                  </button>
                )}
              </div>

              <div className="bg-booth-950 border border-booth-800 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-black text-white border-b border-booth-800 pb-2">
                  Step-by-Step Connection Guide
                </h3>

                <div className="space-y-2.5">
                  <div className="p-3 rounded-lg bg-booth-900 border border-booth-800">
                    <div className="font-bold text-amber-300">Step 1: Connect Both Devices to the Same Wi-Fi</div>
                    <p className="text-slate-300 mt-0.5">
                      Connect your Windows PC and your Apple iPhone/iPad or Android device to the <strong>same Wi-Fi network</strong> (or phone Hotspot). Turn off VPNs on the mobile device.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-booth-900 border border-booth-800">
                    <div className="font-bold text-sky-300">Apple iPhone / iPad &amp; Browser Users (No App Install)</div>
                    <p className="text-slate-300 mt-0.5">
                      Click <strong>Mobile / QR</strong> in the top-right bar and scan the <strong>Apple / Web Remote QR Code</strong> with your iPhone Camera. It opens the live controller &amp; 3rd monitor hosted directly on your PC&apos;s local web server in Safari (tap <em>Share &gt; Add to Home Screen</em> for fullscreen mode).
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-booth-900 border border-booth-800">
                    <div className="font-bold text-emerald-300">Android App Users: Install APK &amp; Tap &ldquo;Scan PC&rdquo;</div>
                    <p className="text-slate-300 mt-0.5">
                      Scan the <strong>Android APK QR code</strong> (or click <strong>Download APK</strong>) to install <code>FreeWorship-StageController.apk</code>, open the app, and tap <strong>Scan PC</strong> to auto-connect—or type the IP shown in the hub (e.g. <code>192.168.1.50:5174</code>) manually.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-amber-950/20 border border-amber-500/40 rounded-xl p-4 space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>Windows Firewall &amp; Network Profile Troubleshooting</span>
                </h4>
                <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                  <li>
                    <strong>Allow Ports with Admin Prompt:</strong> Click <strong>Allow Port in Windows Firewall</strong> inside the <em>Android APK</em> window and select <strong>Yes</strong> on the Windows Administrator prompt to unblock TCP <code>5174, 5173</code> and UDP <code>41234</code>.
                  </li>
                  <li>
                    <strong>Set Windows Wi-Fi Profile to Private:</strong> In <em>Windows Settings &gt; Network &amp; Internet &gt; Wi-Fi</em>, set the profile to <strong>Private</strong>.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-booth-950 border-t border-booth-800 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {platform === 'android'
                ? 'Switch tabs above to replay animations or read setup steps'
                : 'Tip: Press ? anytime for Keyboard Shortcuts'}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs transition shadow"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
