import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { TeacherAttendanceSource, Group, TeacherAttendance } from '../types';
import { TimePicker12h, formatTime12h } from './BranchesView';
import { 
  Check, 
  Save, 
  UserCheck,
  Search,
  X,
  Clock
} from 'lucide-react';

// دالة مساعدة لتطبيع النص العربي لتسهيل البحث ومطابقة الأيام (أ/إ/آ -> ا، ى -> ي، ة -> ه)
const normalizeArabicSearch = (text: string): string => {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
};

// تحويل وقت HH:mm إلى دقائق من بداية اليوم للمقارنة الدقيقة (وليس ترتيب نصوص فقط)
const timeToMinutes = (timeStr?: string): number | null => {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

// التاريخ المحلي بصيغة YYYY-MM-DD (لتجنب فرق توقيت UTC بعد منتصف الليل)
const getLocalTodayISO = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// دالة مرنة لمطابقة يوم الحلقة مع اليوم المختار بغض النظر عن الهمزات (الإثنين / الاثنين، الأحد / الاحد)
const groupRunsOnDay = (groupDays: string[] | string | undefined, targetDayArabic: string): boolean => {
  if (!groupDays || !targetDayArabic) return false;
  const targetNorm = normalizeArabicSearch(targetDayArabic);
  const daysArr = Array.isArray(groupDays) ? groupDays : String(groupDays).split(/[،,]/);
  return daysArr.some(d => normalizeArabicSearch(d) === targetNorm);
};

interface TeacherEntryState {
  status: 'present' | 'absent' | 'excused';
  checkIn: string;
  checkOut: string;
  excuseReason: string;
}

export const TeacherAttendanceView: React.FC = () => {
  const { 
    teachers = [], 
    groups = [], 
    teacherAttendance = [], 
    saveTeacherAttendance, 
    selectedBranchId, 
    currentUser 
  } = useApp();

  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayISO());
  const [source, setSource] = useState<TeacherAttendanceSource>('register');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // 1. تحديد اسم اليوم باللغة العربية بناءً على التاريخ المحدد
  const selectedDayName = useMemo(() => {
    if (!selectedDate) return '';
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = y && m && d ? new Date(y, m - 1, d) : new Date(selectedDate);
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return days[dateObj.getDay()] || '';
  }, [selectedDate]);

  // فهرس حلقات اليوم لكل معلم O(1)
  const teacherGroupsTodayMap = useMemo(() => {
    const map = new Map<string, Group[]>();
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g.active === false) continue;
      if (!groupRunsOnDay(g.days, selectedDayName)) continue;
      const list = map.get(g.teacherId);
      if (list) {
        list.push(g);
      } else {
        map.set(g.teacherId, [g]);
      }
    }
    return map;
  }, [groups, selectedDayName]);

  // سحب موعد الحضور والانصراف مباشرة من مواعيد حلقات المعلم في اليوم المختار
  const getDefaultTimesForTeacher = useCallback(
    (teacherId: string): { checkIn: string; checkOut: string } => {
      const todayGroups = teacherGroupsTodayMap.get(teacherId) || [];
      let minStart: { mins: number; raw: string } | null = null;
      let maxEnd: { mins: number; raw: string } | null = null;

      for (let i = 0; i < todayGroups.length; i++) {
        const g = todayGroups[i];
        const sMins = timeToMinutes(g.startTime);
        if (sMins !== null && g.startTime) {
          if (!minStart || sMins < minStart.mins) {
            minStart = { mins: sMins, raw: g.startTime };
          }
        }

        const eMins = timeToMinutes(g.endTime);
        if (eMins !== null && g.endTime) {
          if (!maxEnd || eMins > maxEnd.mins) {
            maxEnd = { mins: eMins, raw: g.endTime };
          }
        }
      }

      const checkIn = minStart?.raw || '15:30';
      const checkOut = maxEnd?.raw || minStart?.raw || '17:30';
      return { checkIn, checkOut };
    },
    [teacherGroupsTodayMap]
  );

  // 2. تصفية المعلمين: يظهر المعلم النشط الذي لديه مجموعة/حلقة مجدولة في يوم التاريخ المحدد
  const branchTeachers = useMemo(() => {
    return teachers.filter(teacher => {
      if (selectedBranchId !== 'all' && teacher.branchId !== selectedBranchId) return false;
      if (!teacher.active) return false;
      return (teacherGroupsTodayMap.get(teacher.id)?.length || 0) > 0;
    });
  }, [teachers, selectedBranchId, teacherGroupsTodayMap]);

  // فهرس ترتيب المعلمين O(1)
  const teacherRankMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < branchTeachers.length; i++) {
      map.set(branchTeachers[i].id, i + 1);
    }
    return map;
  }, [branchTeachers]);

  // فهرس سجلات حضور المعلمين للتاريخ المحدد O(1)
  const attendanceForDateMap = useMemo(() => {
    const map = new Map<string, TeacherAttendance>();
    for (let i = 0; i < teacherAttendance.length; i++) {
      const ta = teacherAttendance[i];
      if (ta.date === selectedDate) {
        map.set(ta.teacherId, ta);
      }
    }
    return map;
  }, [teacherAttendance, selectedDate]);

  // 3. تصفية المعلمين المعروضين حسب خانة البحث
  const filteredTeachers = useMemo(() => {
    const q = normalizeArabicSearch(teacherSearchQuery);
    const rawQ = teacherSearchQuery.trim();
    if (!q && !rawQ) return branchTeachers;

    return branchTeachers.filter(teacher => {
      const nameNorm = normalizeArabicSearch(teacher.fullName);
      const phone = String(teacher.phone || '').trim();
      const teacherGroupsNames = (teacherGroupsTodayMap.get(teacher.id) || [])
        .map(g => normalizeArabicSearch(g.name))
        .join(' ');

      return (q && nameNorm.includes(q)) || (rawQ && phone.includes(rawQ)) || (q && teacherGroupsNames.includes(q));
    });
  }, [branchTeachers, teacherSearchQuery, teacherGroupsTodayMap]);

  // Form entries map
  const [entries, setEntries] = useState<Record<string, TeacherEntryState>>({});

  // مزامنة القيم عند تغيير التاريخ أو الفرع أو السجلات المحفوظة وسحب مواعيد الحلقات تلقائياً
  useEffect(() => {
    const map: Record<string, TeacherEntryState> = {};
    for (let i = 0; i < branchTeachers.length; i++) {
      const t = branchTeachers[i];
      const existing = attendanceForDateMap.get(t.id);
      const defaults = getDefaultTimesForTeacher(t.id);

      if (existing) {
        map[t.id] = {
          status: existing.status,
          checkIn: existing.checkIn || defaults.checkIn,
          checkOut: existing.checkOut || defaults.checkOut,
          excuseReason: existing.excuseReason || ''
        };
      } else {
        map[t.id] = {
          status: 'present',
          checkIn: defaults.checkIn,
          checkOut: defaults.checkOut,
          excuseReason: ''
        };
      }
    }
    setEntries(map);
    setSaveNotice(null);
  }, [selectedDate, branchTeachers, attendanceForDateMap, getDefaultTimesForTeacher]);

  // Update single field
  const updateTeacherEntry = (teacherId: string, updates: Partial<TeacherEntryState>) => {
    setEntries(prev => {
      const defaults = getDefaultTimesForTeacher(teacherId);
      const current = prev[teacherId] || {
        status: 'present',
        checkIn: defaults.checkIn,
        checkOut: defaults.checkOut,
        excuseReason: ''
      };
      return {
        ...prev,
        [teacherId]: { ...current, ...updates }
      };
    });
  };

  // Save all teachers attendance for current date
  const handleSaveAll = async () => {
    if (branchTeachers.length === 0 || isSaving) return;
    setIsSaving(true);
    try {
      await Promise.all(
        branchTeachers.map(t => {
          const defaults = getDefaultTimesForTeacher(t.id);
          const entry = entries[t.id] || {
            status: 'present',
            checkIn: defaults.checkIn,
            checkOut: defaults.checkOut,
            excuseReason: ''
          };
          return Promise.resolve(
            saveTeacherAttendance({
              branchId: t.branchId,
              teacherId: t.id,
              date: selectedDate,
              status: entry.status,
              checkIn: entry.status === 'present' ? entry.checkIn : undefined,
              checkOut: entry.status === 'present' ? entry.checkOut : undefined,
              excuseReason:
                entry.status === 'excused'
                  ? entry.excuseReason?.trim() || 'عذر مقبول مسبقاً'
                  : undefined,
              source,
              enteredBy: currentUser?.fullName || 'المشرف'
            })
          );
        })
      );

      setSaveNotice(`تم حفظ دفتر حضور المعلمين ليوم ${selectedDayName} (${selectedDate}) بنجاح.`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full max-w-full overflow-x-clip">
      
      {/* Top Header Card */}
      <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border-b border-[#E8DCCF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">دفتر حضور وانصراف المعلمين والمحفظين</h2>
            <p className="text-xs text-[#8C6D53]">
              سحب مواعيد الحضور والانصراف من حلقات يوم <strong className="text-[#4A2F18]">({selectedDayName})</strong> مع إمكانية التعديل لأي ساعة ودقيقة.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={branchTeachers.length === 0 || isSaving}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 sm:py-2 bg-[#4A2F18] hover:bg-[#382312] disabled:bg-gray-300 disabled:border-gray-300 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer border border-[#4A2F18]"
            >
              <Save className="w-4 h-4 text-[#D8C3AE]" />
              <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ سجل اليوم'}</span>
            </button>
          </div>
        </div>

        {/* Date & Source selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-bold text-[#4A2F18] mb-1">
              تاريخ الحضور <span className="text-[#8C6D53]">({selectedDayName})</span>
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4A2F18] mb-1">المصدر المعتمد</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as TeacherAttendanceSource)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
            >
              <option value="register">دفتر الحضور الورقي (تفريغ يدوي)</option>
              <option value="qr">مسح الرمز السريع (QR Code)</option>
              <option value="fingerprint">جهاز البصمة الإلكتروني</option>
            </select>
          </div>
        </div>
      </div>

      {saveNotice && (
        <div className="p-3.5 sm:p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Teachers Attendance Input Grid */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-visible shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] rounded-t-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-[#4A2F18]">
              كشف المعلمين المجدولين ليوم {selectedDayName} ({branchTeachers.length})
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              مدخل البيانات: {currentUser?.fullName || 'المشرف'}
            </span>
          </div>

          {branchTeachers.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#8C6D53] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={teacherSearchQuery}
                onChange={(e) => setTeacherSearchQuery(e.target.value)}
                placeholder="ابحث باسم المعلم أو الحلقة أو الهاتف..."
                className="w-full pr-8 pl-8 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FFFFFF] text-[#4A2F18] placeholder-[#8C6D53]/70 font-semibold focus:border-[#B9895B] focus:outline-hidden transition"
              />
              {teacherSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTeacherSearchQuery('')}
                  title="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {teacherSearchQuery.trim() !== '' && branchTeachers.length > 0 && (
          <div className="px-4 py-2 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center justify-between text-[11px] text-[#8C6D53]">
            <span>
              نتائج البحث: <strong className="text-[#4A2F18] tabular-nums">{filteredTeachers.length}</strong> من أصل <strong className="text-[#4A2F18] tabular-nums">{branchTeachers.length}</strong> معلم
            </span>
            <button
              type="button"
              onClick={() => setTeacherSearchQuery('')}
              className="text-[#B9895B] hover:text-[#4A2F18] font-bold cursor-pointer"
            >
              إظهار كل المعلمين
            </button>
          </div>
        )}

        <div className="divide-y divide-[#E8DCCF]">
          {branchTeachers.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8C6D53] space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F6EEE4] text-[#8C6D53] flex items-center justify-center mx-auto border border-[#E8DCCF]">
                <UserCheck className="w-6 h-6" />
              </div>
              <p className="font-bold text-[#4A2F18] text-sm">لا يوجد معلمون لديهم حلقات مجدولة يوم {selectedDayName}</p>
              <p className="text-[11px] max-w-sm mx-auto">
                يتم عرض المعلمين الذين لديهم حلقات أو مجموعات عمل مخصصة في جدول يوم ({selectedDayName}) فقط.
              </p>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#8C6D53] space-y-2">
              <p className="font-bold text-[#4A2F18]">
                لا يوجد معلم مطابق لعبارة البحث "{teacherSearchQuery}" في كشف اليوم.
              </p>
              <button
                type="button"
                onClick={() => setTeacherSearchQuery('')}
                className="px-3.5 py-1.5 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-lg font-bold transition cursor-pointer"
              >
                مسح البحث وعرض الكشف كاملاً
              </button>
            </div>
          ) : (
            filteredTeachers.map((teacher) => {
              const rank = teacherRankMap.get(teacher.id) ?? 1;
              const defaults = getDefaultTimesForTeacher(teacher.id);
              const entry = entries[teacher.id] || {
                status: 'present',
                checkIn: defaults.checkIn,
                checkOut: defaults.checkOut,
                excuseReason: ''
              };
              const teacherGroupsToday = teacherGroupsTodayMap.get(teacher.id) || [];
              const inMins = timeToMinutes(entry.checkIn);
              const outMins = timeToMinutes(entry.checkOut);
              const isTimeInvalid =
                entry.status === 'present' &&
                inMins !== null &&
                outMins !== null &&
                inMins >= outMins;

              return (
                <div key={teacher.id} className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 hover:bg-[#FDFBF9] transition">
                  
                  {/* Teacher Info */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#F6EEE4] text-[#4A2F18] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums mt-0.5 sm:mt-0">
                      {rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-xs sm:text-sm text-[#4A2F18] truncate">{teacher.fullName}</h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#8C6D53] mt-0.5">
                        {teacher.phone && (
                          <>
                            <span dir="ltr" className="tabular-nums">{teacher.phone}</span>
                            <span>•</span>
                          </>
                        )}
                        <span className="text-emerald-800 font-semibold">
                          مواعيد حلقات اليوم:{' '}
                          {teacherGroupsToday
                            .map(g => `${g.name} (${formatTime12h(g.startTime)} - ${formatTime12h(g.endTime)})`)
                            .join('، ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Timing Inputs */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                    
                    {/* Status Toggle */}
                    <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F6EEE4] p-1 rounded-xl border border-[#E8DCCF]/60">
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'present' })}
                        className={`px-3 py-1.5 sm:py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                          entry.status === 'present' ? 'bg-emerald-700 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        حاضر
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'absent' })}
                        className={`px-3 py-1.5 sm:py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                          entry.status === 'absent' ? 'bg-red-600 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        غائب
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'excused' })}
                        className={`px-3 py-1.5 sm:py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                          entry.status === 'excused' ? 'bg-amber-600 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        عذر
                      </button>
                    </div>

                    {/* 12-Hour Time Pickers */}
                    {entry.status === 'present' && (
                      <div className="space-y-1">
                        <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-3 text-xs">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5">
                            <span className="text-[11px] text-[#8C6D53] font-bold flex items-center gap-1">
                              <Clock className="w-3 h-3 sm:hidden" />
                              <span>الحضور:</span>
                            </span>
                            <div className="min-w-[128px]">
                              <TimePicker12h
                                value={entry.checkIn}
                                onChange={(val) => updateTeacherEntry(teacher.id, { checkIn: val })}
                              />
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5">
                            <span className="text-[11px] text-[#8C6D53] font-bold flex items-center gap-1">
                              <Clock className="w-3 h-3 sm:hidden" />
                              <span>الانصراف:</span>
                            </span>
                            <div className="min-w-[128px]">
                              <TimePicker12h
                                value={entry.checkOut}
                                onChange={(val) => updateTeacherEntry(teacher.id, { checkOut: val })}
                              />
                            </div>
                          </div>
                        </div>

                        {isTimeInvalid && (
                          <p className="text-[10px] font-bold text-amber-800">
                            تنبيه: وقت الانصراف ({formatTime12h(entry.checkOut)}) يسبق الحضور ({formatTime12h(entry.checkIn)}).
                          </p>
                        )}
                      </div>
                    )}

                    {/* Excuse Reason Input */}
                    {entry.status === 'excused' && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                        <span className="text-[11px] font-bold text-amber-900 whitespace-nowrap">سبب العذر:</span>
                        <input
                          type="text"
                          placeholder="بيان سبب العذر..."
                          value={entry.excuseReason || ''}
                          onChange={(e) => updateTeacherEntry(teacher.id, { excuseReason: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 bg-white text-[#4A2F18] sm:min-w-[180px] font-medium"
                        />
                        <div className="flex flex-wrap items-center gap-1">
                          {['وعكة صحية', 'ظرف عائلي', 'مأمورية رسمية', 'عذر مسبق'].map(reason => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => updateTeacherEntry(teacher.id, { excuseReason: reason })}
                              className="text-[10px] px-2 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold transition cursor-pointer"
                            >
                              {reason}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  </div>

                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
};
