import React, { useEffect, useMemo, useRef, useState } from 'react';
import { 
  LayoutDashboard, 
  GraduationCap, 
  CalendarCheck, 
  Clock, 
  CreditCard, 
  Award, 
  AlertTriangle, 
  MessageSquare, 
  FileText, 
  Settings,
  Building2,
  LayoutGrid,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export type NavTab = 
  | 'dashboard'
  | 'branches'
  | 'students'
  | 'student_attendance'
  | 'teacher_attendance'
  | 'finance'
  | 'book_sales'
  | 'points'
  | 'discipline'
  | 'whatsapp'
  | 'reports'
  | 'settings';

interface NavigationProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
}

const ALL_NAV_ITEMS: { 
  id: NavTab; 
  label: string; 
  shortLabel: string; 
  icon: React.FC<{ className?: string }>;
  priority?: boolean;
}[] = [
  { id: 'dashboard', label: 'لوحة التحكم والإحصائيات', shortLabel: 'الرئيسية', icon: LayoutDashboard, priority: true },
  { id: 'students', label: 'الطلاب والتقديم', shortLabel: 'الطلاب', icon: GraduationCap, priority: true },
  { id: 'student_attendance', label: 'تحضير الطلاب', shortLabel: 'التحضير', icon: CalendarCheck, priority: true },
  { id: 'finance', label: 'التحصيل المالي ومبيعات الكتب', shortLabel: 'المالية', icon: CreditCard, priority: true },
  { id: 'discipline', label: 'شؤون الانضباط والمنع', shortLabel: 'الانضباط', icon: AlertTriangle },
  { id: 'teacher_attendance', label: 'حضور المعلمين', shortLabel: 'المعلمون', icon: Clock },
  { id: 'branches', label: 'الفروع والحلقات والمعلمين', shortLabel: 'الفروع والحلقات', icon: Building2 },
  { id: 'whatsapp', label: 'رسائل واتساب', shortLabel: 'واتساب', icon: MessageSquare },
  { id: 'reports', label: 'التقارير والطباعة', shortLabel: 'التقارير', icon: FileText },
  { id: 'points', label: 'النقاط والجوائز', shortLabel: 'الجوائز', icon: Award },
  { id: 'settings', label: 'الإعدادات وسياسات المدرسة', shortLabel: 'الإعدادات', icon: Settings },
];

export const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab }) => {
  const { currentUser, canUserAccessModule } = useApp();
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState(false);

  const visibleNavItems = useMemo(() => {
    return ALL_NAV_ITEMS.filter(item => canUserAccessModule(item.id));
  }, [currentUser, canUserAccessModule]);

  // أهم 4 تبويبات للشريط السفلي على الموبايل
  const mobilePrimaryItems = useMemo(() => {
    const priorityOnes = visibleNavItems.filter(item => item.priority);
    if (priorityOnes.length >= 4) return priorityOnes.slice(0, 4);
    const others = visibleNavItems.filter(item => !item.priority);
    return [...priorityOnes, ...others].slice(0, 4);
  }, [visibleNavItems]);

  const hasOverflowItems = visibleNavItems.length > mobilePrimaryItems.length;
  const isActiveInOverflow = useMemo(() => {
    return !mobilePrimaryItems.some(item => item.id === activeTab);
  }, [mobilePrimaryItems, activeTab]);

  useEffect(() => {
    if (activeTab === 'book_sales') {
      setActiveTab('finance');
    } else if (!canUserAccessModule(activeTab) && visibleNavItems.length > 0) {
      setActiveTab(visibleNavItems[0].id);
    }
  }, [currentUser, activeTab, visibleNavItems, canUserAccessModule, setActiveTab]);

  useEffect(() => {
    if (activeBtnRef.current) {
      activeBtnRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeTab]);

  if (visibleNavItems.length === 0) {
    return null;
  }

  return (
    <>
      {/* =================================================================== */}
      {/* DESKTOP TOP HORIZONTAL NAVIGATION (hidden md:block)                 */}
      {/* =================================================================== */}
      <nav 
        aria-label="التنقل الرئيسي"
        className="no-print hidden md:block w-full bg-[#FFFFFF] border-b border-[#E8DCCF] overflow-x-auto py-2 px-4 shadow-xs"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-start gap-1.5 lg:gap-2 flex-nowrap w-max min-w-full">
          {visibleNavItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={isActive ? activeBtnRef : null}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-l from-[#361E10] to-[#4A2F18] text-[#FFFFFF] shadow-sm ring-1 ring-[#D4AF37]/60'
                    : 'text-[#6D4C3D] hover:bg-[#F6EEE4] hover:text-[#4A2F18]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#D4AF37]' : 'text-[#8C6D53]'}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* =================================================================== */}
      {/* MOBILE FIXED BOTTOM BAR (md:hidden)                                 */}
      {/* =================================================================== */}
      <nav
        aria-label="شريط التنقل السريع للهاتف"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E8DCCF] shadow-[0_-4px_16px_rgba(74,47,24,0.08)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 items-stretch h-16 px-1">
          {mobilePrimaryItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id && !isMoreDrawerOpen;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setIsMoreDrawerOpen(false);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer relative ${
                  isActive ? 'text-[#4A2F18]' : 'text-[#8C6D53]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-3 h-0.5 rounded-b-full bg-[#D4AF37]" />
                )}
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    isActive ? 'bg-[#4A2F18] text-[#D4AF37] shadow-2xs' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[10px] leading-none truncate max-w-full ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {hasOverflowItems && (
            <button
              type="button"
              onClick={() => setIsMoreDrawerOpen(prev => !prev)}
              className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer relative ${
                isMoreDrawerOpen || isActiveInOverflow ? 'text-[#4A2F18]' : 'text-[#8C6D53]'
              }`}
            >
              {(isMoreDrawerOpen || isActiveInOverflow) && (
                <span className="absolute top-0 inset-x-3 h-0.5 rounded-b-full bg-[#D4AF37]" />
              )}
              <div
                className={`p-1.5 rounded-xl transition-all ${
                  isMoreDrawerOpen || isActiveInOverflow ? 'bg-[#4A2F18] text-[#D4AF37] shadow-2xs' : ''
                }`}
              >
                {isMoreDrawerOpen ? <X className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
              </div>
              <span className={`text-[10px] leading-none ${isMoreDrawerOpen || isActiveInOverflow ? 'font-extrabold' : 'font-semibold'}`}>
                المزيد
              </span>
            </button>
          )}
        </div>
      </nav>

      {/* =================================================================== */}
      {/* MOBILE ALL MODULES BOTTOM SHEET DRAWER (md:hidden)                  */}
      {/* =================================================================== */}
      {isMoreDrawerOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-2xs flex items-end"
          onClick={() => setIsMoreDrawerOpen(false)}
        >
          <div
            className="w-full bg-[#FFFFFF] rounded-t-3xl border-t border-[#E8DCCF] p-4 pb-20 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#D8C3AE] rounded-full mx-auto" />
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold text-[#4A2F18]">جميع أقسام المنصة</span>
              <button
                type="button"
                onClick={() => setIsMoreDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#8C6D53] hover:bg-[#F6EEE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {visibleNavItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMoreDrawerOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border text-center transition cursor-pointer ${
                      isActive
                        ? 'bg-[#4A2F18] text-white border-[#4A2F18] shadow-xs'
                        : 'bg-[#FBF8F5] text-[#4A2F18] border-[#E8DCCF] hover:bg-[#F6EEE4]'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#D4AF37]' : 'text-[#8C6D53]'}`} />
                    <span className="text-[11px] font-bold leading-tight line-clamp-2">
                      {item.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
