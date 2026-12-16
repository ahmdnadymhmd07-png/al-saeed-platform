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

const toLocalDateStr = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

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
    students = [], 
    teachers = [], 
    groups = [], 
    studentAttendance = [], 
    dues = [], 
    sales = [], 
    branches = [],
    selectedBranchId, 
    setSelectedBranchId,
    checkStudentBan,
    settings 
  } = useApp();

  const [viewMode, setViewMode] = useState<'analytics' | 'comparison' | 'kpis'>('analytics');
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('this_month');

  const today = useMemo(() => new Date(), []);
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return toLocalDateStr(firstDay);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => toLocalDateStr(today));

  const dynamicLabels = useMemo(() => {
    const currentMonthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(today);
    const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const prevMonthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(prevMonthDate);
    const currentYear = today.getFullYear();

    const [safeStart, safeEnd] =
      customStartDate && customEndDate && customStartDate > customEndDate
        ? [customEndDate, customStartDate]
        : [customStartDate, customEndDate];

    return {
      this_week: 'هذا الأسبوع الحالي',
      this_month: `هذا الشهر (${currentMonthName})`,
      last_month: `الشهر السابق (${prevMonthName})`,
      last_3_months: 'آخر 3 شهور',
      this_year: `العام الحالي (${currentYear})`,
      custom: `فترة مخصصة (${safeStart} إلى ${safeEnd})`
    } as Record<TimePeriod, string>;
  }, [today, customStartDate, customEndDate]);

  const dateRange = useMemo(() => {
    const now = new Date();
    let start = new Date(now);
    let end = new Date(now);

    switch (timePeriod) {
      case 'this_week': {
        const dayOfWeek = now.getDay();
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
        const rawStart = customStartDate || '2000-01-01';
        const rawEnd = customEndDate || '2099-12-31';
        const [startStr, endStr] = rawStart > rawEnd ? [rawEnd, rawStart] : [rawStart, rawEnd];
        return {
          startStr,
          endStr,
          startMonth: startStr.slice(0, 7),
          endMonth: endStr.slice(0, 7)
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

  const isDateInRange = (dateStr?: string) => {
    if (!dateStr) return false;
    const cleanDate = dateStr.slice(0, 10);
    return cleanDate >= dateRange.startStr && cleanDate <= dateRange.endStr;
  };

  const isMonthInRange = (monthStr?: string) => {
    if (!monthStr) return false;
    const cleanMonth = monthStr.slice(0, 7);
    return cleanMonth >= dateRange.startMonth && cleanMonth <= dateRange.endMonth;
  };

  // حساب قائمة الممنوعين مرة واحدة لتسريع الأداء على الموبايل
  const bannedStudentIdsSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (s.status === 'active' && checkStudentBan(s.id).isBanned) {
        set.add(s.id);
      }
    }
    return set;
  }, [students, checkStudentBan]);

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

  const activeBranchObj = useMemo(
    () => branches.find(b => b.id === selectedBranchId),
    [branches, selectedBranchId]
  );

  const { presentRate, excusedRate, absentRate, totalAttRecords } = useMemo(() => {
    const total = filteredAttendance.length;
    if (total === 0) return { presentRate: 0, excusedRate: 0, absentRate: 0, totalAttRecords: 0 };
    let present = 0;
    let excused = 0;
    for (let i = 0; i < total; i++) {
      const st = filteredAttendance[i].status;
      if (st === 'present') present++;
      else if (st === 'excused') excused++;
    }
    const pRate = Math.round((present / total) * 100);
    const eRate = Math.round((excused / total) * 100);
    const aRate = Math.max(0, 100 - pRate - eRate);
    return { presentRate: pRate, excusedRate: eRate, absentRate: aRate, totalAttRecords: total };
  }, [filteredAttendance]);

  const {
    totalCollected,
    totalDue,
    totalArrears,
    totalSalesRevenue,
    totalCashFlow,
    salesSharePercentage,
    totalDiscountsGiven,
    collectionPercentage
  } = useMemo(() => {
    let collected = 0;
    let due = 0;
    let discounts = 0;
    for (let i = 0; i < filteredDues.length; i++) {
      const d = filteredDues[i];
      collected += d.paidAmount;
      due += d.amount;
      discounts += (d.orphanDiscount + d.siblingDiscount);
    }
    let salesRev = 0;
    for (let i = 0; i < filteredSales.length; i++) {
      salesRev += filteredSales[i].total;
    }
    const arrears = Math.max(0, due - collected);
    const cashFlow = collected + salesRev;
    const salesShare = cashFlow > 0 ? Math.min(100, Math.round((salesRev / cashFlow) * 100)) : 0;
    const collPct = due > 0 ? Math.round((collected / due) * 100) : 100;

    return {
      totalCollected: collected,
      totalDue: due,
      totalArrears: arrears,
      totalSalesRevenue: salesRev,
      totalCashFlow: cashFlow,
      salesSharePercentage: salesShare,
      totalDiscountsGiven: discounts,
      collectionPercentage: collPct
    };
  }, [filteredDues, filteredSales]);

  const bannedStudents = useMemo(() => {
    return activeStudents.filter(s => bannedStudentIdsSet.has(s.id));
  }, [activeStudents, bannedStudentIdsSet]);

  const { primaryStudents, prepStudents, secondaryStudents, tahfeezCount, tarbawiCount } = useMemo(() => {
    let primary = 0;
    let prep = 0;
    let secondary = 0;
    let tahfeez = 0;
    let tarbawi = 0;

    for (let i = 0; i < activeStudents.length; i++) {
      const s = activeStudents[i];
      if (s.stage === 'primary' || s.stage === 'kg') primary++;
      else if (s.stage === 'prep') prep++;
      else if (s.stage === 'secondary' || s.stage === 'secondary_up' || s.stage === 'university') secondary++;

      if (s.tahfeezGroupId) tahfeez++;
      if (s.tarbawiGroupId) tarbawi++;
    }

    return {
      primaryStudents: primary,
      prepStudents: prep,
      secondaryStudents: secondary,
      tahfeezCount: tahfeez,
      tarbawiCount: tarbawi
    };
  }, [activeStudents]);

  // تجميع إحصائيات كافة الفروع في دورة واحدة O(N) بدلاً من O(B * N)
  const { branchesStats, maxBranchActive, totalBranchesCapacity } = useMemo(() => {
    const accMap = new Map<string, {
      studentsCount: number;
      activeStudentsCount: number;
      droppedStudentsCount: number;
      bannedCount: number;
      teachersCount: number;
      groupsCount: number;
      collected: number;
      totalDue: number;
      salesRevenue: number;
      attTotal: number;
      attPresent: number;
    }>();

    const ensure = (branchId?: string) => {
      const key = branchId || '__default__';
      let item = accMap.get(key);
      if (!item) {
        item = {
          studentsCount: 0,
          activeStudentsCount: 0,
          droppedStudentsCount: 0,
          bannedCount: 0,
          teachersCount: 0,
          groupsCount: 0,
          collected: 0,
          totalDue: 0,
          salesRevenue: 0,
          attTotal: 0,
          attPresent: 0
        };
        accMap.set(key, item);
      }
      return item;
    };

    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      const item = ensure(s.branchId);
      item.studentsCount++;
      if (s.status === 'active') {
        item.activeStudentsCount++;
        if (bannedStudentIdsSet.has(s.id)) item.bannedCount++;
      } else if (s.status === 'dropped') {
        item.droppedStudentsCount++;
      }
    }

    for (let i = 0; i < teachers.length; i++) {
      const t = teachers[i];
      if (t.active !== false) ensure(t.branchId).teachersCount++;
    }

    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g.active !== false) ensure(g.branchId).groupsCount++;
    }

    for (let i = 0; i < dues.length; i++) {
      const d = dues[i];
      if (isMonthInRange(d.month)) {
        const item = ensure(d.branchId);
        item.collected += d.paidAmount;
        item.totalDue += d.amount;
      }
    }

    for (let i = 0; i < sales.length; i++) {
      const s = sales[i];
      if (isDateInRange(s.date)) {
        ensure(s.branchId).salesRevenue += s.total;
      }
    }

    for (let i = 0; i < studentAttendance.length; i++) {
      const a = studentAttendance[i];
      if (isDateInRange(a.date)) {
        const item = ensure(a.branchId);
        item.attTotal++;
        if (a.status === 'present') item.attPresent++;
      }
    }

    let maxActive = 100;
    let totalCap = 0;

    const stats = branches.map(b => {
      const item = ensure(b.id);
      const bTotalCash = item.collected + item.salesRevenue;
      const bArrears = Math.max(0, item.totalDue - item.collected);
      const bCollectionRate = item.totalDue > 0 ? Math.round((item.collected / item.totalDue) * 100) : 100;
      const bCapacity = b.capacity || 100;
      const bOccupancy = Math.min(100, Math.round((item.activeStudentsCount / bCapacity) * 100));
      const bAttRate = item.attTotal > 0 ? Math.round((item.attPresent / item.attTotal) * 100) : 0;

      if (item.activeStudentsCount > maxActive) maxActive = item.activeStudentsCount;
      totalCap += bCapacity;

      return {
        branch: b,
        studentsCount: item.studentsCount,
        activeStudentsCount: item.activeStudentsCount,
        droppedStudentsCount: item.droppedStudentsCount,
        teachersCount: item.teachersCount,
        groupsCount: item.groupsCount,
        collected: item.collected,
        salesRevenue: item.salesRevenue,
        totalCash: bTotalCash,
        totalDue: item.totalDue,
        arrears: bArrears,
        collectionRate: bCollectionRate,
        capacity: bCapacity,
        occupancy: bOccupancy,
        bannedCount: item.bannedCount,
        attendanceRate: bAttRate
      };
    });

    return {
      branchesStats: stats,
      maxBranchActive: maxActive,
      totalBranchesCapacity: totalCap
    };
  }, [branches, students, teachers, groups, dues, sales, studentAttendance, bannedStudentIdsSet, dateRange]);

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

    const totals = new Array(7).fill(0);
    const presents = new Array(7).fill(0);

    for (let i = 0; i < filteredAttendance.length; i++) {
      const a = filteredAttendance[i];
      if (!a.date) continue;
      const parsed = parseLocalDate(a.date);
      if (!parsed) continue;
      const dow = parsed.getDay();
      const idx = dow === 6 ? 0 : dow + 1;
      totals[idx]++;
      if (a.status === 'present') presents[idx]++;
    }

    return daysConfig.map((d, idx) => ({
      day: d.day,
      label: d.label,
      rate: totals[idx] > 0 ? Math.round((presents[idx] / totals[idx]) * 100) : 0,
      total: totals[idx],
      present: presents[idx]
    }));
  }, [filteredAttendance]);

  return (
    <div className="space-y-4 sm:space-y-6 w-full max-w-full overflow-x-clip">
      
      {/* Top Banner Header */}
      <div className="bg-gradient-to-l from-[#4A2F18] via-[#5C3B1E] to-[#754C28] rounded-2xl p-4 sm:p-6 text-white shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#D8C3AE] font-semibold">
            <Sparkles className="w-4 h-4 text-[#E6C9A8] shrink-0" />
            <span>لوحة المؤشرات والتحليلات البيانية الذكية</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-black mt-1 leading-snug">
            نظام إدارة المدرسة القرآنية — {settings.schoolName}
          </h1>
          <p className="text-[11px] sm:text-xs text-[#E8DCCF]/90 mt-1">
            {selectedBranchId === 'all' 
              ? 'إحصائيات مجمعة وشاملة لكافة فروع المدرسة' 
              : `تحليلات تفصيلية للفرع المختار: ${activeBranchObj?.name} — ${activeBranchObj?.city || 'المنيا'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={onOpenGateReport}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>كشف بوابة اليوم ({bannedStudents.length})</span>
          </button>
          <button
            onClick={() => onNavigate('student_attendance')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 bg-[#B9895B] hover:bg-[#A37549] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>تحضير الحلقات</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="bg-[#FFFFFF] p-3 sm:p-4 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-3">
        
        {/* Row 1: Branch and Period Controls */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Branch Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#4A2F18] flex items-center gap-1 ml-1">
              <Building2 className="w-4 h-4 text-[#8C6D53]" />
              <span>الفرع:</span>
            </span>

            <button
              onClick={() => setSelectedBranchId('all')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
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
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-bold cursor-pointer flex items-center gap-1.5 ${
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
            <div className="flex items-center gap-2 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF] text-xs w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-[#8C6D53] shrink-0" />
              <span className="font-bold text-[#4A2F18] whitespace-nowrap">الفترة:</span>
              <select
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value as TimePeriod)}
                className="bg-transparent text-[#4A2F18] font-bold focus:outline-hidden cursor-pointer flex-1 min-w-0"
              >
                <option value="this_week">{dynamicLabels.this_week}</option>
                <option value="this_month">{dynamicLabels.this_month}</option>
                <option value="last_month">{dynamicLabels.last_month}</option>
                <option value="last_3_months">{dynamicLabels.last_3_months}</option>
                <option value="this_year">{dynamicLabels.this_year}</option>
                <option value="custom">فترة مخصصة (من - إلى)</option>
              </select>
            </div>

            {timePeriod === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 bg-[#FDFBF9] px-3 py-1.5 rounded-xl border border-[#B9895B] text-xs w-full sm:w-auto">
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
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-t border-[#E8DCCF] pt-3 text-xs">
          <div className="text-[11px] text-[#8C6D53]">
            الفترة المختارة: <strong className="text-[#4A2F18]">{dynamicLabels[timePeriod]}</strong> • 
            النطاق: <strong className="text-[#4A2F18]">{selectedBranchId === 'all' ? 'جميع الفروع' : activeBranchObj?.name}</strong>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F6EEE4] p-1 rounded-xl font-bold w-full sm:w-auto">
            <button
              onClick={() => setViewMode('analytics')}
              className={`px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg cursor-pointer flex items-center justify-center gap-1 text-[11px] sm:text-xs ${
                viewMode === 'analytics' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">الرسوم البيانية</span>
            </button>

            <button
              onClick={() => setViewMode('kpis')}
              className={`px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg cursor-pointer flex items-center justify-center gap-1 text-[11px] sm:text-xs ${
                viewMode === 'kpis' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">البطاقات الرقمية</span>
            </button>

            <button
              onClick={() => setViewMode('comparison')}
              className={`px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg cursor-pointer flex items-center justify-center gap-1 text-[11px] sm:text-xs ${
                viewMode === 'comparison' ? 'bg-[#4A2F18] text-white shadow-2xs' : 'text-[#6D4C3D] hover:text-[#4A2F18]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">مقارنة الفروع</span>
            </button>
          </div>
        </div>

      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Active & Dropped Students */}
        <div className="bg-[#FFFFFF] p-3.5 sm:p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#8C6D53]">الطلاب المنتظمون حالياً</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#F6EEE4] flex items-center justify-center text-[#4A2F18] shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-black text-[#4A2F18] tabular-nums">{activeStudents.length.toLocaleString()}</span>
            <span className="text-[10px] sm:text-[11px] font-bold text-emerald-700">طالباً منتظماً</span>
          </div>
          <div className="mt-1 text-[10px] sm:text-[11px] text-[#8C6D53] flex flex-wrap items-center gap-1">
            <span className="text-amber-700 font-bold">{droppedStudents.length.toLocaleString()} منقطع</span>
            <span>•</span>
            <span>المقيدون: <strong className="text-[#4A2F18] tabular-nums">{branchStudents.length.toLocaleString()}</strong></span>
          </div>
        </div>

        {/* Attendance Rate */}
        <div className="bg-[#FFFFFF] p-3.5 sm:p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#8C6D53]">نسبة حضور الحلقات</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-black text-emerald-700 tabular-nums">{presentRate}%</span>
            <span className="text-[10px] sm:text-[11px] text-[#8C6D53]">({totalAttRecords} سجل)</span>
          </div>
          <div className="mt-1 text-[10px] sm:text-[11px] text-[#8C6D53] flex flex-wrap items-center gap-1">
            <span className="text-amber-700 font-semibold">{excusedRate}% بعذر</span>
            <span>•</span>
            <span className="text-red-600 font-semibold">{absentRate}% غياب</span>
          </div>
        </div>

        {/* Financial Collection */}
        <div className="bg-[#FFFFFF] p-3.5 sm:p-4 rounded-xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#8C6D53]">المحصل المالي للفترة</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-700 shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-black text-blue-900 tabular-nums">{totalCollected.toLocaleString()}</span>
            <span className="text-[10px] sm:text-[11px] text-[#8C6D53]">ج.م ({collectionPercentage}%)</span>
          </div>
          <div className="mt-1 text-[10px] sm:text-[11px] text-[#8C6D53]">
            المتأخرات: <strong className="text-red-600 tabular-nums">{totalArrears.toLocaleString()} ج</strong>
          </div>
        </div>

        {/* Banned / Attention */}
        <div className="bg-[#FFFFFF] p-3.5 sm:p-4 rounded-xl border border-red-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-red-700">ممنوعون من الدخول</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-600 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-black text-red-600 tabular-nums">{bannedStudents.length}</span>
            <span className="text-[10px] sm:text-[11px] text-red-700">طالباً للبوابة</span>
          </div>
          <div className="mt-1 text-[10px] sm:text-[11px] text-[#8C6D53]">
            {branchTeachers.length} معلماً • {branchGroups.length} حلقة
          </div>
        </div>

      </div>

      {/* MODE 1: INTERACTIVE CHARTS & VISUAL ANALYTICS */}
      {viewMode === 'analytics' && (
        <div className="space-y-4 sm:space-y-6">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            
            {/* Chart 1: Attendance Breakdown */}
            <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>تحليل نسب الحضور والغياب</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">معدل الالتزام وتوزيع الأيام بحسب السجلات المسجلة في الفترة</p>
                  </div>
                  <span className="text-[11px] sm:text-xs font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                    {presentRate}% حضور
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden flex shadow-inner">
                    <div style={{ width: `${presentRate}%` }} className="bg-emerald-600 h-full" title={`حاضر: ${presentRate}%`} />
                    <div style={{ width: `${excusedRate}%` }} className="bg-amber-500 h-full" title={`معذور: ${excusedRate}%`} />
                    <div style={{ width: `${absentRate}%` }} className="bg-red-500 h-full" title={`غائب: ${absentRate}%`} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C6D53]">
                    <span className="flex items-center gap-1.5 font-bold text-emerald-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                      حاضر ({presentRate}%)
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-amber-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      عذر ({excusedRate}%)
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-red-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      غياب ({absentRate}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Days of Week Vertical Bar Chart */}
              <div className="pt-4 border-t border-[#E8DCCF]">
                <span className="text-[11px] font-bold text-[#4A2F18] block mb-2">معدل الحضور حسب أيام الأسبوع:</span>
                <div className="h-44 flex items-end gap-1.5 sm:gap-2.5 px-2 pb-2 pt-6 bg-[#FDFBF9] rounded-xl border border-[#F6EEE4]">
                  {weeklyTrendData.map((item, idx) => (
                    <div key={idx} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end group">
                      <span className="text-[9px] sm:text-[10px] font-bold text-[#4A2F18] tabular-nums">
                        {item.rate}%
                      </span>
                      <div className="w-full bg-[#E8DCCF]/40 rounded-t-lg h-full flex items-end overflow-hidden">
                        <div 
                          style={{ height: `${item.rate}%` }} 
                          className={`w-full rounded-t-lg ${
                            item.rate >= 90 ? 'bg-emerald-700' : 'bg-[#B9895B]'
                          }`}
                        />
                      </div>
                      <div className="text-center w-full">
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#4A2F18] block truncate">{item.day}</span>
                        <span className="text-[8px] sm:text-[9px] text-[#8C6D53] block truncate">{item.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Chart 2: Financial Collection */}
            <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>معدلات التحصيل المالي والإيرادات</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">توزيع الإيراد الفعلي بين الاشتراكات، مبيعات الكتب، والمتأخرات</p>
                  </div>
                  <span className="text-[11px] sm:text-xs font-black text-blue-900 bg-blue-50 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                    {collectionPercentage}% تحصيل
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1 gap-2">
                      <span className="text-[#4A2F18]">الاشتراكات المحصلة</span>
                      <span className="text-emerald-800 tabular-nums">{totalCollected.toLocaleString()} ج / {totalDue.toLocaleString()} ج</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${collectionPercentage}%` }} 
                        className="bg-emerald-600 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1 gap-2">
                      <span className="text-[#4A2F18]">المتأخرات المعلقة بالذمة</span>
                      <span className="text-red-700 tabular-nums">{totalArrears.toLocaleString()} ج</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.min(100, Math.round((totalArrears / (totalDue || 1)) * 100))}%` }} 
                        className="bg-red-500 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1 gap-2">
                      <span className="text-[#4A2F18]">مبيعات متجر الكتب والمصاحف</span>
                      <span className="text-[#B9895B] tabular-nums">{totalSalesRevenue.toLocaleString()} ج.م</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${salesSharePercentage}%` }} 
                        className="bg-[#B9895B] h-full rounded-full" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8DCCF] grid grid-cols-1 sm:grid-cols-2 gap-3 text-center">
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
                  <span className="text-[11px] text-amber-900 block font-bold">إعفاءات الأيتام وخصم الإخوة</span>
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            
            {/* Chart 3: Branch Active Student Distribution */}
            <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
              <div className="flex items-start sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#8C6D53] shrink-0" />
                    <span>توزيع الطلاب المنتظمين ونسب الإشغال</span>
                  </h3>
                  <p className="text-[11px] text-[#8C6D53]">مقارنة عدد المنتظمين حالياً مقابل الطاقة الاستيعابية لكل فرع</p>
                </div>
                <span className="text-xs font-bold text-[#8C6D53] shrink-0">
                  {branches.length} فروع
                </span>
              </div>

              <div className="h-52 w-full flex items-end gap-2 sm:gap-3 pt-6 pb-2 px-2 sm:px-3 border border-[#F6EEE4] rounded-xl bg-[#FDFBF9]">
                {branchesStats.map(stat => {
                  const heightPct = Math.min(100, Math.max(15, Math.round((stat.activeStudentsCount / maxBranchActive) * 100)));
                  const isSelected = selectedBranchId === stat.branch.id;

                  return (
                    <div 
                      key={stat.branch.id} 
                      onClick={() => setSelectedBranchId(stat.branch.id)}
                      className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                    >
                      <span className="text-[10px] font-bold text-[#4A2F18] tabular-nums">
                        {stat.activeStudentsCount}
                      </span>
                      <div className="w-full bg-[#E8DCCF]/50 rounded-t-lg h-full flex items-end overflow-hidden">
                        <div 
                          style={{ height: `${heightPct}%` }} 
                          className={`w-full rounded-t-lg ${
                            isSelected 
                              ? 'bg-[#B9895B]' 
                              : stat.occupancy >= 80 
                                ? 'bg-amber-700' 
                                : 'bg-[#4A2F18]'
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

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C6D53] pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4A2F18] shrink-0" />
                  <span>انقر على أي عمود للفلترة الفورية</span>
                </span>
                <span className="font-bold text-[#4A2F18]">
                  إجمالي السعة: {totalBranchesCapacity} مقعد
                </span>
              </div>
            </div>

            {/* Chart 4: Educational Stage & Quranic Department Breakdown */}
            <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-start sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#4A2F18] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#B9895B] shrink-0" />
                      <span>التوزيع القرآني والمراحل التعليمية</span>
                    </h3>
                    <p className="text-[11px] text-[#8C6D53]">توزيع الطلاب المنتظمين على الأقسام والمراحل الدراسية</p>
                  </div>
                  <span className="text-xs font-bold text-[#8C6D53] tabular-nums shrink-0">
                    {activeStudents.length} منتظم
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-4">
                  <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                    <span className="text-xs font-bold text-[#4A2F18] block">قسم التحفيظ القرآني</span>
                    <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-lg sm:text-xl font-black text-[#4A2F18] tabular-nums">{tahfeezCount}</span>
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
                    <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-lg sm:text-xl font-black text-[#4A2F18] tabular-nums">{tarbawiCount}</span>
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
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5 gap-2">
                      <span>الحضانة والابتدائية</span>
                      <span className="tabular-nums shrink-0">{primaryStudents} ({Math.round((primaryStudents / (activeStudents.length || 1)) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((primaryStudents / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-emerald-600 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5 gap-2">
                      <span>المرحلة الإعدادية</span>
                      <span className="tabular-nums shrink-0">{prepStudents} ({Math.round((prepStudents / (activeStudents.length || 1)) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${Math.round((prepStudents / (activeStudents.length || 1)) * 100)}%` }} 
                        className="bg-blue-600 h-full rounded-full" 
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#4A2F18] mb-0.5 gap-2">
                      <span>المرحلة الثانوية فما فوق</span>
                      <span className="tabular-nums shrink-0">{secondaryStudents} ({Math.round((secondaryStudents / (activeStudents.length || 1)) * 100)}%)</span>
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
                <span>رسوم المراحل معتمدة وفق اللائحة</span>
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
          <div className="bg-[#FFFFFF] p-4 sm:p-6 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-6">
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

      {/* MODE 3: CROSS-BRANCH BENCHMARK COMPARISON */}
      {viewMode === 'comparison' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs space-y-3 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#4A2F18]">جدول المقارنة المعيارية الشاملة بين الفروع</h3>
              <p className="text-[11px] text-[#8C6D53]">مؤشرات الأداء الأكاديمي، الحضور، الإيرادات، المتأخرات، ونسب الإشغال</p>
            </div>
            <button
              onClick={() => onNavigate('branches')}
              className="text-xs font-bold text-[#B9895B] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>فتح إدارة الفروع والمقارنة</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile Cards for Branch Comparison */}
          <div className="md:hidden divide-y divide-[#E8DCCF] border border-[#E8DCCF] rounded-xl overflow-hidden">
            {branchesStats.map(stat => (
              <div
                key={stat.branch.id}
                onClick={() => setSelectedBranchId(stat.branch.id)}
                className={`p-3.5 space-y-2.5 cursor-pointer ${
                  selectedBranchId === stat.branch.id ? 'bg-[#F6EEE4]/50' : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-xs text-[#4A2F18]">{stat.branch.name}</div>
                    <div className="text-[10px] text-[#8C6D53]">
                      {stat.branch.city || 'المنيا'} • المسؤول: {stat.branch.managerName || '—'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-[#F6EEE4] text-[#4A2F18] font-bold text-[10px] tabular-nums">
                    إشغال {stat.occupancy}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[#FBF8F5] p-2 rounded-lg border border-[#E8DCCF] text-center text-[11px]">
                  <div>
                    <span className="text-[10px] text-[#8C6D53] block">المنتظمون</span>
                    <strong className="text-[#4A2F18] tabular-nums">{stat.activeStudentsCount}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#8C6D53] block">الحلقات / المعلمون</span>
                    <strong className="text-[#4A2F18] tabular-nums">{stat.groupsCount} / {stat.teachersCount}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#8C6D53] block">الحضور</span>
                    <strong className="text-emerald-800 tabular-nums">{stat.attendanceRate}%</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <div>
                    <span className="text-[#8C6D53]">المحصل: </span>
                    <strong className="text-blue-800 tabular-nums">{stat.totalCash.toLocaleString()} ج ({stat.collectionRate}%)</strong>
                  </div>
                  <div>
                    <span className="text-[#8C6D53]">المتأخرات: </span>
                    <strong className="text-red-600 tabular-nums">{stat.arrears.toLocaleString()} ج</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table for Branch Comparison */}
          <div className="hidden md:block overflow-x-auto">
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
                    className={`hover:bg-[#FDFBF9] cursor-pointer ${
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
