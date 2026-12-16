import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShieldAlert, 
  Building2, 
  UserCircle, 
  Printer, 
  LogIn, 
  LogOut, 
  SlidersHorizontal,
  X
} from 'lucide-react';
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
  const [isMobileControlsOpen, setIsMobileControlsOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const canViewAllBranches = currentUser?.branchIds?.includes('all') ?? false;

  const bannedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (s.status === 'left' || s.status === 'dropped') continue;
      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) continue;
      if (checkStudentBan(s.id).isBanned) count++;
    }
    return count;
  }, [students, selectedBranchId, checkStudentBan]);

  const userAllowedBranches = useMemo(() => {
    const allowedIds = currentUser?.branchIds || [];
    if (allowedIds.includes('all')) return branches;
    return branches.filter(b => allowedIds.includes(b.id));
  }, [branches, currentUser?.branchIds]);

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

  const activeUserOptions: SearchableSelectOption[] = useMemo(() => {
    return users
      .filter(u => u.active)
      .map(u => ({
        value: u.id,
        label: u.fullName,
        subLabel: `${ROLE_LABELS[u.role] || u.role} • ${u.username}`
      }));
  }, [users]);

  const currentBranchLabel = useMemo(() => {
    return branchOptions.find(b => b.value === selectedBranchId)?.label || 'الفرع الرئيسي';
  }, [branchOptions, selectedBranchId]);

  useEffect(() => {
    const allowedIds = currentUser?.branchIds || [];
    if (allowedIds.length > 0 && !allowedIds.includes('all')) {
      if (selectedBranchId === 'all' || !allowedIds.includes(selectedBranchId)) {
        setSelectedBranchId(allowedIds[0]);
      }
    }
  }, [currentUser, selectedBranchId, setSelectedBranchId]);

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E8DCCF] shadow-xs w-full max-w-full">
      {/* Subtle Golden Top Border */}
      <div className="h-1 bg-gradient-to-r from-[#4A2F18] via-[#D4AF37] to-[#4A2F18]" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 lg:py-2.5 flex flex-col lg:flex-row items-center justify-between gap-2 lg:gap-3 min-h-[56px] lg:min-h-[64px]">
        
        {/* Zone 1: Logo & School Name + Compact Mobile Actions */}
        <div className="flex items-center gap-2 shrink-0 justify-between w-full lg:w-auto min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative shrink-0">
              <img 
                src={settings?.logoUrl || '/school_logo.jpg'} 
                alt="شعار المدرسة" 
                className="w-9 h-9 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-[#D4AF37] shadow-xs bg-white"
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.src = '/school_logo.jpg'; }}
              />
              <span 
                className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 lg:w-3 lg:h-3 bg-emerald-500 border-2 border-white rounded-full" 
                title="النظام نشط" 
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm sm:text-lg font-extrabold text-[#4A2F18] tracking-tight leading-tight truncate">
                {settings?.schoolName || 'مدرسة السعيد القرآنية'}
              </span>
              <span className="text-[10px] text-[#8C6D53] font-medium leading-tight truncate">
                <span className="lg:hidden">{currentBranchLabel}</span>
                <span className="hidden lg:inline">{settings?.associationName}</span>
              </span>
            </div>
          </div>

          {/* Mobile Compact Controls */}
          <div className="flex items-center gap-1.5 lg:hidden shrink-0">
            {bannedCount > 0 && (
              <button
                type="button"
                onClick={onOpenGateReport}
                className="px-2 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                title="كشف الممنوعين من الدخول"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                <span className="tabular-nums">{bannedCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsMobileControlsOpen(prev => !prev)}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                isMobileControlsOpen
                  ? 'bg-[#4A2F18] text-white border-[#4A2F18]'
                  : 'bg-[#F6EEE4] text-[#4A2F18] border-[#E8DCCF]'
              }`}
              title="الفرع والحساب"
            >
              {isMobileControlsOpen ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#8C6D53]" />
              )}
              <span className="max-w-[75px] truncate">{currentUser?.fullName?.split(' ')[0] || 'الحساب'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Controls Drawer */}
        {isMobileControlsOpen && (
          <div className="lg:hidden w-full p-3 bg-[#FBF8F5] rounded-2xl border border-[#E8DCCF] space-y-2.5 text-xs">
            {/* Branch Switcher */}
            <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-[#E8DCCF]">
              <div className="flex items-center gap-1.5 text-[#4A2F18] font-bold shrink-0">
                <Building2 className="w-4 h-4 text-[#8C6D53]" />
                <span>الفرع:</span>
              </div>
              {branchOptions.length <= 1 ? (
                <span className="text-[#4A2F18] font-bold">{currentBranchLabel}</span>
              ) : (
                <div className="flex-1 min-w-0 max-w-[200px]">
                  <SearchableSelect
                    options={branchOptions}
                    value={selectedBranchId}
                    onChange={(val) => {
                      setSelectedBranchId(val);
                      setIsMobileControlsOpen(false);
                    }}
                    placeholder="اختر الفرع..."
                    searchPlaceholder="بحث عن فرع..."
                    emptyMessage="لا يوجد فرع مطابق"
                    buttonClassName="w-full py-1 px-2 text-xs font-bold text-[#4A2F18] bg-[#F6EEE4] border-0 rounded-lg"
                  />
                </div>
              )}
            </div>

            {/* User Switcher / Display */}
            {currentUser && (
              <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-[#E8DCCF]">
                <div className="flex items-center gap-1.5 text-[#4A2F18] font-bold shrink-0">
                  <UserCircle className="w-4 h-4 text-[#8C6D53]" />
                  <span>المستخدم:</span>
                </div>
                {isAdmin ? (
                  <div className="flex-1 min-w-0 max-w-[200px]">
                    <SearchableSelect
                      options={activeUserOptions}
                      value={currentUser.id}
                      onChange={(userId) => {
                        const found = users.find(u => u.id === userId);
                        if (found) {
                          setCurrentUser(found);
                          setIsMobileControlsOpen(false);
                        }
                      }}
                      placeholder="اختر المستخدم..."
                      searchPlaceholder="بحث بالاسم أو الوظيفة..."
                      emptyMessage="لا يوجد مستخدم مطابق"
                      buttonClassName="w-full py-1 px-2 text-xs font-bold text-[#4A2F18] bg-[#F6EEE4] border-0 rounded-lg"
                    />
                  </div>
                ) : (
                  <span className="font-bold text-[#4A2F18] truncate">
                    {currentUser.fullName}
                  </span>
                )}
              </div>
            )}

            {/* Mobile Quick Account Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsMobileControlsOpen(false);
                  setIsLoginModalOpen(true);
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#4A2F18] text-white rounded-xl font-bold text-xs cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>تبديل الحساب</span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={logout}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-red-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Zone 2: Desktop Controls */}
        <div className="hidden lg:flex flex-wrap items-center justify-end gap-2 w-auto text-xs">
          
          {/* Branch Switcher */}
          <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-2.5 py-1 rounded-xl border border-[#E8DCCF]">
            <Building2 className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
            <span className="text-[#4A2F18] font-bold text-[11px]">الفرع:</span>
            {branchOptions.length <= 1 ? (
              <span className="text-[#4A2F18] font-bold text-xs px-1">
                {branchOptions[0]?.label || 'الفرع الرئيسي'}
              </span>
            ) : (
              <div className="min-w-[175px]">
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

          {/* User Switcher */}
          {currentUser && (
            isAdmin ? (
              <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-2.5 py-1 rounded-xl border border-[#E8DCCF]">
                <UserCircle className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
                <span className="text-[#4A2F18] font-bold text-[11px]">المستخدم:</span>
                <div className="min-w-[195px]">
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
                <span className="text-[10px] text-[#8C6D53] font-semibold">
                  ({ROLE_LABELS[currentUser.role] || currentUser.role})
                </span>
              </div>
            )
          )}

          {/* Switch Account Button */}
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl font-bold text-xs transition cursor-pointer border border-[#4A2F18] shrink-0 shadow-2xs"
            title="تبديل الحساب أو تسجيل الدخول بكلمة المرور"
          >
            <LogIn className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>تبديل الحساب / تسجيل الدخول</span>
          </button>

          {/* Banned Report Button */}
          <div className="shrink-0">
            {bannedCount > 0 ? (
              <button
                type="button"
                onClick={onOpenGateReport}
                title="عرض وطباعة كشف الممنوعين من الدخول اليوم للبوابة"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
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
