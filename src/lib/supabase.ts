import { createClient, SupabaseClient } from '@supabase/supabase-js';

// قراءة بيانات الاتصال من متغيرات البيئة أولاً
const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const supabaseUrl = envUrl;
export const supabaseAnonKey = envAnonKey;
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let activeSessionPromise: Promise<boolean> | null = null;

function createSafeClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment.');
    return null;
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase: SupabaseClient | null = createSafeClient();

/**
 * يضمن وجود جلسة نشطة عند الحاجة لسياسات RLS، ويمنع تعدد طلبات المصادقة المتزامنة
 */
export async function ensureSupabaseSession(): Promise<boolean> {
  if (!supabase) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  if (activeSessionPromise) {
    return activeSessionPromise;
  }

  activeSessionPromise = (async () => {
    try {
      const {
        data: { session },
        error: getSessionError,
      } = await supabase.auth.getSession();

      if (getSessionError) {
        console.warn('[Supabase Auth] Session read warning:', getSessionError.message);
      }

      if (session?.user) {
        return true;
      }

      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.warn('[Supabase Auth] Anonymous sign-in warning:', error.message);
        return false;
      }

      return Boolean(data?.session);
    } catch (err) {
      console.warn('[Supabase Auth] Session check failed:', err);
      return false;
    } finally {
      activeSessionPromise = null;
    }
  })();

  return activeSessionPromise;
}

/**
 * فحص جاهزية الاتصال بقاعدة بيانات Supabase ووجود الجداول الأساسية
 */
export async function testSupabaseConnection(): Promise<{
  success: boolean;
  message: string;
  tablesExist?: boolean;
}> {
  if (!supabase) {
    return {
      success: false,
      tablesExist: false,
      message: 'لم يتم ضبط متغيرات البيئة VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      success: false,
      message: 'لا يوجد اتصال بالإنترنت حالياً.',
    };
  }

  try {
    await ensureSupabaseSession();

    const { error } = await supabase.from('settings').select('id').limit(1);

    if (error) {
      const isMissingTable =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        error.message?.toLowerCase().includes('could not find the table') ||
        error.message?.toLowerCase().includes('schema cache');

      if (isMissingTable) {
        return {
          success: true,
          tablesExist: false,
          message:
            'تم الاتصال بمشروع Supabase بنجاح، ولكن الجداول لم تُنشأ بعد. يرجى تشغيل ملف SQL Schema داخل Supabase SQL Editor.',
        };
      }

      if (error.code === '42501') {
        return {
          success: true,
          tablesExist: true,
          message:
            'تم الوصول إلى قاعدة البيانات، لكن صلاحيات الوصول الحالية (RLS) تمنع قراءة جدول settings دون تسجيل دخول مناسب.',
        };
      }

      return {
        success: false,
        message: `تعذر التحقق من قاعدة البيانات: ${error.message}`,
      };
    }

    return {
      success: true,
      tablesExist: true,
      message: 'متصل بنجاح بقاعدة بيانات Supabase والجداول جاهزة.',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'تعذر الاتصال بخادم Supabase';
    return {
      success: false,
      message,
    };
  }
}

/**
 * إرجاع بيانات اتصال مُقنّعة للعرض في واجهة الإعدادات
 */
export function getSupabaseDetails() {
  let projectId = 'غير محدد';

  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      projectId = parsed.hostname.split('.')[0] || 'غير محدد';
    } catch {
      projectId = 'رابط غير صالح';
    }
  }

  const maskedKey = supabaseAnonKey
    ? supabaseAnonKey.length > 16
      ? `${supabaseAnonKey.slice(0, 10)}••••••••${supabaseAnonKey.slice(-6)}`
      : '••••••••'
    : 'غير محدد';

  return {
    url: supabaseUrl || 'غير محدد',
    projectId,
    maskedKey,
    isConfigured: isSupabaseConfigured,
  };
}
