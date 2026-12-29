import React, { useMemo, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import {
  CountryEntry,
  DEFAULT_COUNTRY,
  composeInternationalPhone,
  findCountryByPhone,
  isValidLocalPhone,
} from '../data/countries';
import { normalizeUsername } from '../firebase';
import { CountryFlag } from './CountryFlag';
import { PhoneCountryInput } from './PhoneCountryInput';

interface AuthPanelProps {
  user: FirebaseUser | null;
  username: string;
  savedPhone?: string;
  authBusy: boolean;
  authError: string | null;
  epochReady: boolean;
  syncBusy: boolean;
  isOnline: boolean;
  onClearError: () => void;
  onUsernameLogin: (username: string) => Promise<void>;
  onUsernameRegister: (username: string, phoneNumber: string) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  registrationStatus?: 'pending' | 'approved' | 'rejected' | 'none';
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.11c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  user,
  username,
  savedPhone = '',
  authBusy,
  authError,
  epochReady,
  syncBusy,
  isOnline,
  onClearError,
  onUsernameLogin,
  onUsernameRegister,
  onGoogleLogin,
  onLogout,
  onSyncNow,
  registrationStatus = 'none',
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [inputUsername, setInputUsername] = useState(username || '');
  const [selectedCountry, setSelectedCountry] = useState<CountryEntry>(DEFAULT_COUNTRY);
  const [localPhone, setLocalPhone] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const normalizedPreview = useMemo(() => normalizeUsername(inputUsername), [inputUsername]);
  const hasValidPhone = isValidLocalPhone(localPhone);
  const composedPhone = useMemo(
    () => composeInternationalPhone(selectedCountry, localPhone),
    [selectedCountry, localPhone]
  );
  const displayError = localError || authError;

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLocalError(null);
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const trimmed = inputUsername.trim();
    if (!trimmed) {
      setLocalError('يرجى إدخال اسم المستخدم أولاً');
      return;
    }
    if (!normalizedPreview) {
      setLocalError('اسم المستخدم يجب أن يحتوي على أحرف إنجليزية أو أرقام (a-z, 0-9)');
      return;
    }
    if (mode === 'register') {
      if (!hasValidPhone || !composedPhone) {
        setLocalError('يرجى إدخال رقم هاتف صحيح أولاً — لا يمكن إنشاء الحساب بدون رقم');
        return;
      }
      await onUsernameRegister(trimmed, composedPhone);
      return;
    }

    await onUsernameLogin(trimmed);
  };

  if (user) {
    if (registrationStatus === 'pending') {
      return (
        <div className="flex h-full flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold text-amber-800">بانتظار موافقة المالك</p>
            <h2 className="mt-1.5 font-display text-xl font-bold text-amber-950">
              تم إرسال طلب إنشاء الحساب
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-amber-900">
              وصلت بيانات طلبك (اسم المستخدم ورقم الهاتف) إلى لوحة المالك. سيتم تفعيل حسابك تلقائياً فور موافقة المالك.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="mt-6 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            تسجيل الخروج
          </button>
        </div>
      );
    }

    if (registrationStatus === 'rejected') {
      return (
        <div className="flex h-full flex-col justify-between rounded-2xl border border-red-200 bg-red-50 p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold text-red-700">تم الرفض</p>
            <h2 className="mt-1.5 font-display text-xl font-bold text-red-950">
              لم تتم الموافقة على طلب الحساب
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-red-800">
              تم رفض طلب إنشاء الحساب من قِبل المالك. يمكنك تسجيل الخروج والمحاولة بحساب آخر.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="mt-6 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            تسجيل الخروج
          </button>
        </div>
      );
    }

    const accountHandle = user.email?.endsWith('@backup.app')
      ? user.email.replace('@backup.app', '')
      : user.email || username;
    const displayLabel = user.displayName || accountHandle || username;
    const initials = displayLabel.trim().slice(0, 2).toUpperCase();
    const providerLabel = user.providerData.some((p) => p.providerId === 'google.com')
      ? 'حساب Google'
      : 'اسم المستخدم فقط';
    const matchedCountry = savedPhone ? findCountryByPhone(savedPhone) : null;

    return (
      <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.12)]">
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 font-display text-base font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>الحساب السحابي متصل</span>
                </p>
                <h2 className="mt-0.5 truncate font-display text-lg font-bold text-slate-900" dir="auto">
                  {displayLabel}
                </h2>
              </div>
            </div>
          </div>

          <dl className="mt-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3 py-1">
              <dt className="text-slate-500">معرّف المزامنة</dt>
              <dd className="max-w-[190px] truncate font-mono font-medium text-slate-900" dir="ltr">
                {accountHandle}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="text-slate-500">طريقة المصادقة</dt>
              <dd className="font-medium text-slate-800">{providerLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="flex items-center gap-1.5 text-slate-500">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                <span>رقم الهاتف (السحابة)</span>
              </dt>
              <dd className="flex items-center gap-2 font-mono font-semibold tabular-nums text-slate-900" dir="ltr">
                {matchedCountry && <CountryFlag iso={matchedCountry.iso} className="h-3.5 w-5" />}
                <span>{savedPhone || 'غير مسجل'}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="text-slate-500">حالة قاعدة البيانات</dt>
              <dd className="font-medium text-slate-800">
                {epochReady ? 'نسخة نشطة ومربوطة بـ Firestore' : 'بانتظار رفع النسخة الأولية'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
          <button
            type="button"
            disabled={syncBusy || !isOnline}
            onClick={() => void onSyncNow()}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
            {epochReady ? 'مزامنة الحساب الآن' : 'رفع النسخة الأولية الآن'}
          </button>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_42px_-20px_rgba(15,23,42,0.16)] sm:p-7">
      <div>
        {/* Refined Header Lockup */}
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
              mode === 'login' ? 'bg-slate-900 text-white' : 'bg-[#2563EB] text-white'
            }`}
          >
            {mode === 'login' ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
            </h2>
          </div>
        </div>

        {/* Clean Segmented Tabs */}
        <div
          role="tablist"
          aria-label="وضع المصادقة"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4" noValidate>
          {/* Username Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="auth-username" className="text-xs font-semibold text-slate-700">
                اسم المستخدم
              </label>
              {inputUsername.trim() && normalizedPreview !== inputUsername.trim().toLowerCase() && (
                <span className="font-mono text-[11px] tabular-nums text-slate-500" dir="ltr">
                  ID: {normalizedPreview || '—'}
                </span>
              )}
            </div>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-username"
                type="text"
                dir="ltr"
                autoComplete="username"
                value={inputUsername}
                onChange={(e) => {
                  setInputUsername(e.target.value);
                  if (localError) setLocalError(null);
                  if (authError) onClearError();
                }}
                placeholder="eslam_99"
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50/60 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition duration-150 hover:border-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-blue-500/15"
              />
            </div>
          </div>

          {/* Searchable Country-Code Phone Input (Registration only) */}
          {mode === 'register' && (
            <PhoneCountryInput
              id="auth-phone"
              country={selectedCountry}
              localNumber={localPhone}
              onCountryChange={(next) => {
                setSelectedCountry(next);
                if (localError) setLocalError(null);
                if (authError) onClearError();
              }}
              onLocalNumberChange={(next) => {
                setLocalPhone(next);
                if (localError) setLocalError(null);
                if (authError) onClearError();
              }}
            />
          )}

          {/* Inline Error Alert */}
          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{displayError}</span>
            </div>
          )}

          {/* Primary Submit Action */}
          <button
            type="submit"
            disabled={authBusy || (mode === 'register' && !hasValidPhone)}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-150 hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {authBusy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                <span>{mode === 'login' ? 'جارٍ الدخول...' : 'جارٍ إنشاء الحساب...'}</span>
              </>
            ) : (
              <>
                <span>{mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</span>
                <ArrowLeft className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Subtle Divider + Owner Google Sign-In */}
      <div className="mt-6">
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-100" />
          <span>للمالك فقط</span>
          <div className="h-px flex-1 bg-slate-100" />
        </div>
        <div className="mt-3 text-center">
          <button
            type="button"
            disabled={authBusy}
            onClick={() => {
              setLocalError(null);
              onClearError();
              void onGoogleLogin();
            }}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:opacity-50"
          >
            <GoogleMark />
            <span>دخول المالك عبر Google</span>
          </button>
        </div>
      </div>
    </div>
  );
};
