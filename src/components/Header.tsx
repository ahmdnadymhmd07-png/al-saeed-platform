import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ShieldAlert, Building2, UserCircle, Printer, LogIn, LogOut } from 'lucide-react';
import { AuthModal } from './AuthModal';
import { NavTab } from './Navigation';
import { SearchableSelect, SearchableSelectOption } from '../views/StudentsView';

interface HeaderProps {
  onOpenGateReport: () => void;
  onNavigate?: (tab: NavTab) => void;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'المدير والأعضاء',
  finance: 'مشرفة التحصيل المالي',
  data_entry: 'مدخلة البيانات',
  attendance_supervisor: 'مشرفة الغياب',
  board: 'عضو إدارة'
};

export const Header: React.FC<HeaderProps> = ({ onOpenGateReport }) => {
  const { 
    currentUser, 
    setCurrentUser,
    users,
    branches, 
    selectedBranchId, 
    setSelectedBranchId, 
    settings,
    students,
    checkStudentBan,
    logout
  } = useApp();

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const canViewAllBranches = currentUser?.branchIds?.includes('all') ?? false;

  // 1. حساب عدد الطلاب المقيدين فعلياً والممنوعين من الدخول (استبعاد left و dropped)
  const bannedCount = useMemo(() => {
    return students.filter(s => {
      if (s.status === 'left' || s.status === 'dropped') return false;
      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) return false;
      return checkStudentBan(s.id).isBanned;
    }).length;
  }, [students, selectedBranchId, checkStudentBan]);

  // 2. الفروع المصرح بها للمستخدم الحالي
  const userAllowedBranches = useMemo(() => {
    const allowedIds = currentUser?.branchIds || [];
    if (allowedIds.includes('all')) return branches;
    return branches.filter(b => allowedIds.includes(b.id));
  }, [branches, currentUser?.branchIds]);

  // خيارات الفروع لـ SearchableSelect
  const branchOptions: SearchableSelectOption[] = useMemo(() => {
    const opts: SearchableSelectOption[] = [];
    if (canViewAllBranches) {
      opts.push({
        value: 'all',
        label: 'كل الفروع (مركزي)',
        subLabel: `إجمالي الفروع: ${branches.length}`
      });
    }
    userAllowedBranches.forEach(b => {
      opts.push({
        value: b.id,
        label: b.name,
        subLabel: b.address || 'فرع معتمد'
      });
    });
    return opts;
  }, [canViewAllBranches, branches.length, userAllowedBranches]);

  // خيارات المستخدمين النشطين لـ SearchableSelect (تظهر للمدير فقط)
  const activeUserOptions: SearchableSelectOption[] = useMemo(() => {
    return users
      .filter(u => u.active)
      .map(u => ({
        value: u.id,
        label: u.fullName,
        subLabel: `${ROLE_LABELS[u.role] || u.role} • ${u.username}`
      }));
  }, [users]);

  // تحويل الفرع تلقائياً إذا لم يكن للمستخدم صلاحية على الفرع المختار
  useEffect(() => {
    const allowedIds = currentUser?.branchIds || [];
    if (allowedIds.length > 0 && !allowedIds.includes('all')) {
      if (selectedBranchId === 'all' || !allowedIds.includes(selectedBranchId)) {
        setSelectedBranchId(allowedIds[0]);
      }
    }
  }, [currentUser, selectedBranchId, setSelectedBranchId]);

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E8DCCF] shadow-xs w-full">
      {/* Subtle Golden Top Border */}
      <div className="h-1 bg-gradient-to-r from-[#4A2F18] via-[#D4AF37] to-[#4A2F18]" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-col lg:flex-row items-center justify-between gap-3 min-h-[64px]">
        
        {/* Zone 1: Logo & School Name */}
        <div className="flex items-center gap-3 shrink-0 justify-between w-full lg:w-auto">
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              <img 
                src={settings?.logoUrl || '/school_logo.jpg'} 
                alt="شعار المدرسة" 
                className="w-10 h-10 rounded-full object-cover border-2 border-[#D4AF37] shadow-xs bg-white"
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.src = '/school_logo.jpg'; }}
              />
              <span 
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" 
                title="النظام نشط" 
              />
            </div>
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-extrabold text-[#4A2F18] tracking-tight leading-tight">
                {settings?.schoolName || 'مدرسة السعيد القرآنية'}
              </span>
              <span className="text-[10px] sm:text-[11px] text-[#8C6D53] font-medium leading-tight">
                {settings?.associationName}
              </span>
            </div>
          </div>

          {/* Mobile Gate Status Action */}
          <div className="lg:hidden">
            {bannedCount > 0 ? (
              <button
                type="button"
                onClick={onOpenGateReport}
                className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 animate-pulse" />
                <span>الممنوعون ({bannedCount})</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-[10px] font-bold">
                لا يوجد ممنوعون
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Branch & User Controls + Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 w-full lg:w-auto text-xs">
          
          {/* Branch Switcher (SearchableSelect) */}
          <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-2.5 py-1 rounded-xl border border-[#E8DCCF]">
            <Building2 className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
            <span className="text-[#4A2F18] font-bold hidden sm:inline text-[11px]">الفرع:</span>
            {branchOptions.length <= 1 ? (
              <span className="text-[#4A2F18] font-bold text-xs px-1">
                {branchOptions[0]?.label || 'الفرع الرئيسي'}
              </span>
            ) : (
              <div className="min-w-[140px] sm:min-w-[175px]">
                <SearchableSelect
                  options={branchOptions}
                  value={selectedBranchId}
                  onChange={setSelectedBranchId}
                  placeholder="اختر الفرع..."
                  searchPlaceholder="بحث عن فرع..."
                  emptyMessage="لا يوجد فرع مطابق"
                  buttonClassName="w-full py-0.5 px-1 text-xs font-bold text-[#4A2F18] bg-transparent border-0 hover:bg-[#EADDCF]/60 rounded-md"
                />
              </div>
            )}
          </div>

          {/* User Switcher: للمدير (admin) فقط يظهر SearchableSelect، ولباقي الموظفين يظهر اسمهم الثابت */}
          {currentUser && (
            isAdmin ? (
              <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-2.5 py-1 rounded-xl border border-[#E8DCCF]">
                <UserCircle className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
                <span className="text-[#4A2F18] font-bold hidden sm:inline text-[11px]">المستخدم:</span>
                <div className="min-w-[155px] sm:min-w-[195px]">
                  <SearchableSelect
                    options={activeUserOptions}
                    value={currentUser.id}
                    onChange={(userId) => {
                      const found = users.find(u => u.id === userId);
                      if (found) setCurrentUser(found);
                    }}
                    placeholder="اختر المستخدم..."
                    searchPlaceholder="بحث بالاسم أو الوظيفة..."
                    emptyMessage="لا يوجد مستخدم مطابق"
                    buttonClassName="w-full py-0.5 px-1 text-xs font-bold text-[#4A2F18] bg-transparent border-0 hover:bg-[#EADDCF]/60 rounded-md"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF]">
                <UserCircle className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
                <span className="text-[#4A2F18] font-bold text-xs">
                  {currentUser.fullName}
                </span>
                <span className="text-[10px] text-[#8C6D53] font-semibold hidden sm:inline">
                  ({ROLE_LABELS[currentUser.role] || currentUser.role})
                </span>
              </div>
            )
          )}

          {/* Switch Account / Login Portal Button */}
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl font-bold text-xs transition cursor-pointer border border-[#4A2F18] shrink-0 shadow-2xs"
            title="تبديل الحساب أو تسجيل الدخول بكلمة المرور"
          >
            <LogIn className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>تبديل الحساب / تسجيل الدخول</span>
          </button>

          {/* Banned Report Button (Desktop) */}
          <div className="hidden lg:block shrink-0">
            {bannedCount > 0 ? (
              <button
                type="button"
                onClick={onOpenGateReport}
                title="عرض وطباعة كشف الممنوعين من الدخول اليوم للبوابة"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 animate-pulse" />
                <span>{bannedCount} ممنوع</span>
                <Printer className="w-3.5 h-3.5 mr-0.5" />
              </button>
            ) : (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium">
                لا يوجد ممنوعون
              </div>
            )}
          </div>

          {/* Logout Button */}
          {currentUser && (
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs transition cursor-pointer shrink-0 shadow-2xs"
              title="تسجيل الخروج من النظام"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          )}

        </div>

      </div>

      <AuthModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </header>
  );
};
