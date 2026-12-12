import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus } from '../types';
import { SearchableSelect, SearchableSelectOption } from './StudentsView';
import { 
  Check, 
  X, 
  HelpCircle, 
  ShieldAlert, 
  Save, 
  AlertTriangle, 
  CheckCheck,
  MessageSquare,
  Sparkles,
  BookOpen,
  CalendarCheck,
  Search
} from 'lucide-react';

interface StudentAttendanceViewProps {
  onNavigateToWhatsApp?: () => void;
}

// دالة مساعدة لتطبيع النص العربي لتسهيل البحث (أ/إ/آ -> ا، ى -> ي، ة -> ه)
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

// دالة مساعدة للتحقق هل المجموعة تنعقد في التاريخ المحدد أم لا
const checkGroupMatchesDate = (daysInput: string[] | string | undefined, dateStr: string): boolean => {
  if (!daysInput) return true;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return true;
  const dateObj = new Date(y, m - 1, d);
  const dayIndex = dateObj.getDay(); // 0 = الأحد ... 6 = السبت

  const arabicDays = ['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const englishShort = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const englishFull = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  const normalize = (s: string) =>
    String(s).toLowerCase().replace(/[أإآ]/g, 'ا').trim();

  const daysArray = Array.isArray(daysInput)
    ? daysInput
    : String(daysInput).split(',');

  return daysArray.some((day) => {
    const n = normalize(day);
    return (
      n === arabicDays[dayIndex] ||
      n === englishShort[dayIndex] ||
      n === englishFull[dayIndex]
    );
  });
};

export const StudentAttendanceView: React.FC<StudentAttendanceViewProps> = ({ onNavigateToWhatsApp }) => {
  const { 
    groups, 
    departments, 
    students, 
    teachers, 
    studentAttendance, 
    saveStudentAttendanceBatch, 
    getStudentAbsenceCountThisMonth,
    checkStudentBan,
    selectedBranchId
  } = useApp();

  const [selectedDeptId, setSelectedDeptId] = useState<string>('tahfeez');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [filterByDay, setFilterByDay] = useState<boolean>(true);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
   
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, { 
    status: AttendanceStatus; 
    excuseReason?: string;
  }>>({});
  const [activeExcuseStudentId, setActiveExcuseStudentId] = useState<string | null>(null);
  const [tempExcuseReason, setTempExcuseReason] = useState<string>('');
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  const selectedDayArabicName = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dateObj = new Date(y, m - 1, d);
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return dayNames[dateObj.getDay()];
  }, [selectedDate]);

  // دالة مساعدة لجلب الطلاب المنتظمين فقط في مجموعة معينة
  const getActiveStudentsForGroup = React.useCallback((group: typeof groups[number]) => {
    return students.filter(s => {
      if (s.status !== 'active') return false;
      if (group.departmentId === 'tahfeez') return s.tahfeezGroupId === group.id;
      if (group.departmentId === 'tarbawi') return s.tarbawiGroupId === group.id;
      return false;
    });
  }, [students]);

  // إظهار المجموعات النشطة التي تحتوي على طلاب منتظمين (active) فقط
  const availableGroups = useMemo(() => {
    return groups.filter(g => {
      if (g.active === false) return false;
      if (g.departmentId !== selectedDeptId) return false;
      if (selectedBranchId !== 'all' && g.branchId !== selectedBranchId) return false;
      if (filterByDay && !checkGroupMatchesDate(g.days, selectedDate)) return false;
      return getActiveStudentsForGroup(g).length > 0;
    });
  }, [groups, selectedDeptId, selectedBranchId, filterByDay, selectedDate, getActiveStudentsForGroup]);

  const groupSelectOptions: SearchableSelectOption[] = useMemo(() => {
    return availableGroups.map((g) => {
      const teacherName = teachers.find((t) => t.id === g.teacherId)?.fullName;
      const activeCount = getActiveStudentsForGroup(g).length;
      return {
        value: g.id,
        label: g.name,
        subLabel: teacherName
          ? `المعلم: ${teacherName} • ${g.days.join('، ')} (${activeCount} منتظم)`
          : `${g.days.join('، ')} (${activeCount} منتظم)`
      };
    });
  }, [availableGroups, teachers, getActiveStudentsForGroup]);

  const activeGroup = useMemo(() => {
    return availableGroups.find(g => g.id === selectedGroupId) || availableGroups[0];
  }, [availableGroups, selectedGroupId]);

  const activeTeacher = teachers.find(t => t.id === activeGroup?.teacherId);

  // طلاب المجموعة المنتظمون فقط
  const groupStudents = useMemo(() => {
    if (!activeGroup) return [];
    return getActiveStudentsForGroup(activeGroup);
  }, [activeGroup, getActiveStudentsForGroup]);

  // تصفية طلاب الحلقة المعروضين بناءً على شريط البحث
  const filteredGroupStudents = useMemo(() => {
    const q = normalizeArabicSearch(studentSearchQuery);
    if (!q) return groupStudents;
    return groupStudents.filter(s => {
      const nameNorm = normalizeArabicSearch(s.fullName);
      const gradeNorm = normalizeArabicSearch(s.grade || '');
      const phone = String(s.guardianPhone || '').trim();
      return nameNorm.includes(q) || gradeNorm.includes(q) || phone.includes(q);
    });
  }, [groupStudents, studentSearchQuery]);

  React.useEffect(() => {
    setStudentSearchQuery('');
  }, [activeGroup?.id, selectedDeptId]);

  React.useEffect(() => {
    if (!activeGroup) return;
    const initialMap: Record<string, { 
      status: AttendanceStatus; 
      excuseReason?: string; 
    }> = {};
     
    groupStudents.forEach(s => {
      const existing = studentAttendance.find(a => 
        a.studentId === s.id && 
        a.departmentId === activeGroup.departmentId && 
        a.date === selectedDate
      );
      if (existing) {
        initialMap[s.id] = { 
          status: existing.status, 
          excuseReason: existing.excuseReason
        };
      } else {
        initialMap[s.id] = { 
          status: 'present'
        };
      }
    });
    setAttendanceSheet(initialMap);
    setSaveSuccessNotice(null);
  }, [activeGroup, selectedDate, groupStudents, studentAttendance]);

  const isScheduledDay = useMemo(() => {
    if (!activeGroup) return true;
    return checkGroupMatchesDate(activeGroup.days, selectedDate);
  }, [activeGroup, selectedDate]);

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    if (status === 'excused') {
      setActiveExcuseStudentId(studentId);
      setTempExcuseReason(attendanceSheet[studentId]?.excuseReason || 'عذر قهري مرضي مع إفادة ولي الأمر');
    } else {
      setAttendanceSheet(prev => ({
        ...prev,
        [studentId]: { 
          ...(prev[studentId] || { status: 'present' }), 
          status, 
          excuseReason: undefined 
        }
      }));
    }
  };

  const handleConfirmExcuse = () => {
    if (!activeExcuseStudentId) return;
    setAttendanceSheet(prev => ({
      ...prev,
      [activeExcuseStudentId]: { 
        ...(prev[activeExcuseStudentId] || { status: 'excused' }), 
        status: 'excused', 
        excuseReason: tempExcuseReason.trim() || 'عذر قهري' 
      }
    }));
    setActiveExcuseStudentId(null);
  };

  const handleMarkAllPresent = () => {
    const updated: Record<string, { status: AttendanceStatus; excuseReason?: string }> = {};
    groupStudents.forEach(s => {
      updated[s.id] = { 
        status: 'present'
      };
    });
    setAttendanceSheet(updated);
  };

  const handleSaveAttendance = () => {
    if (!activeGroup) return;

    const records = groupStudents.map(s => {
      const entry = attendanceSheet[s.id] || { status: 'present' };
      return {
        studentId: s.id,
        departmentId: activeGroup.departmentId,
        groupId: activeGroup.id,
        date: selectedDate,
        status: entry.status,
        excuseReason: entry.excuseReason
      };
    });

    saveStudentAttendanceBatch(records);
    setSaveSuccessNotice('تم حفظ تحضير الحلقة بنجاح! احتسبت النقاط وحُدث عداد الغياب.');
  };

  return (
    <div className="space-y-6">
      
      {/* Top Filter & Group Selector */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E8DCCF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">دفتر تحضير الطلاب</h2>
            <p className="text-xs text-[#8C6D53]">
              رصد الحضور والغياب اليومي للطلاب المنتظمين، والربط المباشر بلائحة الانضباط
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleMarkAllPresent}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-[#B9895B]" />
              <span>الكل حاضر</span>
            </button>
            <button
              onClick={handleSaveAttendance}
              className="flex items-center gap-2 px-5 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4 text-[#D8C3AE]" />
              <span>حفظ التحضير</span>
            </button>
          </div>
        </div>

        {/* Filter Selectors Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-[#4A2F18]">
                تاريخ الحصة ({selectedDayArabicName})
              </label>
              <label className="flex items-center gap-1 text-[11px] font-bold text-[#8C6D53] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filterByDay}
                  onChange={(e) => setFilterByDay(e.target.checked)}
                  className="accent-[#4A2F18] rounded cursor-pointer"
                />
                <span>حلقات اليوم فقط</span>
              </label>
            </div>
            <div className="relative">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4A2F18] mb-1">القسم</label>
            <select
              value={selectedDeptId}
              onChange={(e) => {
                setSelectedDeptId(e.target.value);
                setSelectedGroupId('');
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
            >
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-[#4A2F18]">الحلقة / المجموعة</label>
              <span className="text-[11px] font-bold text-[#B9895B] tabular-nums">
                ({availableGroups.length} متاحة)
              </span>
            </div>
            <SearchableSelect
              options={groupSelectOptions}
              value={activeGroup?.id || ''}
              onChange={setSelectedGroupId}
              placeholder={
                availableGroups.length === 0
                  ? `لا توجد حلقات نشطة يوم ${selectedDayArabicName}`
                  : 'اختر الحلقة أو المجموعة...'
              }
              searchPlaceholder="ابحث باسم الحلقة أو المعلم..."
              emptyMessage="لا توجد حلقة مطابقة"
              buttonClassName="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold hover:border-[#B9895B]"
            />
          </div>

        </div>

        {/* Group Info Strip & Schedule Notice */}
        {activeGroup && (
          <div className="pt-3 border-t border-[#E8DCCF] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-4 text-[#4A2F18]">
              <span>المعلم المشرف: <strong className="text-[#8C6D53]">{activeTeacher?.fullName || 'غير محدد'}</strong></span>
              <span>أيام الانعقاد: <strong className="text-[#8C6D53]">{activeGroup.days.join('، ')}</strong></span>
              <span>الموعد: <strong className="text-[#8C6D53]">{activeGroup.startTime} – {activeGroup.endTime}</strong></span>
              <span>عدد المنتظمين: <strong className="text-[#8C6D53] tabular-nums">{groupStudents.length} طالب</strong></span>
            </div>

            {!isScheduledDay ? (
              <div className="flex items-center gap-1.5 text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 text-[11px] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>اليوم المختار ليس من المواعيد الرسمية للمجموعة (مسموح بتحضير استثنائي).</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px] font-semibold">
                <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>موعد رسمي منعقد ليوم {selectedDayArabicName}</span>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Save Feedback strip */}
      {saveSuccessNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 font-bold">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>{saveSuccessNotice}</span>
          </div>
          {onNavigateToWhatsApp && (
            <button
              onClick={onNavigateToWhatsApp}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold transition shadow-xs cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>إرسال رسائل غياب واتساب</span>
            </button>
          )}
        </div>
      )}

      {/* Student Attendance List */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-[#4A2F18]">قائمة الطلاب المنتظمين للتحضير الفوري</h3>
            <span className="text-[11px] text-[#8C6D53]">
              الحاضر يكتسب +1 نقطة • الغياب يحسب في العداد الشهري
            </span>
          </div>

          {activeGroup && groupStudents.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#8C6D53] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={studentSearchQuery}
                onChange={(e) => setStudentSearchQuery(e.target.value)}
                placeholder="ابحث باسم الطالب أو رقم الهاتف..."
                className="w-full pr-8 pl-8 py-1.5 text-xs rounded-xl border border-[#E8DCCF] bg-[#FFFFFF] text-[#4A2F18] placeholder-[#8C6D53]/70 font-semibold focus:border-[#B9895B] focus:outline-hidden transition"
              />
              {studentSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStudentSearchQuery('')}
                  title="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {studentSearchQuery.trim() !== '' && activeGroup && groupStudents.length > 0 && (
          <div className="px-4 py-2 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center justify-between text-[11px] text-[#8C6D53]">
            <span>
              نتائج البحث: <strong className="text-[#4A2F18] tabular-nums">{filteredGroupStudents.length}</strong> من أصل <strong className="text-[#4A2F18] tabular-nums">{groupStudents.length}</strong> طالب
            </span>
            <button
              type="button"
              onClick={() => setStudentSearchQuery('')}
              className="text-[#B9895B] hover:text-[#4A2F18] font-bold cursor-pointer"
            >
              إظهار كل الطلاب
            </button>
          </div>
        )}

        <div className="divide-y divide-[#E8DCCF]">
          {!activeGroup ? (
            <div className="p-10 text-center text-xs text-[#8C6D53] space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F6EEE4] text-[#8C6D53] flex items-center justify-center mx-auto border border-[#E8DCCF]">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="font-bold text-[#4A2F18] text-sm">
                لا توجد حلقات بها طلاب منتظمون في هذا القسم ليوم {selectedDayArabicName}
              </p>
              {filterByDay && (
                <button
                  type="button"
                  onClick={() => setFilterByDay(false)}
                  className="px-4 py-1.5 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-lg font-bold transition cursor-pointer"
                >
                  عرض جميع الحلقات للتحضير الاستثنائي
                </button>
              )}
            </div>
          ) : groupStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#8C6D53]">
              لا يوجد طلاب منتظمون مسجلون في هذه الحلقة حالياً.
            </div>
          ) : filteredGroupStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#8C6D53] space-y-2">
              <p className="font-bold text-[#4A2F18]">
                لا يوجد طالب مطابق لعبارة البحث "{studentSearchQuery}" في هذه الحلقة.
              </p>
              <button
                type="button"
                onClick={() => setStudentSearchQuery('')}
                className="px-3.5 py-1.5 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-lg font-bold transition cursor-pointer"
              >
                مسح البحث وعرض القائمة كاملة
              </button>
            </div>
          ) : (
            filteredGroupStudents.map((student) => {
              const originalIndex = groupStudents.findIndex(s => s.id === student.id);
              const currentStatus = attendanceSheet[student.id]?.status || 'present';
              const excuseReason = attendanceSheet[student.id]?.excuseReason;
              const absenceCount = getStudentAbsenceCountThisMonth(student.id);
              const banInfo = checkStudentBan(student.id);

              return (
                <div key={student.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FDFBF9] transition">
                  
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F6EEE4] text-[#4A2F18] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {originalIndex + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        {banInfo.isBanned && (
                          <span className="flex items-center gap-1 text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold" title={banInfo.details}>
                            <ShieldAlert className="w-3 h-3 text-red-600" />
                            ممنوع من الدخول ({banInfo.reasons[0]?.split('—')[0]})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#8C6D53] mt-0.5">
                        <span>{student.grade}</span>
                        <span>•</span>
                        <span className={`font-bold tabular-nums ${
                          absenceCount >= 6 ? 'text-red-700' :
                          absenceCount >= 4 ? 'text-amber-700' : 'text-[#4A2F18]'
                        }`}>
                          عداد الغياب الشهري: {absenceCount} من 16
                        </span>
                        {excuseReason && (
                          <>
                            <span>•</span>
                            <span className="text-amber-800 italic">العذر: {excuseReason}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3-State Interactive Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSetStatus(student.id, 'present')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        currentStatus === 'present'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>حاضر</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetStatus(student.id, 'absent')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        currentStatus === 'absent'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>غائب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetStatus(student.id, 'excused')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        currentStatus === 'excused'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>غائب بعذر</span>
                    </button>
                  </div>

                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Mandatory Excuse Dialog Modal */}
      {activeExcuseStudentId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] w-full max-w-md rounded-2xl border border-[#E8DCCF] shadow-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#4A2F18]">
              تسجيل عذر غياب قهري (شرط الالتحاق 3)
            </h3>
            <p className="text-xs text-[#8C6D53]">
              وفق شروط الالتحاق: "لا غياب إلا لعذر قهري مع بيان العذر". يرجى توثيق سبب العذر المعتمد:
            </p>
            <textarea
              rows={3}
              value={tempExcuseReason}
              onChange={(e) => setTempExcuseReason(e.target.value)}
              placeholder="اكتب بيان العذر القهري (مرضي، سفر، ظرف عائلي طارئ...)"
              className="w-full p-2.5 text-xs rounded-xl border border-[#E8DCCF] focus:border-[#4A2F18] focus:outline-hidden bg-[#FBF8F5]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveExcuseStudentId(null)}
                className="px-3 py-1.5 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmExcuse}
                className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
              >
                تأكيد العذر
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
