import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Download,
  LayoutGrid,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CountryEntry,
  DEFAULT_COUNTRY,
  composeInternationalPhone,
  isValidLocalPhone,
} from '../data/countries';
import { RegistrationRequest, UserProfile, normalizeUsername } from '../firebase';
import { PhoneCountryInput } from './PhoneCountryInput';
import {
  BackupRecord,
  InstalledAppItem,
  PresenceInfo,
  SectionKey,
  buildAppsTxtContent,
  buildCallDetails,
  buildTxtContent,
  dayLabel,
  durText,
  formatLastSeenArabic,
  formatNetworkLabel,
  isPresenceOnline,
  kindColor,
  parseRecordsForUi,
  timeOf,
} from '../types/backup';

interface ViewerPhoneProps {
  username: string;
  records: BackupRecord[];
  engineReady: boolean;
  engineStatus: string;
  isOnline: boolean;
  onNotify: (msg: string) => void;
  isAdmin?: boolean;
  selectedUser?: UserProfile | null;
  users?: UserProfile[];
  usersLoading?: boolean;
  usersError?: string | null;
  onRefreshUsers?: () => void;
  onSelectUser?: (profile: UserProfile) => void;
  onDirectLogin?: (raw: string) => Promise<string | null>;
  onBackToOwner?: () => void;
  onDeleteUser?: (uid: string) => Promise<string | null>;
  onImpersonateUser?: (profile: UserProfile) => Promise<string | null>;
  serverAdminError?: string | null;
  currentUid?: string | null;
  authBusy?: boolean;
  authError?: string | null;
  onUsernameLogin?: (username: string) => Promise<void>;
  onUsernameRegister?: (username: string, phoneNumber: string) => Promise<void>;
  requests?: RegistrationRequest[];
  onApproveRequest?: (req: RegistrationRequest) => Promise<string | null>;
  onRejectRequest?: (req: RegistrationRequest) => Promise<string | null>;
  apps?: InstalledAppItem[];
  appsUpdatedAtMs?: number;
  presence?: PresenceInfo | null;
  presenceByUid?: Record<string, PresenceInfo>;
}

type ViewerTabKey = SectionKey | 'apps';

interface SmsThread {
  key: string;
  title: string;
  phoneNumber: string;
  isSavedContact: boolean;
  messages: BackupRecord[]; // sorted ascending (oldest -> newest)
  lastMessage: BackupRecord;
  avatarColor: string;
}

const THREAD_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#059669',
  '#0284C7',
  '#D97706',
  '#4F46E5',
  '#0D9488',
];

function threadColorFor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return THREAD_COLORS[h % THREAD_COLORS.length];
}

function threadKeyForAddress(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'txt:unknown';
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 9) return `num:${digits.slice(-9)}`;
  if (digits.length >= 7) return `num:${digits.slice(-7)}`;
  if (digits.length > 0) return `num:${digits}`;
  return `txt:${trimmed.toLowerCase()}`;
}

function shortDateOrTime(date: string): string {
  if (!date) return '';
  if (date.length >= 16) {
    const key = date.slice(0, 10);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const yestDate = new Date(now.getTime() - 86_400_000);
    const yest = `${yestDate.getFullYear()}-${pad(yestDate.getMonth() + 1)}-${pad(yestDate.getDate())}`;
    if (key === today) return date.slice(11, 16);
    if (key === yest) return 'أمس';
    return key;
  }
  return date;
}

function shortClock(date: string): string {
  if (date.length >= 16) return date.slice(11, 16);
  return '';
}

function isOutgoingSms(kind: string): boolean {
  const k = kind.trim();
  return k === 'مرسلة' || k === 'صادرة';
}

function renderHighlightedText(
  text: string,
  query: string,
  isActiveMatch: boolean
): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className={`rounded px-0.5 ${
          isActiveMatch
            ? 'bg-amber-300 text-slate-950 font-semibold'
            : 'bg-amber-200/90 text-slate-900'
        }`}
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

const TABS: Array<{ key: ViewerTabKey; title: string; icon: React.ReactNode }> = [
  { key: 'calls', title: 'السجلات', icon: <Phone className="h-4 w-4" /> },
  { key: 'sms', title: 'الرسائل', icon: <Mail className="h-4 w-4" /> },
  { key: 'contacts', title: 'جهات الاتصال', icon: <User className="h-4 w-4" /> },
  { key: 'apps', title: 'التطبيقات', icon: <LayoutGrid className="h-4 w-4" /> },
];

export const ViewerPhone: React.FC<ViewerPhoneProps> = ({
  username,
  records,
  engineReady,
  engineStatus,
  isOnline,
  onNotify,
  isAdmin = false,
  selectedUser = null,
  users = [],
  usersLoading = false,
  usersError = null,
  onRefreshUsers,
  onSelectUser,
  onDirectLogin,
  onBackToOwner,
  onDeleteUser,
  onImpersonateUser,
  serverAdminError = null,
  currentUid = null,
  authBusy = false,
  authError = null,
  onUsernameLogin,
  onUsernameRegister,
  requests = [],
  onApproveRequest,
  onRejectRequest,
  apps = [],
  appsUpdatedAtMs = 0,
  presence = null,
  presenceByUid = {},
}) => {
  const [userSearch, setUserSearch] = useState('');
  const [directInput, setDirectInput] = useState('');
  const [directBusy, setDirectBusy] = useState(false);
  const [directErr, setDirectErr] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginInput, setLoginInput] = useState(username || '');
  const [selectedCountry, setSelectedCountry] = useState<CountryEntry>(DEFAULT_COUNTRY);
  const [phoneInput, setPhoneInput] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [previewLocalFeed, setPreviewLocalFeed] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<UserProfile | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [impersonatingUid, setImpersonatingUid] = useState<string | null>(null);
  const [decidingUid, setDecidingUid] = useState<string | null>(null);
  const [tab, setTab] = useState<ViewerTabKey>('calls');
  const [queryByTab, setQueryByTab] = useState<Record<ViewerTabKey, string>>({
    calls: '',
    sms: '',
    contacts: '',
    apps: '',
  });
  const [expandedCalls, setExpandedCalls] = useState<Record<string, boolean>>({});
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [chatQuery, setChatQuery] = useState('');
  const [chatMatchIdx, setChatMatchIdx] = useState(0);
  const chatBottomRef = React.useRef<HTMLDivElement | null>(null);
  const chatMsgRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  React.useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  React.useEffect(() => {
    setSelectedThreadKey(null);
    setChatQuery('');
    setChatMatchIdx(0);
  }, [selectedUser?.uid, currentUid]);

  const activeTabDef = TABS.find((t) => t.key === tab) || TABS[0];
  const query = queryByTab[tab];

  const contactNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of records) {
      if (r.section !== 'contacts') continue;
      const name = r.a.trim();
      const num = r.b.trim();
      if (!name || !num) continue;
      const lower = num.toLowerCase();
      if (!map.has(lower)) map.set(lower, name);
      const digits = num.replace(/\D/g, '');
      if (digits) {
        if (!map.has(digits)) map.set(digits, name);
        if (digits.length >= 9) {
          const tail9 = digits.slice(-9);
          if (!map.has(tail9)) map.set(tail9, name);
        }
        if (digits.length >= 8) {
          const tail8 = digits.slice(-8);
          if (!map.has(tail8)) map.set(tail8, name);
        }
      }
    }
    return map;
  }, [records]);

  const resolveSmsContactName = (r: BackupRecord): string => {
    const direct = r.c.trim();
    if (direct) return direct;
    const addr = r.a.trim();
    if (!addr) return '';
    const exact = contactNameMap.get(addr.toLowerCase());
    if (exact) return exact;
    const digits = addr.replace(/\D/g, '');
    if (!digits) return '';
    return (
      contactNameMap.get(digits) ||
      (digits.length >= 9 ? contactNameMap.get(digits.slice(-9)) : '') ||
      (digits.length >= 8 ? contactNameMap.get(digits.slice(-8)) : '') ||
      ''
    );
  };

  const filteredApps = useMemo(() => {
    const q = queryByTab.apps.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (a) => a.name.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  }, [apps, queryByTab.apps]);

  const smsThreads = useMemo<SmsThread[]>(() => {
    const buckets = new Map<string, BackupRecord[]>();
    for (const r of records) {
      if (r.section !== 'sms') continue;
      const key = threadKeyForAddress(r.a || r.c);
      const list = buckets.get(key);
      if (list) list.push(r);
      else buckets.set(key, [r]);
    }
    const threads: SmsThread[] = [];
    for (const [key, list] of buckets.entries()) {
      const sorted = [...list].sort((x, y) => x.date.localeCompare(y.date));
      let bestName = '';
      let bestNumber = '';
      for (const m of sorted) {
        const resolved = resolveSmsContactName(m);
        if (resolved && !bestName) bestName = resolved;
        const addr = m.a.trim();
        if (addr && (!bestNumber || (addr.startsWith('+') && !bestNumber.startsWith('+')))) {
          bestNumber = addr;
        }
      }
      const title = bestName || bestNumber || 'رقم غير معروف';
      threads.push({
        key,
        title,
        phoneNumber: bestNumber,
        isSavedContact: Boolean(bestName && bestName !== bestNumber),
        messages: sorted,
        lastMessage: sorted[sorted.length - 1],
        avatarColor: threadColorFor(key),
      });
    }
    threads.sort((a, b) => b.lastMessage.date.localeCompare(a.lastMessage.date));
    return threads;
  }, [records, contactNameMap]);

  const filteredSmsThreads = useMemo(() => {
    const q = queryByTab.sms.trim().toLowerCase();
    if (!q) return smsThreads.map((t) => ({ thread: t, matchCount: 0, snippet: t.lastMessage.b }));
    const out: Array<{ thread: SmsThread; matchCount: number; snippet: string }> = [];
    for (const t of smsThreads) {
      const headerHit =
        t.title.toLowerCase().includes(q) || t.phoneNumber.toLowerCase().includes(q);
      const matchingMsgs = t.messages.filter((m) => m.b.toLowerCase().includes(q));
      if (headerHit || matchingMsgs.length > 0) {
        const snippet =
          matchingMsgs.length > 0
            ? matchingMsgs[matchingMsgs.length - 1].b
            : t.lastMessage.b;
        out.push({ thread: t, matchCount: matchingMsgs.length, snippet });
      }
    }
    return out;
  }, [smsThreads, queryByTab.sms]);

  const activeThread = useMemo(
    () => (selectedThreadKey ? smsThreads.find((t) => t.key === selectedThreadKey) || null : null),
    [smsThreads, selectedThreadKey]
  );

  const chatMatches = useMemo(() => {
    if (!activeThread) return [];
    const q = chatQuery.trim().toLowerCase();
    if (!q) return [];
    return activeThread.messages
      .filter((m) => m.b.toLowerCase().includes(q) || m.date.toLowerCase().includes(q))
      .map((m) => m.id);
  }, [activeThread, chatQuery]);

  React.useEffect(() => {
    if (chatMatches.length === 0) {
      setChatMatchIdx(0);
    } else if (chatMatchIdx >= chatMatches.length) {
      setChatMatchIdx(chatMatches.length - 1);
    }
  }, [chatMatches.length, chatMatchIdx]);

  // Auto-scroll to bottom when opening a thread
  React.useEffect(() => {
    if (tab === 'sms' && activeThread && !chatQuery.trim()) {
      const id = window.requestAnimationFrame(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [tab, selectedThreadKey, activeThread?.messages.length]);

  // Scroll to active search match inside the conversation
  React.useEffect(() => {
    if (chatMatches.length === 0) return;
    const targetId = chatMatches[chatMatchIdx] || chatMatches[0];
    const el = chatMsgRefs.current[targetId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [chatMatches, chatMatchIdx]);

  const filteredRecords = useMemo(() => {
    if (tab === 'apps' || tab === 'sms') return [];
    const ordered = parseRecordsForUi(records, tab);
    const q = query.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter((r) => {
      const searchStr = `${r.kind} ${r.a} ${r.b} ${r.c} ${r.d || ''} ${r.date}`.toLowerCase();
      return searchStr.includes(q);
    });
  }, [records, tab, query]);

  const groupedRows = useMemo(() => {
    if (tab === 'apps' || tab === 'sms') return [];
    const out: Array<{ type: 'head'; key: string; label: string } | { type: 'entry'; record: BackupRecord }> = [];
    let last = '';
    for (const r of filteredRecords) {
      const key = tab === 'contacts' ? (r.a.slice(0, 1).toUpperCase() || '#') : r.date.slice(0, 10);
      if (key !== last) {
        out.push({
          type: 'head',
          key: `h-${key}-${out.length}`,
          label: tab === 'contacts' ? key : dayLabel(key),
        });
        last = key;
      }
      out.push({ type: 'entry', record: r });
    }
    return out;
  }, [filteredRecords, tab]);

  const handleSaveTxt = () => {
    const txt = tab === 'apps' ? buildAppsTxtContent(apps) : buildTxtContent(records, tab);
    if (!txt) {
      onNotify('لا توجد بيانات لحفظها');
      return;
    }
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tab}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`تم حفظ الملف ${tab}.txt`);
  };

  const activeUserOnline = isPresenceOnline(presence, nowMs);
  const activeNetworkLabel = formatNetworkLabel(presence?.networkType);

  const callSymbol = (kind: string) => {
    switch (kind) {
      case 'واردة':
        return '↙';
      case 'صادرة':
        return '↗';
      case 'فائتة':
        return '✕';
      case 'مرفوضة':
        return '⊘';
      default:
        return '•';
    }
  };

  const showOwnerDashboard = isAdmin && !selectedUser;
  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests]
  );
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.phoneNumber.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const showLoginScreen = !currentUid && !previewLocalFeed;

  const hasValidPhone = isValidLocalPhone(phoneInput);

  const handleViewerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = loginInput.trim();
    if (!clean) {
      setLoginErr('أدخل اسم المستخدم');
      return;
    }
    if (!normalizeUsername(clean)) {
      setLoginErr('استخدم أحرف إنجليزية أو أرقام (a-z, 0-9)');
      return;
    }
    if (authMode === 'register') {
      if (!onUsernameRegister) return;
      const fullPhone = composeInternationalPhone(selectedCountry, phoneInput);
      if (!isValidLocalPhone(phoneInput) || !fullPhone) {
        setLoginErr('يرجى إدخال رقم هاتف صحيح أولاً — لا يمكن إنشاء الحساب بدون رقم');
        return;
      }
      setLoginErr(null);
      await onUsernameRegister(clean, fullPhone);
      return;
    }
    if (!onUsernameLogin) return;
    setLoginErr(null);
    await onUsernameLogin(clean);
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDirectLogin) return;
    setDirectBusy(true);
    setDirectErr(null);
    const err = await onDirectLogin(directInput);
    setDirectBusy(false);
    if (err) {
      setDirectErr(err);
    } else {
      setDirectInput('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !onDeleteUser) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setDeletingUid(target.uid);
    const err = await onDeleteUser(target.uid);
    setDeletingUid(null);
    if (err) {
      onNotify(err);
    } else {
      onNotify(`تم حذف المستخدم ${target.username} وبياناته`);
    }
  };

  const formatCreated = (ms: number) => {
    if (!ms) return 'غير محدد';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col items-center">
      <div className="mb-3 flex w-full max-w-[348px] items-center justify-between px-1">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">التطبيق 22 (العارض)</h3>
          <p className="font-mono text-xs text-slate-500" dir="ltr">
            com.backup.viewer22
          </p>
        </div>
        <span className="text-xs text-slate-500">{isAdmin ? 'وضع المالك' : 'جهاز العرض'}</span>
      </div>

      {/* Android Device Frame */}
      <div className="w-full max-w-[348px] rounded-[34px] border-[6px] border-slate-900 bg-slate-900 p-1.5 shadow-xl">
        <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[26px] bg-[#F3F5F9]">
          {/* Android Status Bar */}
          <div className="flex h-7 shrink-0 items-center justify-between bg-[#1D4ED8] px-4 text-[11px] text-white/95">
            <span className="tabular-nums font-medium" dir="ltr">
              19:07
            </span>
            <div className="h-2.5 w-16 rounded-full bg-blue-900/50" />
            <div className="flex items-center gap-1.5" dir="ltr">
              {isOnline ? <Wifi className="h-3.5 w-3.5 text-white" /> : <WifiOff className="h-3.5 w-3.5 text-amber-200" />}
              <span className="tabular-nums text-[10px]">94%</span>
            </div>
          </div>

          {showLoginScreen ? (
            <>
              {/* Matching Android viewer-app Login / Create Account Screen */}
              <div className="flex flex-1 flex-col justify-center bg-white px-6">
                <p className="font-display text-2xl font-bold text-[#0F172A]">
                  النسخ الاحتياطية
                </p>

                <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setLoginErr(null);
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                      authMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setLoginErr(null);
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                      authMode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    إنشاء حساب
                  </button>
                </div>

                <form onSubmit={(e) => void handleViewerLogin(e)} className="mt-4 space-y-3" noValidate>
                  <div>
                    <label htmlFor="viewer-login-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      اسم المستخدم
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="viewer-login-username"
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        value={loginInput}
                        onChange={(e) => {
                          setLoginInput(e.target.value);
                          if (loginErr) setLoginErr(null);
                        }}
                        placeholder="eslam_99"
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50/60 pr-9 pl-3 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>
                  </div>

                  {authMode === 'register' && (
                    <PhoneCountryInput
                      id="viewer-login-phone"
                      compact
                      country={selectedCountry}
                      localNumber={phoneInput}
                      onCountryChange={(next) => {
                        setSelectedCountry(next);
                        if (loginErr) setLoginErr(null);
                      }}
                      onLocalNumberChange={(next) => {
                        setPhoneInput(next);
                        if (loginErr) setLoginErr(null);
                      }}
                    />
                  )}

                  {(loginErr || authError) && (
                    <div className="flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{loginErr || authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy || (authMode === 'register' && !hasValidPhone)}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-55"
                  >
                    {authBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{authMode === 'login' ? 'جارٍ الدخول...' : 'جارٍ إنشاء الحساب...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{authMode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</span>
                        <ArrowLeft className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setPreviewLocalFeed(true)}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  معاينة السجلات المحلية
                </button>
              </div>

              {/* Android Navigation Pill */}
              <div className="flex h-5 shrink-0 items-center justify-center bg-white">
                <div className="h-1 w-24 rounded-full bg-slate-300" />
              </div>
            </>
          ) : showOwnerDashboard ? (
            <>
              {/* Owner Header */}
              <div className="flex shrink-0 items-center justify-between bg-[#2563EB] px-4 py-2.5 text-white shadow-sm">
                <div className="min-w-0">
                  <h4 className="font-display text-base font-bold leading-tight">
                    لوحة المالك • <span dir="ltr">{username}</span>
                  </h4>
                  <p className="truncate text-[11px] text-white/80 tabular-nums">
                    عدد المستخدمين: {users.length}
                  </p>
                </div>
                {onRefreshUsers && (
                  <button
                    type="button"
                    onClick={onRefreshUsers}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/25"
                  >
                    <RefreshCw className="h-3 w-3" />
                    تحديث
                  </button>
                )}
              </div>

              <div className="phone-scroll flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
                {/* Direct Login Into Any User Account */}
                <form
                  onSubmit={(e) => void handleDirectSubmit(e)}
                  className="rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                >
                  <p className="text-xs font-bold text-slate-900">دخول مباشر إلى أي حساب مستخدم</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    اكتب اسم المستخدم أو المعرّف (UID) للدخول دون كلمة مرور.
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      dir="ltr"
                      value={directInput}
                      onChange={(e) => {
                        setDirectInput(e.target.value);
                        if (directErr) setDirectErr(null);
                      }}
                      placeholder="username / UID"
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={directBusy}
                      className="shrink-0 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {directBusy ? '...' : 'دخول'}
                    </button>
                  </div>
                  {directErr && <p className="mt-1 text-[11px] text-red-600">{directErr}</p>}
                </form>

                {/* Pending Registration Approval Requests */}
                {pendingRequests.length > 0 && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-amber-950">طلبات حسابات بانتظار موافقتك</p>
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-950 tabular-nums">
                        {pendingRequests.length}
                      </span>
                    </div>
                    {pendingRequests.map((req) => {
                      const reqBusy = decidingUid === req.uid;
                      return (
                        <div key={req.uid} className="rounded-xl bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900" dir="ltr">
                              {req.username}
                            </p>
                            <p className="truncate text-[10px] text-slate-600">
                              الهاتف: <span dir="ltr">{req.phoneNumber || 'غير مسجل'}</span>
                            </p>
                            <p className="truncate font-mono text-[9px] text-slate-400" dir="ltr">
                              UID: {req.uid}
                            </p>
                          </div>
                          <div className="mt-2 flex gap-1.5">
                            <button
                              type="button"
                              disabled={reqBusy}
                              onClick={async () => {
                                if (!onApproveRequest) return;
                                setDecidingUid(req.uid);
                                const err = await onApproveRequest(req);
                                setDecidingUid(null);
                                if (err) onNotify(err);
                                else onNotify(`تمت الموافقة على حساب ${req.username}`);
                              }}
                              className="flex-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {reqBusy ? '...' : 'موافقة'}
                            </button>
                            <button
                              type="button"
                              disabled={reqBusy}
                              onClick={async () => {
                                if (!onRejectRequest) return;
                                setDecidingUid(req.uid);
                                const err = await onRejectRequest(req);
                                setDecidingUid(null);
                                if (err) onNotify(err);
                                else onNotify(`تم رفض طلب ${req.username}`);
                              }}
                              className="flex-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              {reqBusy ? '...' : 'رفض'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Filter */}
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="تصفية القائمة بالاسم أو رقم الهاتف"
                    className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="rounded-xl bg-blue-50 px-3 py-2 text-[10px] leading-relaxed text-blue-900">
                  الدخول للمستخدمين يتم باسم المستخدم فقط دون كلمة مرور. الدخول المباشر يبقيك بجلسة المالك مع عرض كامل بيانات المستخدم المختار.
                </div>

                {serverAdminError && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-900">
                    {serverAdminError}
                  </div>
                )}

                {usersError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
                    {/permission|insufficient|PERMISSION_DENIED/i.test(usersError) ? (
                      <>
                        <p className="font-bold">قواعد Firestore غير منشورة أو تمنع قراءة قائمة المستخدمين.</p>
                        <p className="mt-1">
                          انسخ محتوى ملف <span className="font-mono" dir="ltr">firestore.rules</span> وانشره في قاعدة البيانات{' '}
                          <span className="font-mono break-all" dir="ltr">ai-studio-backupsystem-c352d81f-6879-4c6c-9ad3-596ed8c1faf2</span>.
                        </p>
                        <a
                          href="https://console.firebase.google.com/project/majestic-interface-ksmzh/firestore/databases/ai-studio-backupsystem-c352d81f-6879-4c6c-9ad3-596ed8c1faf2/rules"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-block font-bold underline"
                        >
                          فتح قواعد Firestore في Firebase Console
                        </a>
                      </>
                    ) : (
                      usersError
                    )}
                  </div>
                )}

                {usersLoading && users.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-500">
                    جارٍ تحميل قائمة المستخدمين...
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-3 py-8 text-center text-xs leading-relaxed text-slate-500">
                    <p className="font-semibold text-slate-700">لا يوجد مستخدمون مسجلون في القائمة بعد</p>
                    <p className="text-[11px]">
                      يظهر هنا كل مستخدم ينشئ حساباً أو يسجّل الدخول عبر التطبيق 11 أو صفحة التسجيل.
                      الحسابات القديمة تظهر بمجرد تسجيل دخولها مرة واحدة.
                    </p>
                  </div>
                ) : (
                  filteredUsers.map((u) => {
                    const busy = deletingUid === u.uid;
                    const isSelf = Boolean(currentUid && u.uid === currentUid);
                    return (
                      <div key={u.uid} className="rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-[#2563EB]">
                            {u.username.slice(0, 1).toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-slate-900" dir="ltr">
                                {u.username}
                              </p>
                              {isSelf && (
                                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                                  المالك
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-slate-600">
                              الهاتف: <span dir="ltr">{u.phoneNumber || 'غير مسجل'}</span>
                            </p>
                            <p className="text-[10px] text-slate-400 tabular-nums">
                              التسجيل: {formatCreated(u.createdAtMs)}
                            </p>
                          </div>
                        </div>
                        {presenceByUid[u.uid] && (() => {
                          const p = presenceByUid[u.uid];
                          const uOnline = isPresenceOnline(p, nowMs);
                          const net = formatNetworkLabel(p.networkType);
                          return (
                            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px]">
                              <span className={`inline-flex items-center gap-1.5 font-semibold ${uOnline ? 'text-emerald-700' : 'text-slate-600'}`}>
                                <span className={`h-2 w-2 rounded-full ${uOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                {uOnline
                                  ? `متصل الآن${net ? ` (${net})` : ''}`
                                  : `غير متصل • آخر اتصال: ${formatLastSeenArabic(p.lastSeenMs, nowMs)}`}
                              </span>
                              {p.appsCount > 0 && (
                                <span className="shrink-0 font-medium text-slate-500 tabular-nums">
                                  {p.appsCount} تطبيق
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500">
                          <p>الدخول: اسم المستخدم فقط</p>
                          <p className="truncate font-mono" dir="ltr">UID: {u.uid}</p>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy || impersonatingUid === u.uid}
                            onClick={() => onSelectUser?.(u)}
                            className="flex-1 rounded-xl bg-[#2563EB] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            دخول مباشر للحساب
                          </button>
                          {!isSelf && onImpersonateUser && (
                            <button
                              type="button"
                              disabled={busy || impersonatingUid === u.uid}
                              onClick={async () => {
                                setImpersonatingUid(u.uid);
                                const err = await onImpersonateUser(u);
                                setImpersonatingUid(null);
                                if (err) onNotify(err);
                              }}
                              className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-100 disabled:opacity-50"
                            >
                              {impersonatingUid === u.uid ? '...' : 'دخول فعلي'}
                            </button>
                          )}
                          {!isSelf && (
                            <button
                              type="button"
                              disabled={busy || impersonatingUid === u.uid}
                              onClick={() => setPendingDelete(u)}
                              className="flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              {busy ? '...' : 'حذف'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {pendingDelete && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/50 p-4">
                  <div className="w-full rounded-2xl bg-white p-4 shadow-xl">
                    <h5 className="text-sm font-bold text-slate-900">حذف المستخدم</h5>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      سيتم حذف ملف المستخدم «{pendingDelete.username}» وجميع بياناته من Firestore. لا يمكن التراجع عن ذلك.
                    </p>
                    <div className="mt-3 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingDelete(null)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete()}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        حذف نهائي
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Android Navigation Pill */}
              <div className="flex h-5 shrink-0 items-center justify-center bg-white">
                <div className="h-1 w-24 rounded-full bg-slate-300" />
              </div>
            </>
          ) : (
            <>
          {/* Material 3 Header (#2563EB) */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-[#2563EB] px-4 py-2.5 text-white shadow-sm">
            <div className="min-w-0">
              <h4 className="font-display text-lg font-bold leading-tight">
                النسخ الاحتياطية • <span dir="ltr">{selectedUser?.username || username}</span>
              </h4>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/90">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      activeUserOnline ? 'bg-emerald-300' : 'bg-slate-300'
                    }`}
                  />
                  {presence
                    ? activeUserOnline
                      ? `متصل بالإنترنت${activeNetworkLabel ? ` (${activeNetworkLabel})` : ''}`
                      : `غير متصل • آخر اتصال: ${formatLastSeenArabic(presence.lastSeenMs, nowMs)}`
                    : isOnline
                      ? 'متصل بالإنترنت'
                      : 'غير متصل'}
                </span>
              </div>
              <p className="truncate text-[10px] text-white/75 tabular-nums">
                {selectedUser?.phoneNumber ? `${selectedUser.phoneNumber} • ${engineStatus}` : engineStatus}
              </p>
            </div>
            {!currentUid && previewLocalFeed && (
              <button
                type="button"
                onClick={() => setPreviewLocalFeed(false)}
                className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/25"
              >
                شاشة الدخول
              </button>
            )}
          </div>

          {isAdmin && selectedUser && onBackToOwner && (
            <div className="flex shrink-0 items-center justify-between bg-amber-100 px-3 py-1.5 text-[11px] text-amber-900">
              <span className="truncate font-medium">
                وضع المالك • حساب: <span dir="ltr">{selectedUser.username}</span>
              </span>
              <button
                type="button"
                onClick={onBackToOwner}
                className="flex shrink-0 items-center gap-1 font-bold text-amber-900 hover:underline"
              >
                <ArrowRight className="h-3 w-3" />
                رجوع للمالك
              </button>
            </div>
          )}

          {tab === 'sms' && activeThread ? (
            /* SMS Conversation Chat View */
            <div className="flex min-h-0 flex-1 flex-col bg-[#ECEFF4]">
              {/* Chat Header */}
              <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedThreadKey(null);
                    setChatQuery('');
                    setChatMatchIdx(0);
                  }}
                  aria-label="رجوع إلى المحادثات"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: activeThread.avatarColor }}
                >
                  {activeThread.title.slice(0, 1).toUpperCase() || '#'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 leading-tight" dir="auto">
                    {activeThread.title}
                  </p>
                  {activeThread.isSavedContact && activeThread.phoneNumber ? (
                    <p className="truncate font-mono text-[10px] text-slate-500" dir="ltr">
                      {activeThread.phoneNumber}
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {activeThread.messages.length} رسالة
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                  {activeThread.messages.length}
                </span>
              </div>

              {/* In-Conversation Search Bar */}
              <div className="shrink-0 border-b border-slate-200 bg-white/95 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={chatQuery}
                      onChange={(e) => {
                        setChatQuery(e.target.value);
                        setChatMatchIdx(0);
                      }}
                      placeholder="بحث داخل هذه المحادثة..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-7 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                    />
                    {chatQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setChatQuery('');
                          setChatMatchIdx(0);
                        }}
                        aria-label="مسح البحث"
                        className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {chatQuery.trim() && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className="px-1 text-[10px] font-semibold text-slate-600 tabular-nums">
                        {chatMatches.length > 0 ? `${chatMatchIdx + 1}/${chatMatches.length}` : '0'}
                      </span>
                      <button
                        type="button"
                        disabled={chatMatches.length === 0}
                        onClick={() =>
                          setChatMatchIdx((i) =>
                            i <= 0 ? chatMatches.length - 1 : i - 1
                          )
                        }
                        aria-label="النتيجة السابقة"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={chatMatches.length === 0}
                        onClick={() =>
                          setChatMatchIdx((i) => (i + 1) % chatMatches.length)
                        }
                        aria-label="النتيجة التالية"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {chatQuery.trim() && chatMatches.length === 0 && (
                  <p className="mt-1 px-1 text-[10px] text-amber-700">
                    لا توجد رسالة مطابقة داخل هذه المحادثة
                  </p>
                )}
              </div>

              {/* Messages Stream */}
              <div className="phone-scroll flex-1 overflow-y-auto px-3 py-3">
                <div className="flex flex-col gap-2">
                  {activeThread.messages.map((m, idx) => {
                    const dayKey = m.date.slice(0, 10);
                    const prevDay = idx > 0 ? activeThread.messages[idx - 1].date.slice(0, 10) : '';
                    const showDayHeader = Boolean(dayKey && dayKey !== prevDay);
                    const outgoing = isOutgoingSms(m.kind);
                    const matchPos = chatMatches.indexOf(m.id);
                    const isMatched = matchPos !== -1;
                    const isActiveMatch = isMatched && matchPos === chatMatchIdx;

                    return (
                      <React.Fragment key={m.id}>
                        {showDayHeader && (
                          <div className="my-1 flex justify-center">
                            <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                              {dayLabel(dayKey)}
                            </span>
                          </div>
                        )}
                        <div
                          ref={(el) => {
                            chatMsgRefs.current[m.id] = el;
                          }}
                          className={`flex w-full ${outgoing ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[84%] rounded-2xl px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition ${
                              outgoing
                                ? 'rounded-tr-sm bg-[#2563EB] text-white'
                                : 'rounded-tl-sm bg-white text-slate-900'
                            } ${
                              isActiveMatch
                                ? 'ring-2 ring-amber-400 ring-offset-1'
                                : isMatched
                                  ? 'ring-1 ring-amber-300'
                                  : ''
                            }`}
                          >
                            <p
                              className="whitespace-pre-wrap break-words text-[13px] leading-relaxed"
                              dir="auto"
                            >
                              {renderHighlightedText(m.b, chatQuery, isActiveMatch)}
                            </p>
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                                outgoing ? 'text-blue-100' : 'text-slate-400'
                              }`}
                              dir="ltr"
                            >
                              <span>{shortClock(m.date) || timeOf(m.date)}</span>
                              {outgoing && <CheckCheck className="h-3 w-3 opacity-90" />}
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                  <div ref={chatBottomRef} />
                </div>
              </div>
            </div>
          ) : (
          <>
          {/* Search Bar + Count / Save TXT */}
          <div className="shrink-0 px-3 pt-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQueryByTab((prev) => ({ ...prev, [tab]: e.target.value }))}
                placeholder={
                  tab === 'sms' ? 'بحث في المحادثات والرسائل' : `بحث في ${activeTabDef.title}`
                }
                className="w-full rounded-[14px] border border-slate-300 bg-white py-2 pr-9 pl-8 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQueryByTab((prev) => ({ ...prev, [tab]: '' }))}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1">
              <span className="text-xs text-slate-500 tabular-nums">
                {tab === 'apps'
                  ? `${filteredApps.length} تطبيق`
                  : tab === 'sms'
                    ? `${filteredSmsThreads.length} محادثة`
                    : `${filteredRecords.length} عنصر`}
                {tab === 'apps' && appsUpdatedAtMs > 0
                  ? ` • ${formatLastSeenArabic(appsUpdatedAtMs, nowMs)}`
                  : ''}
              </span>
              <button
                type="button"
                disabled={tab === 'apps' ? apps.length === 0 : !engineReady}
                onClick={handleSaveTxt}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#2563EB] transition hover:bg-blue-50 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                حفظ كملف TXT
              </button>
            </div>
          </div>

          {/* LazyColumn Feed */}
          <div className="phone-scroll flex-1 overflow-y-auto px-3 py-2">
            {tab === 'apps' ? (
              filteredApps.length === 0 ? (
                <div className="flex h-full items-center justify-center px-6 text-center">
                  <p className="text-xs leading-relaxed text-slate-500">
                    {apps.length === 0
                      ? 'بانتظار مزامنة أسماء التطبيقات المثبتة من التطبيق 11...'
                      : 'لا توجد تطبيقات مطابقة للبحث'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pb-2">
                  {filteredApps.map((appItem, idx) => (
                    <div
                      key={`${appItem.packageName || appItem.name}-${idx}`}
                      className="rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-base font-bold text-[#2563EB]">
                          {appItem.name.slice(0, 1).toUpperCase() || 'A'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900" dir="auto">
                            {appItem.name}
                          </p>
                          {appItem.packageName && (
                            <p className="truncate font-mono text-[11px] text-slate-500" dir="ltr">
                              {appItem.packageName}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : !engineReady ? (
              <div className="flex h-full items-center justify-center px-6 text-center">
                <p className="text-xs leading-relaxed text-slate-500">
                  بانتظار النسخة الأولى من هاتفك...
                  <br />
                  اضغط "رفع النسخة الأولية الآن" في التطبيق الأول لبدء المزامنة عبر Firestore.
                </p>
              </div>
            ) : tab === 'sms' ? (
              filteredSmsThreads.length === 0 ? (
                <div className="flex h-full items-center justify-center px-6 text-center">
                  <p className="text-xs text-slate-500">
                    {smsThreads.length === 0 ? 'لا توجد رسائل بعد' : 'لا توجد محادثات مطابقة للبحث'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 pb-2">
                  {filteredSmsThreads.map(({ thread, matchCount, snippet }) => {
                    const lastIsOut = isOutgoingSms(thread.lastMessage.kind);
                    const listQuery = queryByTab.sms.trim();
                    return (
                      <button
                        key={thread.key}
                        type="button"
                        onClick={() => {
                          setSelectedThreadKey(thread.key);
                          if (listQuery && matchCount > 0) {
                            setChatQuery(listQuery);
                            setChatMatchIdx(0);
                          } else {
                            setChatQuery('');
                            setChatMatchIdx(0);
                          }
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-right shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:bg-slate-50 active:scale-[0.99]"
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-white"
                          style={{ backgroundColor: thread.avatarColor }}
                        >
                          {thread.title.slice(0, 1).toUpperCase() || '#'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-slate-900" dir="auto">
                              {renderHighlightedText(thread.title, listQuery, false)}
                            </p>
                            <span
                              className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums"
                              dir="ltr"
                            >
                              {shortDateOrTime(thread.lastMessage.date)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <p className="truncate text-xs text-slate-600" dir="auto">
                              {!listQuery && lastIsOut && (
                                <span className="font-medium text-[#2563EB]">أنت: </span>
                              )}
                              {renderHighlightedText(snippet, listQuery, false)}
                            </p>
                            <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                              {matchCount > 0 ? `${matchCount} تطابق` : thread.messages.length}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : groupedRows.length === 0 ? (
              <div className="flex h-full items-center justify-center px-6 text-center">
                <p className="text-xs text-slate-500">لا توجد بيانات</p>
              </div>
            ) : (
              <div className="space-y-2 pb-2">
                {groupedRows.map((row) => {
                  if (row.type === 'head') {
                    return (
                      <div key={row.key} className="pt-1.5 pr-1 text-[12px] font-bold text-[#475569]">
                        {row.label}
                      </div>
                    );
                  }

                  const r = row.record;

                  if (tab === 'calls') {
                    const col = kindColor(r.kind);
                    const isExpanded = Boolean(expandedCalls[r.id]);
                    const detailsText = r.d?.trim() || buildCallDetails(r.date, r.kind, r.c);
                    return (
                      <div
                        key={r.id}
                        onClick={() =>
                          setExpandedCalls((prev) => ({ ...prev, [r.id]: !prev[r.id] }))
                        }
                        className="cursor-pointer rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:bg-slate-50/70"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold"
                            style={{ backgroundColor: `${col}24`, color: col }}
                          >
                            {callSymbol(r.kind)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-slate-900" dir="auto">
                              {r.b.trim() ? r.b : r.a}
                            </p>
                            {r.b.trim() && (
                              <p className="truncate font-mono text-[11px] text-slate-500" dir="ltr">
                                {r.a}
                              </p>
                            )}
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                                style={{ backgroundColor: `${col}1F`, color: col }}
                              >
                                {r.kind}
                              </span>
                              <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                                المدة: {durText(r.c)}
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 text-left">
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums" dir="ltr">
                              {timeOf(r.date)}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold text-[#2563EB]">
                              {isExpanded ? 'إخفاء ▲' : 'التفاصيل ▼'}
                            </p>
                          </div>
                        </div>

                        <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] leading-relaxed text-slate-600">
                          {detailsText}
                        </p>

                        {isExpanded && (
                          <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-700">
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">التاريخ والوقت:</span>
                              <span className="font-mono tabular-nums" dir="ltr">{r.date}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">نوع المكالمة:</span>
                              <span className="font-medium">{r.kind}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">مدة المكالمة:</span>
                              <span className="font-medium tabular-nums">{durText(r.c)} ({r.c})</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">الرقم:</span>
                              <span className="font-mono" dir="ltr">{r.a}</span>
                            </div>
                            <div className="pt-1 text-slate-600">
                              <span className="font-medium text-slate-500">تفاصيل إضافية: </span>
                              {detailsText}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }

                  // ContactCard
                  return (
                    <div key={r.id} className="rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/15 text-base font-bold text-[#7C3AED]">
                          {r.a.slice(0, 1).toUpperCase() || '#'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900">{r.a}</p>
                          <p className="truncate font-mono text-xs text-slate-500" dir="ltr">
                            {r.b}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </>
          )}

          {/* Material 3 Bottom NavigationBar */}
          <div className="grid h-16 shrink-0 grid-cols-4 border-t border-slate-200 bg-white px-1">
            {TABS.map((t) => {
              const selected = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className="flex flex-col items-center justify-center gap-1"
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      selected ? 'bg-[#DBE7FF] text-[#1E3A8A]' : 'text-slate-500'
                    }`}
                  >
                    {t.icon}
                  </span>
                  <span className={`whitespace-nowrap text-[10px] ${selected ? 'font-bold text-slate-900' : 'text-slate-600'}`}>
                    {t.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Android Navigation Pill */}
          <div className="flex h-5 shrink-0 items-center justify-center bg-white">
            <div className="h-1 w-24 rounded-full bg-slate-300" />
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
