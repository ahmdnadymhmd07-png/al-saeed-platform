import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Users, 
  UserCheck, 
  DollarSign, 
  BookOpen, 
  ShieldAlert, 
  Printer,
  Building2,
  BarChart3,
  ArrowUpRight,
  Calendar,
  Layers,
  Sparkles
} from 'lucide-react';

interface DashboardViewProps {
  onNavigate: (tab: any) => void;
  onOpenGateReport: () => void;
}

export type TimePeriod = 'this_week' | 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'custom';

// دالة مساعدة لتنسيق التاريخ بصيغة YYYY-MM-DD حسب التوقيت المحلي
const toLocalDateStr = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// دالة مساعدة لتحليل تاريخ YYYY-MM-DD كـ Date محلي دون إزاحة UTC
const parseLocalDate = (dateStr: string): Date | null => {
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const parsed = new Date(year, month - 1, day);
  if (
    isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onOpenGateReport }) => {
  const { 
    students, 
    teachers, 
    groups, 
    studentAttendance, 
    dues, 
    sales, 
    branches,
    selectedBranchId, 
    setSelectedBranchId,
    checkStudentBan,
    settings 
  } = useApp();

  // Dashboard Tab Mode & Time Filter
  const [viewMode, setViewMode] = useState<'analytics' | 'comparison' | 'kpis'>('analytics');
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('this_month');

  // تواريخ الفترة المخصصة (من - إلى)
  const today = useMemo(() => new Date(), []);
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return toLocalDateStr(firstDay);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => toLocalDateStr(today));

  // توليد أسماء الشهور والسنوات تلقائياً من تاريخ الجهاز الحالي
  const dynamicLabels = useMemo(() => {
    const currentMonthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(today);
    const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const prevMonthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(prevMonthDate);
    const currentYear = today.getFullYear();

    return {
      this_week: 'هذا الأسبوع الحالي',
      this_month: `هذا الشهر (${currentMonthName})`,
      last_month: `الشهر السابق (${prevMonthName})`,
      last_3_months: 'آخر 3 شهور',
      this_year: `العام الحالي (${currentYear})`,
      custom: `فترة مخصصة (${customStartDate} إلى ${customEndDate})`
    } as Record<TimePeriod, string>;
  }, [today, customStartDate, customEndDate]);

  // حساب نطاق التاريخ الفعلي (من - إلى) للفلترة الحقيقية
  const dateRange = useMemo(() => {
    const now = new Date();
    let start = new Date(now);
    let end = new Date(now);

    switch (timePeriod) {
      case 'this_week': {
        // بداية الأسبوع (السبت) ونهايته (الجمعة)
        const dayOfWeek = now.getDay(); // 0=الأحد, 6=السبت
        const diffToSaturday = dayOfWeek === 6 ? 0 : dayOfWeek + 1;
        start.setDate(now.getDate() - diffToSaturday);
        end = new Date(start);
        end.setDate(start.getDate() + 6);
        break;
      }
      case 'this_month': {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      }
      case 'last_month': {
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0);
        break;
      }
      case 'last_3_months': {
        start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      }
      case 'this_year': {
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31);
        break;
      }
      case 'custom': {
        return {
          startStr: customStartDate || '2000-01-01',
          endStr: customEndDate || '2099-12-31',
          startMonth: (customStartDate || '2000-01').slice(0, 7),
          endMonth: (customEndDate || '2099-12').slice(0, 7)
        };
      }
    }

    const startStr = toLocalDateStr(start);
    const endStr = toLocalDateStr(end);
    return {
      startStr,
      endStr,
      startMonth: startStr.slice(0, 7),
      endMonth: endStr.slice(0, 7)
    };
  }, [timePeriod, customStartDate, customEndDate]);

  // دالة فحص وقوع تاريخ (YYYY-MM-DD) داخل الفترة المختارة
  const isDateInRange = (dateStr?: string) => {
    if (!dateStr) return false;
    const cleanDate = dateStr.slice(0, 10);
    return cleanDate >= dateRange.startStr && cleanDate <= dateRange.endStr;
  };

  // دالة فحص وقوع شهر المستحقات (YYYY-MM) داخل الفترة المختارة
  const isMonthInRange = (monthStr?: string) => {
    if (!monthStr) return false;
    const cleanMonth = monthStr.slice(0, 7);
    return cleanMonth >= dateRange.startMonth && cleanMonth <= dateRange.endMonth;
  };

  // Filter entities by branch
  const branchStudents = useMemo(() => {
    return selectedBranchId === 'all' 
      ? students 
      : students.filter(s => s.branchId === selectedBranchId);
  }, [students, selectedBranchId]);

  const activeStudents = useMemo(
    () => branchStudents.filter(s => s.status === 'active'),
    [branchStudents]
  );

  const droppedStudents = useMemo(
    () => branchStudents.filter(s => s.status === 'dropped'),
    [branchStudents]
  );

  const branchTeachers = useMemo(() => {
    return teachers.filter(t => 
      (selectedBranchId === 'all' || t.branchId === selectedBranchId) &&
      t.active !== false
    );
  }, [teachers, selectedBranchId]);

  const branchGroups = useMemo(() => {
    return groups.filter(g => 
      (selectedBranchId === 'all' || g.branchId === selectedBranchId) &&
      g.active !== false
    );
  }, [groups, selectedBranchId]);

  // فلترة المستحقات والمبيعات والحضور بالفرع + الفترة الزمنية الحقيقية
  const filteredDues = useMemo(() => {
    return dues.filter(d => 
      (selectedBranchId === 'all' || d.branchId === selectedBranchId) &&
      isMonthInRange(d.month)
    );
  }, [dues, selectedBranchId, dateRange]);

  const filteredSales = useMemo(() => {
    return sales.filter(s => 
      (selectedBranchId === 'all' || s.branchId === selectedBranchId) &&
      isDateInRange(s.date)
    );
  }, [sales, selectedBranchId, dateRange]);

  const filteredAttendance = useMemo(() => {
    return studentAttendance.filter(a => 
      (selectedBranchId === 'all' || a.branchId === selectedBranchId) &&
      isDateInRange(a.date)
    );
  }, [studentAttendance, selectedBranchId, dateRange]);

  // Active branch object
  const activeBranchObj = branches.find(b => b.id === selectedBranchId);

  // Attendance Statistics (حقيقية للفترة المختارة)
  const totalAttRecords = filteredAttendance.length;
  const presentCount = filteredAttendance.filter(a => a.status === 'present').length;
  const excusedCount = filteredAttendance.filter(a => a.status === 'excused').length;
  const absentCount = filteredAttendance.filter(a => a.status === 'absent').length;

  const presentRate = totalAttRecords > 0 ? Math.round((presentCount / totalAttRecords) * 100) : 0;
  const excusedRate = totalAttRecords > 0 ? Math.round((excusedCount / totalAttRecords) * 100) : 0;
  const absentRate = totalAttRecords > 0 ? Math.max(0, 100 - presentRate - excusedRate) : 0;

  // Financial calculations (حقيقية للفترة المختارة)
  const totalCollected = filteredDues.reduce((sum, d) => sum + d.paidAmount, 0);
  const totalDue = filteredDues.reduce((sum, d) => sum + d.amount, 0);
  const totalArrears = Math.max(0, totalDue - totalCollected);
  const totalSalesRevenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const totalCashFlow = totalCollected + totalSalesRevenue;
  const salesSharePercentage = totalCashFlow > 0 ? Math.min(100, Math.round((totalSalesRevenue / totalCashFlow) * 100)) : 0;
  const totalDiscountsGiven = filteredDues.reduce((sum, d) => sum + (d.orphanDiscount + d.siblingDiscount), 0);
  const collectionPercentage = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 100;

  // Discipline and Bans (تُحسب للطلاب المنتظمين فقط حتى لا يظهر المنقطع في كشف البوابة)
  const bannedStudents = useMemo(() => {
    return activeStudents.filter(s => checkStudentBan(s.id).isBanned);
  }, [activeStudents, checkStudentBan]);

  // Stage distribution (تُحسب على الطلاب المنتظمين فعلياً)
  const primaryStudents = activeStudents.filter(s => s.stage === 'primary' || s.stage === 'kg').length;
  const prepStudents = activeStudents.filter(s => s.stage === 'prep').length;
  const secondaryStudents = activeStudents.filter(s => s.stage === 'secondary' || s.stage === 'secondary_up' || s.stage === 'university').length;

  // Department distribution (تُحسب على الطلاب المنتظمين فعلياً)
  const tahfeezCount = activeStudents.filter(s => s.tahfeezGroupId).length;
  const tarbawiCount = activeStudents.filter(s => s.tarbawiGroupId).length;

  // Multi-branch Comparative Statistics Array
  const branchesStats = useMemo(() => {
    return branches.map(b => {
      const bStudents = students.filter(s => s.branchId === b.id);
      const bActiveStudents = bStudents.filter(s => s.status === 'active');
      const bDroppedStudents = bStudents.filter(s => s.status === 'dropped');
      const bTeachers = teachers.filter(t => t.branchId === b.id && t.active !== false);
      const bGroups = groups.filter(g => g.branchId === b.id && g.active !== false);
      const bDues = dues.filter(d => d.branchId === b.id && isMonthInRange(d.month));
      const bSales = sales.filter(s => s.branchId === b.id && isDateInRange(s.date));
      const bBanned = bActiveStudents.filter(s => checkStudentBan(s.id).isBanned);
      
      const bCollected = bDues.reduce((sum, d) => sum + d.paidAmount, 0);
      const bSalesRevenue = bSales.reduce((sum, s) => sum + s.total, 0);
      const bTotalCash = bCollected + bSalesRevenue;
      const bTotalDue = bDues.reduce((sum, d) => sum + d.amount, 0);
      const bArrears = Math.max(0, bTotalDue - bCollected);
      const bCollectionRate = bTotalDue > 0 ? Math.round((bCollected / bTotalDue) * 100) : 100;

      const bCapacity = b.capacity || 100;
      const bOccupancy = Math.min(100, Math.round((bActiveStudents.length / bCapacity) * 100));

      const bAttRecords = studentAttendance.filter(a => a.branchId === b.id && isDateInRange(a.date));
      const bPresentCount = bAttRecords.filter(a => a.status === 'present').length;
      const bAttRate = bAttRecords.length > 0 ? Math.round((bPresentCount / bAttRecords.length) * 100) : 0;

      return {
        branch: b,
        studentsCount: bStudents.length,
        activeStudentsCount: bActiveStudents.length,
        droppedStudentsCount: bDroppedStudents.length,
        teachersCount: bTeachers.length,
        groupsCount: bGroups.length,
        collected: bCollected,
        salesRevenue: bSalesRevenue,
        totalCash: bTotalCash,
        totalDue: bTotalDue,
        arrears: bArrears,
        collectionRate: bCollectionRate,
        capacity: bCapacity,
        occupancy: bOccupancy,
        bannedCount: bBanned.length,
        attendanceRate: bAttRate
      };
    });
  }, [branches, students, teachers, groups, dues, sales, studentAttendance, checkStudentBan, dateRange]);

  // حساب معدل الحضور الحقيقي لأيام الأسبوع من السجلات المفلترة
  const weeklyTrendData = useMemo(() => {
    const daysConfig = [
      { dayIndex: 6, day: 'السبت', label: 'تحفيظ' },
      { dayIndex: 0, day: 'الأحد', label: 'تحفيظ' },
      { dayIndex: 1, day: 'الاثنين', label: 'تحفيظ' },
      { dayIndex: 2, day: 'الثلاثاء', label: 'تحفيظ' },
      { dayIndex: 3, day: 'الأربعاء', label: 'تحفيظ' },
      { dayIndex: 4, day: 'الخميس', label: 'تحفيظ' },
      { dayIndex: 5, day: 'الجمعة', label: 'التربوي' },
    ];

    return daysConfig.map(d => {
      const dayRecords = filteredAttendance.filter(a => {
        if (!a.date) return false;
        const parsed = parseLocalDate(a.date);
        return parsed !== null && parsed.getDay() === d.dayIndex;
      });
      const total = dayRecords.length;
      const present = dayRecords.filter(a => a.status === 'present').length;
      const rate = total > 0 ? Math.round((present / total) * 100) : 0;
      return {
        day: d.day,
        label: d.label,
        rate,
        total,
        present
      };
    });
  }, [filteredAttendance]);

  return (
    <div className="space-y-6">
      
      {/* Top Banner Header */}
      <div className="bg-gradient-to-l from-[#4A2F18] via-[#5C3B1E] to-[#754C28] rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#D8C3AE] font-semibold">
            <Sparkles className="w-4 h-4 text-[#E6C9A8]" />
            <span>لوحة المؤشرات والتحليلات البيانية الذكية</span>
          </div>
          <h1 className="text-2xl font-black mt-1">نظام إدارة المدرسة القرآنية — {settings.schoolName}</h1>
          <p className="text-xs text-[#E8DCCF]/90 mt-1">
            {selectedBranchId === 'all' 
              ? 'إحصائيات مجمعة وشاملة لكافة فروع المدرسة' 
              : `تحليلات تفصيلية للفرع المختار: ${activeBranchObj?.name} — ${activeBranchObj?.city || 'المنيا'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenGateReport}
            className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>كشف بوابة اليوم ({bannedStudents.length})</span>
          </button>
          <button
            onClick={() => onNavigate('student_attendance')}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#B9895B] hover:bg-[#A37549] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>تحضير الحلقات</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter Toolbar: Branch Selector + Time Period Selector + View Modes */}
      <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-3">
        
        {/* Row 1: Branch and Period Controls */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          
          {/* Branch Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#4A2F18] flex items-center gap-1 ml-1">
              <Building2 className="w-4 h-4 text-[#8C6D53]" />
              <span>الفرع:</span>
            </span>

            <button
              onClick={() => setSelectedBranchId('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                selectedBranchId === 'all'
                  ? 'bg-[#4A2F18] text-white shadow-2xs'
                  : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
              }`}
            >
              كافة الفروع (مركزي)
            </button>

            {branches.map(b => (
              <button
                key={b.id}
                onClick={() => setSelectedBranchId(b.id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  selectedBranchId === b.id
                    ? 'bg-[#4A2F18] text-white shadow-2xs'
                    : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
                }`}
              >
                <span>{b.name.replace('الفرع الرئيسي — ', '').replace('فرع ', '')}</span>
                <span className={`w-2 h-2 rounded-full ${b.active ? 'bg-emerald-500' : 'bg-red-500'}`} />
              </button>
            ))}
          </div>

          {/* Flexible Time Period Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF] text-xs">
              <Calendar className="w-4 h-4 text-[#8C6D53]" />
              <span className="font-bold text-[#4A2F18] whitespace-nowrap">الفترة الزمنية:</span>
              <select
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value as TimePeriod)}
                className="bg-transparent text-[#4A2F18] font-bold focus:outline-hidden cursor-pointer"
              >
                <option value="this_week">{dynamicLabels.this_week}</option>
                <option value="this_month">{dynamicLabels.this_month}</option>
                <option value="last_month">{dynamicLabels.last_month}</option>
                <option value="last_3_months">{dynamicLabels.last_3_months}</option>
                <option value="this_year">{dynamicLabels.this_year}</option>
                <option value="custom">فترة مخصصة (من - إلى)</option>
              </select>
            </div>

            {/* حقول اختيار التاريخ المخصص تظهر عند اختيار "فترة مخصصة" */}
            {timePeriod === 'custom' && (
              <div className="flex items-center gap-2 bg-[#FDFBF9] px-3 py-1 rounded-xl border border-[#B9895B] text-xs">
                <span className="text-[#8C6D53] font-bold">من:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent text-[#4A2F18] font-bold focus:outline-hidden cursor-pointer"
                />
                <span className="text-[#8C6D53] font-bold">إلى:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent text-[#4A2F18] font-bold focus:outline-hidden cursor-pointer"
                />
              </div>
            )}
          </div>

        </div>

        {/* Row 2: View Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DCCF] pt-3 text-xs">
          <div className="text-[11px] text-[#8C6D53]">
            الفترة المختارة: <strong className="text-[#4A2F18]">{dynamicLabels[timePeriod]}</strong> • 
            النطاق: <strong className="text-[#4A2F18]">{selectedBranchId === 'all' ? 'جميع الفروع' : activeBranchObj?.name}</strong>
          </div>

          <div className="flex items-center gap-1 bg-[#F6EEE4] p-1 rounded-xl font-bold">
            <button
              onClick={() => setViewMode('analytics')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'analytics' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>الرسوم البيانية التفاعلية</span>
            </button>

            <button
              onClick={() => setViewMode('kpis')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'kpis' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>البطاقات الرقمية</span>
            </button>

            <button
              onClick={() => setViewMode('comparison')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'comparison' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>مقارنة الفروع المعيارية</span>
            </button>
          </div>
        </div>

      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        {/* Active & Dropped Students */}
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8C6D53]">الطلاب المنتظمون حالياً</span>
            <div className="w-8 h-8 rounded-lg bg-[#F6EEE4] flex items-center justify-center text-[#4A2F18]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-[#4A2F18] tabular-nums">{activeStudents.length.toLocaleString()}</span>
            <span className="text-[11px] font-bold text-emerald-700">طالباً منتظماً</span>
          </div>
          <div className="mt-1 text-[11px] text-[#8C6D53] flex flex-wrap items-center gap-1">
            <span className="text-amber-700 font-bold">{droppedStudents.length.toLocaleString()} منقطع</span>
            <span>•</span>
            <span>إجمالي المقيدين: <strong className="text-[#4A2F18] tabular-nums">{branchStudents.length.toLocaleString()}</strong></span>
          </div>
        </div>

        {/* Attendance Rate */}
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8C6D53]">نسبة حضور الحلقات</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700 tabular-nums">{presentRate}%</span>
            <span className="text-[11px] text-[#8C6D53]">({totalAttRecords} سجل)</span>
          </div>
          <div className="mt-1 text-[11px] text-[#8C6D53] flex items-center gap-1">
            <span className="text-amber-700 font-semibold">{excusedRate}% بعذر</span>
            <span>•</span>
            <span className="text-red-600 font-semibold">{absentRate}% غياب</span>
          </div>
        </div>

        {/* Financial Collection */}
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8C6D53]">المحصل المالي للفترة</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-700">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-900 tabular-nums">{totalCollected.toLocaleString()}</span>
            <span className="text-[11px] text-[#8C6D53]">ج.م ({collectionPercentage}%)</span>
          </div>
          <div className="mt-1 text-[11px] text-[#8C6D53]">
            المتأخرات: <strong className="text-red-600 tabular-nums">{totalArrears.toLocaleString()} ج</strong>
          </div>
        </div>

        {/* Banned / Attention */}
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-red-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-700">ممنوعون من الدخول اليوم</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-600">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-red-600 tabular-nums">{bannedStudents.length}</span>
            <span className="text-[11px] text-red-700">طالباً للبوابة</span>
          </div>
          <div className="mt-1 text-[11px] text-[#8C6D53]">
            {branchTeachers.length} معلماً • {branchGroups.length} حلقة قرآنية
          </div>
        </div>

      </div>

      {/* MODE 1: INTERACTIVE CHARTS & VISUAL ANALYTICS */}
      {viewMode === 'analytics' && (
        <div className="space-y-6">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Chart 1: Attendance Breakdown */}
            <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-700" />
                      <span>تحليل نسب الحضور والغياب</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">معدل الالتزام وتوزيع الأيام بحسب السجلات المسجلة في الفترة</p>
                  </div>
                  <span className="text-xs font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    {presentRate}% حضور كلي
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden flex shadow-inner">
                    <div style={{ width: `${presentRate}%` }} className="bg-emerald-600 h-full transition-all duration-700" title={`حاضر: ${presentRate}%`} />
                    <div style={{ width: `${excusedRate}%` }} className="bg-amber-500 h-full transition-all duration-700" title={`معذور: ${excusedRate}%`} />
                    <div style={{ width: `${absentRate}%` }} className="bg-red-500 h-full transition-all duration-700" title={`غائب: ${absentRate}%`} />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#8C6D53]">
                    <span className="flex items-center gap-1.5 font-bold text-emerald-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                      حاضر ({presentRate}%)
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-amber-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      عذر مقبول ({excusedRate}%)
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-red-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      غائب بدون عذر ({absentRate}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Days of Week Vertical Bar Chart */}
              <div className="pt-4 border-t border-[#E8DCCF]">
                <span className="text-[11px] font-bold text-[#4A2F18] block mb-2">معدل الحضور حسب أيام الأسبوع:</span>
                <div className="h-44 flex items-end gap-2.5 px-2 pb-2 pt-6 bg-[#FDFBF9] rounded-xl border border-[#F6EEE4]">
                  {weeklyTrendData.map((item, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                      <span className="text-[10px] font-bold text-[#4A2F18] opacity-0 group-hover:opacity-100 transition tabular-nums bg-white px-1 rounded shadow-xs border border-gray-200">
                        {item.rate}%
                      </span>
                      <div className="w-full bg-[#E8DCCF]/40 rounded-t-lg h-full flex items-end overflow-hidden">
                        <div 
                          style={{ height: `${item.rate}%` }} 
                          className={`w-full rounded-t-lg transition-all duration-500 ${
                            item.rate >= 90 ? 'bg-emerald-700 group-hover:bg-emerald-600' : 'bg-[#B9895B] group-hover:bg-[#A37549]'
                          }`}
                        />
                      </div>
                      <div className="text-center">
                        <span className="text-[10px] font-bold text-[#4A2F18] block">{item.day}</span>
                        <span className="text-[9px] text-[#8C6D53] block">{item.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Chart 2: Financial Collection */}
            <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-blue-700" />
                      <span>معدلات التحصيل المالي والإيرادات</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">توزيع الإيراد الفعلي بين الاشتراكات، مبيعات الكتب، والمتأخرات</p>
                  </div>
                  <span className="text-xs font-black text-blue-900 bg-blue-50 px-2.5 py-1 rounded-lg tabular-nums">
                    {collectionPercentage}% كفاءة التحصيل
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-[#4A2F18]">الاشتراكات الشهرية المحصلة</span>
                      <span className="text-emerald-800 tabular-nums">{totalCollected.toLocaleString()} ج / {totalDue.toLocaleString()} ج</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${collectionPercentage}%` }} 
                        className="bg-emerald-600 h-full rounded-full transition-all duration-700" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-[#4A2F18]">المتأخرات المعلقة بالذمة</span>
                      <span className="text-red-700 tabular-nums">{totalArrears.toLocaleString()} ج</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.min(100, Math.round((totalArrears / (totalDue || 1)) * 100))}%` }} 
                        className="bg-red-500 h-full rounded-full transition-all duration-700" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-[#4A2F18]">إيراد مبيعات متجر الكتب والمصاحف</span>
                      <span className="text-[#B9895B] tabular-nums">{totalSalesRevenue.toLocaleString()} ج.م</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${salesSharePercentage}%` }} 
                        className="bg-[#B9895B] h-full rounded-full transition-all duration-700" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8DCCF] grid grid-cols-2 gap-3 text-center">
                <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl">
                  <span className="text-[11px] text-emerald-900 block font-bold">إجمالي التدفق النقدي للفترة</span>
                  <span className="text-base font-black text-emerald-950 tabular-nums mt-0.5 block">
                    {totalCashFlow.toLocaleString()} ج.م
                  </span>
                  <span className="text-[10px] text-emerald-700/90 block mt-0.5 font-medium">
                    (الاشتراكات المحصلة + مبيعات الكتب)
                  </span>
                </div>

                <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl">
                  <span className="text-[11px] text-amber-900 block font-bold">إعفاءات الأيتام وغير القادرين وخصم الإخوة</span>
                  <span className="text-base font-black text-amber-950 tabular-nums mt-0.5 block">
                    {totalDiscountsGiven.toLocaleString()} ج.م
                  </span>
                  <span className="text-[10px] text-amber-700/90 block mt-0.5 font-medium">
                    (إجمالي الدعم المالي والخصومات)
                  </span>
                </div>
              </div>

            </div>

          </div>

          {/* Bottom Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Chart 3: Branch Active Student Distribution */}
            <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#8C6D53]" />
                    <span>توزيع الطلاب المنتظمين ونسب إشغال السعة عبر الفروع</span>
                  </h3>
                  <p className="text-[11px] text-[#8C6D53]">مقارنة عدد المنتظمين حالياً مقابل الطاقة الاستيعابية لكل فرع</p>
                </div>
                <span className="text-xs font-bold text-[#8C6D53]">
                  {branches.length} فروع مفعلة
                </span>
              </div>

              <div className="h-52 w-full flex items-end gap-3 pt-6 pb-2 px-3 border border-[#F6EEE4] rounded-xl bg-[#FDFBF9]">
                {branchesStats.map(stat => {
                  const maxRef = Math.max(...branchesStats.map(s => s.activeStudentsCount), 100);
                  const heightPct = Math.min(100, Math.max(15, Math.round((stat.activeStudentsCount / maxRef) * 100)));
                  const isSelected = selectedBranchId === stat.branch.id;

                  return (
                    <div 
                      key={stat.branch.id} 
                      onClick={() => setSelectedBranchId(stat.branch.id)}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                    >
                      <span className="text-[10px] font-bold text-[#4A2F18] opacity-0 group-hover:opacity-100 transition tabular-nums bg-white px-1.5 py-0.5 rounded shadow-xs border border-gray-200 whitespace-nowrap">
                        {stat.activeStudentsCount} منتظم ({stat.occupancy}% إشغال)
                      </span>
                      <div className="w-full bg-[#E8DCCF]/50 rounded-t-lg h-full flex items-end overflow-hidden">
                        <div 
                          style={{ height: `${heightPct}%` }} 
                          className={`w-full rounded-t-lg transition-all duration-500 ${
                            isSelected 
                              ? 'bg-[#B9895B]' 
                              : stat.occupancy >= 80 
                                ? 'bg-amber-700 group-hover:bg-amber-600' 
                                : 'bg-[#4A2F18] group-hover:bg-[#6D4C3D]'
                          }`}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-[#4A2F18] truncate w-full text-center" title={stat.branch.name}>
                        {stat.branch.name.replace('الفرع الرئيسي — ', '').replace('فرع ', '')}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#8C6D53] pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4A2F18]" />
                  <span>انقر على أي عمود للفلترة الفورية لبيانات ذلك الفرع</span>
                </span>
                <span className="font-bold text-[#4A2F18]">
                  إجمالي سعة الفروع: {branches.reduce((acc, b) => acc + (b.capacity || 100), 0)} مقعد
                </span>
              </div>
            </div>

            {/* Chart 4: Educational Stage & Quranic Department Breakdown (Active Students) */}
            <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#B9895B]" />
                      <span>التوزيع القرآني والمراحل التعليمية</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">توزيع الطلاب المنتظمين على الأقسام والمراحل الدراسية</p>
                  </div>
                  <span className="text-xs font-bold text-[#8C6D53] tabular-nums">
                    {activeStudents.length} طالب منتظم
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                    <span className="text-xs font-bold text-[#4A2F18] block">قسم التحفيظ القرآني</span>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-[#4A2F18] tabular-nums">{tahfeezCount}</span>
                      <span className="text-[10px] text-[#8C6D53]">طالب منتظم</span>
                    </div>
                    <div className="w-full bg-white h-1.5 rounded-full mt-2 overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((tahfeezCount / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-[#4A2F18] h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                    <span className="text-xs font-bold text-[#4A2F18] block">لقاء الجمعة التربوي</span>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-[#4A2F18] tabular-nums">{tarbawiCount}</span>
                      <span className="text-[10px] text-[#8C6D53]">طالب منتظم</span>
                    </div>
                    <div className="w-full bg-white h-1.5 rounded-full mt-2 overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((tarbawiCount / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-[#B9895B] h-full rounded-full" 
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 pt-3 border-t border-[#E8DCCF]">
                  <span className="text-[11px] font-bold text-[#4A2F18] block">التوزيع بحسب المرحلة الدراسية:</span>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5">
                      <span>الحضانة والمرحلة الابتدائية</span>
                      <span className="tabular-nums">{primaryStudents} طالب ({Math.round((primaryStudents / (activeStudents.length || 1)) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((primaryStudents / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-emerald-600 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5">
                      <span>المرحلة الإعدادية</span>
                      <span className="tabular-nums">{prepStudents} طالب ({Math.round((prepStudents / (activeStudents.length || 1)) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((prepStudents / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-blue-600 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5">
                      <span>المرحلة الثانوية فما فوق</span>
                      <span className="tabular-nums">{secondaryStudents} طالب ({Math.round((secondaryStudents / (activeStudents.length || 1)) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((secondaryStudents / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-purple-600 h-full rounded-full" 
                      />
                    </div>
                  </div>
                </div>

              </div>

              <div className="pt-3 border-t border-[#E8DCCF] flex items-center justify-between text-[11px] text-[#8C6D53]">
                <span>رسوم المراحل معتمدة وفق لائحة المدرسة</span>
                <button
                  onClick={() => onNavigate('students')}
                  className="font-bold text-[#B9895B] hover:underline cursor-pointer"
                >
                  عرض سجل الطلاب
                </button>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* MODE 2: DETAILED KPIS & METRIC CARDS */}
      {viewMode === 'kpis' && (
        <div className="space-y-6">
          <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-6">
            <h3 className="text-sm font-bold text-[#4A2F18] border-b border-[#E8DCCF] pb-3">
              المؤشرات التشغيلية والتربوية المفصلة — {selectedBranchId === 'all' ? 'كافة الفروع' : activeBranchObj?.name}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              
              <div className="p-4 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] space-y-2">
                <span className="font-bold text-xs text-[#4A2F18] block">المؤشر الأكاديمي والقرآني:</span>
                <div className="space-y-1.5 text-[#8C6D53]">
                  <div className="flex justify-between">
                    <span>عدد الحلقات المفعلة:</span>
                    <strong className="text-[#4A2F18] tabular-nums">{branchGroups.length} حلقة</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>المعلمون والمحفظون:</span>
                    <strong className="text-[#4A2F18] tabular-nums">{branchTeachers.length} معلماً</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>متوسط المنتظمين بالحلقة:</span>
                    <strong className="text-[#4A2F18] tabular-nums">{Math.round(activeStudents.length / (branchGroups.length || 1))} طلاب</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <span className="font-bold text-xs text-emerald-950 block">مؤشر الانضباط والحضور:</span>
                <div className="space-y-1.5 text-emerald-900">
                  <div className="flex justify-between">
                    <span>نسبة الحضور الملتزم:</span>
                    <strong className="tabular-nums">{presentRate}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>نسبة الأعذار المقبولة:</span>
                    <strong className="tabular-nums">{excusedRate}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>الطلاب الممنوعون اليوم:</span>
                    <strong className="text-red-700 tabular-nums">{bannedStudents.length} طالباً</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                <span className="font-bold text-xs text-blue-950 block">مؤشر الكفاءة المالية:</span>
                <div className="space-y-1.5 text-blue-900">
                  <div className="flex justify-between">
                    <span>المحصل الفعلي للفترة:</span>
                    <strong className="tabular-nums">{totalCollected.toLocaleString()} ج.م</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>المتأخرات غير المسددة:</span>
                    <strong className="text-red-600 tabular-nums">{totalArrears.toLocaleString()} ج.م</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>مبيعات كتب ومستلزمات:</span>
                    <strong className="tabular-nums">{totalSalesRevenue.toLocaleString()} ج.م</strong>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODE 3: CROSS-BRANCH BENCHMARK COMPARISON TABLE */}
      {viewMode === 'comparison' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs space-y-3 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#4A2F18]">جدول المقارنة المعيارية الشاملة بين فروع المدرسة القرآنية</h3>
              <p className="text-[11px] text-[#8C6D53]">مؤشرات الأداء الأكاديمي، الحضور، الإيرادات، المتأخرات، ونسب إشغال السعة</p>
            </div>
            <button
              onClick={() => onNavigate('branches')}
              className="text-xs font-bold text-[#B9895B] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>فتح إدارة الفروع والمقارنة</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6EEE4] text-[#4A2F18] font-bold border-b border-[#E8DCCF]">
                  <th className="py-2.5 px-3">الفرع</th>
                  <th className="py-2.5 px-3">المدينة والمسؤول</th>
                  <th className="py-2.5 px-3 text-center">المنتظمون</th>
                  <th className="py-2.5 px-3 text-center">المعلمون</th>
                  <th className="py-2.5 px-3 text-center">الحلقات</th>
                  <th className="py-2.5 px-3">نسبة الحضور</th>
                  <th className="py-2.5 px-3">المحصل المالي</th>
                  <th className="py-2.5 px-3">المتأخرات</th>
                  <th className="py-2.5 px-3">الممنوعون</th>
                  <th className="py-2.5 px-3 text-center">إشغال السعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCCF]">
                {branchesStats.map(stat => (
                  <tr 
                    key={stat.branch.id} 
                    className={`hover:bg-[#FDFBF9] transition cursor-pointer ${
                      selectedBranchId === stat.branch.id ? 'bg-[#F6EEE4]/40 font-semibold' : ''
                    }`}
                    onClick={() => setSelectedBranchId(stat.branch.id)}
                  >
                    <td className="py-3 px-3 font-bold text-[#4A2F18]">
                      {stat.branch.name}
                    </td>
                    <td className="py-3 px-3 text-[#8C6D53]">
                      <span>{stat.branch.city || 'المنيا'}</span>
                      <span className="block text-[10px]">({stat.branch.managerName || '—'})</span>
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <span className="font-bold text-[#4A2F18]">{stat.activeStudentsCount}</span>
                      {stat.droppedStudentsCount > 0 && (
                        <span className="block text-[10px] text-amber-700 font-normal">
                          +{stat.droppedStudentsCount} منقطع
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums text-[#8C6D53]">
                      {stat.teachersCount}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums text-[#8C6D53]">
                      {stat.groupsCount}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-emerald-800">
                      {stat.attendanceRate}%
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-blue-800">
                      <span>{stat.totalCash.toLocaleString()} ج ({stat.collectionRate}%)</span>
                      {stat.salesRevenue > 0 && (
                        <span className="block text-[10px] text-[#8C6D53] font-normal">
                          اشتراكات: {stat.collected.toLocaleString()} • متجر: {stat.salesRevenue.toLocaleString()}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-black text-red-600">
                      {stat.arrears > 0 ? `${stat.arrears.toLocaleString()} ج` : '0 ج'}
                    </td>
                    <td className="py-3 px-3">
                      {stat.bannedCount > 0 ? (
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[10px]">
                          {stat.bannedCount} طالب
                        </span>
                      ) : (
                        <span className="text-emerald-700 text-[10px]">لا يوجد</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        <span className="tabular-nums font-bold">{stat.occupancy}%</span>
                        <div className="w-12 bg-[#F6EEE4] h-1.5 rounded-full overflow-hidden">
                          <div 
                            style={{ width: `${stat.occupancy}%` }} 
                            className="bg-[#4A2F18] h-full rounded-full" 
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
