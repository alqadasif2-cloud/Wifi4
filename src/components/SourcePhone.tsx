import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BatteryCharging,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  LogOut,
  Phone,
  RefreshCw,
  Router,
  ShieldAlert,
  User as UserIcon,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { normalizeUsername } from '../firebase';
import { PermissionsState } from '../types/backup';

interface SourcePhoneProps {
  username: string;
  cloudConnected: boolean;
  authBusy: boolean;
  authError?: string | null;
  permissions: PermissionsState;
  isOnline: boolean;
  mikrotikConnected: boolean;
  pendingCount: number;
  lastSyncTime: string;
  epochReady: boolean;
  batteryExempt: boolean;
  syncBusy: boolean;
  onUpdateUsername: (next: string) => void;
  onUsernameLogin: (username: string) => Promise<void>;
  onUsernameRegister: (username: string, phoneNumber: string) => Promise<void>;
  onDisconnectCloud: () => void;
  onTogglePermission: (key: keyof PermissionsState) => void;
  onToggleMikrotik: () => void;
  onSyncNow: () => void;
  onToggleBatteryExempt: () => void;
}

export const SourcePhone: React.FC<SourcePhoneProps> = ({
  username,
  cloudConnected,
  authBusy,
  authError = null,
  permissions,
  isOnline,
  mikrotikConnected,
  pendingCount,
  lastSyncTime,
  epochReady,
  batteryExempt,
  syncBusy,
  onUpdateUsername,
  onUsernameLogin,
  onUsernameRegister,
  onDisconnectCloud: _onDisconnectCloud,
  onTogglePermission,
  onToggleMikrotik,
  onSyncNow,
  onToggleBatteryExempt,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(username);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginInput, setLoginInput] = useState(username || '');
  const [phoneInput, setPhoneInput] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [showLocalConfig, setShowLocalConfig] = useState(false);
  const [cardCode, setCardCode] = useState('');
  const [cardPassword, setCardPassword] = useState('');
  const [cardError, setCardError] = useState<string | null>(null);
  const [activeCardSession, setActiveCardSession] = useState<string | null>(null);

  const permList: Array<{ key: keyof PermissionsState; label: string; androidPerm: string }> = [
    { key: 'calls', label: 'سجل المكالمات', androidPerm: 'READ_CALL_LOG' },
    { key: 'sms', label: 'الرسائل النصية', androidPerm: 'READ_SMS' },
    { key: 'contacts', label: 'جهات الاتصال', androidPerm: 'READ_CONTACTS' },
  ];

  const allGranted = permissions.calls && permissions.sms && permissions.contacts;

  const syncInfoText = cloudConnected && !epochReady
    ? 'بانتظار الرفع الأول إلى Firestore — اضغط "رفع النسخة الأولية الآن".'
    : !isOnline && pendingCount > 0
      ? `غير متصل — ${pendingCount} تحديث بانتظار عودة الإنترنت`
      : !isOnline
        ? 'وضع عدم الاتصال — الخدمة تراقب التغييرات محلياً'
        : cloudConnected
          ? `متصل بالسحابة • آخر مزامنة: ${lastSyncTime}`
          : `يعمل باسم المستخدم ${username} • آخر تحديث: ${lastSyncTime}`;

  const handleSaveName = () => {
    onUpdateUsername(draftName);
    setEditingName(false);
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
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
      const cleanPhone = phoneInput.trim();
      if (!cleanPhone) {
        setLoginErr('أدخل رقم الهاتف');
        return;
      }
      setLoginErr(null);
      await onUsernameRegister(clean, cleanPhone);
      return;
    }
    setLoginErr(null);
    await onUsernameLogin(clean);
  };

  const handleMikrotikSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cardCode.trim();
    if (!clean) {
      setCardError('أدخل رقم الكرت أو اسم المستخدم');
      return;
    }
    setCardError(null);
    setActiveCardSession(clean);
  };

  const displayedError = loginErr || authError;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-3 flex w-full max-w-[348px] items-center justify-between px-1">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">التطبيق 1 (المرسل)</h3>
          <p className="font-mono text-xs text-slate-500" dir="ltr">
            com.backup.source
          </p>
        </div>
        <span className="text-xs text-slate-500">هاتفك (Samsung S8)</span>
      </div>

      {/* Android Device Frame */}
      <div className="w-full max-w-[348px] rounded-[34px] border-[6px] border-slate-900 bg-slate-900 p-1.5 shadow-xl">
        {cloudConnected ? (
          mikrotikConnected ? (
            <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[26px] bg-slate-50">
              {/* Android Status Bar */}
              <div className="flex h-7 shrink-0 items-center justify-between bg-[#1E4FD6] px-4 text-[11px] text-white/95">
                <span className="tabular-nums font-medium" dir="ltr">
                  19:07
                </span>
                <div className="h-2.5 w-16 rounded-full bg-white/15" />
                <div className="flex items-center gap-1.5" dir="ltr">
                  <Wifi className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="tabular-nums text-[10px]">88%</span>
                </div>
              </div>

              {/* In-App MikroTik Portal Header */}
              <div className="flex items-center justify-between bg-[#1E4FD6] px-3.5 py-2.5 text-white shadow-sm">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">بوابة شبكة المايكروتك</p>
                  <p className="truncate font-mono text-[10px] text-blue-100" dir="ltr">
                    http://10.5.50.1/login
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleMikrotik}
                  className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/25"
                >
                  فصل الشبكة
                </button>
              </div>

              {/* In-App MikroTik WebView Content */}
              <div className="phone-scroll flex flex-1 flex-col justify-center overflow-y-auto px-4 py-5">
                {activeCardSession ? (
                  <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center gap-2 text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" />
                      <h4 className="text-sm font-bold">تم تسجيل الدخول بالشبكة</h4>
                    </div>
                    <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">رقم الكرت</span>
                        <span className="font-mono font-semibold text-slate-900" dir="ltr">
                          {activeCardSession}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">عنوان IP</span>
                        <span className="font-mono text-slate-900" dir="ltr">
                          10.5.50.42
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">الحالة</span>
                        <span className="font-medium text-emerald-700">متصل بالإنترنت</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCardSession(null);
                        setCardCode('');
                        setCardPassword('');
                      }}
                      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      تسجيل الخروج من الكرت
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleMikrotikSubmit}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Router className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">تسجيل الدخول بكرت الشبكة</h4>
                        <p className="font-mono text-[10px] text-slate-500" dir="ltr">
                          MikroTik Hotspot Login
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          رقم الكرت / اسم المستخدم
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={cardCode}
                          onChange={(e) => {
                            setCardCode(e.target.value);
                            setCardError(null);
                          }}
                          placeholder="MTK-482910"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          كلمة المرور (إن وجدت)
                        </label>
                        <input
                          type="password"
                          dir="ltr"
                          value={cardPassword}
                          onChange={(e) => setCardPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>

                      {cardError && (
                        <p className="text-xs font-medium text-red-600">{cardError}</p>
                      )}

                      <button
                        type="submit"
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        دخول إلى الشبكة
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Android Navigation Bar */}
              <div className="flex h-6 shrink-0 items-center justify-center bg-slate-100">
                <div className="h-1 w-24 rounded-full bg-slate-400" />
              </div>
            </div>
          ) : (
            <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[26px] bg-gradient-to-b from-[#1E4FD6] via-[#173EB5] to-[#0E297D]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(96,165,250,0.22),transparent_68%)]" />

              {/* Android Status Bar */}
              <div className="relative z-10 flex h-7 shrink-0 items-center justify-between px-4 text-[11px] text-white/90">
                <span className="tabular-nums font-medium" dir="ltr">
                  19:07
                </span>
                <div className="h-2.5 w-16 rounded-full bg-white/15" />
                <div className="flex items-center gap-1.5" dir="ltr">
                  {isOnline ? <Wifi className="h-3.5 w-3.5 text-white" /> : <WifiOff className="h-3.5 w-3.5 text-amber-200" />}
                  <span className="tabular-nums text-[10px]">88%</span>
                </div>
              </div>

              {/* Blue Interface Center with Number + Network Message */}
              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
                <span
                  className="select-none font-display text-[132px] font-light leading-none tracking-tight text-white drop-shadow-[0_10px_28px_rgba(7,18,56,0.28)]"
                  dir="ltr"
                >
                  1
                </span>
                <p className="mt-4 text-lg font-semibold text-white">
                  يجب الاتصال بالشبكة
                </p>
                <button
                  type="button"
                  onClick={onToggleMikrotik}
                  className="mt-6 flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/25"
                >
                  <Router className="h-3.5 w-3.5" />
                  محاكاة الاتصال بشبكة مايكروتك
                </button>
              </div>

              {/* Android Navigation Bar */}
              <div className="relative z-10 flex h-6 shrink-0 items-center justify-center">
                <div className="h-1 w-24 rounded-full bg-white/30" />
              </div>
            </div>
          )
        ) : !showLocalConfig ? (
          <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[26px] bg-white">
            {/* Android Status Bar */}
            <div className="flex h-7 shrink-0 items-center justify-between bg-slate-900 px-4 text-[11px] text-white/90">
              <span className="tabular-nums font-medium" dir="ltr">
                19:07
              </span>
              <div className="h-2.5 w-16 rounded-full bg-slate-800" />
              <div className="flex items-center gap-1.5" dir="ltr">
                {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-amber-400" />}
                <span className="tabular-nums text-[10px]">88%</span>
              </div>
            </div>

            {/* Matching Android source-app Login / Create Account Screen */}
            <div className="flex flex-1 flex-col justify-center px-6">
              <p className="font-display text-4xl font-bold text-[#0F172A]" dir="ltr">
                11
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                {authMode === 'login'
                  ? 'أدخل اسم المستخدم فقط للدخول والربط مع التطبيق 22'
                  : 'أدخل اسم المستخدم ورقم الهاتف فقط لإنشاء حساب جديد'}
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

              <form onSubmit={(e) => void handlePhoneLogin(e)} className="mt-4 space-y-3" noValidate>
                <div>
                  <label htmlFor="source-login-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    اسم المستخدم
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="source-login-username"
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
                  <div>
                    <label htmlFor="source-login-phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      رقم الهاتف
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="source-login-phone"
                        type="tel"
                        dir="ltr"
                        autoComplete="tel"
                        value={phoneInput}
                        onChange={(e) => {
                          setPhoneInput(e.target.value);
                          if (loginErr) setLoginErr(null);
                        }}
                        placeholder="+966 5X XXX XXXX"
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50/60 pr-9 pl-3 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                {displayedError && (
                  <div className="flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{displayedError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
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
                onClick={() => setShowLocalConfig(true)}
                className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
              >
                عرض إعدادات الصلاحيات والمزامنة
              </button>
            </div>

            {/* Android Navigation Bar */}
            <div className="flex h-6 shrink-0 items-center justify-center bg-slate-100">
              <div className="h-1 w-24 rounded-full bg-slate-400" />
            </div>
          </div>
        ) : (
          <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[26px] bg-white">
            {/* Android Status Bar */}
            <div className="flex h-7 shrink-0 items-center justify-between bg-slate-900 px-4 text-[11px] text-white/90">
              <span className="tabular-nums font-medium" dir="ltr">
                19:07
              </span>
              <div className="h-2.5 w-16 rounded-full bg-slate-800" />
              <div className="flex items-center gap-1.5" dir="ltr">
                {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-amber-400" />}
                <span className="tabular-nums text-[10px]">88%</span>
              </div>
            </div>

            <div className="phone-scroll flex flex-1 flex-col overflow-y-auto px-4 py-4">
              {/* Top App Title & Single Username */}
              <div className="mb-4 border-b border-slate-200 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-display text-xl font-bold text-slate-900" dir="ltr">
                      1
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      اسم المستخدم: <span className="font-semibold text-slate-800" dir="ltr">{username}</span>
                    </p>
                    {editingName && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <input
                          type="text"
                          dir="ltr"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          onClick={handleSaveName}
                          className="flex items-center gap-1 rounded-lg bg-[#2563EB] px-2 py-1 text-[11px] font-medium text-white"
                        >
                          <Check className="h-3 w-3" />
                          حفظ
                        </button>
                      </div>
                    )}
                  </div>

                  {!editingName && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(username);
                        setEditingName(true);
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3 w-3" />
                      تعديل
                    </button>
                  )}
                </div>
              </div>

              {/* Permissions Block */}
              <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    الصلاحيات ({allGranted ? 'مكتملة' : 'ناقصة'})
                  </span>
                  {allGranted ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      مفعّلة
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      مطلوبة
                    </span>
                  )}
                </div>
                <div className="divide-y divide-slate-100">
                  {permList.map((perm) => {
                    const active = permissions[perm.key];
                    return (
                      <div key={perm.key} className="flex items-center justify-between py-2">
                        <div>
                          <p className="text-xs font-medium text-slate-800">{perm.label}</p>
                          <p className="font-mono text-[10px] text-slate-400" dir="ltr">
                            {perm.androidPerm}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onTogglePermission(perm.key)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {active ? 'مسموح' : 'مرفوض'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sync Info */}
              <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-semibold text-slate-900">حالة المزامنة</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 tabular-nums">{syncInfoText}</p>
                <p className="mt-2.5 text-[12px] leading-relaxed text-slate-500">
                  الدخول باسم المستخدم فقط دون كلمة مرور أو بريد إلكتروني.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="mt-auto space-y-2 pt-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={onSyncNow}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${syncBusy ? 'animate-spin' : ''}`} />
                  {syncBusy
                    ? 'جارٍ المزامنة...'
                    : 'مزامنة الآن'}
                </button>

                <button
                  type="button"
                  onClick={onToggleBatteryExempt}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition ${
                    batteryExempt
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <BatteryCharging className="h-4 w-4" />
                  {batteryExempt
                    ? 'تم الاستثناء من توفير البطارية'
                    : 'استثناء من توفير البطارية (يُنصح به)'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLocalConfig(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  العودة لشاشة الدخول باسم المستخدم
                </button>
              </div>
            </div>

            {/* Android Navigation Bar */}
            <div className="flex h-6 shrink-0 items-center justify-center bg-slate-100">
              <div className="h-1 w-24 rounded-full bg-slate-400" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
