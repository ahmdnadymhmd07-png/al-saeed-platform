import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { 
  LogIn, 
  KeyRound, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  Sparkles,
  HelpCircle,
  Key,
  MessageCircle,
  Lock,
  Loader2
} from 'lucide-react';
import { User, UserRole } from '../types';
import {
  verifyStaffLoginRpc,
  isMasterPinConfiguredRpc,
  verifyMasterPinRpc,
  resetStaffPasswordWithPinRpc
} from '../lib/supabaseSync';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type AuthViewMode = 'login' | 'forgot_password';

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

// توحيد صيغة الهاتف المصري للمقارنة (تحويل +20 / 0020 / 20 إلى 01xxxxxxxxx)
const normalizeEgyptPhone = (phone?: string): string => {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0020')) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('20') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = `0${digits}`;
  }
  return digits;
};

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { 
    currentUser, 
    setCurrentUser, 
    users = [], 
    updateUser, 
    settings 
  } = useApp();

  const [mode, setMode] = useState<AuthViewMode>('login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Login Form State
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Brute-force Protection
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [remainingLockSeconds, setRemainingLockSeconds] = useState(0);

  // Forgot Password State
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [selectedUserForRecovery, setSelectedUserForRecovery] = useState<User | null>(null);
  const [recoveryStep, setRecoveryStep] = useState<1 | 2 | 3>(1);
  const [managerPinInput, setManagerPinInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [isPinRecoveryEnabled, setIsPinRecoveryEnabled] = useState<boolean>(false);
  const [checkingPinStatus, setCheckingPinStatus] = useState<boolean>(false);

  const closeTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      setMode('login');
      setLoginError(null);
      setSuccessMessage(null);
      setRecoveryError(null);
      setPasswordInput('');
      setShowPassword(false);
      setManagerPinInput('');
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setRecoveryIdentifier('');
      setSelectedUserForRecovery(null);
      setRecoveryStep(1);
      setIsSubmitting(false);

      if (lockoutUntil && lockoutUntil <= Date.now()) {
        setLockoutUntil(null);
        setFailedAttempts(0);
        setRemainingLockSeconds(0);
      }
    }
  }, [isOpen]);

  // فحص حالة تفعيل رمز الإدارة من السيرفر عند الانتقال لبوابة الاستعادة
  useEffect(() => {
    if (!isOpen || mode !== 'forgot_password') return;

    let active = true;
    const localPin = String((settings as any)?.masterAdminPin || '').trim();
    if (localPin.length >= 6) {
      setIsPinRecoveryEnabled(true);
    }

    setCheckingPinStatus(true);
    isMasterPinConfiguredRpc()
      .then((configured) => {
        if (!active) return;
        setIsPinRecoveryEnabled(configured || localPin.length >= 6);
      })
      .finally(() => {
        if (active) setCheckingPinStatus(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, mode, settings]);

  useEffect(() => {
    if (!lockoutUntil) return;
    const timer = window.setInterval(() => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setLockoutUntil(null);
        setFailedAttempts(0);
        setRemainingLockSeconds(0);
      } else {
        setRemainingLockSeconds(diff);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutUntil]);

  if (!isOpen) return null;

  const roleLabels: Record<UserRole, string> = {
    admin: 'المدير العام والأعضاء',
    finance: 'مشرفة التحصيل والشؤون المالية',
    data_entry: 'مدخلة البيانات وشؤون القيد',
    attendance_supervisor: 'مشرفة الغياب وشؤون الطلاب',
    board: 'عضو مجلس الإدارة'
  };

  const registerFailedAttempt = () => {
    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= MAX_ATTEMPTS) {
      setLockoutUntil(Date.now() + LOCKOUT_SECONDS * 1000);
      setRemainingLockSeconds(LOCKOUT_SECONDS);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (lockoutUntil && Date.now() < lockoutUntil) {
      setLoginError(`تم إيقاف محاولات الدخول مؤقتاً. انتظر ${remainingLockSeconds} ثانية.`);
      return;
    }

    const rawIdentifier = usernameInput.trim();
    const trimmedPass = passwordInput.trim();
    if (!rawIdentifier || !trimmedPass) {
      setLoginError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. التحقق الأساسي عبر سيرفر Supabase (RPC آمن لا يكشف كلمة المرور)
      let authenticatedUser: User | null = await verifyStaffLoginRpc(rawIdentifier, trimmedPass);

      const trimmedInput = rawIdentifier.toLowerCase();
      const normalizedPhoneInput = normalizeEgyptPhone(rawIdentifier);

      const findLocalUserByIdentifier = () =>
        users.find(u => {
          const matchUsername = u.username.toLowerCase() === trimmedInput;
          const uPhoneNorm = normalizeEgyptPhone(u.phone);
          const matchPhone = normalizedPhoneInput.length >= 10 && uPhoneNorm === normalizedPhoneInput;
          return matchUsername || matchPhone;
        });

      if (authenticatedUser) {
        const localMatch = users.find(u => u.id === authenticatedUser!.id) || findLocalUserByIdentifier();
        if (localMatch) {
          authenticatedUser = { ...localMatch, ...authenticatedUser };
        }
      } else {
        // 2. بديل محلي فقط في حالة العمل بدون إنترنت أو الحسابات المحلية غير المرفوعة بعد
        const localFound = findLocalUserByIdentifier();
        if (localFound && localFound.password && localFound.password.trim() === trimmedPass) {
          authenticatedUser = localFound;
        }
      }

      if (!isMountedRef.current) return;

      if (!authenticatedUser) {
        registerFailedAttempt();
        setLoginError('بيانات الدخول غير صحيحة. تأكد من اسم المستخدم وكلمة المرور.');
        return;
      }

      if (!authenticatedUser.active) {
        setLoginError('هذا الحساب موقوف حالياً. يرجى مراجعة إدارة المدرسة.');
        return;
      }

      setFailedAttempts(0);
      setLockoutUntil(null);
      try {
        localStorage.setItem('alsaeed_authenticated_user_id', authenticatedUser.id);
      } catch {
        // ignore
      }
      setCurrentUser(authenticatedUser);
      setSuccessMessage(`مرحباً بك ${authenticatedUser.fullName}! تم تسجيل الدخول بنجاح.`);
      closeTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) onClose();
      }, 650);
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleFindAccountForRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (lockoutUntil && Date.now() < lockoutUntil) {
      setRecoveryError(`تم إيقاف المحاولات مؤقتاً. انتظر ${remainingLockSeconds} ثانية.`);
      return;
    }

    const trimmed = recoveryIdentifier.trim().toLowerCase();
    const normalizedPhone = normalizeEgyptPhone(recoveryIdentifier);

    if (!trimmed) {
      setRecoveryError('يرجى إدخال اسم المستخدم أو رقم الهاتف المسجل.');
      return;
    }

    const found = users.find(u => {
      if (!u.active) return false;
      const matchUser = u.username.toLowerCase() === trimmed;
      const uPhoneNorm = normalizeEgyptPhone(u.phone);
      const matchPhone = normalizedPhone.length >= 10 && uPhoneNorm === normalizedPhone;
      return matchUser || matchPhone;
    });

    if (!found) {
      registerFailedAttempt();
      setRecoveryError('لم يتم العثور على حساب نشط مطابق لهذه البيانات.');
      return;
    }

    setSelectedUserForRecovery(found);
    setManagerPinInput('');
    setRecoveryStep(2);
  };

  const handleVerifyIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (lockoutUntil && Date.now() < lockoutUntil) {
      setRecoveryError(`تم إيقاف المحاولات مؤقتاً. انتظر ${remainingLockSeconds} ثانية.`);
      return;
    }

    const enteredPin = managerPinInput.trim();
    if (!enteredPin) {
      setRecoveryError('يرجى إدخال رمز اعتماد مدير المدرسة.');
      return;
    }

    setIsSubmitting(true);
    try {
      const localPin = String((settings as any)?.masterAdminPin || '').trim();
      const verifiedOnServer = await verifyMasterPinRpc(enteredPin);
      const verifiedLocally = localPin.length >= 6 && enteredPin === localPin;

      if (!isMountedRef.current) return;

      if (!verifiedOnServer && !verifiedLocally) {
        registerFailedAttempt();
        setRecoveryError('رمز اعتماد الإدارة غير صحيح. تواصل مع المدير العام لإعادة تعيين كلمة المرور.');
        return;
      }

      setFailedAttempts(0);
      setRecoveryStep(3);
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    const trimmedNewPass = newPassword.trim();
    if (trimmedNewPass.length < 6) {
      setRecoveryError('كلمة المرور يجب أن تتكون من 6 خانات على الأقل لحماية الحساب.');
      return;
    }

    if (trimmedNewPass !== confirmPassword.trim()) {
      setRecoveryError('كلمة المرور غير متطابقة مع خانة التأكيد.');
      return;
    }

    if (!selectedUserForRecovery) return;

    setIsSubmitting(true);
    try {
      const resetOk = await resetStaffPasswordWithPinRpc(
        selectedUserForRecovery.id,
        managerPinInput.trim(),
        trimmedNewPass
      );

      if (!isMountedRef.current) return;

      if (!resetOk && typeof navigator !== 'undefined' && navigator.onLine) {
        setRecoveryError('تعذر تحديث كلمة المرور في قاعدة البيانات. تأكد من صحة رمز التفويض.');
        return;
      }

      // تحديث الحالة المحلية أيضاً
      updateUser(selectedUserForRecovery.id, { password: trimmedNewPass });

      try {
        localStorage.setItem('alsaeed_authenticated_user_id', selectedUserForRecovery.id);
      } catch {
        // ignore
      }
      setCurrentUser({ ...selectedUserForRecovery, password: trimmedNewPass });
      setSuccessMessage('تم تحديث كلمة المرور وتفعيلها في قاعدة البيانات بنجاح!');
      closeTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) onClose();
      }, 850);
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const generateWhatsAppHelpUrl = () => {
    let digits = (settings.phone || '').replace(/\D/g, '');
    if (digits.startsWith('0020')) digits = digits.slice(2);
    else if (digits.startsWith('01') && digits.length === 11) digits = `2${digits}`;
    else if (digits.startsWith('1') && digits.length === 10) digits = `20${digits}`;

    const identifierText = selectedUserForRecovery
      ? `الاسم: ${selectedUserForRecovery.fullName}\nاسم المستخدم: ${selectedUserForRecovery.username}`
      : `البيانات المدخلة: ${recoveryIdentifier || 'غير محدد'}`;
    const text = `السلام عليكم ورحمة الله وبركاته،\nإدارة ${settings.schoolName} الموقرة،\nأرجو المساعدة في إعادة تعيين كلمة المرور لحسابي:\n${identifierText}\nوجزاكم الله خيراً.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  };

  const isLocked = Boolean(lockoutUntil && Date.now() < lockoutUntil);
  const hasAdminWhatsApp = normalizeEgyptPhone(settings.phone).length >= 11;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#FFFFFF] w-full max-w-md rounded-2xl border border-[#E8DCCF] shadow-2xl overflow-hidden my-auto transition-all duration-300">
        
        {/* Brand Header */}
        <div className="bg-gradient-to-l from-[#361E10] via-[#4A2F18] to-[#603A1F] p-4 sm:p-5 text-white relative">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img 
                  src={settings.logoUrl || '/school_logo.jpg'} 
                  alt="شعار المدرسة" 
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border-2 border-[#D4AF37] shadow-md"
                  referrerPolicy="no-referrer"
                  onError={(e) => { e.currentTarget.src = '/school_logo.jpg'; }}
                />
                <span className="absolute -bottom-1 -right-1 bg-[#D4AF37] text-[#361E10] p-0.5 rounded-full shadow-xs">
                  <Sparkles className="w-3 h-3" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                    {settings.schoolName}
                  </h3>
                  <span className="text-[10px] bg-[#D4AF37]/25 text-[#F6EEE4] border border-[#D4AF37]/40 px-2 py-0.5 rounded-full font-bold shrink-0">
                    منصة السعيد
                  </span>
                </div>
                <p className="text-[11px] text-[#D8C3AE] mt-0.5 font-medium">
                  {mode === 'login' ? 'بوابة تسجيل الدخول المؤمّنة' : 'بوابة استعادة كلمة المرور'}
                </p>
              </div>
            </div>

            <button 
              type="button"
              onClick={onClose}
              className="text-white/80 hover:text-white hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center text-lg font-bold transition cursor-pointer shrink-0"
              title="إغلاق"
            >
              ✕
            </button>
          </div>

          {/* Sub Navigation Bar */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/10 text-xs">
            <button
              type="button"
              onClick={() => { setMode('login'); setLoginError(null); }}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                mode === 'login' ? 'bg-[#D4AF37] text-[#361E10] shadow-xs' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </button>

            <button
              type="button"
              onClick={() => { setMode('forgot_password'); setRecoveryStep(1); setRecoveryError(null); }}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                mode === 'forgot_password' ? 'bg-[#D4AF37] text-[#361E10] shadow-xs' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>نسيان كلمة المرور</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-4 text-xs">
          
          {successMessage && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-bold flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="leading-snug">{successMessage}</span>
            </div>
          )}

          {isLocked && (
            <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>تم تفعيل الحماية المؤقتة بعد محاولات خاطئة متكررة. انتظر {remainingLockSeconds} ثانية.</span>
            </div>
          )}

          {/* MODE 1: LOGIN */}
          {mode === 'login' && (
            <div className="space-y-4">
              {currentUser && (
                <div className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#4A2F18] text-[#D4AF37] flex items-center justify-center font-black text-xs shrink-0">
                      {currentUser.fullName?.charAt(0) || 'م'}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-[#8C6D53] block">الحساب النشط حالياً:</span>
                      <strong className="text-xs text-[#4A2F18] block truncate">{currentUser.fullName}</strong>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold bg-[#4A2F18] text-white px-2 py-0.5 rounded-md shrink-0">
                    {roleLabels[currentUser.role] || currentUser.role}
                  </span>
                </div>
              )}

              {loginError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block font-bold text-[#4A2F18] mb-1">
                    اسم المستخدم أو رقم الهاتف المسجل
                  </label>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="أدخل اسم المستخدم أو رقم الهاتف"
                    autoComplete="username"
                    required
                    disabled={isLocked || isSubmitting}
                    className="w-full px-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-[#FBF8F5] font-bold text-[#4A2F18] focus:outline-hidden focus:border-[#B9895B] disabled:opacity-50"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-[#4A2F18]">
                      كلمة المرور
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot_password');
                        setRecoveryStep(1);
                        setRecoveryError(null);
                      }}
                      className="text-[11px] font-bold text-[#B9895B] hover:text-[#4A2F18] transition flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>نسيت كلمة المرور؟</span>
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="أدخل كلمة المرور الخاصة بك"
                      autoComplete="current-password"
                      required
                      disabled={isLocked || isSubmitting}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-[#FBF8F5] font-bold text-[#4A2F18] focus:outline-hidden focus:border-[#B9895B] disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLocked || isSubmitting}
                  className="w-full py-2.5 bg-gradient-to-l from-[#4A2F18] to-[#5C3B1E] hover:from-[#361E10] hover:to-[#4A2F18] text-white font-extrabold rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-sm text-xs disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" /> : <LogIn className="w-4 h-4 text-[#D4AF37]" />}
                  <span>{isSubmitting ? 'جارٍ التحقق من البيانات...' : 'دخول النظام'}</span>
                </button>
              </form>
            </div>
          )}

          {/* MODE 2: FORGOT PASSWORD */}
          {mode === 'forgot_password' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1 sm:px-2 text-[10px] sm:text-[11px] font-bold text-[#8C6D53]">
                <span className={recoveryStep >= 1 ? 'text-[#4A2F18] font-black' : ''}>1. تحديد الحساب</span>
                <span className="text-gray-300">←</span>
                <span className={recoveryStep >= 2 ? 'text-[#4A2F18] font-black' : ''}>2. تفويض الإدارة</span>
                <span className="text-gray-300">←</span>
                <span className={recoveryStep >= 3 ? 'text-[#4A2F18] font-black' : ''}>3. كلمة المرور الجديدة</span>
              </div>

              {recoveryError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{recoveryError}</span>
                </div>
              )}

              {/* STEP 1: ENTER IDENTIFIER MANUALLY */}
              {recoveryStep === 1 && (
                <form onSubmit={handleFindAccountForRecovery} className="space-y-3.5">
                  <div className="p-3 bg-[#FBF8F5] border border-[#E8DCCF] rounded-xl text-[11px] text-[#6D4C3D] leading-relaxed">
                    أدخل اسم المستخدم أو رقم الهاتف المسجل في النظام للتحقق من الحساب:
                  </div>

                  <div>
                    <label className="block font-bold text-[#4A2F18] mb-1">
                      اسم المستخدم أو رقم الهاتف
                    </label>
                    <input
                      type="text"
                      value={recoveryIdentifier}
                      onChange={(e) => setRecoveryIdentifier(e.target.value)}
                      placeholder="مثال: ahmed_nady أو 010XXXXXXXX"
                      required
                      disabled={isLocked}
                      className="w-full px-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-[#FBF8F5] font-bold text-[#4A2F18] disabled:opacity-50"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLocked}
                    className="w-full py-2.5 bg-[#4A2F18] hover:bg-[#361E10] text-white font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
                  >
                    <span>متابعة</span>
                  </button>
                </form>
              )}

              {/* STEP 2: VERIFICATION BY MANAGER PIN */}
              {recoveryStep === 2 && selectedUserForRecovery && (
                <div className="space-y-4">
                  <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] text-[#8C6D53] block">الحساب المستهدف:</span>
                      <strong className="text-xs text-[#4A2F18] block truncate">{selectedUserForRecovery.fullName}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecoveryStep(1)}
                      className="text-[11px] font-bold text-[#B9895B] hover:underline cursor-pointer shrink-0"
                    >
                      تغيير
                    </button>
                  </div>

                  {checkingPinStatus ? (
                    <div className="p-4 bg-[#FBF8F5] border border-[#E8DCCF] rounded-xl flex items-center justify-center gap-2 text-[#6D4C3D] font-bold">
                      <Loader2 className="w-4 h-4 animate-spin text-[#B9895B]" />
                      <span>جارٍ التحقق من إعدادات التفويض...</span>
                    </div>
                  ) : isPinRecoveryEnabled ? (
                    <form onSubmit={handleVerifyIdentity} className="space-y-3 p-3.5 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                      <div>
                        <label className="block font-bold text-[#4A2F18] mb-1">
                          رمز اعتماد مدير المدرسة (Master PIN)
                        </label>
                        <p className="text-[10px] text-[#8C6D53] mb-2">
                          يقوم مدير المدرسة بإدخال رمز التفويض السري لتخويل إعادة تعيين كلمة المرور:
                        </p>
                        <input
                          type="password"
                          inputMode="numeric"
                          value={managerPinInput}
                          onChange={(e) => setManagerPinInput(e.target.value)}
                          placeholder="••••••"
                          required
                          disabled={isLocked || isSubmitting}
                          className="w-full px-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-white font-mono text-center tracking-widest text-lg font-bold text-[#4A2F18] disabled:opacity-50"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isLocked || isSubmitting}
                        className="w-full py-2.5 bg-[#4A2F18] hover:bg-[#361E10] text-white font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
                      >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" /> : <Key className="w-4 h-4 text-[#D4AF37]" />}
                        <span>{isSubmitting ? 'جارٍ الاعتماد...' : 'تحقق واعتماد إعادة التعيين'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                      <strong>تنبيه أمني:</strong> الاستعادة الذاتية غير مفعلة حالياً. يرجى مراسلة مدير النظام لإعادة تعيين كلمة المرور من لوحة الإدارة.
                    </div>
                  )}

                  {hasAdminWhatsApp && (
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-[11px] text-emerald-950 block">طلب المساعدة من الإدارة</strong>
                        <span className="text-[10px] text-emerald-800">اطلب إعادة تعيين كلمة المرور عبر واتساب</span>
                      </div>
                      <a
                        href={generateWhatsAppHelpUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[10px] flex items-center gap-1 shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>مراسلة الإدارة</span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: SET NEW PASSWORD */}
              {recoveryStep === 3 && selectedUserForRecovery && (
                <form onSubmit={handleSetNewPassword} className="space-y-3.5">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <strong className="text-xs block">تم التحقق من التفويض بنجاح!</strong>
                      <span className="text-[10px]">أدخل كلمة المرور الجديدة لحساب: <strong>{selectedUserForRecovery.fullName}</strong></span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#4A2F18] mb-1">
                      كلمة المرور الجديدة (6 خانات على الأقل)
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="أدخل كلمة مرور قوية"
                        autoComplete="new-password"
                        required
                        disabled={isSubmitting}
                        className="w-full pl-10 pr-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-[#FBF8F5] font-bold text-[#4A2F18] focus:border-[#B9895B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        title={showNewPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#4A2F18] mb-1">
                      تأكيد كلمة المرور الجديدة
                    </label>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      autoComplete="new-password"
                      required
                      disabled={isSubmitting}
                      className="w-full px-3.5 py-2.5 border border-[#E8DCCF] rounded-xl bg-[#FBF8F5] font-bold text-[#4A2F18] focus:border-[#B9895B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 bg-gradient-to-l from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-extrabold rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-sm text-xs disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin text-emerald-200" /> : <CheckCircle2 className="w-4 h-4 text-emerald-200" />}
                    <span>{isSubmitting ? 'جارٍ الحفظ في قاعدة البيانات...' : 'حفظ كلمة المرور وتفعيلها فوراً'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
