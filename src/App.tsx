import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Music,
  BookOpen,
  Film,
  Palette,
  SkipForward,
  SkipBack,
  Monitor,
  MonitorOff,
  Tv,
  Radio,
  EyeOff,
  Sparkles,
  Type,
  Plus,
  Trash2,
  Edit3,
  Check,
  Bell,
  Clock,
  Search,
  Upload,
  ChevronUp,
  ChevronDown,
  Layers,
  Zap,
  HelpCircle,
  Volume2,
  FileUp,
  Download,
  FileText,
  Sliders,
  Move,
  Database,
  Heart,
  Info,
  Star,
  Play,
  LayoutGrid,
  List,
  Eye,
  PlayCircle,
  Columns,
  Image as ImageIcon,
  FolderOpen,
  Save,
  Smartphone,
  ExternalLink,
  Wifi,
  CheckCircle2,
  X,
  FileSpreadsheet,
  Pause,
  Repeat,
} from 'lucide-react';
import {
  BIBLE_DATABASE,
  DEFAULT_MEDIA_POOL,
  DEFAULT_SERVICE_SCHEDULE,
  DEFAULT_SONGS,
  DEFAULT_THEMES,
} from './data/defaultData';
import {
  AccompanimentCue,
  AccompanimentMode,
  AudioTrackItem,
  BibleVerse,
  LanConnectionEvent,
  LiveBroadcastPayload,
  MediaAsset,
  MultiScreenRoutingSettings,
  RemoteControlAction,
  ScheduleItem,
  Slide,
  SlideTransitionType,
  SongItem,
  ThemeTemplate,
} from './types/worship';
import {
  closeExternalDisplayWindow,
  DEFAULT_ROUTING_SETTINGS,
  fetchLocalLanServerInfo,
  hashRemotePin,
  liveSyncBus,
  loadPersistedRouting,
  openExternalDisplayWindow,
  savePersistedRouting,
  subscribeRemoteCommands,
} from './services/liveSyncBus';
import {
  expandSongSlidesWithArrangement,
  transposeChordLine,
  transposeMusicalKey,
} from './services/chordTransposer';
import {
  CcliLogEntry,
  loadCcliUsageLog,
  recordSongProjectionForCcli,
  saveCcliUsageLog,
} from './services/ccliLogService';
import {
  DEFAULT_MIDI_MAPPINGS,
  MidiListenerStatus,
  startWebMidiListener,
} from './services/midiController';
import { worshipPadSynth } from './services/worshipPadSynth';
import { CcliReportModal } from './components/CcliReportModal';
import {
  computeAdaptiveLayoutProfile,
  detectDisplayMetrics,
  loadPersistedResolutionMode,
  ResolutionPresetId,
  savePersistedResolutionMode,
  SUPPORTED_RESOLUTION_PRESETS,
} from './services/resolutionAdapter';
import { SlideStageRenderer } from './components/SlideStageRenderer';
import { OutputDisplayView } from './components/OutputDisplayView';
import { AndroidStageControllerView } from './components/AndroidStageControllerView';
import { SongEditorModal } from './components/SongEditorModal';
import { MotionBackgroundCanvas } from './components/MotionBackgroundCanvas';
import {
  BIBLE_EDITIONS,
  BuiltInBibleEdition,
  fetchAndInstallPublicDomainBible,
  isBibleCanonicallyIndexed,
  loadAllBiblesFromIndexedDB,
  loadBuiltInBible,
  parseBibleFile,
  parseScriptureReference,
  resolveBookName,
  saveBibleToIndexedDB,
  sortVersesCanonically,
} from './services/bibleImporter';
import { ContinuousBibleBrowser } from './components/ContinuousBibleBrowser';
import {
  saveSongsToIndexedDB,
  loadSongsFromIndexedDB,
  mergeSongsWithDefaults,
  formatSongTitleSmart,
} from './services/songStorage';
import {
  importChordProOrTextSong,
  importOpenLyricsOrXmlSong,
  importPptxFile,
} from './services/fileImporters';
import { AudioPadDeck } from './components/AudioPadDeck';
import { AccompanimentRehearsalModal } from './components/AccompanimentRehearsalModal';
import {
  IMAGE_FILE_ACCEPT,
  MEDIA_POOL_ACCEPT,
  createTypedObjectUrl,
  detectMediaKind,
} from './services/mediaFormats';
import { ThemeDesignerModal } from './components/ThemeDesignerModal';
import { DisplaySettingsModal } from './components/DisplaySettingsModal';
import { ImportExportModal } from './components/ImportExportModal';
import { LanRemoteModal } from './components/LanRemoteModal';
import { HowToUseModal } from './components/HowToUseModal';
import {
  LiveInterfaceTourOverlay,
  LiveTourStep,
  PC_TOUR_TOPICS,
  PcTourTopicId,
} from './components/LiveInterfaceTourOverlay';
import { APP_LOGO } from './assets/logo';
import {
  ConfirmDeleteModal,
  markDailyWelcomeShown,
  shouldShowDailyWelcomeModal,
  StartupSplashScreen,
  WelcomeAboutModal,
} from './components/SystemModals';
import {
  exportBiblesJson,
  exportScheduleJson,
  exportSettingsJson,
  exportSongsLibraryJson,
  FreeWorshipBackupBundle,
  normalizeSongItem,
  parseBackupOrModuleJson,
} from './services/backupService';
import {
  exportScheduleItemToPptx,
  exportScheduleToPptx,
  exportSongToPptx,
} from './services/pptxExporter';

type LeftTab = 'songs' | 'scripture' | 'media' | 'audio' | 'themes';

interface ContextMenuState {
  x: number;
  y: number;
  category: 'songs' | 'scripture' | 'media' | 'audio' | 'schedule';
  scheduleItemId?: string;
}

interface PendingDeleteState {
  category: 'Song' | 'Media' | 'Audio Track' | 'Schedule Item' | 'All Schedule Items';
  ids: string[];
  titles: string[];
}

export function App() {
  // Check if this window is an external output display (?view=projector | stage | stream | android)
  // OR if packaged inside the dedicated Android 3rd-Monitor + Controller APK / Web Controller
  const viewMode = useMemo(() => {
    const cap = typeof window !== 'undefined' ? (window as any).Capacitor : undefined;
    if (
      cap?.isNativePlatform?.() ||
      cap?.getPlatform?.() === 'android' ||
      cap?.getPlatform?.() === 'ios'
    ) {
      return 'android';
    }
    if ((import.meta as any).env?.VITE_APP_TARGET === 'android') {
      return 'android';
    }
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v === 'android') return 'android';
    if (v === 'projector' || v === 'stage' || v === 'stream') return v;

    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '').toLowerCase();
    if (
      cleanPath === '/remote' ||
      cleanPath === '/apple' ||
      cleanPath === '/ios' ||
      cleanPath === '/controller' ||
      cleanPath === '/stage' ||
      cleanPath === '/stage-only' ||
      cleanPath === '/band'
    ) {
      return 'android';
    }

    const isDesktopElectron = Boolean(
      typeof window !== 'undefined' && window.freeworshipDesktop
    );
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    if (!isDesktopElectron && /Android|iPhone|iPad|iPod/i.test(ua)) {
      return 'android';
    }

    return 'operator';
  }, []);

  if (viewMode === 'android') {
    return <AndroidStageControllerView />;
  }

  if (viewMode !== 'operator') {
    return <OutputDisplayView mode={viewMode} />;
  }

  return <OperatorConsole />;
}

const STORAGE_KEYS = {
  SONGS: 'freeworship_songs_v1',
  SCHEDULE: 'freeworship_schedule_v1',
  MEDIA: 'freeworship_media_v1',
  THEMES: 'freeworship_themes_v1',
  DEFAULT_LOGO_ID: 'freeworship_default_logo_id_v1',
  UI_COLOR_THEME: 'freeworship_ui_color_theme_v1',
  DEFAULT_SONG_BG_ID: 'freeworship_default_song_bg_id_v1',
  DEFAULT_SCRIPTURE_BG_ID: 'freeworship_default_scripture_bg_id_v1',
  CENTER_LAYOUT_MODE: 'freeworship_center_layout_mode_v1',
};

type UiColorTheme = 'dark' | 'dark-gray' | 'gray' | 'light';

function loadPersisted<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getTagBadgeStyle(tag: string): string {
  const lower = tag.toLowerCase();
  if (lower.includes('chorus')) return 'bg-amber-500/25 text-amber-300 border-amber-500/50';
  if (lower.includes('bridge')) return 'bg-purple-500/25 text-purple-300 border-purple-500/50';
  if (lower.includes('verse')) return 'bg-sky-500/25 text-sky-300 border-sky-500/50';
  if (lower.includes('scripture')) return 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50';
  if (lower.includes('tag') || lower.includes('outro')) return 'bg-rose-500/25 text-rose-300 border-rose-500/50';
  return 'bg-slate-700/60 text-slate-200 border-slate-600';
}

const OperatorConsole: React.FC = () => {
  // Core Databases (Triple-Redundancy Persistence: localStorage, IndexedDB & Electron Disk)
  const [songs, setSongs] = useState<SongItem[]>(() => {
    const loaded = loadPersisted<SongItem[]>(STORAGE_KEYS.SONGS, DEFAULT_SONGS);
    return mergeSongsWithDefaults(loaded, DEFAULT_SONGS);
  });
  const [schedule, setSchedule] = useState<ScheduleItem[]>(() =>
    loadPersisted(STORAGE_KEYS.SCHEDULE, DEFAULT_SERVICE_SCHEDULE)
  );
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);
  const [mediaPool, setMediaPool] = useState<MediaAsset[]>(() => {
    const loaded = loadPersisted<MediaAsset[]>(STORAGE_KEYS.MEDIA, DEFAULT_MEDIA_POOL);
    const defaultById = new Map(DEFAULT_MEDIA_POOL.map((d) => [d.id, d]));
    const mergedExisting = loaded.map((item) => {
      const def = defaultById.get(item.id);
      return def ? { ...item, themeTag: def.themeTag, motionPreset: def.motionPreset } : item;
    });
    const existingIds = new Set(mergedExisting.map((m) => m.id));
    const missingDefaults = DEFAULT_MEDIA_POOL.filter((d) => !existingIds.has(d.id));
    return missingDefaults.length > 0 ? [...mergedExisting, ...missingDefaults] : mergedExisting;
  });
  const [mediaThemeFilter, setMediaThemeFilter] = useState<string>('All');
  const [themes, setThemes] = useState<ThemeTemplate[]>(() =>
    loadPersisted(STORAGE_KEYS.THEMES, DEFAULT_THEMES)
  );
  const [audioTracks, setAudioTracks] = useState<AudioTrackItem[]>([]);
  const [accompanimentModalSongId, setAccompanimentModalSongId] = useState<string | null>(null);
  const accompanimentModalSong = useMemo(
    () => songs.find((s) => s.id === accompanimentModalSongId) || null,
    [songs, accompanimentModalSongId]
  );

  // Ad-hoc Direct Live Presentation (Projects directly to screens without modifying the Schedule)
  const [liveAdhocItem, setLiveAdhocItem] = useState<ScheduleItem | null>(null);

  // Center Panel Workspace Layout: 'live' (Live Only) | 'preview' (Preview Only) | 'side-by-side' (Side-by-Side Dual View)
  const [centerLayoutMode, setCenterLayoutMode] = useState<'live' | 'preview' | 'side-by-side'>(() => {
    try {
      return (
        (localStorage.getItem(STORAGE_KEYS.CENTER_LAYOUT_MODE) as
          | 'live'
          | 'preview'
          | 'side-by-side') || 'side-by-side'
      );
    } catch {
      return 'side-by-side';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CENTER_LAYOUT_MODE, centerLayoutMode);
    } catch {}
  }, [centerLayoutMode]);

  const [previewSongId, setPreviewSongId] = useState<string | null>(null);
  const [previewScheduleItemId, setPreviewScheduleItemId] = useState<string | null>(null);
  const [previewSlideIndex, setPreviewSlideIndex] = useState<number>(0);

  // Default Backgrounds for Songs & Bible Verses
  const [defaultSongBackgroundId, setDefaultSongBackgroundId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEFAULT_SONG_BG_ID) || '';
    } catch {
      return '';
    }
  });

  const [defaultScriptureBackgroundId, setDefaultScriptureBackgroundId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEFAULT_SCRIPTURE_BG_ID) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DEFAULT_SONG_BG_ID, defaultSongBackgroundId);
    } catch {}
  }, [defaultSongBackgroundId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DEFAULT_SCRIPTURE_BG_ID, defaultScriptureBackgroundId);
    } catch {}
  }, [defaultScriptureBackgroundId]);

  // Custom Sanctuary Logo Upload File Input Ref
  const customLogoInputRef = useRef<HTMLInputElement | null>(null);

  // Slide Deck Display View Mode: 'grid' (cards) vs 'list' (stacked rows for fast verse selection)
  const [slideDeckViewMode, setSlideDeckViewMode] = useState<'grid' | 'list'>(() => {
    try {
      return (localStorage.getItem('freeworship_slide_view_mode') as 'grid' | 'list') || 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('freeworship_slide_view_mode', slideDeckViewMode);
    } catch {}
  }, [slideDeckViewMode]);

  // Offline Bible Database (Seeded + IndexedDB Full 66-Book Translations)
  const [customBibles, setCustomBibles] = useState<Record<string, BibleVerse[]>>({});
  const [bibleImportStatus, setBibleImportStatus] = useState<string>('');
  const [isDownloadingBible, setIsDownloadingBible] = useState<boolean>(false);

  // Left Panel Navigation & Search
  const [leftTab, setLeftTab] = useState<LeftTab>('songs');
  const [searchQuery, setSearchQuery] = useState('');

  // Active Schedule Item & Active Slide Index
  const [activeItemId, setActiveItemId] = useState<string>(() => schedule[1]?.id || schedule[0]?.id || '');
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);

  // Panic Controls: Blackout (B), Logo (L), Clear Text (C)
  const [panic, setPanic] = useState({
    blackout: false,
    logoMode: false,
    clearText: false,
  });

  // Organization Logo Settings
  const [logoTitle, setLogoTitle] = useState('FREEWORSHIP SANCTUARY');
  const [logoSubtitle, setLogoSubtitle] = useState('WORSHIP • WORD • COMMUNITY');

  // Stage Display Alert & Countdown Timer
  const [stageAlertInput, setStageAlertInput] = useState('');
  const [stageAlert, setStageAlert] = useState({
    message: '',
    active: false,
    urgent: false,
  });
  const [countdown, setCountdown] = useState({
    secondsRemaining: 300,
    running: false,
    label: 'Pre-Service Countdown',
  });

  // Live Quick-Edit Reflow State
  const [quickEditSlideId, setQuickEditSlideId] = useState<string | null>(null);
  const [quickEditText, setQuickEditText] = useState<string>('');
  const [quickEditSubtext, setQuickEditSubtext] = useState<string>('');

  // Song Editor Modal State
  const [songModalOpen, setSongModalOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<SongItem | null>(null);

  // Theme Designer Modal State
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<ThemeTemplate | null>(null);

  // Multi-Screen Routing (2nd & 3rd Monitor) + Text Display Boundary Studio State
  const [routingSettings, setRoutingSettings] = useState<MultiScreenRoutingSettings>(() =>
    loadPersistedRouting()
  );
  const [displaySettingsOpen, setDisplaySettingsOpen] = useState<boolean>(false);
  const [displaySettingsTab, setDisplaySettingsTab] = useState<'screens' | 'text-boundary'>('screens');

  // Spontaneous Slide Modal / Quick Add
  const [showQuickSlideModal, setShowQuickSlideModal] = useState(false);
  const [spontaneousTitle, setSpontaneousTitle] = useState('Spontaneous Announcement / Lyric');
  const [spontaneousLines, setSpontaneousLines] = useState(
    'Welcome to our Sunday Gathering!\nJoin us for fellowship after service'
  );

  // Scripture Engine State
  const [selectedTranslation, setSelectedTranslation] = useState<string>('KJV');
  const [secondaryTranslation, setSecondaryTranslation] = useState<string>('');
  const [scriptureSearch, setScriptureSearch] = useState<string>('');

  // Worship Stage Transpose, Announcement Loop, CCLI Log, Remote PIN & Web MIDI State
  const [stageTransposeSemitones, setStageTransposeSemitones] = useState<number>(0);
  const [announcementLoop, setAnnouncementLoop] = useState<{ enabled: boolean; intervalSec: number }>({
    enabled: false,
    intervalSec: 8,
  });
  const [ccliLog, setCcliLog] = useState<CcliLogEntry[]>(() => loadCcliUsageLog());
  const [ccliModalOpen, setCcliModalOpen] = useState(false);
  const [operatorPin, setOperatorPin] = useState<string>(() => {
    try {
      return localStorage.getItem('freeworship_remote_operator_pin_v1') || '';
    } catch {
      return '';
    }
  });
  const [midiStatus, setMidiStatus] = useState<MidiListenerStatus>({
    supported: false,
    connectedInputs: [],
    lastMessage: 'Initializing MIDI...',
  });

  // Screen Resolution Detection & Auto-Adjustment Profile
  const [resolutionMode, setResolutionMode] = useState<ResolutionPresetId>(() =>
    loadPersistedResolutionMode()
  );
  const [displayMetrics, setDisplayMetrics] = useState(() => detectDisplayMetrics());

  useEffect(() => {
    let rafId: number | null = null;
    const handleResize = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setDisplayMetrics(detectDisplayMetrics());
      });
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const adaptiveLayout = useMemo(
    () => computeAdaptiveLayoutProfile(resolutionMode, displayMetrics),
    [resolutionMode, displayMetrics]
  );

  // Apply adaptive root font scale inside OperatorConsole
  useEffect(() => {
    document.documentElement.style.fontSize = `${adaptiveLayout.rootFontSizePx}px`;
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [adaptiveLayout.rootFontSizePx]);

  // Auto-switch Side-by-Side to Live single view on ultra-compact screens (< 1160px) to prevent clipping
  const prevPreferSingleRef = useRef<boolean>(false);
  useEffect(() => {
    if (adaptiveLayout.preferSingleDeck && !prevPreferSingleRef.current) {
      setCenterLayoutMode((prev) => (prev === 'side-by-side' ? 'live' : prev));
    }
    prevPreferSingleRef.current = adaptiveLayout.preferSingleDeck;
  }, [adaptiveLayout.preferSingleDeck]);

  const handleChangeResolutionMode = (nextMode: ResolutionPresetId) => {
    setResolutionMode(nextMode);
    savePersistedResolutionMode(nextMode);
  };

  // Keyboard Shortcuts Help Popover & Import/Export Data Studio Modal
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showHowToUseModal, setShowHowToUseModal] = useState(false);
  const [activeTourTopic, setActiveTourTopic] = useState<PcTourTopicId | null>(null);
  const [importExportModalOpen, setImportExportModalOpen] = useState(false);
  const [lanRemoteModalOpen, setLanRemoteModalOpen] = useState(false);
  const [headerLanIp, setHeaderLanIp] = useState<string>('');
  const [headerConnectedClients, setHeaderConnectedClients] = useState<number>(0);
  const [autoUpdateBanner, setAutoUpdateBanner] = useState<{
    state: 'downloading' | 'ready' | 'full-update-available';
    version?: string;
    percent?: number;
    sizeBytes?: number;
    message?: string;
  } | null>(null);

  // Silent low-data background auto-update check (ETag 304 + ~0.5 MB web patches; never interrupts live service)
  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.freeworshipDesktop : undefined;
    if (!desktop?.checkForUpdates) return;

    const isMeteredNetwork = () => {
      try {
        const conn = (navigator as any)?.connection;
        return Boolean(conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g');
      } catch {
        return false;
      }
    };

    const runBackgroundCheck = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      desktop
        .checkForUpdates?.({ manual: false, metered: isMeteredNetwork() })
        .then((res) => {
          if (!res) return;
          if (res.state === 'ready') {
            setAutoUpdateBanner({
              state: 'ready',
              version: res.version,
              sizeBytes: res.sizeBytes,
              message: res.message,
            });
          } else if (res.state === 'full-update-available') {
            setAutoUpdateBanner({
              state: 'full-update-available',
              version: res.version,
              message: `Full desktop update v${res.version} available`,
            });
          }
        })
        .catch(() => {});
    };

    const unsubStatus = desktop.onAutoUpdateStatus
      ? desktop.onAutoUpdateStatus((st) => {
          if (st.state === 'downloading') {
            setAutoUpdateBanner({
              state: 'downloading',
              version: st.version,
              percent: st.percent ?? 0,
              message: st.message,
            });
          } else if (st.state === 'ready') {
            setAutoUpdateBanner({
              state: 'ready',
              version: st.version,
              sizeBytes: st.sizeBytes,
              message: st.message,
            });
          } else if (st.state === 'full-update-available') {
            setAutoUpdateBanner({
              state: 'full-update-available',
              version: st.version,
              message: st.message,
            });
          }
        })
      : () => {};

    const startTimer = window.setTimeout(runBackgroundCheck, 6000);
    const periodicTimer = window.setInterval(runBackgroundCheck, 6 * 60 * 60 * 1000);

    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(periodicTimer);
      unsubStatus();
    };
  }, []);
  const [desktopWindowStatus, setDesktopWindowStatus] = useState<{
    projectorOpen: boolean;
    stageOpen: boolean;
    streamOpen: boolean;
    displayCount: number;
  }>({
    projectorOpen: false,
    stageOpen: false,
    streamOpen: false,
    displayCount: 1,
  });

  const handleDisableSecondScreen = () => {
    closeExternalDisplayWindow('projector');
    setDesktopWindowStatus((prev) => ({ ...prev, projectorOpen: false }));
  };

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.freeworshipDesktop : undefined;
    if (!desktop) return;
    let active = true;
    desktop
      .getStatus?.()
      .then((status) => {
        if (!active || !status) return;
        setDesktopWindowStatus({
          projectorOpen: Boolean(status.projectorOpen),
          stageOpen: Boolean(status.stageOpen),
          streamOpen: Boolean(status.streamOpen),
          displayCount: typeof status.displayCount === 'number' ? status.displayCount : 1,
        });
      })
      .catch(() => {});

    const unsub = desktop.onWindowStatus
      ? desktop.onWindowStatus((status) => {
          if (!active || !status) return;
          setDesktopWindowStatus({
            projectorOpen: Boolean(status.projectorOpen),
            stageOpen: Boolean(status.stageOpen),
            streamOpen: Boolean(status.streamOpen),
            displayCount: typeof status.displayCount === 'number' ? status.displayCount : 1,
          });
        })
      : () => {};

    return () => {
      active = false;
      unsub();
    };
  }, []);
  const [androidToast, setAndroidToast] = useState<{
    id: number;
    type: 'connected' | 'disconnected';
    title: string;
    subtitle: string;
  } | null>(null);
  const prevConnectedClientsRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  const triggerAndroidConnectionToast = (
    type: 'connected' | 'disconnected',
    ip: string,
    deviceName = 'Android 3rd Monitor'
  ) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const label = deviceName.replace(/-/g, ' ');
    const isAppleOrWeb =
      /apple|ios|mac|safari|browser|web/i.test(deviceName);
    setAndroidToast({
      id: Date.now(),
      type,
      title:
        type === 'connected'
          ? isAppleOrWeb
            ? 'Apple / Web Remote Connected!'
            : '3rd Monitor (Android) Connected!'
          : isAppleOrWeb
          ? 'Apple / Web Remote Disconnected'
          : '3rd Monitor (Android) Disconnected',
      subtitle:
        type === 'connected'
          ? `${label} (${ip}) is now live-synced over Wi-Fi`
          : `${label} (${ip}) left the Wi-Fi session`,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setAndroidToast(null);
    }, 5500);
  };

  // Poll Local LAN Server status for operator header display
  useEffect(() => {
    const updateLanStatus = async () => {
      try {
        const info = await fetchLocalLanServerInfo();
        const valid = info.ips.filter((i) => i !== '127.0.0.1' && !i.includes('x'));
        if (valid.length > 0) {
          setHeaderLanIp(`${valid[0]}:${info.port}`);
        }
        const count = info.connectedClients || 0;
        if (count > prevConnectedClientsRef.current && prevConnectedClientsRef.current === 0) {
          triggerAndroidConnectionToast('connected', valid[0] || 'Wi-Fi');
        }
        prevConnectedClientsRef.current = count;
        setHeaderConnectedClients(count);
      } catch {}
    };
    updateLanStatus();
    const timer = window.setInterval(updateLanStatus, 2500);
    return () => window.clearInterval(timer);
  }, []);

  // Startup Splash Screen & Daily Welcome / About / GCash Donation Modal State
  const [splashProgress, setSplashProgress] = useState<number>(18);
  const [splashStatus, setSplashStatus] = useState<string>(
    'Loading Songs, Themes, and Multi-Screen Routing...'
  );
  const [showSplashScreen, setShowSplashScreen] = useState<boolean>(true);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(false);

  // Default Logo Selection in Media Pool
  const [defaultLogoMediaId, setDefaultLogoMediaId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEFAULT_LOGO_ID) || '';
    } catch {
      return '';
    }
  });

  // Simplified App UI Color Theme: 'dark' | 'dark-gray' | 'gray' | 'light'
  const [uiColorTheme, setUiColorTheme] = useState<UiColorTheme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.UI_COLOR_THEME) as UiColorTheme | null;
      if (saved === 'light' || saved === 'gray' || saved === 'dark-gray' || saved === 'dark') {
        return saved;
      }
    } catch {}
    return 'dark';
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-ui-theme', uiColorTheme);
      localStorage.setItem(STORAGE_KEYS.UI_COLOR_THEME, uiColorTheme);
    } catch {}
  }, [uiColorTheme]);

  // Top Command Bar: VS Code Studio Dropdown Menus ('file' | 'output' | 'view' | 'tools' | 'help' | null)
  const [openTopMenu, setOpenTopMenu] = useState<'file' | 'output' | 'view' | 'tools' | 'help' | null>(null);

  useEffect(() => {
    if (!openTopMenu) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-top-menubar]')) {
        setOpenTopMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenTopMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openTopMenu]);

  // Multi-Select State (CTRL + Click / Shift + Click) & Right-Click Context Menu
  const [selectedSongIds, setSelectedSongIds] = useState<string[]>([]);
  const [lastClickedSongIdx, setLastClickedSongIdx] = useState<number | null>(null);
  const [selectedVerseKeys, setSelectedVerseKeys] = useState<string[]>([]);
  const [lastClickedVerseIdx, setLastClickedVerseIdx] = useState<number | null>(null);
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([]);
  const [lastClickedMediaIdx, setLastClickedMediaIdx] = useState<number | null>(null);
  const [selectedAudioIds, setSelectedAudioIds] = useState<string[]>([]);
  const [lastClickedAudioIdx, setLastClickedAudioIdx] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isDraggingOverSchedule, setIsDraggingOverSchedule] = useState<boolean>(false);
  const [isDraggingOverMedia, setIsDraggingOverMedia] = useState<boolean>(false);
  const [isDraggingOverAudio, setIsDraggingOverAudio] = useState<boolean>(false);

  // Checkbox Delete Confirmation Modal State
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteState | null>(null);

  // File Input Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const songImportInputRef = useRef<HTMLInputElement | null>(null);
  const pptxImportInputRef = useRef<HTMLInputElement | null>(null);
  const bibleImportInputRef = useRef<HTMLInputElement | null>(null);
  const scheduleJsonImportInputRef = useRef<HTMLInputElement | null>(null);
  const settingsJsonImportInputRef = useRef<HTMLInputElement | null>(null);

  // Load any full 66-book Bibles previously saved in IndexedDB + drive Startup Splash Screen
  useEffect(() => {
    let mounted = true;
    const t1 = setTimeout(() => {
      if (mounted) {
        setSplashProgress(55);
        setSplashStatus('Initializing Offline 66-Book Scripture IndexedDB Engine...');
      }
    }, 220);

    loadAllBiblesFromIndexedDB()
      .then(async (loaded) => {
        if (!mounted) return;
        const filteredLoaded: Record<string, BibleVerse[]> = {};
        Object.entries(loaded).forEach(([k, v]) => {
          if (k.toUpperCase() !== 'WEB' && Array.isArray(v) && v.length > 0) {
            filteredLoaded[k] = v;
          }
        });

        // Preload built-in translations if missing or uncanonical
        const builtInCodes = ['KJV', 'NIV', 'NASB', 'ESV', 'MBB 1901', 'TLAB 1905'];
        for (const code of builtInCodes) {
          const current = filteredLoaded[code];
          if (!current || !isBibleCanonicallyIndexed(current)) {
            try {
              const builtInVerses = await loadBuiltInBible(code);
              if (builtInVerses.length > 0) {
                filteredLoaded[code] = builtInVerses;
                await saveBibleToIndexedDB(code, builtInVerses);
              }
            } catch (err) {
              console.warn(`Failed preloading built-in ${code}:`, err);
            }
          }
        }

        if (Object.keys(filteredLoaded).length > 0 && mounted) {
          setCustomBibles(filteredLoaded);
        }
        setSplashProgress(90);
        setSplashStatus('Starting LAN Android Remote & Multi-Screen Broadcast Bus...');
      })
      .catch(() => {})
      .finally(() => {
        setTimeout(() => {
          if (!mounted) return;
          setSplashProgress(100);
          setSplashStatus('Ready for Service.');
          setTimeout(() => {
            if (!mounted) return;
            setShowSplashScreen(false);
            if (shouldShowDailyWelcomeModal()) {
              setShowWelcomeModal(true);
              markDailyWelcomeShown(false);
            }
          }, 260);
        }, 420);
      });

    return () => {
      mounted = false;
      clearTimeout(t1);
    };
  }, []);

  // Dismiss Right-Click Context Menu on outside click
  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [contextMenu]);

  // Persist user changes (Triple-Redundancy Persistence: localStorage, IndexedDB & Electron Disk)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SONGS, JSON.stringify(songs));
      saveSongsToIndexedDB(songs);
      const desktop = typeof window !== 'undefined' ? (window as any).freeworshipDesktop : null;
      if (desktop?.saveUserSongs) {
        desktop.saveUserSongs(JSON.stringify(songs));
      }
    } catch {}
  }, [songs]);

  // Startup recovery: Seamlessly recover user songs from Electron disk or IndexedDB if not found in memory
  useEffect(() => {
    const recoverSongsFromBackup = async () => {
      try {
        let externalSongs: SongItem[] | null = null;
        const desktop = typeof window !== 'undefined' ? (window as any).freeworshipDesktop : null;
        if (desktop?.loadUserSongs) {
          const res = await desktop.loadUserSongs();
          if (res?.ok && res.data) {
            try {
              externalSongs = JSON.parse(res.data);
            } catch {}
          }
        }
        if (!externalSongs || externalSongs.length === 0) {
          externalSongs = await loadSongsFromIndexedDB();
        }
        if (externalSongs && externalSongs.length > 0) {
          setSongs((current) => mergeSongsWithDefaults(externalSongs!, current));
        }
      } catch (err) {
        console.warn('Song recovery note:', err);
      }
    };
    recoverSongsFromBackup();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEDIA, JSON.stringify(mediaPool));
    } catch {}
  }, [mediaPool]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DEFAULT_LOGO_ID, defaultLogoMediaId);
    } catch {}
  }, [defaultLogoMediaId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(schedule));
    } catch {}
  }, [schedule]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEMES, JSON.stringify(themes));
    } catch {}
  }, [themes]);

  // Derived active item, slide, next slide, background, and theme
  const activeItem = useMemo(() => {
    if (liveAdhocItem && activeItemId === liveAdhocItem.id) {
      return liveAdhocItem;
    }
    return schedule.find((item) => item.id === activeItemId) || liveAdhocItem || schedule[0];
  }, [schedule, activeItemId, liveAdhocItem]);

  const activeSongKey = useMemo(() => {
    if (!activeItem) return undefined;
    if (activeItem.musicalKey) return activeItem.musicalKey;
    if (activeItem.sourceId) {
      const matchedSong = songs.find((s) => s.id === activeItem.sourceId);
      if (matchedSong) return matchedSong.musicalKey;
    }
    const keyMatch = activeItem.subtitle?.match(/Key of ([A-G][#b]?)/i);
    return keyMatch ? keyMatch[1] : undefined;
  }, [activeItem, songs]);

  const effectiveActiveSongKey = useMemo(() => {
    if (!activeSongKey) return undefined;
    return transposeMusicalKey(activeSongKey, stageTransposeSemitones);
  }, [activeSongKey, stageTransposeSemitones]);

  const activeSongBpm = useMemo(() => {
    if (!activeItem) return undefined;
    if (activeItem.bpm) return activeItem.bpm;
    if (activeItem.sourceId) {
      const matchedSong = songs.find((s) => s.id === activeItem.sourceId);
      if (matchedSong?.bpm) return matchedSong.bpm;
    }
    return undefined;
  }, [activeItem, songs]);

  const currentSlide: Slide | null = useMemo(() => {
    if (!activeItem || activeItem.slides.length === 0) return null;
    const clamped = Math.min(Math.max(0, activeSlideIndex), activeItem.slides.length - 1);
    return activeItem.slides[clamped] || null;
  }, [activeItem, activeSlideIndex]);

  const nextSlide: Slide | null = useMemo(() => {
    if (!activeItem) return null;
    if (activeSlideIndex + 1 < activeItem.slides.length) {
      return activeItem.slides[activeSlideIndex + 1];
    }
    const currentIdx = schedule.findIndex((s) => s.id === activeItem.id);
    if (currentIdx >= 0 && currentIdx + 1 < schedule.length) {
      return schedule[currentIdx + 1].slides[0] || null;
    }
    return null;
  }, [activeItem, activeSlideIndex, schedule]);

  const activeBackground: MediaAsset = useMemo(() => {
    const overrideId =
      currentSlide?.backgroundOverrideId ||
      activeItem?.backgroundId ||
      (activeItem?.type === 'song' ? defaultSongBackgroundId : '') ||
      (activeItem?.type === 'scripture' ? defaultScriptureBackgroundId : '');
    return mediaPool.find((m) => m.id === overrideId) || mediaPool[0];
  }, [currentSlide, activeItem, mediaPool, defaultSongBackgroundId, defaultScriptureBackgroundId]);

  const activeLogoAsset: MediaAsset | null = useMemo(() => {
    if (defaultLogoMediaId) {
      const found = mediaPool.find((m) => m.id === defaultLogoMediaId);
      if (found) return found;
    }
    const defaultAsset = mediaPool.find((m) => m.id === 'default-freeworship-logo');
    if (defaultAsset) return defaultAsset;
    return {
      id: 'default-freeworship-logo',
      name: 'FreeWorship Official Logo',
      category: 'Logo / Graphic',
      type: 'image',
      mediaUrl: APP_LOGO,
      previewGradient: 'linear-gradient(135deg, #0284c7 0%, #1e1b4b 50%, #d97706 100%)',
    };
  }, [defaultLogoMediaId, mediaPool]);

  const activeTheme: ThemeTemplate = useMemo(() => {
    return themes.find((t) => t.id === activeItem?.themeId) || themes[0];
  }, [activeItem, themes]);

  // Distinct Section Jump Tags for Dynamic Song Flow Control
  const sectionJumpButtons = useMemo(() => {
    if (!activeItem) return [];
    const seen = new Map<string, number>();
    activeItem.slides.forEach((sl, idx) => {
      if (!seen.has(sl.tag)) {
        seen.set(sl.tag, idx);
      }
    });
    return Array.from(seen.entries()).map(([tag, index]) => ({ tag, index }));
  }, [activeItem]);

  // Preview Item (Schedule Item or Library Song) & Preview Slide
  const previewScheduleItem: ScheduleItem | null = useMemo(() => {
    if (!previewScheduleItemId) return null;
    return schedule.find((item) => item.id === previewScheduleItemId) || null;
  }, [previewScheduleItemId, schedule]);

  const previewSong: SongItem | null = useMemo(() => {
    if (previewScheduleItem) return null;
    if (previewSongId) {
      const found = songs.find((s) => s.id === previewSongId);
      if (found) return found;
    }
    if (selectedSongIds.length > 0) {
      const found = songs.find((s) => s.id === selectedSongIds[0]);
      if (found) return found;
    }
    return songs[0] || null;
  }, [previewScheduleItem, previewSongId, selectedSongIds, songs]);

  const previewTarget = useMemo(() => {
    if (previewScheduleItem) {
      return {
        kind: 'schedule' as const,
        id: previewScheduleItem.id,
        sourceId: previewScheduleItem.sourceId,
        type: previewScheduleItem.type,
        title: previewScheduleItem.title,
        subtitle: previewScheduleItem.subtitle,
        slides: previewScheduleItem.slides,
        backgroundId: previewScheduleItem.backgroundId,
        themeId: previewScheduleItem.themeId,
        scheduleItem: previewScheduleItem,
        song: null as SongItem | null,
      };
    }
    if (previewSong) {
      return {
        kind: 'song' as const,
        id: previewSong.id,
        sourceId: previewSong.id,
        type: 'song' as const,
        title: previewSong.title,
        subtitle: `${previewSong.author} • Key: ${previewSong.musicalKey}${
          previewSong.bpm ? ` • ${previewSong.bpm} BPM` : ''
        }`,
        slides: previewSong.slides,
        backgroundId: previewSong.defaultBackgroundId || defaultSongBackgroundId,
        themeId: activeTheme.id,
        scheduleItem: null as ScheduleItem | null,
        song: previewSong,
      };
    }
    return null;
  }, [previewScheduleItem, previewSong, defaultSongBackgroundId, activeTheme.id]);

  const previewSlide: Slide | null = useMemo(() => {
    if (!previewTarget || previewTarget.slides.length === 0) return null;
    const clamped = Math.max(0, Math.min(previewSlideIndex, previewTarget.slides.length - 1));
    return previewTarget.slides[clamped] || null;
  }, [previewTarget, previewSlideIndex]);

  const previewBackground: MediaAsset = useMemo(() => {
    const bgId = previewSlide?.backgroundOverrideId || previewTarget?.backgroundId;
    if (bgId) {
      const found = mediaPool.find((m) => m.id === bgId);
      if (found) return found;
    }
    return activeBackground;
  }, [previewSlide, previewTarget, mediaPool, activeBackground]);

  const previewTheme: ThemeTemplate = useMemo(() => {
    if (previewTarget?.themeId) {
      const found = themes.find((t) => t.id === previewTarget.themeId);
      if (found) return found;
    }
    return activeTheme;
  }, [previewTarget, themes, activeTheme]);

  const previewSectionJumpButtons = useMemo(() => {
    if (!previewTarget) return [];
    const seen = new Map<string, number>();
    previewTarget.slides.forEach((sl, idx) => {
      if (!seen.has(sl.tag)) {
        seen.set(sl.tag, idx);
      }
    });
    return Array.from(seen.entries()).map(([tag, index]) => ({ tag, index }));
  }, [previewTarget]);

  // Countdown Timer Effect
  useEffect(() => {
    if (!countdown.running) return;
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev.secondsRemaining <= 1) {
          return { ...prev, secondsRemaining: 0, running: false };
        }
        return { ...prev, secondsRemaining: prev.secondsRemaining - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [countdown.running]);

  // Reset stage transpose & disable announcement loop when switching active schedule items
  useEffect(() => {
    setStageTransposeSemitones(0);
    setAnnouncementLoop((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
  }, [activeItem?.id]);

  // Auto-log live worship song projections for CCLI reporting
  useEffect(() => {
    if (!activeItem || activeItem.type !== 'song') return;
    const matchedSong = activeItem.sourceId
      ? songs.find((s) => s.id === activeItem.sourceId)
      : songs.find((s) => s.title.toLowerCase() === activeItem.title.toLowerCase());
    setCcliLog((prev) => {
      const { nextLog } = recordSongProjectionForCcli(prev, {
        id: matchedSong?.id || activeItem.sourceId || activeItem.id,
        title: activeItem.title,
        author: matchedSong?.author || activeItem.subtitle?.split('•')[0]?.trim(),
        ccliNumber: matchedSong?.ccliNumber,
        musicalKey: effectiveActiveSongKey || matchedSong?.musicalKey,
      });
      return nextLog;
    });
  }, [activeItem?.id]);

  // Auto-advancing announcement / pre-service slide loop
  useEffect(() => {
    if (!announcementLoop.enabled || !activeItem || activeItem.slides.length <= 1) return;
    const intervalMs = Math.max(2, announcementLoop.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % activeItem.slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [announcementLoop.enabled, announcementLoop.intervalSec, activeItem]);

  // Lazy-load secondary bilingual Bible translation when selected
  useEffect(() => {
    if (!secondaryTranslation) return;
    if (customBibles[secondaryTranslation]?.length >= 50) return;
    if (!['KJV', 'NIV', 'NASB', 'ESV', 'MBB 1901', 'TLAB 1905'].includes(secondaryTranslation)) return;
    let active = true;
    loadBuiltInBible(secondaryTranslation).then((loaded) => {
      if (active && loaded && loaded.length > 0) {
        setCustomBibles((prev) => ({
          ...prev,
          [secondaryTranslation]: sortVersesCanonically(loaded),
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [secondaryTranslation, customBibles]);

  const secondaryTranslationVerses = useMemo(() => {
    if (!secondaryTranslation) return [];
    const custom = customBibles[secondaryTranslation];
    if (custom && custom.length > 0) return sortVersesCanonically(custom);
    return sortVersesCanonically(
      BIBLE_DATABASE.filter((v) => v.translation === secondaryTranslation)
    );
  }, [secondaryTranslation, customBibles]);

  const handleUpdateOperatorPin = (nextPin: string) => {
    setOperatorPin(nextPin);
    try {
      if (nextPin) {
        localStorage.setItem('freeworship_remote_operator_pin_v1', nextPin);
      } else {
        localStorage.removeItem('freeworship_remote_operator_pin_v1');
      }
    } catch {}
  };

  // Web MIDI foot-pedal & controller trigger listener
  useEffect(() => {
    let cleanup = () => {};
    startWebMidiListener(
      DEFAULT_MIDI_MAPPINGS,
      (action, summary) => {
        setMidiStatus((prev) => ({ ...prev, lastMessage: summary }));
        if (action === 'NEXT_SLIDE') remoteCommandHandlerRef.current({ action: 'NEXT_SLIDE' });
        else if (action === 'PREV_SLIDE') remoteCommandHandlerRef.current({ action: 'PREV_SLIDE' });
        else if (action === 'BLACKOUT') remoteCommandHandlerRef.current({ action: 'TOGGLE_PANIC', key: 'blackout' });
        else if (action === 'LOGO') remoteCommandHandlerRef.current({ action: 'TOGGLE_PANIC', key: 'logoMode' });
        else if (action === 'CLEAR') remoteCommandHandlerRef.current({ action: 'TOGGLE_PANIC', key: 'clearText' });
        else if (action === 'RESTORE') remoteCommandHandlerRef.current({ action: 'RESTORE_PANIC' });
      },
      (status) => setMidiStatus(status)
    ).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, []);

  const handleUpdateRouting = (next: MultiScreenRoutingSettings) => {
    setRoutingSettings(next);
    savePersistedRouting(next);
    if (next.enableStageMonitor === false) {
      closeExternalDisplayWindow('stage');
    }
  };

  // Auto-launch 2nd & 3rd screens on startup if configured
  useEffect(() => {
    if (routingSettings.autoLaunchOnStartup) {
      openExternalDisplayWindow('projector', routingSettings);
      if (routingSettings.enableStageMonitor !== false) {
        openExternalDisplayWindow('stage', routingSettings);
      }
    }
  }, []);

  // Resolve writer / composer for active live item (and preview item)
  const resolveItemAuthor = (item?: {
    type: ScheduleItem['type'];
    title: string;
    subtitle?: string;
    sourceId?: string;
  } | null): string | undefined => {
    if (!item) return undefined;
    if (item.type === 'song') {
      const matched = songs.find(
        (s) =>
          (item.sourceId && s.id === item.sourceId) ||
          s.title.trim().toLowerCase() === item.title.trim().toLowerCase()
      );
      if (matched?.author) return matched.author;
      if (
        item.subtitle &&
        !/^(opening|congregational|response|scripture)/i.test(item.subtitle.trim())
      ) {
        return item.subtitle.split('•')[0].trim();
      }
      return item.subtitle || undefined;
    }
    if (item.type === 'presentation' || item.type === 'announcement') {
      return item.subtitle || undefined;
    }
    return undefined;
  };

  const activeItemAuthor = useMemo(
    () => resolveItemAuthor(activeItem),
    [activeItem, songs]
  );

  // Broadcast live state on any change (<1ms zero-latency sync + LAN Android sync)
  useEffect(() => {
    const payload: LiveBroadcastPayload = {
      activeItemId: activeItem?.id || '',
      activeItemType: activeItem?.type || 'song',
      activeItemTitle: activeItem?.title || '',
      activeItemSubtitle: activeItem?.subtitle || '',
      activeItemAuthor,
      activeSlideIndex,
      currentSlide,
      nextSlide,
      activeItemSlides: activeItem?.slides || [],
      scheduleSummary: schedule.map((s) => ({
        id: s.id,
        type: s.type,
        title: s.title,
        subtitle: s.subtitle,
        slideCount: s.slides.length,
      })),
      songsCatalog: songs.map((s) => ({
        id: s.id,
        title: s.title,
        author: s.author,
        musicalKey: s.musicalKey,
        slideCount: s.slides.length,
      })),
      availableBibleTranslations: availableTranslations,
      background: activeBackground,
      logoAsset: activeLogoAsset,
      theme: activeTheme,
      routing: routingSettings,
      panic,
      stageAlert,
      countdown,
      logoTitle,
      logoSubtitle,
      activeSongKey,
      activeSongBpm,
      stageTransposeSemitones,
      remotePinRequired: Boolean(operatorPin),
      remotePinHash: hashRemotePin(operatorPin),
      timestamp: Date.now(),
    };
    liveSyncBus.publish(payload);
  }, [
    activeItem,
    activeItemAuthor,
    activeSlideIndex,
    currentSlide,
    nextSlide,
    schedule,
    songs,
    activeBackground,
    activeLogoAsset,
    activeTheme,
    routingSettings,
    panic,
    stageAlert,
    countdown,
    logoTitle,
    logoSubtitle,
    activeSongKey,
    activeSongBpm,
    stageTransposeSemitones,
    operatorPin,
  ]);

  // Navigation Handlers
  const goToNextSlide = () => {
    if (!activeItem) return;
    if (activeSlideIndex + 1 < activeItem.slides.length) {
      setActiveSlideIndex(activeSlideIndex + 1);
    } else {
      const idx = schedule.findIndex((i) => i.id === activeItem.id);
      if (idx >= 0 && idx + 1 < schedule.length) {
        setActiveItemId(schedule[idx + 1].id);
        setActiveSlideIndex(0);
      }
    }
  };

  const goToPrevSlide = () => {
    if (!activeItem) return;
    if (activeSlideIndex > 0) {
      setActiveSlideIndex(activeSlideIndex - 1);
    } else {
      const idx = schedule.findIndex((i) => i.id === activeItem.id);
      if (idx > 0) {
        const prevItem = schedule[idx - 1];
        setActiveItemId(prevItem.id);
        setActiveSlideIndex(Math.max(0, prevItem.slides.length - 1));
      }
    }
  };

  const goToNextPreviewSlide = () => {
    if (!previewTarget || previewTarget.slides.length === 0) return;
    setPreviewSlideIndex((p) => Math.min(previewTarget.slides.length - 1, p + 1));
  };

  const goToPrevPreviewSlide = () => {
    if (!previewTarget || previewTarget.slides.length === 0) return;
    setPreviewSlideIndex((p) => Math.max(0, p - 1));
  };

  // Helper to compile Scripture slides with optional Bilingual Secondary Translation
  const compileScriptureSlides = (versesToCompile: BibleVerse[]): { slides: Slide[]; title: string } => {
    const first = versesToCompile[0];
    const last = versesToCompile[versesToCompile.length - 1];
    const transLabel = secondaryTranslation
      ? `${first.translation} + ${secondaryTranslation}`
      : first.translation;
    const refTitle = `${first.book} ${first.chapter}:${first.verse}${
      versesToCompile.length > 1 ? `–${last.verse}` : ''
    } (${transLabel})`;

    const secMap = new Map<string, BibleVerse>();
    if (secondaryTranslation && secondaryTranslationVerses.length > 0) {
      for (const sv of secondaryTranslationVerses) {
        secMap.set(`${sv.book.toLowerCase()}|${sv.chapter}|${sv.verse}`, sv);
      }
    }

    const slides: Slide[] = versesToCompile.map((v) => {
      const sec = secMap.get(`${v.book.toLowerCase()}|${v.chapter}|${v.verse}`);
      return {
        id: `scr-${v.book}-${v.chapter}-${v.verse}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        tag: 'Scripture',
        lines: [`${v.verse} ${v.text}`],
        secondaryLines: sec ? [`${sec.verse} ${sec.text}`] : undefined,
        secondaryLabel: sec ? sec.translation : undefined,
        subtext: `${v.book} ${v.chapter}:${v.verse} (${transLabel})`,
      };
    });

    return { slides, title: refTitle };
  };

  // Direct Live Song Presentation: Shows song on Live View with all its slides without modifying the schedule
  const showSongOnLiveDirectly = (song: SongItem, startSlideIndex = 0, switchLayout = false) => {
    const existingSchedItem = schedule.find(
      (item) => item.sourceId === song.id || (item.title === song.title && item.type === 'song')
    );
    if (existingSchedItem) {
      setLiveAdhocItem(null);
      setActiveItemId(existingSchedItem.id);
      setActiveSlideIndex(Math.max(0, Math.min(startSlideIndex, existingSchedItem.slides.length - 1)));
    } else {
      const arrangedSlides = expandSongSlidesWithArrangement(song.slides, song.arrangement);
      const directItem: ScheduleItem = {
        id: `live-song-${song.id}`,
        type: 'song',
        title: song.title,
        subtitle: `${song.author} • Key of ${song.musicalKey}${song.bpm ? ` • ${song.bpm} BPM` : ''}`,
        sourceId: song.id,
        musicalKey: song.musicalKey,
        bpm: song.bpm,
        backgroundId: song.defaultBackgroundId || defaultSongBackgroundId || activeBackground.id,
        themeId: activeTheme.id,
        accompanimentAudioId: song.accompanimentAudioId,
        accompanimentFileName: song.accompanimentFileName,
        accompanimentCues: song.accompanimentCues,
        accompanimentMode: song.accompanimentMode,
        slides: arrangedSlides,
      };
      setLiveAdhocItem(directItem);
      setActiveItemId(directItem.id);
      setActiveSlideIndex(Math.max(0, Math.min(startSlideIndex, arrangedSlides.length - 1)));
    }
    if (switchLayout) {
      setCenterLayoutMode((prev) => (prev === 'preview' ? 'live' : prev));
    }
  };

  // Direct Live Scripture Presentation: Shows scripture on Live View with all slides without modifying the schedule
  const showScriptureOnLiveDirectly = (versesToCompile: BibleVerse[], startSlideIndex = 0, switchLayout = true) => {
    if (versesToCompile.length === 0) return;
    const { slides: compiledSlides, title: refTitle } = compileScriptureSlides(versesToCompile);

    const directItem: ScheduleItem = {
      id: `live-scr-${Date.now()}`,
      type: 'scripture',
      title: refTitle,
      subtitle: secondaryTranslation ? `Bilingual Scripture (${secondaryTranslation})` : 'Scripture Reading',
      backgroundId: defaultScriptureBackgroundId || activeBackground.id,
      themeId: 'theme-scripture-classic',
      slides: compiledSlides,
    };

    setLiveAdhocItem(directItem);
    setActiveItemId(directItem.id);
    setActiveSlideIndex(Math.max(0, Math.min(startSlideIndex, compiledSlides.length - 1)));
    if (switchLayout && centerLayoutMode === 'preview') {
      setCenterLayoutMode('live');
    }
  };

  const goLiveWithPreviewSong = (slideIdx = previewSlideIndex) => {
    if (!previewTarget) return;
    if (previewTarget.scheduleItem) {
      const target = previewTarget.scheduleItem;
      setLiveAdhocItem(null);
      setActiveItemId(target.id);
      setActiveSlideIndex(Math.max(0, Math.min(slideIdx, Math.max(0, target.slides.length - 1))));
      if (centerLayoutMode === 'preview') {
        setCenterLayoutMode('live');
      }
      return;
    }
    if (previewTarget.song) {
      showSongOnLiveDirectly(previewTarget.song, slideIdx, true);
    }
  };

  const applyBackgroundToSongs = (bgId: string) => {
    setSongs((prev) =>
      prev.map((s) => ({
        ...s,
        defaultBackgroundId: bgId,
      }))
    );
  };

  const handleCustomLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || detectMediaKind(file) !== 'image') {
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;
      const newLogoAsset: MediaAsset = {
        id: `custom-logo-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: 'Logo / Graphic',
        type: 'image',
        previewGradient: 'from-amber-600 to-amber-950',
        mediaUrl: dataUrl,
      };
      setMediaPool((prev) => [newLogoAsset, ...prev.filter((m) => !m.id.startsWith('custom-logo'))]);
      setDefaultLogoMediaId(newLogoAsset.id);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Global Zero-Latency Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (accompanimentModalSongId) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveScheduleToFile();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        scheduleJsonImportInputRef.current?.click();
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        (e.code === 'Digit2' || e.key === '@' || e.key === '2')
      ) {
        e.preventDefault();
        handleDisableSecondScreen();
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        goToNextSlide();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        goToPrevSlide();
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setPanic((prev) => ({ ...prev, blackout: !prev.blackout, logoMode: false }));
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setPanic((prev) => ({ ...prev, logoMode: !prev.logoMode, blackout: false }));
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setPanic((prev) => ({ ...prev, clearText: !prev.clearText }));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPanic({ blackout: false, logoMode: false, clearText: false });
      } else if (/^[1-9]$/.test(e.key)) {
        const numIdx = parseInt(e.key, 10) - 1;
        if (activeItem && numIdx < activeItem.slides.length) {
          setActiveSlideIndex(numIdx);
        }
      } else if (e.key.toLowerCase() === 'v') {
        const vSlide = activeItem?.slides.findIndex((s) => s.tag.toLowerCase().includes('verse'));
        if (vSlide !== undefined && vSlide >= 0) setActiveSlideIndex(vSlide);
      } else if (e.key.toLowerCase() === 'r') {
        const cSlide = activeItem?.slides.findIndex((s) => s.tag.toLowerCase().includes('chorus'));
        if (cSlide !== undefined && cSlide >= 0) setActiveSlideIndex(cSlide);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Prevent Electron/browser window navigation when external OS files are dragged outside dropzones
  useEffect(() => {
    const preventWindowFileDrop = (e: DragEvent) => {
      if (Array.from(e.dataTransfer?.types || []).includes('Files')) {
        e.preventDefault();
      }
    };
    window.addEventListener('dragover', preventWindowFileDrop);
    window.addEventListener('drop', preventWindowFileDrop);
    return () => {
      window.removeEventListener('dragover', preventWindowFileDrop);
      window.removeEventListener('drop', preventWindowFileDrop);
    };
  }, []);

  // Subscribe to Remote Control commands & Android connection events over IPC + HTTP
  const remoteCommandHandlerRef = useRef<(cmd: RemoteControlAction) => void>(() => {});
  const connectionEventHandlerRef = useRef<(ev: LanConnectionEvent) => void>(() => {});

  remoteCommandHandlerRef.current = async (cmd: RemoteControlAction) => {
    switch (cmd.action) {
      case 'NEXT_SLIDE':
        goToNextSlide();
        break;
      case 'PREV_SLIDE':
        goToPrevSlide();
        break;
      case 'SELECT_SLIDE':
        setActiveSlideIndex(cmd.index);
        setPanic((prev) => ({ ...prev, blackout: false, logoMode: false }));
        break;
      case 'SELECT_ITEM':
        setActiveItemId(cmd.itemId);
        setActiveSlideIndex(0);
        break;
      case 'TOGGLE_PANIC':
        setPanic((prev) => ({
          ...prev,
          blackout: cmd.key === 'blackout' ? !prev.blackout : false,
          logoMode: cmd.key === 'logoMode' ? !prev.logoMode : false,
          clearText: cmd.key === 'clearText' ? !prev.clearText : prev.clearText,
        }));
        break;
      case 'RESTORE_PANIC':
        setPanic({ blackout: false, logoMode: false, clearText: false });
        break;
      case 'TOGGLE_TIMER':
        setCountdown((prev) => ({ ...prev, running: !prev.running }));
        break;
      case 'SET_TIMER':
        setCountdown((prev) => ({
          ...prev,
          secondsRemaining: cmd.minutes * 60,
          running: true,
        }));
        break;
      case 'SEND_ALERT':
        setStageAlert({
          message: cmd.message,
          active: Boolean(cmd.message.trim()),
          urgent: cmd.urgent,
        });
        break;
      case 'CLEAR_ALERT':
        setStageAlert((prev) => ({ ...prev, active: false, message: '' }));
        break;
      case 'DELETE_SCHEDULE_ITEM':
        deleteScheduleItem(cmd.itemId);
        break;
      case 'CLEAR_SCHEDULE':
        setSchedule([]);
        setActiveItemId('');
        setActiveSlideIndex(0);
        break;
      case 'SET_TRANSPOSE':
        setStageTransposeSemitones(Math.max(-6, Math.min(6, Number(cmd.semitones) || 0)));
        break;
      case 'TRIGGER_PAD':
        worshipPadSynth.startOrSwitchKey(cmd.musicalKey);
        break;
      case 'STOP_PAD':
        worshipPadSynth.stopWithFade(1.5);
        break;
      case 'ADD_SONG_TO_SCHEDULE': {
        const foundSong = songs.find((s) => s.id === cmd.songId);
        if (foundSong) {
          addSongToSchedule(foundSong, Boolean(cmd.goLive));
        }
        break;
      }
      case 'ADD_CUSTOM_SONG_TO_SCHEDULE': {
        const title = formatSongTitleSmart(cmd.title) || 'Remote Song';
        const rawBlocks = cmd.lyrics
          .split(/\n\s*\n/)
          .map((b) => b.trim())
          .filter(Boolean);
        const slidesToUse: Slide[] = (rawBlocks.length > 0 ? rawBlocks : [cmd.lyrics.trim() || title]).map(
          (block, idx) => ({
            id: `remote-sl-${Date.now()}-${idx}`,
            tag: idx === 0 ? 'Verse 1' : `Slide ${idx + 1}`,
            lines: block
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean),
          })
        );
        const newSong: SongItem = {
          id: `remote-song-${Date.now()}`,
          title,
          author: cmd.author?.trim() || 'Added via Android Remote',
          ccliNumber: '',
          musicalKey: cmd.musicalKey?.trim() || 'G',
          slides: slidesToUse,
        };
        setSongs((prev) => [newSong, ...prev]);
        addSongToSchedule(newSong, Boolean(cmd.goLive));
        break;
      }
      case 'ADD_SCRIPTURE_TO_SCHEDULE': {
        const parsed = parseScriptureReference(cmd.reference);
        if (parsed) {
          const requestedTrans = cmd.translation || selectedTranslation;
          let transPool =
            customBibles[requestedTrans] && customBibles[requestedTrans].length > 0
              ? customBibles[requestedTrans]
              : BIBLE_DATABASE.filter((v) => v.translation === requestedTrans);

          // Dynamically load full 66-book built-in Bible if that translation wasn't opened on PC yet
          if (
            (!customBibles[requestedTrans] || customBibles[requestedTrans].length < 50) &&
            ['KJV', 'NIV', 'NASB', 'ESV', 'MBB 1901', 'TLAB 1905'].includes(requestedTrans)
          ) {
            try {
              const loaded = await loadBuiltInBible(requestedTrans);
              if (loaded && loaded.length > 0) {
                transPool = loaded;
                setCustomBibles((prev) => ({ ...prev, [requestedTrans]: loaded }));
              }
            } catch {}
          }

          const poolToSearch = transPool.length > 0 ? transPool : activeTranslationVerses;
          const matchedVerses = poolToSearch.filter((v) => {
            const bookNorm = resolveBookName(v.book).toLowerCase();
            if (bookNorm !== parsed.book.toLowerCase()) return false;
            if (v.chapter !== parsed.chapter) return false;
            if (parsed.verseStart !== undefined) {
              const end = parsed.verseEnd ?? parsed.verseStart;
              return v.verse >= parsed.verseStart && v.verse <= end;
            }
            return true;
          });

          if (matchedVerses.length > 0) {
            sendVerseListToSchedule(matchedVerses, Boolean(cmd.goLive));
          } else {
            const verseRefSuffix =
              parsed.verseStart !== undefined
                ? parsed.verseEnd && parsed.verseEnd !== parsed.verseStart
                  ? `:${parsed.verseStart}-${parsed.verseEnd}`
                  : `:${parsed.verseStart}`
                : '';
            const fullRefLabel = `${parsed.book} ${parsed.chapter}${verseRefSuffix} (${requestedTrans})`;
            const fallbackItem: ScheduleItem = {
              id: `sched-scr-remote-${Date.now()}`,
              type: 'scripture',
              title: fullRefLabel,
              subtitle: 'Scripture Reading (Remote)',
              backgroundId: activeBackground.id,
              themeId: 'theme-scripture-classic',
              slides: [
                {
                  id: `scr-remote-sl-${Date.now()}`,
                  tag: 'Scripture',
                  lines: [cmd.reference],
                  subtext: fullRefLabel,
                },
              ],
            };
            setSchedule((prev) => [...prev, fallbackItem]);
            if (cmd.goLive) {
              setActiveItemId(fallbackItem.id);
              setActiveSlideIndex(0);
            }
          }
        }
        break;
      }
    }
  };

  connectionEventHandlerRef.current = (ev: LanConnectionEvent) => {
    setHeaderConnectedClients(ev.connectedCount);
    prevConnectedClientsRef.current = ev.connectedCount;
    triggerAndroidConnectionToast(ev.type, ev.ip, ev.device);
  };

  useEffect(() => {
    return subscribeRemoteCommands(
      (cmd) => remoteCommandHandlerRef.current(cmd),
      (ev) => connectionEventHandlerRef.current(ev)
    );
  }, []);

  // Live Quick-Edit Reflow Functions
  const startQuickEdit = (slide: Slide) => {
    setQuickEditSlideId(slide.id);
    setQuickEditText(slide.lines.join('\n'));
    setQuickEditSubtext(slide.subtext || '');
  };

  const saveQuickEdit = () => {
    if (!activeItem || !quickEditSlideId) return;
    const updatedLines = quickEditText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    setSchedule((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        return {
          ...item,
          slides: item.slides.map((sl) =>
            sl.id === quickEditSlideId
              ? {
                  ...sl,
                  lines: updatedLines.length > 0 ? updatedLines : [''],
                  subtext: quickEditSubtext.trim() || undefined,
                }
              : sl
          ),
        };
      })
    );
    setQuickEditSlideId(null);
  };

  // Add Song to Schedule (supports arrangement expansion + optional startSlideIndex)
  const addSongToSchedule = (
    song: SongItem,
    goLiveImmediately = false,
    startSlideIndex = 0
  ) => {
    const arranged = expandSongSlidesWithArrangement(song.slides, song.arrangement);
    const newItem: ScheduleItem = {
      id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'song',
      title: song.title,
      subtitle: `${song.author} • Key of ${song.musicalKey}${song.bpm ? ` • ${song.bpm} BPM` : ''}`,
      sourceId: song.id,
      musicalKey: song.musicalKey,
      bpm: song.bpm,
      backgroundId: song.defaultBackgroundId || activeBackground.id,
      themeId: activeTheme.id,
      accompanimentAudioId: song.accompanimentAudioId,
      accompanimentFileName: song.accompanimentFileName,
      accompanimentCues: song.accompanimentCues,
      accompanimentMode: song.accompanimentMode,
      slides: arranged.map((s, idx) => ({ ...s, id: `${s.id}-${Date.now()}-${idx}` })),
    };
    setSchedule((prev) => [...prev, newItem]);
    if (goLiveImmediately) {
      setActiveItemId(newItem.id);
      setActiveSlideIndex(Math.max(0, Math.min(startSlideIndex, newItem.slides.length - 1)));
      if (centerLayoutMode === 'preview') {
        setCenterLayoutMode('live');
      }
    }
  };

  const handleUpdateSongAccompaniment = (
    songId: string,
    updates: {
      accompanimentAudioId?: string;
      accompanimentFileName?: string;
      accompanimentCues?: AccompanimentCue[];
      accompanimentMode?: AccompanimentMode;
    }
  ) => {
    const applyPatch = <T extends {
      accompanimentAudioId?: string;
      accompanimentFileName?: string;
      accompanimentCues?: AccompanimentCue[];
      accompanimentMode?: AccompanimentMode;
    }>(obj: T): T => ({
      ...obj,
      ...('accompanimentAudioId' in updates
        ? { accompanimentAudioId: updates.accompanimentAudioId }
        : {}),
      ...('accompanimentFileName' in updates
        ? { accompanimentFileName: updates.accompanimentFileName }
        : {}),
      ...('accompanimentCues' in updates
        ? { accompanimentCues: updates.accompanimentCues }
        : {}),
      ...('accompanimentMode' in updates
        ? { accompanimentMode: updates.accompanimentMode }
        : {}),
    });

    const targetSong = songs.find((s) => s.id === songId);
    const targetTitleLower = targetSong?.title.trim().toLowerCase() || '';

    setSongs((prev) => prev.map((song) => (song.id === songId ? applyPatch(song) : song)));

    setSchedule((prev) =>
      prev.map((item) =>
        item.type === 'song' &&
        (item.sourceId === songId ||
          (targetTitleLower && item.title.trim().toLowerCase() === targetTitleLower))
          ? applyPatch(item)
          : item
      )
    );

    if (
      liveAdhocItem &&
      liveAdhocItem.type === 'song' &&
      (liveAdhocItem.sourceId === songId ||
        liveAdhocItem.id === `live-song-${songId}` ||
        (targetTitleLower && liveAdhocItem.title.trim().toLowerCase() === targetTitleLower))
    ) {
      setLiveAdhocItem((prev) => (prev ? applyPatch(prev) : prev));
    }
  };

  // Save Song from Modal
  const handleSaveSong = (savedSong: SongItem, addToSched: boolean) => {
    const normalizedSavedSong: SongItem = {
      ...savedSong,
      title: formatSongTitleSmart(savedSong.title) || savedSong.title.trim(),
    };
    setSongs((prev) => {
      const exists = prev.some((s) => s.id === normalizedSavedSong.id);
      return exists
        ? prev.map((s) => (s.id === normalizedSavedSong.id ? normalizedSavedSong : s))
        : [normalizedSavedSong, ...prev];
    });
    setSchedule((prev) =>
      prev.map((item) =>
        item.sourceId === normalizedSavedSong.id
          ? {
              ...item,
              title: normalizedSavedSong.title,
              subtitle: `${normalizedSavedSong.author} • Key of ${normalizedSavedSong.musicalKey}`,
              slides: normalizedSavedSong.slides,
            }
          : item
      )
    );
    if (addToSched) {
      addSongToSchedule(normalizedSavedSong, true);
    }
    setSongModalOpen(false);
    setEditingSong(null);
  };

  // Import OpenLyrics XML / OpenSong XML / ChordPro / TXT / FreeWorship Songs JSON
  const handleSongFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const importedSongs: SongItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
          try {
            const bundle = parseBackupOrModuleJson(text);
            if (bundle.songs && bundle.songs.length > 0) {
              importedSongs.push(...bundle.songs.map((s) => normalizeSongItem(s, file.name)));
            }
          } catch {
            const song = importChordProOrTextSong(text, file.name);
            importedSongs.push(normalizeSongItem(song, file.name));
          }
        } else {
          const isXml = lower.endsWith('.xml') || text.trim().startsWith('<');
          const song = isXml
            ? importOpenLyricsOrXmlSong(text, file.name)
            : importChordProOrTextSong(text, file.name);
          importedSongs.push(normalizeSongItem(song, file.name));
        }
      } catch (err) {
        console.error('Song file import error:', err);
      }
    }

    if (importedSongs.length > 0) {
      setSongs((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const uniqueNew = importedSongs.filter((s) => !existingIds.has(s.id));
        const updatedPrev = prev.map(
          (s) => importedSongs.find((inc) => inc.id === s.id) || s
        );
        return [...uniqueNew, ...updatedPrev];
      });
      addSongToSchedule(importedSongs[0], true);
      alert(`Successfully imported ${importedSongs.length} song(s) into your library!`);
    } else {
      alert(
        'No valid songs found in selected file(s). Supported formats: FreeWorship Songs JSON (.fwx.json), OpenLyrics (.xml), OpenSong (.xml), ChordPro (.cho), or Plain Text (.txt).'
      );
    }
    e.target.value = '';
  };

  // Save Schedule (.fws.json) directly to disk
  const handleSaveScheduleToFile = () => {
    if (schedule.length === 0) {
      setScheduleNotice('Cannot save: Service schedule is currently empty.');
      setTimeout(() => setScheduleNotice(null), 3500);
      return;
    }
    exportScheduleJson(schedule, themes);
    setScheduleNotice(`✓ Saved schedule (${schedule.length} item${schedule.length > 1 ? 's' : ''}) to file.`);
    setTimeout(() => setScheduleNotice(null), 3500);
  };

  // Load Schedule (.fws.json or .json) directly from file into Run-of-Show
  const handleScheduleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = parseBackupOrModuleJson(text);
      if (bundle.schedule && bundle.schedule.length > 0) {
        await handleApplyImportedBundle(bundle, 'replace');
        setScheduleNotice(`✓ Successfully loaded Schedule with ${bundle.schedule.length} item(s) from ${file.name}`);
        setTimeout(() => setScheduleNotice(null), 4000);
      } else {
        setScheduleNotice(`Notice: No valid schedule items found in ${file.name}`);
        setTimeout(() => setScheduleNotice(null), 4000);
      }
    } catch (err) {
      console.error('Failed to import schedule JSON:', err);
      setScheduleNotice(`Load error: ${err instanceof Error ? err.message : 'Invalid schedule file'}`);
      setTimeout(() => setScheduleNotice(null), 4000);
    }
    e.target.value = '';
  };

  // Import Settings & Themes (.fwsettings.json)
  const handleSettingsJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = parseBackupOrModuleJson(text);
      await handleApplyImportedBundle(bundle, 'merge');
    } catch (err) {
      console.error('Failed to import settings JSON:', err);
    }
    e.target.value = '';
  };

  // Master Import Bundle Processor (Songs, Bibles, Schedule, Themes & Display Routing Settings)
  const handleApplyImportedBundle = async (
    bundle: FreeWorshipBackupBundle,
    mode: 'merge' | 'replace'
  ): Promise<string> => {
    const importedParts: string[] = [];

    if (bundle.songs && bundle.songs.length > 0) {
      setSongs((prev) => {
        if (mode === 'replace') return bundle.songs!;
        const incomingMap = new Map(bundle.songs!.map((s) => [s.id, s]));
        const merged = prev.map((s) => incomingMap.get(s.id) || s);
        const existingIds = new Set(prev.map((s) => s.id));
        const added = bundle.songs!.filter((s) => !existingIds.has(s.id));
        return [...added, ...merged];
      });
      importedParts.push(`${bundle.songs.length} Songs`);
    }

    if (bundle.bibles && Object.keys(bundle.bibles).length > 0) {
      const bibleEntries = Object.entries(bundle.bibles);
      for (const [code, verses] of bibleEntries) {
        if (Array.isArray(verses) && verses.length > 0) {
          await saveBibleToIndexedDB(code, verses);
        }
      }
      setCustomBibles((prev) => ({
        ...(mode === 'replace' ? {} : prev),
        ...bundle.bibles,
      }));
      if (bibleEntries[0]) {
        setSelectedTranslation(bibleEntries[0][0]);
      }
      importedParts.push(`${bibleEntries.length} Bible Translation(s)`);
    }

    if (bundle.schedule && bundle.schedule.length > 0) {
      setSchedule((prev) => {
        const next = mode === 'replace' ? bundle.schedule! : [...prev, ...bundle.schedule!];
        if (next[0]) {
          setActiveItemId(next[0].id);
          setActiveSlideIndex(0);
        }
        return next;
      });
      importedParts.push(`${bundle.schedule.length} Schedule Item(s)`);
    }

    if (bundle.settings) {
      if (bundle.settings.themes && bundle.settings.themes.length > 0) {
        setThemes((prev) => {
          if (mode === 'replace') return bundle.settings!.themes!;
          const incomingMap = new Map(bundle.settings!.themes!.map((t) => [t.id, t]));
          const merged = prev.map((t) => incomingMap.get(t.id) || t);
          const existingIds = new Set(prev.map((t) => t.id));
          const added = bundle.settings!.themes!.filter((t) => !existingIds.has(t.id));
          return [...added, ...merged];
        });
        importedParts.push(`${bundle.settings.themes.length} Theme(s)`);
      }
      if (bundle.settings.routingSettings) {
        handleUpdateRouting(bundle.settings.routingSettings);
        importedParts.push('Multi-Screen & Transition Settings');
      }
      if (bundle.settings.logoTitle) {
        setLogoTitle(bundle.settings.logoTitle);
      }
      if (bundle.settings.logoSubtitle) {
        setLogoSubtitle(bundle.settings.logoSubtitle);
      }
    }

    return importedParts.length > 0
      ? `Imported: ${importedParts.join(' • ')}`
      : 'File parsed, no new changes found.';
  };

  // Import PowerPoint (.pptx) Presentation File
  const handlePptxFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { scheduleItem, extractedMedia } = await importPptxFile(file, activeTheme.id);
      if (extractedMedia.length > 0) {
        setMediaPool((prev) => [...extractedMedia, ...prev]);
      }
      setSchedule((prev) => [...prev, scheduleItem]);
      setActiveItemId(scheduleItem.id);
      setActiveSlideIndex(0);
    } catch (err) {
      console.error('Failed to import PPTX:', err);
    }
    e.target.value = '';
  };

  // Export Service Schedule or Active Deck to Microsoft PowerPoint (.pptx)
  const handleExportScheduleToPptx = async () => {
    if (schedule.length === 0) return;
    try {
      const { filename, slideCount } = await exportScheduleToPptx(
        schedule,
        themes,
        activeTheme
      );
      setScheduleNotice(`Exported ${slideCount} slides to ${filename}`);
      setTimeout(() => setScheduleNotice(null), 4000);
    } catch (err) {
      console.error('Failed to export schedule as PPTX:', err);
      setScheduleNotice('Could not export PowerPoint file.');
      setTimeout(() => setScheduleNotice(null), 4000);
    }
  };

  const handleExportActiveItemToPptx = async () => {
    if (!activeItem) return;
    try {
      const matchedTheme = themes.find((t) => t.id === activeItem.themeId) || activeTheme;
      const { filename, slideCount } = await exportScheduleItemToPptx(activeItem, matchedTheme);
      setScheduleNotice(`Exported "${activeItem.title}" (${slideCount} slides) to ${filename}`);
      setTimeout(() => setScheduleNotice(null), 4000);
    } catch (err) {
      console.error('Failed to export active item as PPTX:', err);
    }
  };

  // =========================================================================
  // 66-BOOK OFFLINE SCRIPTURE ENGINE & JSON/XML BIBLE IMPORTER
  // =========================================================================
  // Built-in Standard Bibles: KJV, NIV, NASB, Magandang Balita Bibliya 1901 (MBB 1901), Tagalog Ang Biblia (TLAB 1905), ESV
  const BUILTIN_TRANSLATIONS = useMemo(() => ['KJV', 'NIV', 'NASB', 'ESV', 'MBB 1901', 'TLAB 1905'], []);

  const allAvailableBiblesMap: Record<string, BibleVerse[]> = useMemo(() => {
    const map: Record<string, BibleVerse[]> = {};
    BUILTIN_TRANSLATIONS.forEach((code) => {
      map[code] = BIBLE_DATABASE.filter((v) => v.translation === code);
    });
    Object.entries(customBibles).forEach(([code, verses]) => {
      if (code !== 'WEB') {
        map[code] = verses;
      }
    });
    return map;
  }, [customBibles, BUILTIN_TRANSLATIONS]);

  const availableTranslations = useMemo(() => {
    const codes = new Set<string>(BUILTIN_TRANSLATIONS);
    Object.keys(customBibles).forEach((c) => {
      if (c !== 'WEB') codes.add(c);
    });
    return Array.from(codes);
  }, [customBibles, BUILTIN_TRANSLATIONS]);

  useEffect(() => {
    if (selectedTranslation === 'WEB') {
      setSelectedTranslation('KJV');
      return;
    }
    if (
      ['KJV', 'NIV', 'NASB', 'ESV', 'MBB 1901', 'TLAB 1905'].includes(selectedTranslation) &&
      (!customBibles[selectedTranslation] || !isBibleCanonicallyIndexed(customBibles[selectedTranslation]))
    ) {
      loadBuiltInBible(selectedTranslation).then((verses) => {
        if (verses && verses.length > 0) {
          setCustomBibles((prev) => ({ ...prev, [selectedTranslation]: verses }));
        }
      });
    }
  }, [selectedTranslation, customBibles]);

  const activeTranslationVerses: BibleVerse[] = useMemo(() => {
    const customList = customBibles[selectedTranslation];
    const source =
      customList && customList.length > 0
        ? customList
        : BIBLE_DATABASE.filter((v) => v.translation === selectedTranslation);

    // Auto-normalize: If any verse has a localized book name, map it to canonical English name
    if (
      source.length > 0 &&
      source.some((v) => v.book === '1 Mga Hari' || v.book === 'Mateo' || v.book === 'Juan' || v.book === 'Exodo')
    ) {
      return source.map((v) => ({ ...v, book: resolveBookName(v.book) }));
    }
    return source;
  }, [customBibles, selectedTranslation]);

  const canonicalBibleVerses: BibleVerse[] = useMemo(() => {
    return sortVersesCanonically(activeTranslationVerses);
  }, [activeTranslationVerses]);

  const canonicalVerseMap = useMemo(() => {
    const map = new Map<string, BibleVerse>();
    for (const v of canonicalBibleVerses) {
      map.set(`${v.translation}-${v.book}-${v.chapter}-${v.verse}`, v);
    }
    return map;
  }, [canonicalBibleVerses]);

  // Import local JSON / XML 66-book Bible file
  const handleBibleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBibleImportStatus(`Parsing ${file.name}...`);
    try {
      const content = await file.text();
      const { translationCode, verses, allTranslations } = parseBibleFile(content, file.name);

      if (allTranslations && Object.keys(allTranslations).length > 0) {
        for (const [code, tVerses] of Object.entries(allTranslations)) {
          if (tVerses.length > 0) {
            await saveBibleToIndexedDB(code, tVerses);
          }
        }
        setCustomBibles((prev) => ({ ...prev, ...allTranslations }));
        const primaryCode = translationCode || Object.keys(allTranslations)[0];
        setSelectedTranslation(primaryCode);
        const totalCount = Object.values(allTranslations).reduce((acc, cur) => acc + cur.length, 0);
        setBibleImportStatus(
          `Installed ${Object.keys(allTranslations).join(', ')} (${totalCount.toLocaleString()} verses saved offline)`
        );
      } else if (verses.length > 0) {
        await saveBibleToIndexedDB(translationCode, verses);
        setCustomBibles((prev) => ({ ...prev, [translationCode]: verses }));
        setSelectedTranslation(translationCode);
        setBibleImportStatus(
          `Installed ${translationCode} (${verses.length.toLocaleString()} verses across 66 books)`
        );
      } else {
        setBibleImportStatus('No valid verses found in file. Check JSON/XML structure.');
      }
    } catch (err) {
      setBibleImportStatus(
        `Import error: ${err instanceof Error ? err.message : 'Invalid Bible file'}`
      );
    }
    e.target.value = '';
  };

  // 1-Click Download & Offline Install of Full 31,102-Verse 66-Book Bible
  const handleInstallFullPublicBible = async (
    edition: BuiltInBibleEdition | 'en_kjv' | 'en_niv' | 'en_nasb' | 'en_esv' | 'tl_abtag' | 'tl_tlab1905'
  ) => {
    const meta = BIBLE_EDITIONS[edition as BuiltInBibleEdition] || BIBLE_EDITIONS.en_kjv;
    setIsDownloadingBible(true);
    setBibleImportStatus(`Downloading complete 66-book ${meta.label} (${meta.code})...`);
    try {
      const { translationCode, verses } = await fetchAndInstallPublicDomainBible(edition);
      setCustomBibles((prev) => ({ ...prev, [translationCode]: verses }));
      setSelectedTranslation(translationCode);
      setBibleImportStatus(
        `Offline ${translationCode} Ready (${verses.length.toLocaleString()} verses saved to IndexedDB)`
      );
    } catch (err) {
      setBibleImportStatus(
        `Offline notice: Could not download ${meta.code} from CDN (${err instanceof Error ? err.message : 'network error'}). You can also click "Import Bible" with your own JSON/XML file.`
      );
    } finally {
      setIsDownloadingBible(false);
    }
  };

  const sendVerseListToSchedule = (versesToCompile: BibleVerse[], goLive: boolean) => {
    if (versesToCompile.length === 0) return;
    const { slides: compiledSlides, title: refTitle } = compileScriptureSlides(versesToCompile);

    const newSched: ScheduleItem = {
      id: `sched-scr-${Date.now()}`,
      type: 'scripture',
      title: refTitle,
      subtitle: secondaryTranslation ? `Bilingual Scripture (${secondaryTranslation})` : 'Scripture Reading',
      backgroundId: defaultScriptureBackgroundId || activeBackground.id,
      themeId: 'theme-scripture-classic',
      slides: compiledSlides,
    };

    setSchedule((prev) => [...prev, newSched]);
    if (goLive) {
      setActiveItemId(newSched.id);
      setActiveSlideIndex(0);
    }
  };

  const applySlideBackgroundOverride = (slideId: string, bgId: string) => {
    if (!activeItem) return;
    const updateSlides = (slidesList: Slide[]) =>
      slidesList.map((sl) =>
        sl.id === slideId ? { ...sl, backgroundOverrideId: bgId || undefined } : sl
      );

    if (liveAdhocItem && liveAdhocItem.id === activeItem.id) {
      setLiveAdhocItem({ ...liveAdhocItem, slides: updateSlides(liveAdhocItem.slides) });
    } else {
      setSchedule((prev) =>
        prev.map((item) =>
          item.id === activeItem.id ? { ...item, slides: updateSlides(item.slides) } : item
        )
      );
    }
  };

  // Apply Background or Theme to Active Schedule Item
  const applyBackgroundToActiveItem = (bgId: string) => {
    if (!activeItem) return;
    setSchedule((prev) =>
      prev.map((item) => (item.id === activeItem.id ? { ...item, backgroundId: bgId } : item))
    );
  };

  const applyThemeToActiveItem = (themeId: string) => {
    if (!activeItem) return;
    setSchedule((prev) =>
      prev.map((item) => (item.id === activeItem.id ? { ...item, themeId } : item))
    );
  };

  // Save Theme from ThemeDesignerModal
  const handleSaveTheme = (savedTheme: ThemeTemplate, applyImmediately: boolean) => {
    setThemes((prev) => {
      const exists = prev.some((t) => t.id === savedTheme.id);
      return exists
        ? prev.map((t) => (t.id === savedTheme.id ? savedTheme : t))
        : [savedTheme, ...prev];
    });
    if (applyImmediately) {
      applyThemeToActiveItem(savedTheme.id);
    }
    setThemeModalOpen(false);
    setEditingTheme(null);
  };

  const handleDeleteTheme = (themeId: string) => {
    if (themes.length <= 1) return;
    setThemes((prev) => prev.filter((t) => t.id !== themeId));
  };

  const isExternalFileDrag = (e: React.DragEvent) => {
    const types = Array.from(e.dataTransfer?.types || []);
    if (types.includes('application/x-freeworship-items')) return false;
    return types.includes('Files') || (e.dataTransfer?.files?.length ?? 0) > 0;
  };

  // Custom Media File Import (Images & Videos across all supported formats)
  const importMediaFiles = (files: FileList | File[]) => {
    const newAssets: MediaAsset[] = [];
    Array.from(files).forEach((file, idx) => {
      const kind = detectMediaKind(file);
      if (kind !== 'video' && kind !== 'image') return;
      const url = createTypedObjectUrl(file);
      newAssets.push({
        id: `media-custom-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: 'Custom Upload',
        type: kind === 'video' ? 'video' : 'image',
        previewGradient: 'linear-gradient(135deg, #1e293b, #0f172a)',
        mediaUrl: url,
      });
    });
    if (newAssets.length === 0) return;
    setMediaPool((prev) => [...newAssets, ...prev]);
    applyBackgroundToActiveItem(newAssets[0].id);
  };

  // Custom Audio Track Import (for drag-and-drop onto Audio/Pad or Media tab)
  const importAudioTrackFiles = (files: FileList | File[]) => {
    const newTracks: AudioTrackItem[] = [];
    Array.from(files).forEach((file, idx) => {
      if (detectMediaKind(file) !== 'audio') return;
      const url = createTypedObjectUrl(file);
      newTracks.push({
        id: `audio-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        category: 'Custom Audio',
        url,
      });
    });
    if (newTracks.length === 0) return;
    setAudioTracks((prev) => [...newTracks, ...prev]);
  };

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      importMediaFiles(e.target.files);
    }
    e.target.value = '';
  };

  // Reorder or Delete Schedule Item
  const moveScheduleItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= schedule.length) return;
    setSchedule((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      copy.splice(target, 0, removed);
      return copy;
    });
  };

  const deleteScheduleItem = (id: string) => {
    setSchedule((prev) => {
      const next = prev.filter((i) => i.id !== id);
      if (activeItemId === id) {
        if (next.length > 0) {
          const removedIdx = prev.findIndex((i) => i.id === id);
          const nextTarget = next[Math.min(removedIdx, next.length - 1)];
          setActiveItemId(nextTarget.id);
        } else {
          setActiveItemId('');
        }
        setActiveSlideIndex(0);
      }
      return next;
    });
  };

  const clearAllScheduleItems = () => {
    if (schedule.length === 0) return;
    setPendingDelete({
      category: 'All Schedule Items',
      ids: schedule.map((s) => s.id),
      titles: [`Entire Service Schedule (${schedule.length} items in Run-of-Show)`],
    });
  };

  // Add Spontaneous Slide to Current Item
  const addSpontaneousSlide = () => {
    if (!activeItem) return;
    const newSlide: Slide = {
      id: `spont-${Date.now()}`,
      tag: 'Announcement',
      lines: spontaneousLines
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      subtext: spontaneousTitle,
    };
    const newIndex = activeItem.slides.length;
    setSchedule((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, slides: [...item.slides, newSlide] } : item
      )
    );
    setActiveSlideIndex(newIndex);
    setShowQuickSlideModal(false);
  };

  // Filtered Songs List for Display & Multi-Select (Sorted Alphabetically by Title)
  const filteredSongs = useMemo(() => {
    let list = songs;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = songs.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.author.toLowerCase().includes(q) ||
          s.ccliNumber.toLowerCase().includes(q) ||
          Boolean(s.accompanimentFileName?.toLowerCase().includes(q)) ||
          (q.length >= 2 &&
            Boolean(s.accompanimentAudioId) &&
            ('accompaniment'.includes(q) || 'accomp'.includes(q) || 'track'.includes(q))) ||
          (q.length >= 2 &&
            Boolean(s.accompanimentCues?.length) &&
            'rehearsed'.includes(q)) ||
          s.slides.some((sl) => sl.lines.join(' ').toLowerCase().includes(q))
      );
    }
    return [...list].sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
    );
  }, [songs, searchQuery]);

  const getVerseKey = (v: BibleVerse) => `${v.translation}-${v.book}-${v.chapter}-${v.verse}`;

  // Multi-Select & Song Preview Click Handlers (Supports CTRL + Click and Shift + Click range selection)
  const handleSongItemSelect = (songId: string, index: number, e: React.MouseEvent) => {
    if (e.detail > 1) return;

    setPreviewScheduleItemId(null);
    setPreviewSongId(songId);
    setPreviewSlideIndex(0);
    setCenterLayoutMode((prev) => (prev === 'live' ? 'preview' : prev));

    if (e.shiftKey && lastClickedSongIdx !== null) {
      const start = Math.min(lastClickedSongIdx, index);
      const end = Math.max(lastClickedSongIdx, index);
      const rangeIds = filteredSongs.slice(start, end + 1).map((s) => s.id);
      setSelectedSongIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedSongIds((prev) =>
        prev.includes(songId) ? prev.filter((id) => id !== songId) : [...prev, songId]
      );
      setLastClickedSongIdx(index);
    } else {
      setSelectedSongIds([songId]);
      setLastClickedSongIdx(index);
    }
  };

  const handleVerseItemSelect = (
    verse: BibleVerse,
    index: number,
    e: React.MouseEvent,
    projectOnSingleClick = false
  ) => {
    const vKey = getVerseKey(verse);
    if (e.shiftKey && lastClickedVerseIdx !== null) {
      const start = Math.min(lastClickedVerseIdx, index);
      const end = Math.max(lastClickedVerseIdx, index);
      const rangeKeys = canonicalBibleVerses.slice(start, end + 1).map(getVerseKey);
      setSelectedVerseKeys((prev) => Array.from(new Set([...prev, ...rangeKeys])));
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedVerseKeys((prev) =>
        prev.includes(vKey) ? prev.filter((k) => k !== vKey) : [...prev, vKey]
      );
      setLastClickedVerseIdx(index);
    } else {
      setSelectedVerseKeys([vKey]);
      setLastClickedVerseIdx(index);
      if (projectOnSingleClick) {
        showScriptureOnLiveDirectly([verse], 0);
      }
    }
  };

  const handleMediaItemSelect = (mediaId: string, index: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClickedMediaIdx !== null) {
      const start = Math.min(lastClickedMediaIdx, index);
      const end = Math.max(lastClickedMediaIdx, index);
      const rangeIds = mediaPool.slice(start, end + 1).map((m) => m.id);
      setSelectedMediaIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedMediaIds((prev) =>
        prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId]
      );
      setLastClickedMediaIdx(index);
    } else {
      setSelectedMediaIds([mediaId]);
      setLastClickedMediaIdx(index);
      applyBackgroundToActiveItem(mediaId);
    }
  };

  const handleAudioItemSelect = (trackId: string, index: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClickedAudioIdx !== null) {
      const start = Math.min(lastClickedAudioIdx, index);
      const end = Math.max(lastClickedAudioIdx, index);
      const rangeIds = audioTracks.slice(start, end + 1).map((t) => t.id);
      setSelectedAudioIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedAudioIds((prev) =>
        prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
      );
      setLastClickedAudioIdx(index);
    } else {
      setSelectedAudioIds([trackId]);
      setLastClickedAudioIdx(index);
    }
  };

  // Add Media Asset(s) as a Schedule Presentation Item
  const addMediaAssetsToSchedule = (assets: MediaAsset[], goLive = false) => {
    if (assets.length === 0) return;
    const newItems: ScheduleItem[] = assets.map((asset) => ({
      id: `sched-media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'announcement',
      title: asset.name,
      subtitle: `${asset.category} (${asset.type.toUpperCase()})`,
      backgroundId: asset.id,
      themeId: activeTheme.id,
      slides: [
        {
          id: `media-sl-${asset.id}-${Date.now()}`,
          tag: 'Media',
          lines: [''],
          subtext: asset.name,
          backgroundOverrideId: asset.id,
        },
      ],
    }));
    setSchedule((prev) => [...prev, ...newItems]);
    if (goLive && newItems[0]) {
      setActiveItemId(newItems[0].id);
      setActiveSlideIndex(0);
    }
  };

  // Request Deletion with Checkbox Confirmation Modal
  const requestDeleteSongs = (ids: string[]) => {
    const targets = songs.filter((s) => ids.includes(s.id));
    if (targets.length === 0) return;
    setPendingDelete({
      category: 'Song',
      ids: targets.map((s) => s.id),
      titles: targets.map((s) => `${s.title} (${s.author})`),
    });
  };

  const requestDeleteMedia = (ids: string[]) => {
    const targets = mediaPool.filter((m) => ids.includes(m.id));
    if (targets.length === 0) return;
    setPendingDelete({
      category: 'Media',
      ids: targets.map((m) => m.id),
      titles: targets.map((m) => `${m.name} (${m.category})`),
    });
  };

  const requestDeleteAudioTracks = (ids: string[]) => {
    const targets = audioTracks.filter((t) => ids.includes(t.id));
    if (targets.length === 0) return;
    setPendingDelete({
      category: 'Audio Track',
      ids: targets.map((t) => t.id),
      titles: targets.map((t) => t.title),
    });
  };

  const executeConfirmedDelete = () => {
    if (!pendingDelete) return;
    const idSet = new Set(pendingDelete.ids);
    if (pendingDelete.category === 'Song') {
      setSongs((prev) => prev.filter((s) => !idSet.has(s.id)));
      setSelectedSongIds((prev) => prev.filter((id) => !idSet.has(id)));
    } else if (pendingDelete.category === 'Media') {
      setMediaPool((prev) => {
        const remaining = prev.filter((m) => !idSet.has(m.id));
        return remaining.length > 0 ? remaining : DEFAULT_MEDIA_POOL.slice(0, 1);
      });
      if (defaultLogoMediaId && idSet.has(defaultLogoMediaId)) {
        setDefaultLogoMediaId('');
      }
      setSelectedMediaIds((prev) => prev.filter((id) => !idSet.has(id)));
    } else if (pendingDelete.category === 'Audio Track') {
      setAudioTracks((prev) => prev.filter((t) => !idSet.has(t.id)));
      setSelectedAudioIds((prev) => prev.filter((id) => !idSet.has(id)));
    } else if (pendingDelete.category === 'All Schedule Items') {
      setSchedule([]);
      setActiveItemId('');
      setActiveSlideIndex(0);
    } else if (pendingDelete.category === 'Schedule Item') {
      setSchedule((prev) => {
        const next = prev.filter((i) => !idSet.has(i.id));
        if (idSet.has(activeItemId)) {
          setActiveItemId(next[0]?.id || '');
          setActiveSlideIndex(0);
        }
        return next;
      });
    }
    setPendingDelete(null);
  };

  // Drag-and-Drop Drop Handler on Service Schedule
  const handleScheduleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOverSchedule(false);
    const raw = e.dataTransfer.getData('application/x-freeworship-items');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as {
        category: 'songs' | 'scripture' | 'media';
        ids: string[];
      };
      if (parsed.category === 'songs') {
        const toAdd = songs.filter((s) => parsed.ids.includes(s.id));
        toAdd.forEach((s) => addSongToSchedule(s, false));
      } else if (parsed.category === 'scripture') {
        const versesToAdd = parsed.ids
          .map((id) => canonicalVerseMap.get(id))
          .filter((v): v is BibleVerse => Boolean(v));
        if (versesToAdd.length > 0) {
          sendVerseListToSchedule(versesToAdd, false);
        }
      } else if (parsed.category === 'media') {
        const assetsToAdd = mediaPool.filter((m) => parsed.ids.includes(m.id));
        addMediaAssetsToSchedule(assetsToAdd, false);
      }
    } catch {}
  };

  // -------------------------------------------------------------------------
  // WORKSPACE RENDERERS (Modularized for Single & Side-by-Side Dual View Modes)
  // -------------------------------------------------------------------------
  const renderLiveHeader = (isSideBySide = false) => (
    <div className="p-2.5 bg-booth-900 border-b border-booth-800 flex flex-col gap-2 shrink-0 min-w-0">
      <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
        <div className="min-w-[140px] flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider border border-emerald-500/40 flex items-center gap-1 shrink-0 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span>LIVE</span>
            </span>
            <h2 className="font-bold text-sm lg:text-base text-white truncate">
              {activeItem?.title || 'No Schedule Items'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 truncate mt-0.5">
            {activeItem?.subtitle ||
              (schedule.length === 0
                ? 'Service schedule is currently empty'
                : 'Select an item to present')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0 max-w-full">
          {activeItem?.type === 'song' && activeSongKey && (
            <div
              className="flex items-center gap-1 bg-booth-950 px-1.5 py-1 rounded-lg border border-booth-800 shrink-0 whitespace-nowrap"
              title="Live Song Transpose (updates Stage Monitor Chords & Worship Pad Key)"
            >
              <span className="text-[10px] font-mono font-black text-amber-300 px-1">
                {effectiveActiveSongKey}
                {stageTransposeSemitones !== 0
                  ? ` (${stageTransposeSemitones > 0 ? `+${stageTransposeSemitones}` : stageTransposeSemitones})`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => setStageTransposeSemitones((t) => Math.max(-6, t - 1))}
                className="px-1.5 py-0.5 rounded bg-booth-850 hover:bg-booth-700 text-[10px] font-bold text-slate-200"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setStageTransposeSemitones((t) => Math.min(6, t + 1))}
                className="px-1.5 py-0.5 rounded bg-booth-850 hover:bg-booth-700 text-[10px] font-bold text-slate-200"
              >
                +
              </button>
            </div>
          )}

          {activeItem && activeItem.slides.length > 1 && (
            <div className="flex items-center gap-1 bg-booth-950 px-1.5 py-1 rounded-lg border border-booth-800 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() =>
                  setAnnouncementLoop((prev) => ({ ...prev, enabled: !prev.enabled }))
                }
                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition whitespace-nowrap ${
                  announcementLoop.enabled
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-booth-850 hover:bg-booth-700 text-slate-300'
                }`}
                title="Auto-advance & loop slides (great for pre-service announcements or .PPTX)"
              >
                {announcementLoop.enabled ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <Repeat className="w-3 h-3" />
                )}
                <span>{announcementLoop.enabled ? 'Looping' : 'Loop'}</span>
              </button>
              <select
                value={announcementLoop.intervalSec}
                onChange={(e) =>
                  setAnnouncementLoop((prev) => ({
                    ...prev,
                    intervalSec: Number(e.target.value),
                  }))
                }
                className="bg-booth-900 border border-booth-700 rounded px-1 py-0.5 text-[10px] font-mono text-amber-300 focus:outline-none"
                title="Auto-advance interval"
              >
                {[5, 8, 12, 20, 30].map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}s
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            data-tour="pc-quick-slide-btn"
            onClick={() => setShowQuickSlideModal(true)}
            disabled={!activeItem}
            className="px-2 py-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-xs font-bold text-amber-300 border border-booth-700 flex items-center gap-1 disabled:opacity-40 whitespace-nowrap shrink-0"
            title="Add a spontaneous lyric or announcement slide on the fly"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{isSideBySide || adaptiveLayout.compactTopBar ? '+ Quick' : '+ Quick Slide'}</span>
          </button>
          <div className="flex items-center gap-1 bg-booth-950 p-1 rounded-lg border border-booth-800 shrink-0 whitespace-nowrap">
            <button
              onClick={goToPrevSlide}
              disabled={!activeItem || activeItem.slides.length === 0}
              className="px-2 py-1 rounded bg-booth-850 hover:bg-booth-700 text-xs font-bold text-white flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
              title="Previous Slide (Left/Up Arrow)"
            >
              <SkipBack className="w-3.5 h-3.5 shrink-0" />
              {!isSideBySide && <span className="hidden sm:inline">Prev</span>}
            </button>
            <button
              onClick={goToNextSlide}
              disabled={!activeItem || activeItem.slides.length === 0}
              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-black text-white flex items-center gap-1 shadow disabled:opacity-40 whitespace-nowrap"
              title="Next Slide (Spacebar / Right Arrow)"
            >
              <span>Next</span>
              <SkipForward className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Song Flow Control Bar + Quick Slide Transition & Text Boundary Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Jump:
          </span>
          {sectionJumpButtons.map(({ tag, index }) => {
            const isCurrentSection = currentSlide?.tag === tag;
            return (
              <button
                key={`${tag}-${index}`}
                onClick={() => setActiveSlideIndex(index)}
                className={`px-2 py-0.5 rounded-md text-xs font-bold border transition ${
                  isCurrentSection
                    ? 'bg-emerald-500 text-black border-emerald-300 shadow font-black'
                    : `${getTagBadgeStyle(tag)} hover:brightness-125`
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div
          data-tour="pc-view-transition"
          className="flex items-center gap-1.5 bg-booth-950 px-2 py-1 rounded-lg border border-booth-800 flex-wrap"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
            Transition:
          </span>
          <select
            value={routingSettings.transition?.type || 'fade'}
            onChange={(e) => {
              const nextType = e.target.value as SlideTransitionType;
              handleUpdateRouting({
                ...routingSettings,
                transition: {
                  type: nextType,
                  durationMs: routingSettings.transition?.durationMs ?? 380,
                  easing:
                    routingSettings.transition?.easing ||
                    'cubic-bezier(0.22, 1, 0.36, 1)',
                },
              });
            }}
            className="bg-booth-900 border border-booth-700 rounded px-1.5 py-0.5 text-[11px] font-bold text-white focus:outline-none"
            title="Select slide transition animation"
          >
            <option value="fade">Crossfade</option>
            <option value="slide-up">Slide Up</option>
            <option value="slide-down">Slide Down</option>
            <option value="slide-left">Push Left</option>
            <option value="zoom-in">Scale Zoom</option>
            <option value="blur-fade">Blur Dissolve</option>
            <option value="flip-3d">3D Flip</option>
            <option value="cut">Instant Cut (0ms)</option>
          </select>

          <select
            value={routingSettings.transition?.durationMs ?? 380}
            onChange={(e) => {
              const nextMs = parseInt(e.target.value, 10);
              handleUpdateRouting({
                ...routingSettings,
                transition: {
                  type: routingSettings.transition?.type || 'fade',
                  durationMs: nextMs,
                  easing:
                    routingSettings.transition?.easing ||
                    'cubic-bezier(0.22, 1, 0.36, 1)',
                },
              });
            }}
            className="bg-booth-900 border border-booth-700 rounded px-1 py-0.5 text-[11px] font-mono text-amber-300 focus:outline-none"
            title="Transition Speed"
          >
            <option value={180}>180ms</option>
            <option value={380}>380ms</option>
            <option value={600}>600ms</option>
            <option value={950}>950ms</option>
          </select>

          {!isSideBySide && (
            <button
              type="button"
              onClick={() => {
                setDisplaySettingsTab('text-boundary');
                setDisplaySettingsOpen(true);
              }}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-[10px] font-bold text-amber-300 flex items-center gap-1"
              title="Open Text Boundary Box, Font & Word Wrap Studio"
            >
              <Move className="w-3 h-3" />
              <span>Text Boundary & Fonts</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderPreviewHeader = (isSideBySide = false) => (
    <div className="p-2.5 bg-booth-900 border-b border-booth-800 flex flex-col gap-2 shrink-0 min-w-0">
      <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
        <div className="min-w-[140px] flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 whitespace-nowrap">
              <Eye className="w-3 h-3" />
              <span>PREVIEW</span>
            </span>
            <h2 className="font-bold text-sm lg:text-base text-white truncate">
              {previewTarget?.title || 'No Item Selected'}
            </h2>
          </div>
          <p className="text-xs text-slate-300 truncate mt-0.5">
            {previewTarget
              ? previewTarget.subtitle
              : 'Select any song or schedule item to preview its slides'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0 max-w-full">
          {previewTarget && (
            <>
              {previewTarget.song && (
                <button
                  onClick={() => addSongToSchedule(previewTarget.song!, false)}
                  className="px-2 py-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-xs font-semibold text-slate-200 border border-booth-700 whitespace-nowrap shrink-0"
                  title="Add this song to the service schedule"
                >
                  + Schedule
                </button>
              )}
              <button
                onClick={() => goLiveWithPreviewSong(previewSlideIndex)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-black text-white flex items-center gap-1 shadow whitespace-nowrap shrink-0"
                title="Project this item live to screen immediately"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Go Live</span>
              </button>
            </>
          )}
          <div className="flex items-center gap-1 bg-booth-950 p-1 rounded-lg border border-booth-800 shrink-0 whitespace-nowrap">
            <button
              onClick={goToPrevPreviewSlide}
              disabled={!previewTarget || previewTarget.slides.length === 0}
              className="px-2 py-1 rounded bg-booth-850 hover:bg-booth-700 text-xs font-bold text-white flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
              title="Previous Preview Slide"
            >
              <SkipBack className="w-3.5 h-3.5 shrink-0" />
              {!isSideBySide && <span className="hidden sm:inline">Prev</span>}
            </button>
            <button
              onClick={goToNextPreviewSlide}
              disabled={!previewTarget || previewTarget.slides.length === 0}
              className="px-2 py-1 rounded bg-booth-850 hover:bg-booth-700 text-xs font-bold text-white flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
              title="Next Preview Slide"
            >
              {!isSideBySide && <span className="hidden sm:inline">Next</span>}
              <SkipForward className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Song Flow Control Bar for Preview Item */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 mr-1">
            Jump:
          </span>
          {previewSectionJumpButtons.map(({ tag, index }) => {
            const isCurrentSection = previewSlide?.tag === tag;
            return (
              <button
                key={`preview-${tag}-${index}`}
                onClick={() => {
                  setPreviewSlideIndex(index);
                }}
                onDoubleClick={() => {
                  setPreviewSlideIndex(index);
                  goLiveWithPreviewSong(index);
                }}
                title={`Preview ${tag} (Double-click to Project Live)`}
                className={`px-2 py-0.5 rounded-md text-xs font-bold border transition ${
                  isCurrentSection
                    ? 'bg-amber-400 text-black border-amber-300 shadow font-black'
                    : `${getTagBadgeStyle(tag)} hover:brightness-125`
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 bg-booth-950 px-2 py-0.5 rounded-lg border border-booth-800">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span>Double-click slide to go live</span>
        </div>
      </div>
    </div>
  );

  const renderLiveSlideDeck = (isSideBySide = false) => {
    if (!activeItem || activeItem.slides.length === 0) {
      return (
        <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-3">
          <Layers className="w-12 h-12 text-slate-600 mb-1" />
          <h3 className="text-base font-bold text-slate-300">
            {schedule.length === 0
              ? 'Service Schedule is Empty'
              : 'No Slides in Selected Item'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm">
            {schedule.length === 0
              ? 'Click "+ Schedule" on any song, Bible passage, or media item, or drag and drop items to begin presenting.'
              : 'Add slides to this item using "+ Quick Slide" or select another item from the schedule.'}
          </p>
        </div>
      );
    }

    if (slideDeckViewMode === 'grid') {
      const colsClass = isSideBySide
        ? adaptiveLayout.sideBySideDeckCols === 2
          ? 'grid-cols-2'
          : 'grid-cols-1'
        : adaptiveLayout.singleDeckCols === 3
        ? 'grid-cols-3'
        : adaptiveLayout.singleDeckCols === 2
        ? 'grid-cols-2'
        : 'grid-cols-1';
      return (
        <div className={`grid ${colsClass} gap-3`}>
          {activeItem.slides.map((slide, idx) => {
            const isLive = idx === activeSlideIndex;
            const isEditingThis = quickEditSlideId === slide.id;

            return (
              <div
                key={slide.id}
                onClick={() => {
                  if (!isEditingThis) setActiveSlideIndex(idx);
                }}
                className={`relative rounded-xl border-2 p-3 flex flex-col justify-between transition-all cursor-pointer min-h-[148px] ${
                  isLive
                    ? 'bg-emerald-950/35 border-emerald-400 ring-4 ring-emerald-500/30 shadow-xl'
                    : 'bg-booth-900 border-booth-800 hover:border-booth-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-mono text-[11px] font-black ${
                        isLive
                          ? 'bg-emerald-400 text-black'
                          : 'bg-booth-800 text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getTagBadgeStyle(
                        slide.tag
                      )}`}
                    >
                      {slide.tag}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {isLive && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[9px] uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                        ON AIR
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startQuickEdit(slide);
                      }}
                      className="p-1 rounded hover:bg-booth-700 text-slate-400 hover:text-white"
                      title="Quick-Edit Slide Live (Instant Reflow)"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isEditingThis ? (
                  <div
                    className="space-y-2 z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <textarea
                      rows={3}
                      value={quickEditText}
                      onChange={(e) => setQuickEditText(e.target.value)}
                      className="w-full bg-booth-950 border border-amber-400 rounded p-1.5 text-xs text-white focus:outline-none"
                      autoFocus
                    />
                    <input
                      type="text"
                      placeholder="Subtext / Reference (e.g. Genesis 1:1)"
                      value={quickEditSubtext}
                      onChange={(e) => setQuickEditSubtext(e.target.value)}
                      className="w-full bg-booth-950 border border-booth-700 rounded p-1 text-[11px] font-mono text-amber-300"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setQuickEditSlideId(null)}
                        className="px-2 py-0.5 rounded bg-booth-800 text-[10px] text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={saveQuickEdit}
                        className="px-2.5 py-0.5 rounded bg-emerald-500 text-black font-bold text-[10px]"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="my-auto space-y-1">
                    {slide.lines.map((line, lIdx) => (
                      <p
                        key={lIdx}
                        className={`text-xs leading-snug font-semibold ${
                          isLive ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {line}
                      </p>
                    ))}
                    {slide.secondaryLines && slide.secondaryLines.length > 0 && (
                      <div className="pt-1 border-t border-booth-800/80 space-y-0.5">
                        {slide.secondaryLines.map((sLine, sIdx) => (
                          <p key={`sec-${sIdx}`} className="text-[11px] leading-snug italic text-amber-200/90">
                            {sLine}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!isEditingThis && (
                  <div
                    className="mt-2 pt-1.5 border-t border-booth-800 flex items-center justify-between gap-1.5 flex-wrap text-[11px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="truncate text-amber-300 font-mono min-w-0 flex-1">
                      {slide.chords
                        ? `♪ ${transposeChordLine(slide.chords, stageTransposeSemitones)}`
                        : slide.backgroundOverrideId
                        ? 'Custom Slide BG'
                        : `Key [${idx + 1}]`}
                    </span>
                    <select
                      value={slide.backgroundOverrideId || ''}
                      onChange={(e) => applySlideBackgroundOverride(slide.id, e.target.value)}
                      className={`max-w-[110px] bg-booth-950 border rounded px-1 py-0.5 text-[10px] focus:outline-none shrink-0 ${
                        slide.backgroundOverrideId
                          ? 'border-sky-500/60 text-sky-300 font-bold'
                          : 'border-booth-800 text-slate-400'
                      }`}
                      title="Per-slide background override"
                    >
                      <option value="">BG: Default</option>
                      {mediaPool.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    /* LIVE: LIST VIEW */
    return (
      <div className="space-y-2">
        {activeItem.slides.map((slide, idx) => {
          const isLive = idx === activeSlideIndex;
          const isEditingThis = quickEditSlideId === slide.id;

          return (
            <div
              key={slide.id}
              onClick={() => {
                if (!isEditingThis) setActiveSlideIndex(idx);
              }}
              className={`rounded-xl border-2 p-3 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isLive
                  ? 'bg-emerald-950/35 border-emerald-400 ring-2 ring-emerald-400/40 shadow-md'
                  : 'bg-booth-900 border-booth-800 hover:border-booth-600'
              }`}
            >
              {/* Left column: Index + Tag + Badges */}
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`w-6 h-6 rounded flex items-center justify-center font-mono text-xs font-black ${
                    isLive
                      ? 'bg-emerald-400 text-black'
                      : 'bg-booth-800 text-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${getTagBadgeStyle(
                    slide.tag
                  )}`}
                >
                  {slide.tag}
                </span>
                {isLive && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[9px] uppercase tracking-wider shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                    ON AIR
                  </span>
                )}
              </div>

              {/* Center column: Lines + Chords or Quick Edit */}
              <div className="flex-1 min-w-0">
                {isEditingThis ? (
                  <div
                    className="space-y-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <textarea
                      rows={2}
                      value={quickEditText}
                      onChange={(e) => setQuickEditText(e.target.value)}
                      className="w-full bg-booth-950 border border-amber-400 rounded p-1.5 text-xs text-white"
                      autoFocus
                    />
                    <input
                      type="text"
                      placeholder="Subtext / Reference (optional)"
                      value={quickEditSubtext}
                      onChange={(e) => setQuickEditSubtext(e.target.value)}
                      className="w-full bg-booth-950 border border-booth-700 rounded p-1 text-[11px] font-mono text-amber-300"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setQuickEditSlideId(null)}
                        className="px-2 py-0.5 rounded bg-booth-800 text-[11px] text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={saveQuickEdit}
                        className="px-2.5 py-0.5 rounded bg-emerald-500 text-black font-bold text-[11px]"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                      {slide.lines.join('  •  ')}
                    </p>
                    {slide.chords && (
                      <p className="text-[11px] font-mono text-amber-300/90 mt-0.5 truncate">
                        ♪ {slide.chords}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Right column: Edit + Live Switcher */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startQuickEdit(slide);
                  }}
                  className="p-1.5 rounded hover:bg-booth-700 text-slate-400 hover:text-white"
                  title="Quick-Edit Slide Live"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                {isLive ? (
                  <span className="px-3 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs">
                    Active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSlideIndex(idx);
                    }}
                    className="px-3 py-1 rounded bg-booth-800 hover:bg-emerald-600 hover:text-white border border-booth-700 text-xs font-bold text-slate-200 transition"
                  >
                    Go Live
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderPreviewSlideDeck = (isSideBySide = false) => {
    if (!previewTarget) {
      return (
        <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-3">
          <Music className="w-12 h-12 text-slate-600 mb-1" />
          <h3 className="text-base font-bold text-slate-300">
            No Item Selected for Preview
          </h3>
          <p className="text-xs text-slate-400 max-w-sm">
            Click any song in the library or any item in the Service Schedule to inspect its slides before projecting live.
          </p>
        </div>
      );
    }

    if (slideDeckViewMode === 'grid') {
      const colsClass = isSideBySide
        ? adaptiveLayout.sideBySideDeckCols === 2
          ? 'grid-cols-2'
          : 'grid-cols-1'
        : adaptiveLayout.singleDeckCols === 3
        ? 'grid-cols-3'
        : adaptiveLayout.singleDeckCols === 2
        ? 'grid-cols-2'
        : 'grid-cols-1';
      return (
        <div className={`grid ${colsClass} gap-3`}>
          {previewTarget.slides.map((slide, idx) => {
            const isPreviewed = idx === previewSlideIndex;
            const isLiveOnProjector =
              (previewTarget.scheduleItem
                ? activeItem?.id === previewTarget.scheduleItem.id
                : activeItem?.sourceId === previewTarget.id) && idx === activeSlideIndex;

            return (
              <div
                key={slide.id}
                onClick={() => {
                  setPreviewSlideIndex(idx);
                }}
                onDoubleClick={() => {
                  setPreviewSlideIndex(idx);
                  goLiveWithPreviewSong(idx);
                }}
                title="Click to preview • Double-click to Project Live"
                className={`relative rounded-xl border-2 p-3 flex flex-col justify-between transition-all cursor-pointer min-h-[148px] ${
                  isLiveOnProjector
                    ? 'bg-emerald-950/30 border-emerald-400 ring-2 ring-emerald-500/40 shadow-xl'
                    : isPreviewed
                    ? 'bg-amber-950/30 border-amber-400 ring-4 ring-amber-500/30 shadow-xl'
                    : 'bg-booth-900 border-booth-800 hover:border-booth-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-mono text-[11px] font-black ${
                        isLiveOnProjector
                          ? 'bg-emerald-400 text-black'
                          : isPreviewed
                          ? 'bg-amber-400 text-black'
                          : 'bg-booth-800 text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getTagBadgeStyle(
                        slide.tag
                      )}`}
                    >
                      {slide.tag}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {isLiveOnProjector && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[9px] uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                        ON AIR
                      </span>
                    )}
                    {isPreviewed && !isLiveOnProjector && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black font-black text-[9px] uppercase tracking-wider">
                        PREVIEW
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewSlideIndex(idx);
                        goLiveWithPreviewSong(idx);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white flex items-center gap-1 shadow"
                      title="Project this slide live to screen"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Live</span>
                    </button>
                  </div>
                </div>

                <div className="my-auto space-y-1">
                  {slide.lines.map((line, lIdx) => (
                    <p
                      key={lIdx}
                      className={`text-xs leading-snug font-semibold ${
                        isLiveOnProjector
                          ? 'text-emerald-200'
                          : isPreviewed
                          ? 'text-amber-100'
                          : 'text-slate-200'
                      }`}
                    >
                      {line}
                    </p>
                  ))}
                </div>

                {slide.chords && (
                  <div className="mt-2 pt-1.5 border-t border-booth-800 flex items-center justify-between text-[11px] text-amber-300 font-mono">
                    <span className="truncate">♪ {slide.chords}</span>
                    <span className="text-[10px] text-slate-500 font-sans">
                      Key [{idx + 1}]
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    /* PREVIEW: LIST VIEW */
    return (
      <div className="space-y-2">
        {previewTarget.slides.map((slide, idx) => {
          const isPreviewed = idx === previewSlideIndex;
          const isLiveOnProjector =
            (previewTarget.scheduleItem
              ? activeItem?.id === previewTarget.scheduleItem.id
              : activeItem?.sourceId === previewTarget.id) && idx === activeSlideIndex;

          return (
            <div
              key={slide.id}
              onClick={() => {
                setPreviewSlideIndex(idx);
              }}
              onDoubleClick={() => {
                setPreviewSlideIndex(idx);
                goLiveWithPreviewSong(idx);
              }}
              title="Click to preview • Double-click to Project Live"
              className={`rounded-xl border-2 p-3 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isLiveOnProjector
                  ? 'bg-emerald-950/30 border-emerald-400 ring-2 ring-emerald-500/40 shadow-md'
                  : isPreviewed
                  ? 'bg-amber-950/35 border-amber-400 ring-2 ring-amber-400/40 shadow-md'
                  : 'bg-booth-900 border-booth-800 hover:border-booth-600'
              }`}
            >
              {/* Left column: Index + Tag + Badges */}
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`w-6 h-6 rounded flex items-center justify-center font-mono text-xs font-black ${
                    isLiveOnProjector
                      ? 'bg-emerald-400 text-black'
                      : isPreviewed
                      ? 'bg-amber-400 text-black'
                      : 'bg-booth-800 text-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${getTagBadgeStyle(
                    slide.tag
                  )}`}
                >
                  {slide.tag}
                </span>
                {isLiveOnProjector && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[9px] uppercase tracking-wider shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                    ON AIR
                  </span>
                )}
                {isPreviewed && !isLiveOnProjector && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black font-black text-[9px] uppercase tracking-wider shrink-0">
                    PREVIEW
                  </span>
                )}
              </div>

              {/* Center column: Lyrics + Chords */}
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                  {slide.lines.join('  •  ')}
                </p>
                {slide.chords && (
                  <p className="text-[11px] font-mono text-amber-300/90 mt-0.5 truncate">
                    ♪ {slide.chords}
                  </p>
                )}
              </div>

              {/* Right column: Action */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewSlideIndex(idx);
                    goLiveWithPreviewSong(idx);
                  }}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-black text-white flex items-center gap-1 shadow"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Go Live</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      data-ui-theme={uiColorTheme}
      className="ui-console-shell h-screen w-screen bg-booth-950 text-slate-100 flex flex-col overflow-hidden select-none"
    >
      {/* Hidden Global File Inputs */}
      <input
        ref={songImportInputRef}
        type="file"
        accept=".json,.xml,.cho,.crd,.pro,.txt"
        multiple
        onChange={handleSongFileImport}
        className="hidden"
      />
      <input
        ref={pptxImportInputRef}
        type="file"
        accept=".pptx"
        onChange={handlePptxFileImport}
        className="hidden"
      />
      <input
        ref={bibleImportInputRef}
        type="file"
        accept=".json,.xml,.xmm"
        onChange={handleBibleFileUpload}
        className="hidden"
      />
      <input
        ref={scheduleJsonImportInputRef}
        type="file"
        accept=".json,.fws.json"
        onChange={handleScheduleJsonImport}
        className="hidden"
      />
      <input
        ref={settingsJsonImportInputRef}
        type="file"
        accept=".json"
        onChange={handleSettingsJsonImport}
        className="hidden"
      />

      {/* =====================================================================
          TOP COMMAND BAR: VS Code Studio Header (Option 1)
          Left: FreeWorship Logo + Native Text Menus (File, Output, View, Tools, Help)
          Center: Emergency Panic Live Controls ([B] Blackout, [L] Logo, [C] Clear)
          Right: Quick Output Triggers, Remote Status & Layout Controls
         ===================================================================== */}
      <header
        style={{ height: `${adaptiveLayout.topBarHeightPx}px` }}
        className="bg-booth-950/95 border-b border-booth-800 px-2 flex items-center justify-between gap-1.5 shrink-0 select-none relative z-50 text-xs overflow-visible"
        data-top-menubar
      >
        {/* Left: App Branding & VS Code Native Dropdown Menus */}
        <div className="flex items-center gap-0.5 shrink-0">
          {/* Brand Mark with new Logo */}
          <div className="flex items-center gap-1.5 px-1.5 py-0.5 mr-1 select-none">
            <img
              src={APP_LOGO}
              alt="FreeWorship Logo"
              className="w-5 h-5 rounded-md object-contain shadow-sm shrink-0"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.triedRelative) {
                  target.dataset.triedRelative = 'true';
                  target.src = './logo.png';
                }
              }}
            />
            {!adaptiveLayout.compactTopBar && (
              <span className="font-display font-black tracking-tight text-xs text-white flex items-center">
                <span className="text-cyan-400">FREE</span>
                <span>WORSHIP</span>
              </span>
            )}
          </div>

          {/* Menus Container */}
          <div data-tour="pc-menus" className="flex items-center gap-0.5">
            {/* FILE MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === 'file' ? null : 'file')}
                onMouseEnter={() => {
                  if (openTopMenu) setOpenTopMenu('file');
                }}
                className={`px-2.5 py-1 rounded text-xs transition font-medium ${
                  openTopMenu === 'file'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                File
              </button>

              {openTopMenu === 'file' && (
                <div className="absolute top-full left-0 mt-1 min-w-[240px] bg-booth-900/98 backdrop-blur-md border border-booth-700/80 rounded-md shadow-2xl py-1 z-50 text-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      if (schedule.length > 0 && !window.confirm('Clear current service schedule?')) return;
                      setSchedule([]);
                      setActiveItemId('');
                      setActiveSlideIndex(0);
                      setScheduleNotice('Service schedule cleared.');
                      setTimeout(() => setScheduleNotice(null), 3000);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                      <span>New Schedule</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      scheduleJsonImportInputRef.current?.click();
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <FolderOpen className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                      <span>Load Schedule...</span>
                    </span>
                    <kbd className="text-[10px] text-slate-400 font-mono">Ctrl+O</kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      handleSaveScheduleToFile();
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                      <span>Save Schedule...</span>
                    </span>
                    <kbd className="text-[10px] text-slate-400 font-mono">Ctrl+S</kbd>
                  </button>

                  <button
                    type="button"
                    disabled={schedule.length === 0}
                    onClick={() => {
                      setOpenTopMenu(null);
                      handleExportScheduleToPptx();
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group disabled:opacity-40"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-amber-400 group-hover:text-amber-300" />
                      <span>Export Schedule as PowerPoint (.pptx)...</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!activeItem}
                    onClick={() => {
                      setOpenTopMenu(null);
                      handleExportActiveItemToPptx();
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group disabled:opacity-40"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-3.5 h-3.5 text-amber-400 group-hover:text-amber-300" />
                      <span>Export Active Deck as PowerPoint (.pptx)</span>
                    </span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setImportExportModalOpen(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                      <span>Import / Export Library & Backup...</span>
                    </span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      if (window.confirm('Remove all items from current schedule?')) {
                        setSchedule([]);
                        setActiveItemId('');
                        setActiveSlideIndex(0);
                      }
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-red-500/20 hover:text-red-300 text-left transition group text-red-400"
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Schedule</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* OUTPUT MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === 'output' ? null : 'output')}
                onMouseEnter={() => {
                  if (openTopMenu) setOpenTopMenu('output');
                }}
                className={`px-2.5 py-1 rounded text-xs transition font-medium ${
                  openTopMenu === 'output'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Output
              </button>

              {openTopMenu === 'output' && (
                <div className="absolute top-full left-0 mt-1 min-w-[270px] bg-booth-900/98 backdrop-blur-md border border-booth-700/80 rounded-md shadow-2xl py-1 z-50 text-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      openExternalDisplayWindow('projector', routingSettings);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Launch 2nd Screen (Projector)</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">F11 / Screen 2</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      handleDisableSecondScreen();
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-red-500/20 hover:text-red-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <MonitorOff className="w-3.5 h-3.5 text-red-400" />
                      <span>Disable 2nd Screen (Projector)</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+Shift+2</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      openExternalDisplayWindow('stage', routingSettings);
                    }}
                    disabled={routingSettings.enableStageMonitor === false}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group disabled:opacity-40"
                  >
                    <span className="flex items-center gap-2">
                      <Tv className="w-3.5 h-3.5 text-amber-400" />
                      <span>Launch 3rd Screen (Stage Confidence)</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Screen 3</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      handleUpdateRouting({
                        ...routingSettings,
                        enableStageMonitor: routingSettings.enableStageMonitor === false ? true : false,
                      });
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          routingSettings.enableStageMonitor !== false
                            ? 'text-emerald-400 opacity-100'
                            : 'opacity-0'
                        }`}
                      />
                      <span>Desktop 3rd Screen Enabled</span>
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        routingSettings.enableStageMonitor !== false ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {routingSettings.enableStageMonitor !== false ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      openExternalDisplayWindow('stream', routingSettings);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Radio className="w-3.5 h-3.5 text-sky-400" />
                      <span>Launch OBS / Stream Lower-Thirds</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Overlay</span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setDisplaySettingsTab('screens');
                      setDisplaySettingsOpen(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Sliders className="w-3.5 h-3.5 text-amber-400" />
                      <span>Display Routing & Text Boundaries...</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* VIEW MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === 'view' ? null : 'view')}
                onMouseEnter={() => {
                  if (openTopMenu) setOpenTopMenu('view');
                }}
                className={`px-2.5 py-1 rounded text-xs transition font-medium ${
                  openTopMenu === 'view'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                View
              </button>

              {openTopMenu === 'view' && (
                <div className="absolute top-full left-0 mt-1 min-w-[240px] bg-booth-900/98 backdrop-blur-md border border-booth-700/80 rounded-md shadow-2xl py-1 z-50 text-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setCenterLayoutMode('side-by-side');
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          centerLayoutMode === 'side-by-side' ? 'text-amber-400 opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span>Side-by-Side (Split Deck)</span>
                    </span>
                    <Columns className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setCenterLayoutMode('live');
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          centerLayoutMode === 'live' ? 'text-emerald-400 opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span>Single View: Live Deck</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setCenterLayoutMode('preview');
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          centerLayoutMode === 'preview' ? 'text-amber-400 opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span>Single View: Preview Deck</span>
                    </span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setSlideDeckViewMode('grid');
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          slideDeckViewMode === 'grid' ? 'text-amber-400 opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span>Slide Deck: Grid View</span>
                    </span>
                    <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setSlideDeckViewMode('list');
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          slideDeckViewMode === 'list' ? 'text-amber-400 opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span>Slide Deck: List View</span>
                    </span>
                    <List className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Interface Theme
                  </div>

                  {(['dark', 'dark-gray', 'gray', 'light'] as UiColorTheme[]).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => {
                        setOpenTopMenu(null);
                        setUiColorTheme(theme);
                      }}
                      className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group capitalize"
                    >
                      <span className="flex items-center gap-2">
                        <Check
                          className={`w-3.5 h-3.5 ${
                            uiColorTheme === theme ? 'text-amber-400 opacity-100' : 'opacity-0'
                          }`}
                        />
                        <span>{theme.replace('-', ' ')}</span>
                      </span>
                    </button>
                  ))}

                  <div className="my-1 border-t border-booth-800" />

                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-amber-400 tracking-wider flex items-center justify-between gap-2">
                    <span>Screen Resolution Fit</span>
                    <span className="font-mono text-[9px] text-slate-400">
                      {displayMetrics.viewportWidth}×{displayMetrics.viewportHeight}
                    </span>
                  </div>

                  <div className="max-h-52 overflow-y-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenTopMenu(null);
                        handleChangeResolutionMode('auto');
                      }}
                      className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition"
                    >
                      <span className="flex items-center gap-2">
                        <Check
                          className={`w-3.5 h-3.5 ${
                            resolutionMode === 'auto' ? 'text-emerald-400 opacity-100' : 'opacity-0'
                          }`}
                        />
                        <span>Auto (Detect: {adaptiveLayout.metrics.matchedPresetLabel})</span>
                      </span>
                    </button>

                    {SUPPORTED_RESOLUTION_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setOpenTopMenu(null);
                          handleChangeResolutionMode(preset.id);
                        }}
                        className="w-full px-3 py-1 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition text-[11px]"
                      >
                        <span className="flex items-center gap-2">
                          <Check
                            className={`w-3.5 h-3.5 ${
                              resolutionMode === preset.id
                                ? 'text-amber-400 opacity-100'
                                : 'opacity-0'
                            }`}
                          />
                          <span>{preset.label}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* TOOLS MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === 'tools' ? null : 'tools')}
                onMouseEnter={() => {
                  if (openTopMenu) setOpenTopMenu('tools');
                }}
                className={`px-2.5 py-1 rounded text-xs transition font-medium ${
                  openTopMenu === 'tools'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Tools
              </button>

              {openTopMenu === 'tools' && (
                <div className="absolute top-full left-0 mt-1 min-w-[260px] bg-booth-900/98 backdrop-blur-md border border-booth-700/80 rounded-md shadow-2xl py-1 z-50 text-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setLanRemoteModalOpen(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                      <span>Mobile Remote &amp; QR Setup (Android / Apple)...</span>
                    </span>
                    {headerConnectedClients > 0 && (
                      <span className="text-[10px] text-emerald-400 font-bold">
                        {headerConnectedClients} connected
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setShowQuickSlideModal(true);
                    }}
                    disabled={!activeItem}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group disabled:opacity-40"
                  >
                    <span className="flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      <span>Spontaneous Quick Slide...</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setEditingTheme(null);
                      setThemeModalOpen(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Palette className="w-3.5 h-3.5 text-sky-400" />
                      <span>Theme Designer Studio...</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setCcliModalOpen(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>CCLI Song Usage Log &amp; CSV Report...</span>
                    </span>
                    {ccliLog.length > 0 && (
                      <span className="text-[10px] text-emerald-400 font-mono">
                        {ccliLog.length}
                      </span>
                    )}
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setPanic({ blackout: false, logoMode: false, clearText: false });
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Reset All Panic Overrides</span>
                    </span>
                    <kbd className="text-[10px] text-slate-400 font-mono">Esc</kbd>
                  </button>
                </div>
              )}
            </div>

            {/* HELP MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === 'help' ? null : 'help')}
                onMouseEnter={() => {
                  if (openTopMenu) setOpenTopMenu('help');
                }}
                className={`px-2.5 py-1 rounded text-xs transition font-medium ${
                  openTopMenu === 'help'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Help
              </button>

              {openTopMenu === 'help' && (
                <div className="absolute top-full left-0 mt-1 min-w-[270px] bg-booth-900/98 backdrop-blur-md border border-booth-700/80 rounded-md shadow-2xl py-1 z-50 text-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setShowHowToUseModal(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-emerald-500/20 hover:text-emerald-300 text-left transition group font-bold"
                  >
                    <span className="flex items-center gap-2">
                      <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
                      <span>Tours &amp; How to Use Guide...</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setShowShortcutsModal(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>Keyboard Shortcuts Guide...</span>
                    </span>
                    <kbd className="text-[10px] text-slate-400 font-mono">?</kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenTopMenu(null);
                      setShowWelcomeModal(true);
                    }}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group"
                  >
                    <span className="flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 text-red-400" />
                      <span>Check Updates & About FreeWorship...</span>
                    </span>
                  </button>

                  <div className="my-1 border-t border-booth-800" />

                  <a
                    href="https://github.com/mielglitx/FreeWorshipUpdate"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpenTopMenu(null)}
                    className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-amber-500/20 hover:text-amber-300 text-left transition group text-slate-300"
                  >
                    <span className="flex items-center gap-2">
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300" />
                      <span>GitHub Releases & Downloads</span>
                    </span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center: Sleek Live Panic Controls ([B] Blackout, [L] Logo, [C] Clear) */}
        <div
          data-tour="pc-panic"
          className="flex items-center gap-1 bg-booth-900/60 p-0.5 rounded-lg border border-booth-800/80 shrink-0"
        >
          <button
            type="button"
            onClick={() =>
              setPanic((prev) => ({ ...prev, blackout: !prev.blackout, logoMode: false }))
            }
            title="Shortcut: [B] — Instantly blacks out the main projector output"
            className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 transition whitespace-nowrap ${
              panic.blackout
                ? 'bg-red-600 text-white shadow-md shadow-red-600/40 ring-1 ring-red-300 animate-pulse'
                : 'bg-booth-850 hover:bg-booth-800 text-slate-300 border border-booth-750 hover:text-white'
            }`}
          >
            <EyeOff className="w-3 h-3 shrink-0" />
            <span>Blackout</span>
            {!adaptiveLayout.hideTopKeycaps && (
              <kbd className="px-1 text-[9px] font-mono rounded bg-black/40 text-slate-300">B</kbd>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setPanic((prev) => ({ ...prev, logoMode: !prev.logoMode, blackout: false }))
            }
            title="Shortcut: [L] — Switches display to Sanctuary Logo & Background Loop"
            className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 transition whitespace-nowrap ${
              panic.logoMode
                ? 'bg-amber-500 text-black shadow-md shadow-amber-500/40 ring-1 ring-amber-200'
                : 'bg-booth-850 hover:bg-booth-800 text-slate-300 border border-booth-750 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>Logo</span>
            {!adaptiveLayout.hideTopKeycaps && (
              <kbd className="px-1 text-[9px] font-mono rounded bg-black/40 text-slate-300">L</kbd>
            )}
          </button>

          <button
            type="button"
            onClick={() => setPanic((prev) => ({ ...prev, clearText: !prev.clearText }))}
            title="Shortcut: [C] — Clears lyrics while keeping the motion background playing"
            className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 transition whitespace-nowrap ${
              panic.clearText
                ? 'bg-sky-500 text-black shadow-md shadow-sky-500/40 ring-1 ring-sky-200'
                : 'bg-booth-850 hover:bg-booth-800 text-slate-300 border border-booth-750 hover:text-white'
            }`}
          >
            <Type className="w-3 h-3 shrink-0" />
            <span>Clear</span>
            {!adaptiveLayout.hideTopKeycaps && (
              <kbd className="px-1 text-[9px] font-mono rounded bg-black/40 text-slate-300">C</kbd>
            )}
          </button>

          {(panic.blackout || panic.logoMode || panic.clearText) && (
            <button
              type="button"
              onClick={() => setPanic({ blackout: false, logoMode: false, clearText: false })}
              className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 transition"
              title="Restore Live Output (Esc)"
            >
              <span>Restore</span>
              <kbd className="px-1 text-[9px] font-mono rounded bg-black/30">Esc</kbd>
            </button>
          )}
        </div>

        {/* Right: Output Triggers, Remote Status & VS Code Layout Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Subtle Low-Data Auto-Update Pill (never interrupts live projection) */}
          {autoUpdateBanner && (
            <button
              type="button"
              onClick={() => {
                if (autoUpdateBanner.state === 'ready') {
                  window.freeworshipDesktop?.relaunchApp?.();
                } else {
                  setShowWelcomeModal(true);
                }
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-bold border flex items-center gap-1 transition shadow-sm ${
                autoUpdateBanner.state === 'ready'
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-400/50 animate-pulse'
                  : autoUpdateBanner.state === 'downloading'
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-400/50'
              }`}
              title={
                autoUpdateBanner.state === 'ready'
                  ? `Lightweight update v${autoUpdateBanner.version} downloaded — click to restart & apply (or it applies automatically next launch)`
                  : autoUpdateBanner.state === 'downloading'
                  ? autoUpdateBanner.message || 'Downloading lightweight update...'
                  : `Desktop update v${autoUpdateBanner.version} available — click to review before downloading`
              }
            >
              <Download className="w-3 h-3 shrink-0" />
              <span className="hidden md:inline">
                {autoUpdateBanner.state === 'ready'
                  ? `Restart for v${autoUpdateBanner.version}`
                  : autoUpdateBanner.state === 'downloading'
                  ? `Updating ${autoUpdateBanner.percent ?? 0}%`
                  : `Update v${autoUpdateBanner.version}`}
              </span>
            </button>
          )}

          {/* Quick 2nd Screen Launcher */}
          <button
            data-tour="pc-screens"
            type="button"
            onClick={() => openExternalDisplayWindow('projector', routingSettings)}
            className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 transition shadow-sm"
            title={
              desktopWindowStatus.displayCount <= 1
                ? 'Launch Projector Output (Single Monitor detected — press Ctrl+Shift+2 or Esc anytime to disable)'
                : 'Launch Projector Output on Screen 2 (Press Ctrl+Shift+2 to disable)'
            }
          >
            <Monitor className="w-3 h-3 text-emerald-400" />
            <span className="hidden sm:inline">2nd Screen</span>
            {desktopWindowStatus.projectorOpen && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          {/* Quick 3rd Screen Launcher (if enabled) */}
          {routingSettings.enableStageMonitor !== false && (
            <button
              type="button"
              onClick={() => openExternalDisplayWindow('stage', routingSettings)}
              className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 transition shadow-sm"
              title="Launch Stage Confidence Monitor on Screen 3"
            >
              <Tv className="w-3 h-3 text-amber-400" />
              <span className="hidden xl:inline">3rd Screen</span>
            </button>
          )}

          {/* Accessible Android APK & Apple Web Remote QR Quick Button */}
          <button
            data-tour="pc-android-btn"
            type="button"
            onClick={() => setLanRemoteModalOpen(true)}
            className={`px-2 py-0.5 rounded text-[11px] font-bold border flex items-center gap-1.5 relative transition shadow-sm ${
              headerConnectedClients > 0
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/35'
            }`}
            title={`Android APK Download & Apple / Web Browser Remote QR (${headerLanIp || 'Wi-Fi'})${
              headerConnectedClients > 0 ? ` • ${headerConnectedClients} Connected` : ''
            }`}
          >
            <Smartphone className="w-3 h-3" />
            <span className="hidden sm:inline">
              {headerConnectedClients > 0
                ? `Remote (${headerConnectedClients})`
                : 'Mobile / QR'}
            </span>
            {headerConnectedClients > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          {/* OBS Stream Overlay Quick Icon */}
          <button
            type="button"
            onClick={() => openExternalDisplayWindow('stream', routingSettings)}
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-sky-300 transition"
            title="Launch Transparent Lower-Thirds Overlay for OBS / vMix / NDI"
          >
            <Radio className="w-3.5 h-3.5" />
          </button>

          {/* Divider */}
          <div className="h-4 w-px bg-booth-800 mx-0.5" />

          {/* Layout Controls (VS Code Style) */}
          <div
            data-tour="pc-layout-switcher"
            className="flex items-center bg-booth-900 rounded p-0.5 border border-booth-800"
          >
            <button
              type="button"
              onClick={() => setCenterLayoutMode('side-by-side')}
              className={`p-1 rounded transition ${
                centerLayoutMode === 'side-by-side'
                  ? 'bg-amber-500 text-black shadow-sm font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="Split View: Side-by-Side (Preview & Live)"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCenterLayoutMode('live')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase transition ${
                centerLayoutMode === 'live'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="Single View: Live Only"
            >
              Live
            </button>

            <button
              type="button"
              onClick={() => setCenterLayoutMode('preview')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase transition ${
                centerLayoutMode === 'preview'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="Single View: Preview Only"
            >
              Prev
            </button>
          </div>

          {/* Divider */}
          <div className="h-4 w-px bg-booth-800 mx-0.5" />

          {/* Display & Text Boundary Settings Modal */}
          <button
            data-tour="pc-display-settings-btn"
            type="button"
            onClick={() => {
              setDisplaySettingsTab('screens');
              setDisplaySettingsOpen(true);
            }}
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition"
            title="Display Routing & Text Boundaries"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>

          {/* Help / Shortcuts Button */}
          <button
            type="button"
            onClick={() => setShowShortcutsModal(true)}
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition"
            title="Keyboard Shortcuts & Booth Guide (?)"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* =====================================================================
          THREE-PANEL WORKSPACE PARADIGM
         ===================================================================== */}
      <div
        className="flex-1 grid min-h-0 min-w-0 overflow-hidden"
        style={{ gridTemplateColumns: adaptiveLayout.gridTemplateColumns }}
      >
        {/* -------------------------------------------------------------------
            LEFT PANEL: Library & Asset Pool (Songs, Bible, Media, Audio, Themes)
           ------------------------------------------------------------------- */}
        <aside className="bg-booth-900 border-r border-booth-800 flex flex-col min-h-0 min-w-0 overflow-hidden">
          {/* Library Category Tabs (5 Tabs) */}
          <div
            data-tour="pc-left-tabs"
            className="grid grid-cols-5 gap-1 p-1.5 bg-booth-950 border-b border-booth-800"
          >
            <button
              onClick={() => setLeftTab('songs')}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                leftTab === 'songs'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-slate-400 hover:text-white hover:bg-booth-850'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Songs</span>
            </button>
            <button
              onClick={() => setLeftTab('scripture')}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                leftTab === 'scripture'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-slate-400 hover:text-white hover:bg-booth-850'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Bible</span>
            </button>
            <button
              onClick={() => setLeftTab('media')}
              onDragOver={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (leftTab !== 'media') setLeftTab('media');
              }}
              onDrop={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                setLeftTab('media');
                if (e.dataTransfer.files?.length) {
                  importMediaFiles(e.dataTransfer.files);
                  importAudioTrackFiles(e.dataTransfer.files);
                }
              }}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                leftTab === 'media'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-slate-400 hover:text-white hover:bg-booth-850'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Media</span>
            </button>
            <button
              onClick={() => setLeftTab('audio')}
              onDragOver={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (leftTab !== 'audio') setLeftTab('audio');
              }}
              onDrop={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                setLeftTab('audio');
                if (e.dataTransfer.files?.length) {
                  importAudioTrackFiles(e.dataTransfer.files);
                }
              }}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                leftTab === 'audio'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-slate-400 hover:text-white hover:bg-booth-850'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              <span>Audio/Pad</span>
            </button>
            <button
              onClick={() => setLeftTab('themes')}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                leftTab === 'themes'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-slate-400 hover:text-white hover:bg-booth-850'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Themes</span>
            </button>
          </div>

          {/* TAB 1: SONGS DATABASE + OPENLYRICS / CHORDPRO / PPTX IMPORT */}
          {leftTab === 'songs' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 gap-2.5">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, lyrics, key, CCLI..."
                    className="w-full bg-booth-950 border border-booth-700 rounded-lg pl-8 pr-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <button
                  data-tour="pc-song-new-btn"
                  onClick={() => {
                    setEditingSong(null);
                    setSongModalOpen(true);
                  }}
                  className="px-2.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>

              {/* Import & Export Bar: Songs JSON / OpenLyrics XML / ChordPro + PowerPoint (.pptx) */}
              <div data-tour="pc-song-io-bar" className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => songImportInputRef.current?.click()}
                  className="py-1.5 px-2 rounded-lg bg-booth-950 hover:bg-booth-850 border border-booth-700 text-[10px] font-bold text-sky-300 flex items-center justify-center gap-1"
                  title="Import Songs from FreeWorship JSON, OpenLyrics (.xml), ChordPro (.cho), or Plain Text (.txt)"
                >
                  <FileUp className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Import Songs</span>
                </button>
                <button
                  onClick={() => exportSongsLibraryJson(songs)}
                  className="py-1.5 px-2 rounded-lg bg-booth-950 hover:bg-booth-850 border border-booth-700 text-[10px] font-bold text-emerald-300 flex items-center justify-center gap-1"
                  title="Export all Songs in library to a portable .fwx.json file"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Export Songs</span>
                </button>
                <button
                  onClick={() => pptxImportInputRef.current?.click()}
                  className="py-1.5 px-2 rounded-lg bg-booth-950 hover:bg-booth-850 border border-booth-700 text-[10px] font-bold text-amber-300 flex items-center justify-center gap-1"
                  title="Import Microsoft PowerPoint (.pptx) presentation deck into Schedule"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Import .PPTX</span>
                </button>
              </div>

              {selectedSongIds.length > 1 && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">
                    {selectedSongIds.length} songs selected (Right-click or drag to Schedule)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const toAdd = songs.filter((s) => selectedSongIds.includes(s.id));
                        toAdd.forEach((s) => addSongToSchedule(s, false));
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px]"
                    >
                      + Schedule All
                    </button>
                    <button
                      onClick={() => requestDeleteSongs(selectedSongIds)}
                      className="px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              <div data-tour="pc-song-list" className="flex-1 overflow-y-auto space-y-2 pr-1">
                {filteredSongs.map((song, idx) => {
                  const isMultiSelected = selectedSongIds.includes(song.id);
                  const isPreviewActive = previewSong?.id === song.id;
                  return (
                    <div
                      key={song.id}
                      draggable
                      onDragStart={(e) => {
                        const idsToDrag = selectedSongIds.includes(song.id)
                          ? selectedSongIds
                          : [song.id];
                        e.dataTransfer.setData(
                          'application/x-freeworship-items',
                          JSON.stringify({ category: 'songs', ids: idsToDrag })
                        );
                      }}
                      onClick={(e) => handleSongItemSelect(song.id, idx, e)}
                      onDoubleClick={() => showSongOnLiveDirectly(song, 0, true)}
                      title="Click to inspect in Preview • Double-click to Project Live"
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (!selectedSongIds.includes(song.id)) {
                          setSelectedSongIds([song.id]);
                          setLastClickedSongIdx(idx);
                        }
                        setContextMenu({ x: e.clientX, y: e.clientY, category: 'songs' });
                      }}
                      className={`bg-booth-950 border-2 rounded-xl p-3 transition group cursor-pointer ${
                        isMultiSelected
                          ? 'border-amber-400 bg-amber-950/20 shadow-md'
                          : isPreviewActive
                          ? 'border-amber-500/80 bg-amber-950/15 ring-2 ring-amber-400/40'
                          : 'border-booth-700 hover:border-booth-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-bold text-sm text-white group-hover:text-amber-300 transition">
                              {song.title}
                            </h4>
                            {isPreviewActive && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold border border-amber-500/40 uppercase">
                                Preview
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">{song.author}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-booth-800 border border-booth-700 text-[10px] font-mono text-amber-300 font-bold">
                          Key: {song.musicalKey}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5 mt-2.5 pt-2 border-t border-booth-800">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] text-slate-400 truncate">
                            {song.slides.length} slides • CCLI #{song.ccliNumber || 'N/A'}
                          </span>
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              data-tour={idx === 0 ? 'pc-song-accomp-btn' : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAccompanimentModalSongId(song.id);
                              }}
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold flex items-center gap-1 whitespace-nowrap transition ${
                                song.accompanimentAudioId
                                  ? 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/50'
                                  : 'bg-booth-850 hover:bg-booth-700 text-amber-300 border-booth-700'
                              }`}
                              title={
                                song.accompanimentAudioId
                                  ? `Open Accompaniment & Rehearsal (${song.accompanimentFileName || 'Track attached'}${song.accompanimentCues?.length ? ` • ${song.accompanimentCues.length} cues` : ''})`
                                  : 'Open Accompaniment & Rehearsal Studio for this song'
                              }
                            >
                              <Music className="w-3 h-3 shrink-0" />
                              <span>Accomp</span>
                              {song.accompanimentCues && song.accompanimentCues.length > 0 && (
                                <span className="px-1 rounded bg-emerald-500/20 text-[9px] font-mono">
                                  {song.accompanimentCues.length}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => requestDeleteSongs([song.id])}
                              className="p-1 rounded bg-booth-850 hover:bg-red-950 text-slate-400 hover:text-red-400 border border-booth-700"
                              title="Delete Song"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => exportSongToPptx(song, activeTheme)}
                              className="px-1.5 py-0.5 rounded bg-booth-850 hover:bg-booth-700 text-amber-300 border border-booth-700 text-[10px] font-black whitespace-nowrap"
                              title="Export this song as Microsoft PowerPoint (.pptx)"
                            >
                              .PPTX
                            </button>
                            <button
                              onClick={() => {
                                setEditingSong(song);
                                setSongModalOpen(true);
                              }}
                              className="p-1 rounded bg-booth-850 hover:bg-booth-700 text-slate-300 border border-booth-700"
                              title="Edit Song Lyrics & Chords"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div
                          className="grid grid-cols-3 gap-1"
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewScheduleItemId(null);
                              setPreviewSongId(song.id);
                              setPreviewSlideIndex(0);
                              if (centerLayoutMode === 'live') {
                                setCenterLayoutMode('preview');
                              }
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center justify-center gap-1 border transition whitespace-nowrap ${
                              isPreviewActive &&
                              (centerLayoutMode === 'preview' || centerLayoutMode === 'side-by-side')
                                ? 'bg-amber-500 text-black border-amber-400 font-bold'
                                : 'bg-booth-800 hover:bg-booth-700 text-amber-300 border-booth-600'
                            }`}
                            title="Preview this Song's verses in Center Panel"
                          >
                            <Eye className="w-3 h-3 shrink-0" />
                            <span>Preview</span>
                          </button>
                          <button
                            onClick={() => addSongToSchedule(song, false)}
                            className="px-2 py-1 rounded bg-booth-800 hover:bg-booth-700 text-[11px] font-semibold text-slate-200 border border-booth-600 whitespace-nowrap text-center"
                          >
                            + Schedule
                          </button>
                          <button
                            onClick={() => showSongOnLiveDirectly(song, 0)}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white whitespace-nowrap text-center"
                            title="Show directly on Live View without modifying schedule"
                          >
                            Go Live
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: FULL 66-BOOK SCRIPTURE ENGINE + OFFLINE JSON/XML IMPORTER */}
          {leftTab === 'scripture' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 gap-2.5">
              {/* Offline Bible JSON/XML Import & 1-Click 66-Book Installer */}
              <div
                data-tour="pc-bible-manager"
                className="bg-booth-950 border border-booth-800 rounded-xl p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    Offline 66-Book Bible Manager
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono">
                    {activeTranslationVerses.length.toLocaleString()} verses loaded
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => bibleImportInputRef.current?.click()}
                    className="py-1.5 px-2 rounded-lg bg-booth-850 hover:bg-booth-800 border border-booth-700 text-[10px] font-bold text-white flex items-center justify-center gap-1"
                    title="Import any full 66-book Bible JSON or Zefania/OpenSong XML file"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">Import Bible</span>
                  </button>

                  <button
                    onClick={() =>
                      exportBiblesJson(allAvailableBiblesMap, selectedTranslation)
                    }
                    className="py-1.5 px-2 rounded-lg bg-booth-850 hover:bg-booth-800 border border-booth-700 text-[10px] font-bold text-sky-300 flex items-center justify-center gap-1"
                    title={`Export ${selectedTranslation} Bible to offline JSON file`}
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Export {selectedTranslation}</span>
                  </button>

                  <div
                    className="py-1.5 px-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-[10px] font-bold text-emerald-300 flex items-center justify-center gap-1.5 shadow-sm select-none"
                    title={`${selectedTranslation} is 100% pre-bundled offline with all 66 books (${activeTranslationVerses.length.toLocaleString()} verses)`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="truncate">Built-in Offline</span>
                  </div>
                </div>

                {bibleImportStatus && (
                  <p className="text-[10px] text-sky-300 bg-booth-900 px-2 py-1 rounded border border-booth-800">
                    {bibleImportStatus}
                  </p>
                )}
              </div>

              {/* Continuous 66-Book Bible Browser & Single Autocomplete Bar */}
              <ContinuousBibleBrowser
                verses={canonicalBibleVerses}
                selectedTranslation={selectedTranslation}
                availableTranslations={availableTranslations}
                onSelectTranslation={(code) => {
                  setSelectedTranslation(code);
                  if (secondaryTranslation === code) {
                    setSecondaryTranslation('');
                  }
                  setSelectedVerseKeys([]);
                }}
                secondaryTranslation={secondaryTranslation}
                secondaryVerses={secondaryTranslationVerses}
                onSelectSecondaryTranslation={(code) => setSecondaryTranslation(code)}
                searchQuery={scriptureSearch}
                onSearchQueryChange={setScriptureSearch}
                selectedVerseKeys={selectedVerseKeys}
                getVerseKey={getVerseKey}
                onSelectVerse={(v, idx, e) => handleVerseItemSelect(v, idx, e, false)}
                onSelectVerseRange={(range) =>
                  setSelectedVerseKeys(range.map(getVerseKey))
                }
                onDoubleClickVerse={(v) => showScriptureOnLiveDirectly([v], 0)}
                onContextMenuVerse={(v, idx, e) => {
                  e.preventDefault();
                  const vKey = getVerseKey(v);
                  if (!selectedVerseKeys.includes(vKey)) {
                    setSelectedVerseKeys([vKey]);
                    setLastClickedVerseIdx(idx);
                  }
                  setContextMenu({ x: e.clientX, y: e.clientY, category: 'scripture' });
                }}
                onAddPassagesToSchedule={(versesToAdd) =>
                  sendVerseListToSchedule(versesToAdd, false)
                }
                onProjectPassagesLive={(versesToLive) =>
                  showScriptureOnLiveDirectly(versesToLive, 0)
                }
                onJumpToReference={(_parsed, matched, anchorIdx) => {
                  if (matched.length > 0) {
                    setSelectedVerseKeys(matched.map(getVerseKey));
                    setLastClickedVerseIdx(anchorIdx);
                  }
                }}
                initialBook="Psalms"
                initialChapter={23}
                listTourId="pc-song-list"
              />
            </div>
          )}

          {/* TAB 3: MEDIA POOL (Motion Backgrounds, Video/Image Upload, Default Logo Selection) */}
          {leftTab === 'media' && (
            <div
              data-tour="pc-media-dropzone"
              className={`flex-1 flex flex-col min-h-0 p-3 gap-2.5 transition ${
                isDraggingOverMedia
                  ? 'bg-amber-950/15 ring-2 ring-inset ring-amber-400/70'
                  : ''
              }`}
              onDragEnter={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingOverMedia(true);
              }}
              onDragOver={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'copy';
                if (!isDraggingOverMedia) setIsDraggingOverMedia(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsDraggingOverMedia(false);
                }
              }}
              onDrop={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingOverMedia(false);
                if (e.dataTransfer.files?.length) {
                  importMediaFiles(e.dataTransfer.files);
                  importAudioTrackFiles(e.dataTransfer.files);
                }
              }}
            >
              {isDraggingOverMedia && (
                <div className="px-3 py-2 rounded-xl border-2 border-dashed border-amber-400 bg-amber-500/10 text-center text-xs font-bold text-amber-300 shrink-0">
                  Drop Images or Videos to Import
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Motion Loops, Backgrounds & Logo
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    Drag & drop images/videos • Click to apply • Star for Logo
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={MEDIA_POOL_ACCEPT}
                  multiple
                  onChange={handleMediaUpload}
                  className="hidden"
                />
                <button
                  data-tour="pc-media-import-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Media</span>
                </button>
              </div>

              {selectedMediaIds.length > 1 && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">
                    {selectedMediaIds.length} media items selected
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const toAdd = mediaPool.filter((m) => selectedMediaIds.includes(m.id));
                        addMediaAssetsToSchedule(toAdd, false);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px]"
                    >
                      + Schedule
                    </button>
                    <button
                      onClick={() => requestDeleteMedia(selectedMediaIds)}
                      className="px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Theme Filter Pills for Motion Loops & Backgrounds */}
              <div className="flex items-center gap-1 flex-wrap">
                {['All', 'Worship', 'Praise', 'Glory', 'Holiness', 'Salvation', 'Still / Custom'].map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMediaThemeFilter(tab)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                        mediaThemeFilter === tab
                          ? 'bg-amber-500 text-black border-amber-400'
                          : 'bg-booth-950 hover:bg-booth-800 text-slate-300 border-booth-700'
                      }`}
                    >
                      {tab}
                    </button>
                  )
                )}
              </div>

              <div data-tour="pc-media-grid" className="flex-1 overflow-y-auto grid grid-cols-2 gap-2.5 pr-1">
                {mediaPool
                  .filter((asset) => {
                    if (mediaThemeFilter === 'All') return true;
                    if (mediaThemeFilter === 'Still / Custom') {
                      return asset.category !== 'Motion Loop';
                    }
                    return asset.themeTag === mediaThemeFilter;
                  })
                  .map((asset) => {
                    const idx = mediaPool.findIndex((m) => m.id === asset.id);
                    const isSelected = activeBackground.id === asset.id;
                    const isMultiSelected = selectedMediaIds.includes(asset.id);
                    const isDefaultLogo = defaultLogoMediaId === asset.id;

                  return (
                    <div
                      key={asset.id}
                      draggable
                      onDragStart={(e) => {
                        const idsToDrag = selectedMediaIds.includes(asset.id)
                          ? selectedMediaIds
                          : [asset.id];
                        e.dataTransfer.setData(
                          'application/x-freeworship-items',
                          JSON.stringify({ category: 'media', ids: idsToDrag })
                        );
                      }}
                      onClick={(e) => handleMediaItemSelect(asset.id, idx, e)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (!selectedMediaIds.includes(asset.id)) {
                          setSelectedMediaIds([asset.id]);
                          setLastClickedMediaIdx(idx);
                        }
                        setContextMenu({ x: e.clientX, y: e.clientY, category: 'media' });
                      }}
                      className={`group relative rounded-xl overflow-hidden border-2 cursor-pointer transition aspect-video flex flex-col justify-between ${
                        isMultiSelected
                          ? 'border-amber-400 ring-2 ring-amber-500/50'
                          : isSelected
                          ? 'border-emerald-400 ring-2 ring-emerald-500/40'
                          : 'border-booth-700 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="absolute inset-0">
                        <MotionBackgroundCanvas asset={asset} />
                      </div>

                      {/* Top Action Badges: Default Logo Toggle & Delete Media */}
                      <div
                        className="relative z-10 flex items-center justify-between p-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() =>
                            setDefaultLogoMediaId((prev) => (prev === asset.id ? '' : asset.id))
                          }
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase flex items-center gap-1 border transition ${
                            isDefaultLogo
                              ? 'bg-amber-500 text-black border-amber-200 shadow'
                              : 'bg-black/70 hover:bg-black text-slate-200 border-white/20 opacity-85 group-hover:opacity-100'
                          }`}
                          title="Set this media item as the Default Logo displayed when [L] Logo Mode is active"
                        >
                          <Star
                            className={`w-2.5 h-2.5 ${isDefaultLogo ? 'fill-current' : ''}`}
                          />
                          <span>{isDefaultLogo ? 'DEFAULT LOGO' : 'Set Logo'}</span>
                        </button>

                        <button
                          onClick={() => requestDeleteMedia([asset.id])}
                          className="p-1 rounded bg-black/75 hover:bg-red-600 text-slate-200 hover:text-white border border-white/20 opacity-80 group-hover:opacity-100 transition"
                          title="Delete Media Item"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="relative z-10 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">
                            {asset.name}
                          </span>
                          {isSelected && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[9px] uppercase shrink-0">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <span className="text-[9px] text-slate-300 uppercase tracking-wider">
                          {asset.category}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: AUDIO TRACKS & CATHEDRAL AMBIENT WORSHIP PADS */}
          {leftTab === 'audio' && (
            <div
              className={`flex-1 flex flex-col min-h-0 p-3 gap-2.5 overflow-y-auto transition ${
                isDraggingOverAudio
                  ? 'bg-sky-950/15 ring-2 ring-inset ring-sky-400/70'
                  : ''
              }`}
              onDragEnter={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                setIsDraggingOverAudio(true);
              }}
              onDragOver={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (!isDraggingOverAudio) setIsDraggingOverAudio(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsDraggingOverAudio(false);
                }
              }}
              onDrop={(e) => {
                if (!isExternalFileDrag(e)) return;
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingOverAudio(false);
                if (e.dataTransfer.files?.length) {
                  importAudioTrackFiles(e.dataTransfer.files);
                  importMediaFiles(e.dataTransfer.files);
                }
              }}
            >
              {isDraggingOverAudio && (
                <div className="px-3 py-2 rounded-xl border-2 border-dashed border-sky-400 bg-sky-500/10 text-center text-xs font-bold text-sky-300 shrink-0">
                  Drop Audio Files (.mp3, .wav, .aac, .m4a, .flac) to Import
                </div>
              )}
              <AudioPadDeck
                activeSongKey={effectiveActiveSongKey}
                tracks={audioTracks}
                selectedTrackIds={selectedAudioIds}
                isExternalDragging={isDraggingOverAudio}
                onImportFiles={importAudioTrackFiles}
                onSelectTrack={handleAudioItemSelect}
                onTrackContextMenu={(track, idx, e) => {
                  e.preventDefault();
                  if (!selectedAudioIds.includes(track.id)) {
                    setSelectedAudioIds([track.id]);
                    setLastClickedAudioIdx(idx);
                  }
                  setContextMenu({ x: e.clientX, y: e.clientY, category: 'audio' });
                }}
                onAddTrack={(track) => setAudioTracks((prev) => [track, ...prev])}
                onRemoveTrack={(id) => requestDeleteAudioTracks([id])}
              />
            </div>
          )}

          {/* TAB 5: TEMPLATES & CUSTOM THEME DESIGNER STUDIO */}
          {leftTab === 'themes' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 gap-3 overflow-y-auto">
              {/* App Interface Color Theme Selector (Light, Gray, Dark Gray, Dark) */}
              <div className="bg-booth-950 border-2 border-booth-700 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    App Interface Color Theme
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 uppercase">
                    {uiColorTheme}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'light', label: 'Light' },
                      { id: 'gray', label: 'Gray' },
                      { id: 'dark-gray', label: 'Dark Gray' },
                      { id: 'dark', label: 'Dark' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setUiColorTheme(opt.id)}
                      className={`py-1.5 px-1 text-[10px] font-bold border transition ${
                        uiColorTheme === opt.id
                          ? 'bg-amber-500 text-black border-amber-300'
                          : 'bg-booth-900 hover:bg-booth-800 text-slate-200 border-booth-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Global Themes & Lower-Thirds
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Click to apply or customize in Theme Studio
                  </p>
                </div>

                <button
                  onClick={() => {
                    setEditingTheme(null);
                    setThemeModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Design Theme</span>
                </button>
              </div>

              {/* Quick Launch into Interactive Text Boundary & Font Studio + Settings Import/Export */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    setDisplaySettingsTab('text-boundary');
                    setDisplaySettingsOpen(true);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-booth-950 hover:bg-booth-850 border border-amber-500/40 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>Text Boundary & Fonts</span>
                </button>
                <button
                  onClick={() => {
                    setDisplaySettingsTab('screens');
                    setDisplaySettingsOpen(true);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-booth-950 hover:bg-booth-850 border border-emerald-500/40 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>2nd & 3rd Screen Setup</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => settingsJsonImportInputRef.current?.click()}
                  className="py-1.5 px-2.5 rounded-lg bg-booth-950 hover:bg-booth-850 border border-booth-700 text-[11px] font-bold text-purple-300 flex items-center justify-center gap-1.5"
                  title="Import Display Settings, Text Boundaries, and Themes from JSON"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Settings/Themes</span>
                </button>
                <button
                  onClick={() =>
                    exportSettingsJson({
                      themes,
                      routingSettings,
                      logoTitle,
                      logoSubtitle,
                    })
                  }
                  className="py-1.5 px-2.5 rounded-lg bg-booth-950 hover:bg-booth-850 border border-booth-700 text-[11px] font-bold text-sky-300 flex items-center justify-center gap-1.5"
                  title="Export Display Settings, Text Boundaries, and Themes to JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Settings/Themes</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {themes.map((t) => {
                  const isCurrent = activeTheme.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => applyThemeToActiveItem(t.id)}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition ${
                        isCurrent
                          ? 'bg-booth-850 border-amber-400 shadow-lg'
                          : 'bg-booth-950 border-booth-800 hover:border-booth-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <span className="font-bold text-sm text-white truncate">{t.name}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[9px] font-black uppercase">
                              ACTIVE
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTheme(t);
                              setThemeModalOpen(true);
                            }}
                            className="p-1.5 rounded bg-booth-800 hover:bg-booth-700 text-slate-200"
                            title="Customize Theme Typography, Shadow, Colors & Lower-Thirds"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {themes.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTheme(t.id);
                              }}
                              className="p-1.5 rounded bg-booth-800 hover:bg-red-950 text-slate-400 hover:text-red-400"
                              title="Delete Theme"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 mb-2">{t.description}</p>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-300">
                        <span className="px-2 py-0.5 rounded bg-booth-800 border border-booth-700">
                          {t.fontFamily.toUpperCase()} • {Math.round(t.fontSizeScale * 100)}%
                        </span>
                        <span className="px-2 py-0.5 rounded bg-booth-800 border border-booth-700">
                          {t.verticalAlign.toUpperCase()}
                        </span>
                        <span
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: t.textColor }}
                          title={`Text: ${t.textColor}`}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: t.accentColor }}
                          title={`Accent: ${t.accentColor}`}
                        />
                        {t.lowerThirdBand && (
                          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
                            Lower-Thirds Band
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Organization Logo Customization */}
              <div data-tour="pc-themes-logo" className="mt-2 pt-3 border-t border-booth-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Sanctuary Logo & Splash Screen ([L] Key)
                  </h5>
                  {activeLogoAsset && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold border border-emerald-500/40">
                      CUSTOM ACTIVE
                    </span>
                  )}
                </div>

                {/* Hidden File Input for Custom Logo Upload */}
                <input
                  ref={customLogoInputRef}
                  type="file"
                  accept={IMAGE_FILE_ACCEPT}
                  onChange={handleCustomLogoUpload}
                  className="hidden"
                />

                {/* Uploaded Logo Preview / Upload Area */}
                <div className="p-3 bg-booth-900/80 rounded-xl border border-booth-800 space-y-2.5">
                  <label className="block text-[10px] uppercase font-bold text-slate-400">
                    Custom Ministry / Church Logo
                  </label>

                  {activeLogoAsset ? (
                    <div className="flex items-center gap-3 bg-booth-950 p-2.5 rounded-lg border border-booth-700">
                      <div className="w-14 h-14 rounded-lg bg-black/60 border border-booth-700 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                        {activeLogoAsset.mediaUrl ? (
                          <img
                            src={activeLogoAsset.mediaUrl}
                            alt={activeLogoAsset.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-amber-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {activeLogoAsset.name}
                        </p>
                        <p className="text-[10px] text-emerald-400 font-medium">
                          Active Sanctuary Logo ([L])
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <button
                            type="button"
                            onClick={() => customLogoInputRef.current?.click()}
                            className="px-2 py-0.5 rounded bg-booth-800 hover:bg-booth-700 text-[10px] font-bold text-amber-300 border border-booth-700 transition"
                          >
                            Change Logo
                          </button>
                          <button
                            type="button"
                            onClick={() => setDefaultLogoMediaId('')}
                            className="px-2 py-0.5 rounded bg-red-950/60 hover:bg-red-900/80 text-[10px] font-bold text-red-300 border border-red-800/60 transition"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => customLogoInputRef.current?.click()}
                      className="p-3 border-2 border-dashed border-booth-700 hover:border-amber-400/70 rounded-xl bg-booth-950/60 hover:bg-booth-950 cursor-pointer text-center transition group"
                    >
                      <div className="flex flex-col items-center justify-center space-y-1.5">
                        <div className="w-8 h-8 rounded-full bg-amber-500/10 group-hover:bg-amber-500/20 text-amber-400 flex items-center justify-center transition">
                          <Upload className="w-4 h-4" />
                        </div>
                        <p className="text-xs font-bold text-slate-200 group-hover:text-amber-300 transition">
                          Upload Custom Logo File
                        </p>
                        <p className="text-[10px] text-slate-400">
                          JPG, JPEG, PNG, GIF, WEBP, or SVG
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">
                    Church / Event Title
                  </label>
                  <input
                    type="text"
                    value={logoTitle}
                    onChange={(e) => setLogoTitle(e.target.value)}
                    className="w-full bg-booth-950 border border-booth-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">
                    Tagline / Subtitle
                  </label>
                  <input
                    type="text"
                    value={logoSubtitle}
                    onChange={(e) => setLogoSubtitle(e.target.value)}
                    className="w-full bg-booth-950 border border-booth-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* -------------------------------------------------------------------
            CENTER PANEL: Live Service & Song Preview + Dynamic Slide Deck + Monitors
           ------------------------------------------------------------------- */}
        <main className="bg-booth-950 flex flex-col min-h-0 min-w-0 overflow-hidden">
          {/* Top Control Bar: Layout View Switcher (Live / Preview / Side-by-Side) + Slide Deck View Mode (Grid vs List) */}
          <div className="bg-booth-950 px-3 py-2 border-b border-booth-800 flex items-center justify-between gap-2 shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCenterLayoutMode('live')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
                  centerLayoutMode === 'live'
                    ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-400/40'
                    : 'bg-booth-900 hover:bg-booth-800 text-slate-300 border border-booth-800'
                }`}
                title="Single View: Live Service presentation controls"
              >
                <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
                <span>Live</span>
                {activeItem && (
                  <span className="max-w-[110px] truncate text-[11px] opacity-85">
                    ({activeItem.title})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCenterLayoutMode('preview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
                  centerLayoutMode === 'preview'
                    ? 'bg-amber-500 text-black shadow-sm ring-2 ring-amber-300/40'
                    : 'bg-booth-900 hover:bg-booth-800 text-slate-300 border border-booth-800'
                }`}
                title="Single View: Song Preview and verse inspection"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
                {previewTarget && (
                  <span className="max-w-[110px] truncate text-[11px] opacity-90 font-black">
                    ({previewTarget.title})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCenterLayoutMode('side-by-side')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
                  centerLayoutMode === 'side-by-side'
                    ? 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-400/40'
                    : 'bg-booth-900 hover:bg-booth-800 text-slate-300 border border-booth-800'
                }`}
                title="Dual View: Preview Deck and Live Service Deck side by side"
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Side-by-Side</span>
              </button>
            </div>

            {/* View Mode Switcher: Grid View vs List View */}
            <div className="flex items-center gap-1 bg-booth-900 p-1 rounded-lg border border-booth-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 px-1">View:</span>
              <button
                type="button"
                onClick={() => setSlideDeckViewMode('grid')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  slideDeckViewMode === 'grid'
                    ? 'bg-booth-800 text-amber-300 font-bold border border-booth-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Grid View (Slide Cards)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setSlideDeckViewMode('list')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  slideDeckViewMode === 'list'
                    ? 'bg-booth-800 text-amber-300 font-bold border border-booth-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="List View (Stacked Full-Width Rows for fast verse selection)"
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>

          {/* Workspace Body: Side-by-Side Dual View vs Single Live vs Single Preview */}
          {centerLayoutMode === 'side-by-side' ? (
            <div className="flex-1 min-h-0 min-w-0 grid grid-cols-2 divide-x divide-booth-800 overflow-hidden">
              {/* Left Column: Preview View */}
              <div
                data-tour="pc-preview-deck"
                className="flex flex-col min-h-0 min-w-0 overflow-hidden bg-booth-950/60"
              >
                {renderPreviewHeader(true)}
                <div className="flex-1 overflow-y-auto p-3 min-w-0">
                  {renderPreviewSlideDeck(true)}
                </div>
              </div>

              {/* Right Column: Live Service View */}
              <div
                data-tour="pc-live-deck"
                className="flex flex-col min-h-0 min-w-0 overflow-hidden bg-booth-950"
              >
                {renderLiveHeader(true)}
                <div className="flex-1 overflow-y-auto p-3 min-w-0">
                  {renderLiveSlideDeck(true)}
                </div>
              </div>
            </div>
          ) : centerLayoutMode === 'preview' ? (
            <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-booth-950">
              {renderPreviewHeader(false)}
              <div className="flex-1 overflow-y-auto p-4 min-w-0">
                {renderPreviewSlideDeck(false)}
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-booth-950">
              {renderLiveHeader(false)}
              <div className="flex-1 overflow-y-auto p-4 min-w-0">
                {renderLiveSlideDeck(false)}
              </div>
            </div>
          )}

          {/* Bottom Dual Broadcast Monitors: LEFT = PREVIEW / CUED NEXT • RIGHT = PROGRAM LIVE (aligned with top cards) */}
          <div
            style={{ height: `${adaptiveLayout.bottomMonitorHeightPx}px` }}
            className="bg-booth-900 border-t border-booth-800 p-2.5 grid grid-cols-2 gap-3 shrink-0 min-w-0"
          >
            {/* LEFT MONITOR: PREVIEW (aligned under Preview cards) OR CUED NEXT (in Live single mode) */}
            {(centerLayoutMode === 'preview' || centerLayoutMode === 'side-by-side') && previewTarget ? (
              <div className="flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    <span className="text-xs font-black uppercase tracking-wider text-amber-300 truncate">
                      PREVIEW: {previewTarget.title}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono shrink-0">
                    Slide {previewSlideIndex + 1} of {previewTarget.slides.length}
                  </span>
                </div>
                <div
                  onClick={() => goLiveWithPreviewSong(previewSlideIndex)}
                  title="Click to take this selected preview slide live to the screen"
                  className="flex-1 rounded-xl overflow-hidden border-2 border-amber-500/70 hover:border-amber-400 cursor-pointer relative bg-black"
                >
                  <SlideStageRenderer
                    slide={previewSlide}
                    background={previewBackground}
                    theme={previewTheme}
                    panic={{ blackout: false, logoMode: false, clearText: false }}
                    logoTitle={logoTitle}
                    logoSubtitle={logoSubtitle}
                    scaleMode="preview"
                    itemTitle={previewTarget.title}
                    itemType={previewTarget.type}
                    itemAuthor={
                      previewTarget.song?.author ||
                      resolveItemAuthor(previewTarget.scheduleItem)
                    }
                    itemSlides={previewTarget.slides}
                  />
                  <div className="absolute bottom-2 right-2 bg-emerald-600 hover:bg-emerald-500 border border-white/30 text-white text-[10px] font-black px-2.5 py-1 rounded shadow flex items-center gap-1">
                    <Play className="w-3 h-3 fill-current" />
                    <span>Click to Take Live to Projector →</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                      CUED NEXT (PREVIEW & STAGE CONFIDENCE)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {nextSlide ? nextSlide.tag : 'End of Schedule'}
                  </span>
                </div>
                <div
                  onClick={goToNextSlide}
                  title="Click to transition to Next Slide"
                  className="flex-1 rounded-xl overflow-hidden border-2 border-amber-500/60 hover:border-amber-400 cursor-pointer relative bg-black"
                >
                  <SlideStageRenderer
                    slide={nextSlide}
                    background={activeBackground}
                    theme={activeTheme}
                    panic={{ blackout: false, logoMode: false, clearText: false }}
                    logoTitle={logoTitle}
                    logoSubtitle={logoSubtitle}
                    scaleMode="preview"
                  />
                  <div className="absolute bottom-2 right-2 bg-black/75 border border-amber-400/50 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded">
                    Click or Press [Space] to Take Live →
                  </div>
                </div>
              </div>
            )}

            {/* RIGHT MONITOR: LIVE PROGRAM OUTPUT (aligned under Live cards) */}
            <div data-tour="pc-program-monitor" className="flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    PROGRAM LIVE (PROJECTOR OUTPUT)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">
                  {activeItem ? `Slide ${activeSlideIndex + 1} of ${activeItem.slides.length}` : 'No Active Slide'}
                </span>
              </div>
              <div className="flex-1 rounded-xl overflow-hidden border-2 border-emerald-500 shadow-lg relative bg-black">
                <SlideStageRenderer
                  slide={currentSlide}
                  background={activeBackground}
                  logoAsset={activeLogoAsset}
                  theme={activeTheme}
                  transition={routingSettings.transition || activeTheme.transition}
                  panic={panic}
                  logoTitle={logoTitle}
                  logoSubtitle={logoSubtitle}
                  stageAlert={stageAlert}
                  scaleMode="preview"
                  itemTitle={activeItem?.title}
                  itemType={activeItem?.type}
                  itemAuthor={activeItemAuthor}
                  itemSlides={activeItem?.slides}
                />
              </div>
            </div>
          </div>
        </main>

        {/* -------------------------------------------------------------------
            RIGHT PANEL: Service Schedule (Run-of-Show) + Stage Messaging
           ------------------------------------------------------------------- */}
        <aside
          data-tour="pc-schedule"
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDraggingOverSchedule) setIsDraggingOverSchedule(true);
          }}
          onDragLeave={() => setIsDraggingOverSchedule(false)}
          onDrop={handleScheduleDrop}
          className={`bg-booth-900 border-l flex flex-col min-h-0 min-w-0 overflow-hidden transition ${
            isDraggingOverSchedule
              ? 'border-emerald-400 ring-2 ring-emerald-500/40 bg-emerald-950/15'
              : 'border-booth-800'
          }`}
        >
          {/* Service Schedule Header */}
          <div className="p-3 bg-booth-950 border-b border-booth-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-xs font-black uppercase tracking-wider text-white truncate">
                    Service Schedule
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    {schedule.length} items in Run-of-Show
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={clearAllScheduleItems}
                  disabled={schedule.length === 0}
                  className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-[10px] font-bold text-rose-400 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Remove all items from the Service Schedule"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear All</span>
                </button>
                <button
                  onClick={() => pptxImportInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-booth-850 hover:bg-booth-800 border border-booth-700 text-[10px] font-bold text-amber-300 flex items-center gap-1 shrink-0"
                  title="Import PowerPoint (.pptx) sermon or announcement slides directly into Schedule"
                >
                  <FileUp className="w-3 h-3" />
                  <span>+ .PPTX</span>
                </button>
              </div>
            </div>

            <div data-tour="pc-schedule-actions" className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => scheduleJsonImportInputRef.current?.click()}
                className="py-1 px-2 rounded-lg bg-booth-900 hover:bg-booth-800 border border-booth-700 text-[10px] font-bold text-sky-300 flex items-center justify-center gap-1 shadow-sm transition active:scale-95"
                title="Load a saved Service Schedule from a file (.fws.json or .json)"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">Load</span>
              </button>
              <button
                onClick={handleSaveScheduleToFile}
                disabled={schedule.length === 0}
                className="py-1 px-2 rounded-lg bg-booth-900 hover:bg-booth-800 border border-booth-700 text-[10px] font-bold text-emerald-300 flex items-center justify-center gap-1 shadow-sm transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
                title="Save current Service Schedule to an offline file (.fws.json)"
              >
                <Save className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Save</span>
              </button>
              <button
                onClick={handleExportScheduleToPptx}
                disabled={schedule.length === 0}
                className="py-1 px-2 rounded-lg bg-booth-900 hover:bg-booth-800 border border-amber-500/40 text-[10px] font-bold text-amber-300 flex items-center justify-center gap-1 shadow-sm transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
                title="Export Service Schedule as Microsoft PowerPoint (.pptx) presentation"
              >
                <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">Export .PPTX</span>
              </button>
            </div>

            {scheduleNotice && (
              <div className="text-[10px] font-bold px-2.5 py-1 rounded-md bg-sky-950/80 border border-sky-500/40 text-sky-200 flex items-center justify-between gap-1 shadow">
                <span className="truncate">{scheduleNotice}</span>
                <button
                  onClick={() => setScheduleNotice(null)}
                  className="text-slate-400 hover:text-white shrink-0 ml-1 text-xs"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Schedule Timeline List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {schedule.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-2">
                <Layers className="w-8 h-8 text-slate-600 mb-1" />
                <p className="text-xs font-bold text-slate-400">Schedule is Empty</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Select songs, scripture, or media from the library to add them to your Run-of-Show, or drag and drop items here.
                </p>
              </div>
            ) : (
              schedule.map((item, idx) => {
                const isSelected = item.id === activeItem?.id;
                const isPreviewedItem = previewScheduleItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setPreviewScheduleItemId(item.id);
                      setPreviewSongId(null);
                      setPreviewSlideIndex(0);
                      if (centerLayoutMode === 'live') {
                        setCenterLayoutMode('preview');
                      }
                    }}
                    onDoubleClick={() => {
                      setLiveAdhocItem(null);
                      setActiveItemId(item.id);
                      setActiveSlideIndex(0);
                      setCenterLayoutMode((prev) => (prev === 'preview' ? 'live' : prev));
                    }}
                    title="Click to inspect in Preview • Double-click to Project Live"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        category: 'schedule',
                        scheduleItemId: item.id,
                      });
                    }}
                  className={`rounded-xl p-3 border-2 cursor-pointer transition relative ${
                    isSelected
                      ? 'bg-booth-850 border-emerald-400 shadow-lg'
                      : isPreviewedItem
                      ? 'bg-amber-950/25 border-amber-400 shadow-md'
                      : 'bg-booth-950 border-booth-800 hover:border-booth-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg font-mono text-xs font-black flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-emerald-400 text-black'
                            : isPreviewedItem
                            ? 'bg-amber-400 text-black'
                            : 'bg-booth-800 text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-booth-800 text-amber-300">
                            {item.type}
                          </span>
                          {isSelected && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500 text-black">
                              LIVE
                            </span>
                          )}
                          {isPreviewedItem && !isSelected && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500 text-black">
                              PREVIEW
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400">
                            {item.slides.length} slides
                          </span>
                        </div>
                        <h4 className="font-bold text-xs text-white truncate mt-1">
                          {item.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                      </div>
                    </div>

                    {/* Item Order & Delete Controls */}
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => moveScheduleItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-booth-800 text-slate-400 disabled:opacity-30"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveScheduleItem(idx, 1)}
                        disabled={idx === schedule.length - 1}
                        className="p-1 rounded hover:bg-booth-800 text-slate-400 disabled:opacity-30"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteScheduleItem(item.id)}
                        className="p-1 rounded hover:bg-red-950 text-slate-400 hover:text-red-400"
                        title="Remove from Schedule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

          {/* Stage Display & Confidence Monitor Controls (Timer + Private Band/Speaker Alert) */}
          <div
            data-tour="pc-stage-alerts"
            className="p-3 bg-booth-950 border-t border-booth-800 space-y-3 shrink-0"
          >
            {/* Stage Countdown Timer Control */}
            <div className="bg-booth-900 border border-booth-800 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Stage Countdown Timer
                </span>
                <span className="font-mono text-base font-black text-white">
                  {Math.floor(countdown.secondsRemaining / 60)
                    .toString()
                    .padStart(2, '0')}
                  :{(countdown.secondsRemaining % 60).toString().padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    setCountdown((prev) => ({ ...prev, running: !prev.running }))
                  }
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
                    countdown.running
                      ? 'bg-amber-500 text-black'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {countdown.running ? 'Pause Timer' : 'Start Timer'}
                </button>
                {[5, 10, 30].map((mins) => (
                  <button
                    key={mins}
                    onClick={() =>
                      setCountdown({
                        secondsRemaining: mins * 60,
                        running: false,
                        label: `${mins}m Countdown`,
                      })
                    }
                    className="px-2 py-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-[11px] font-mono text-slate-200"
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Stage & Sanctuary Alert Messaging */}
            <div className="bg-booth-900 border border-booth-800 rounded-xl p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  Stage / Nursery Alert
                </span>
                {stageAlert.active && (
                  <button
                    onClick={() =>
                      setStageAlert({ message: '', active: false, urgent: false })
                    }
                    className="text-[10px] font-bold text-red-400 hover:underline"
                  >
                    Clear Alert
                  </button>
                )}
              </div>

              <input
                type="text"
                value={stageAlertInput}
                onChange={(e) => setStageAlertInput(e.target.value)}
                placeholder="e.g. Wrap up in 2 mins / Parent #104 to Nursery"
                className="w-full bg-booth-950 border border-booth-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    if (!stageAlertInput.trim()) return;
                    setStageAlert({
                      message: stageAlertInput.trim(),
                      active: true,
                      urgent: false,
                    });
                  }}
                  className="py-1.5 rounded-lg bg-booth-800 hover:bg-booth-700 text-amber-300 border border-amber-500/40 font-bold text-[11px]"
                >
                  Send to Stage Only
                </button>
                <button
                  onClick={() => {
                    if (!stageAlertInput.trim()) return;
                    setStageAlert({
                      message: stageAlertInput.trim(),
                      active: true,
                      urgent: true,
                    });
                  }}
                  className="py-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 text-white font-bold text-[11px]"
                >
                  Projector Banner
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* =====================================================================
          MODALS: Song Editor, Theme Designer, Spontaneous Slide, Shortcuts
         ===================================================================== */}
      {songModalOpen && (
        <SongEditorModal
          initialSong={editingSong}
          mediaPool={mediaPool}
          onSave={handleSaveSong}
          onClose={() => {
            setSongModalOpen(false);
            setEditingSong(null);
          }}
        />
      )}

      {themeModalOpen && (
        <ThemeDesignerModal
          initialTheme={editingTheme}
          previewBackground={activeBackground}
          onSave={handleSaveTheme}
          onClose={() => {
            setThemeModalOpen(false);
            setEditingTheme(null);
          }}
        />
      )}

      {displaySettingsOpen && (
        <DisplaySettingsModal
          initialTab={displaySettingsTab}
          routing={routingSettings}
          onUpdateRouting={handleUpdateRouting}
          activeTheme={activeTheme}
          previewSlide={currentSlide}
          previewBackground={activeBackground}
          onSaveTheme={(updatedTheme, applyNow) => {
            handleSaveTheme(updatedTheme, applyNow);
            setDisplaySettingsOpen(false);
          }}
          onResetAllDefaults={() => {
            handleUpdateRouting({ ...DEFAULT_ROUTING_SETTINGS });
            setThemes(DEFAULT_THEMES);
            setLogoTitle('FREEWORSHIP SANCTUARY');
            setLogoSubtitle('WORSHIP • WORD • COMMUNITY');
          }}
          onClose={() => setDisplaySettingsOpen(false)}
        />
      )}

      {accompanimentModalSong && (
        <AccompanimentRehearsalModal
          song={accompanimentModalSong}
          isTourActive={Boolean(activeTourTopic)}
          onClose={() => setAccompanimentModalSongId(null)}
          onUpdateAccompaniment={handleUpdateSongAccompaniment}
          onProjectSlideLive={(targetSong, slideIdx) => {
            if (
              activeItem &&
              (activeItem.sourceId === targetSong.id ||
                activeItem.id === `live-song-${targetSong.id}`)
            ) {
              setActiveSlideIndex(
                Math.max(0, Math.min(slideIdx, Math.max(0, activeItem.slides.length - 1)))
              );
            } else {
              showSongOnLiveDirectly(targetSong, slideIdx, false);
            }
          }}
        />
      )}

      {/* Right-Click Context Menu for Multi-Selected Songs, Bible Verses, Media, and Audio */}
      {contextMenu && (
        <div
          style={{
            top: Math.min(contextMenu.y, window.innerHeight - 190),
            left: Math.min(contextMenu.x, window.innerWidth - 230),
          }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[110] w-56 bg-booth-900 border-2 border-booth-600 rounded-xl shadow-2xl py-1.5 text-xs overflow-hidden"
        >
          <div className="px-3 py-1.5 border-b border-booth-800 text-[10px] font-black uppercase tracking-wider text-amber-400">
            {contextMenu.category === 'songs' && `${selectedSongIds.length} Song(s) Selected`}
            {contextMenu.category === 'scripture' &&
              `${selectedVerseKeys.length} Verse(s) Selected`}
            {contextMenu.category === 'media' && `${selectedMediaIds.length} Media Item(s) Selected`}
            {contextMenu.category === 'audio' && `${selectedAudioIds.length} Audio Track(s) Selected`}
            {contextMenu.category === 'schedule' && 'Schedule Item'}
          </div>

          {contextMenu.category === 'schedule' ? (
            <>
              <button
                onClick={() => {
                  if (contextMenu.scheduleItemId) {
                    setLiveAdhocItem(null);
                    setActiveItemId(contextMenu.scheduleItemId);
                    setActiveSlideIndex(0);
                  }
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-booth-800 text-emerald-300 font-bold flex items-center gap-2"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Project Live Now</span>
              </button>
              <button
                onClick={() => {
                  if (contextMenu.scheduleItemId) {
                    deleteScheduleItem(contextMenu.scheduleItemId);
                  }
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-rose-950/60 text-rose-300 font-bold flex items-center gap-2 border-t border-booth-800"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Remove from Schedule</span>
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  clearAllScheduleItems();
                }}
                className="w-full px-3 py-2 text-left hover:bg-red-950/60 text-red-400 font-bold flex items-center gap-2 border-t border-booth-800"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                <span>Clear Entire Schedule...</span>
              </button>
            </>
          ) : (
            <>
              {contextMenu.category !== 'audio' && (
                <>
                  <button
                    onClick={() => {
                      if (contextMenu.category === 'songs') {
                        const toAdd = songs.filter((s) => selectedSongIds.includes(s.id));
                        toAdd.forEach((s) => addSongToSchedule(s, false));
                      } else if (contextMenu.category === 'scripture') {
                        const toAdd = selectedVerseKeys
                          .map((k) => canonicalVerseMap.get(k))
                          .filter((v): v is BibleVerse => Boolean(v));
                        sendVerseListToSchedule(toAdd, false);
                      } else if (contextMenu.category === 'media') {
                        const toAdd = mediaPool.filter((m) => selectedMediaIds.includes(m.id));
                        addMediaAssetsToSchedule(toAdd, false);
                      }
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-slate-100 font-bold flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>Add Selected to Schedule</span>
                  </button>

                  <button
                    onClick={() => {
                      if (contextMenu.category === 'songs') {
                        const toAdd = songs.filter((s) => selectedSongIds.includes(s.id));
                        if (toAdd.length > 0) {
                          showSongOnLiveDirectly(toAdd[0], 0);
                        }
                      } else if (contextMenu.category === 'scripture') {
                        const toAdd = selectedVerseKeys
                          .map((k) => canonicalVerseMap.get(k))
                          .filter((v): v is BibleVerse => Boolean(v));
                        if (toAdd.length > 0) {
                          showScriptureOnLiveDirectly(toAdd, 0);
                        }
                      } else if (contextMenu.category === 'media') {
                        const toAdd = mediaPool.filter((m) => selectedMediaIds.includes(m.id));
                        addMediaAssetsToSchedule(toAdd, true);
                      }
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-emerald-300 font-bold flex items-center gap-2"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Project Selected Live Now</span>
                  </button>
                </>
              )}

              {contextMenu.category === 'media' && selectedMediaIds.length >= 1 && (
                <>
                  <button
                    onClick={() => {
                      const targetId = selectedMediaIds[0];
                      setDefaultSongBackgroundId(targetId);
                      applyBackgroundToSongs(targetId);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-sky-300 font-bold flex items-center gap-2 border-t border-booth-800"
                  >
                    <Music className="w-3.5 h-3.5 text-sky-400" />
                    <span>Use as Background for Songs</span>
                  </button>

                  <button
                    onClick={() => {
                      const targetId = selectedMediaIds[0];
                      setDefaultScriptureBackgroundId(targetId);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-amber-300 font-bold flex items-center gap-2 border-t border-booth-800"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    <span>Use as Background for Bible Verses</span>
                  </button>

                  <button
                    onClick={() => {
                      const targetId = selectedMediaIds[0];
                      setDefaultSongBackgroundId(targetId);
                      setDefaultScriptureBackgroundId(targetId);
                      applyBackgroundToSongs(targetId);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-emerald-300 font-bold flex items-center gap-2 border-t border-booth-800"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Use as Background for Songs & Bible</span>
                  </button>

                  <button
                    onClick={() => {
                      const targetId = selectedMediaIds[0];
                      setDefaultLogoMediaId((prev) => (prev === targetId ? '' : targetId));
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-booth-800 text-amber-300 font-bold flex items-center gap-2 border-t border-booth-800"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {defaultLogoMediaId === selectedMediaIds[0]
                        ? 'Clear Default Logo'
                        : 'Set as Default Sanctuary Logo ([L])'}
                    </span>
                  </button>
                </>
              )}

              {contextMenu.category !== 'scripture' && (
                <button
                  onClick={() => {
                    if (contextMenu.category === 'songs') {
                      requestDeleteSongs(selectedSongIds);
                    } else if (contextMenu.category === 'media') {
                      requestDeleteMedia(selectedMediaIds);
                    } else if (contextMenu.category === 'audio') {
                      requestDeleteAudioTracks(selectedAudioIds);
                    }
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-red-950/60 text-red-400 font-bold flex items-center gap-2 border-t border-booth-800"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>Delete Selected...</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Checkbox Delete Confirmation Modal */}
      {pendingDelete && (
        <ConfirmDeleteModal
          title={
            pendingDelete.category === 'All Schedule Items'
              ? 'Clear Entire Service Schedule'
              : pendingDelete.category === 'Schedule Item'
              ? 'Remove Schedule Item'
              : `Confirm ${pendingDelete.category} Deletion`
          }
          description={
            pendingDelete.category === 'All Schedule Items'
              ? 'Are you sure you want to remove ALL items from the active Service Schedule? This will clear the Run-of-Show.'
              : `Are you sure you want to permanently remove the following ${pendingDelete.category.toLowerCase()}(s)?`
          }
          itemNames={pendingDelete.titles}
          onConfirmDelete={executeConfirmedDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {/* Startup Splash Screen (Displays until all databases & functions finish initializing) */}
      {showSplashScreen && (
        <StartupSplashScreen progress={splashProgress} statusText={splashStatus} />
      )}

      {/* Daily Welcome / About / GCash Donation & GitHub Update Modal */}
      {showWelcomeModal && !showSplashScreen && (
        <WelcomeAboutModal onClose={() => setShowWelcomeModal(false)} />
      )}

      {importExportModalOpen && (
        <ImportExportModal
          songs={songs}
          customBibles={customBibles}
          allAvailableBibles={allAvailableBiblesMap}
          selectedTranslation={selectedTranslation}
          schedule={schedule}
          themes={themes}
          routingSettings={routingSettings}
          logoTitle={logoTitle}
          logoSubtitle={logoSubtitle}
          mediaPool={mediaPool}
          onImportBundle={handleApplyImportedBundle}
          onImportSongs={(newSongs, mode) => {
            setSongs((prev) => {
              if (mode === 'replace') return newSongs;
              const existingIds = new Set(prev.map((s) => s.id));
              const added = newSongs.filter((s) => !existingIds.has(s.id));
              const updated = prev.map(
                (s) => newSongs.find((inc) => inc.id === s.id) || s
              );
              return [...added, ...updated];
            });
          }}
          onImportBibleTranslation={async (code, verses) => {
            await saveBibleToIndexedDB(code, verses);
            setCustomBibles((prev) => ({ ...prev, [code]: verses }));
            setSelectedTranslation(code);
          }}
          onImportSchedule={(items, mode) => {
            setSchedule((prev) => {
              const next = mode === 'replace' ? items : [...prev, ...items];
              if (next[0]) {
                setActiveItemId(next[0].id);
                setActiveSlideIndex(0);
              }
              return next;
            });
          }}
          onClose={() => setImportExportModalOpen(false)}
        />
      )}

      {lanRemoteModalOpen && (
        <LanRemoteModal
          isOpen={lanRemoteModalOpen}
          onClose={() => setLanRemoteModalOpen(false)}
          operatorPin={operatorPin}
          onUpdateOperatorPin={handleUpdateOperatorPin}
          midiStatus={midiStatus}
        />
      )}

      {ccliModalOpen && (
        <CcliReportModal
          isOpen={ccliModalOpen}
          entries={ccliLog}
          onClearLog={() => {
            setCcliLog([]);
            saveCcliUsageLog([]);
          }}
          onClose={() => setCcliModalOpen(false)}
        />
      )}

      {showHowToUseModal && (
        <HowToUseModal
          isOpen={showHowToUseModal}
          onClose={() => setShowHowToUseModal(false)}
          onOpenAndroidSetup={() => setLanRemoteModalOpen(true)}
          onStartLiveTour={(topicId = 'essentials') => {
            setShowHowToUseModal(false);
            setCenterLayoutMode('side-by-side');
            setActiveTourTopic(topicId);
          }}
        />
      )}

      {activeTourTopic && (() => {
        const topicDef =
          PC_TOUR_TOPICS.find((t) => t.id === activeTourTopic) || PC_TOUR_TOPICS[0];
        const prepareTourStep = (stepId: string) => {
          // Close unrelated modals cleanly before switching target
          if (!stepId.startsWith('disp-') || stepId === 'disp-01') {
            setDisplaySettingsOpen(false);
          }
          if (!stepId.startsWith('mob-') || stepId === 'mob-01') {
            setLanRemoteModalOpen(false);
          }
          if (!stepId.startsWith('acc-') || stepId === 'acc-01' || stepId === 'acc-06') {
            setAccompanimentModalSongId(null);
          }

          if (stepId === 'pc-05' || stepId === 'pc-06' || stepId.startsWith('song-')) {
            setLeftTab('songs');
          } else if (stepId === 'acc-01') {
            setSearchQuery('');
            setLeftTab('songs');
          } else if (
            stepId === 'acc-02' ||
            stepId === 'acc-03' ||
            stepId === 'acc-04' ||
            stepId === 'acc-05'
          ) {
            setLeftTab('songs');
            const targetSongId = filteredSongs[0]?.id || songs[0]?.id || null;
            if (targetSongId) setAccompanimentModalSongId(targetSongId);
          } else if (stepId === 'acc-06') {
            setLeftTab('media');
          } else if (stepId.startsWith('bib-') || stepId.startsWith('dual-')) {
            setLeftTab('scripture');
          } else if (stepId === 'med-01' || stepId === 'med-02') {
            setLeftTab('media');
          } else if (stepId === 'med-03') {
            setLeftTab('themes');
          } else if (stepId.startsWith('aud-')) {
            setLeftTab('audio');
          } else if (stepId === 'disp-02') {
            setDisplaySettingsTab('screens');
            setDisplaySettingsOpen(true);
          } else if (stepId === 'disp-03') {
            setDisplaySettingsTab('text-boundary');
            setDisplaySettingsOpen(true);
          } else if (stepId === 'mob-02' || stepId === 'mob-03') {
            setLanRemoteModalOpen(true);
          }

          if (
            stepId === 'pc-07' ||
            stepId === 'pc-08' ||
            stepId.startsWith('deck-')
          ) {
            setCenterLayoutMode('side-by-side');
          }
        };

        return (
          <LiveInterfaceTourOverlay
            isOpen={true}
            tourTitle={topicDef.shortLabel}
            steps={topicDef.steps.map((st): LiveTourStep => ({
              ...st,
              onEnter: () => prepareTourStep(st.id),
            }))}
            onClose={() => {
              setActiveTourTopic(null);
              setDisplaySettingsOpen(false);
              setLanRemoteModalOpen(false);
              setAccompanimentModalSongId(null);
            }}
            onOpenWrittenGuide={() => {
              setDisplaySettingsOpen(false);
              setLanRemoteModalOpen(false);
              setAccompanimentModalSongId(null);
              setShowHowToUseModal(true);
            }}
          />
        );
      })()}

      {/* Windows PC Android 3rd Monitor Connection Toast Notification */}
      {androidToast && (
        <div
          key={androidToast.id}
          className={`fixed bottom-5 right-5 z-[110] max-w-sm rounded-2xl border-2 p-3.5 shadow-2xl flex items-start gap-3 animate-fade-in ${
            androidToast.type === 'connected'
              ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
              : 'bg-amber-950/95 border-amber-400 text-amber-100'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              androidToast.type === 'connected'
                ? 'bg-emerald-500 text-black'
                : 'bg-amber-500 text-black'
            }`}
          >
            {androidToast.type === 'connected' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Wifi className="w-5 h-5" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-black tracking-wide uppercase">
              {androidToast.title}
            </div>
            <p className="text-[11px] opacity-90 mt-0.5 leading-snug">
              {androidToast.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAndroidToast(null)}
            className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white shrink-0"
            title="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showQuickSlideModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-booth-900 border border-booth-700 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Add Spontaneous Live Slide
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Slide Subtitle / Reference</label>
              <input
                type="text"
                value={spontaneousTitle}
                onChange={(e) => setSpontaneousTitle(e.target.value)}
                className="w-full bg-booth-950 border border-booth-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Slide Lines</label>
              <textarea
                rows={4}
                value={spontaneousLines}
                onChange={(e) => setSpontaneousLines(e.target.value)}
                className="w-full bg-booth-950 border border-booth-700 rounded-lg p-3 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowQuickSlideModal(false)}
                className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={addSpontaneousSlide}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-black"
              >
                Add & Project Now
              </button>
            </div>
          </div>
        </div>
      )}

      {showShortcutsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowShortcutsModal(false)}
        >
          <div
            className="bg-booth-900 border border-booth-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-white">
              Booth Operator Keyboard Shortcuts
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Next Slide</span>
                <kbd className="px-2 py-0.5 rounded bg-booth-800 text-amber-300 font-mono">
                  Space / →
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Previous Slide</span>
                <kbd className="px-2 py-0.5 rounded bg-booth-800 text-amber-300 font-mono">
                  ← / ↑
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Blackout Screen</span>
                <kbd className="px-2 py-0.5 rounded bg-red-950 text-red-300 font-mono">B</kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Sanctuary Logo</span>
                <kbd className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono">
                  L
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Clear Text Only</span>
                <kbd className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 font-mono">C</kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Restore All Output</span>
                <kbd className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono">
                  Esc
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Jump to Slide 1–9</span>
                <kbd className="px-2 py-0.5 rounded bg-booth-800 text-amber-300 font-mono">
                  1 – 9
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between">
                <span className="text-slate-300">Jump to Chorus / Verse</span>
                <kbd className="px-2 py-0.5 rounded bg-booth-800 text-amber-300 font-mono">
                  R / V
                </kbd>
              </div>
              <div className="bg-booth-950 p-2.5 rounded-lg border border-booth-800 flex justify-between col-span-2">
                <span className="text-slate-300">
                  Disable 2nd Screen (also Esc while 2nd Screen is focused)
                </span>
                <kbd className="px-2 py-0.5 rounded bg-red-950 text-red-300 font-mono">
                  Ctrl + Shift + 2
                </kbd>
              </div>
            </div>
            <div className="text-right">
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="px-4 py-2 rounded-lg bg-amber-500 text-black font-bold text-xs"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default App;
