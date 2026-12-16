import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus, Student, Group, Teacher, StudentAttendanceRecord } from '../types';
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
  Search,
  Users,
  BellRing,
  Zap
} from 'lucide-react';

interface StudentAttendanceViewProps {
  onNavigateToWhatsApp?: () => void;
}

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

const checkGroupMatchesDate = (daysInput: string[] | string | undefined, dateStr: string): boolean => {
  if (!daysInput) return true;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return true;
  const dateObj = new Date(y, m - 1, d);
  const dayIndex = dateObj.getDay();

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
    selectedBranchId,
    settings
  } = useApp();

  const [selectedDeptId, setSelectedDeptId] = useState<string>('tahfeez');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [filterByDay, setFilterByDay] = useState<boolean>(true);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  const [globalStudentSearch, setGlobalStudentSearch] = useState<string>('');
   
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, { 
    status: AttendanceStatus; 
    excuseReason?: string;
  }>>({});
  const [activeExcuseStudentId, setActiveExcuseStudentId] = useState<string | null>(null);
  const [activeExcuseOverrideGroup, setActiveExcuseOverrideGroup] = useState<{ departmentId: string; groupId: string } | null>(null);
  const [tempExcuseReason, setTempExcuseReason] = useState<string>('');
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  const level1Threshold = settings?.absenceThresholds?.level1 || 6;

  // فهارس O(1) للوصول السريع للطلاب والحلقات والمعلمين
  const studentsByIdMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (let i = 0; i < students.length; i++) {
      map.set(students[i].id, students[i]);
    }
    return map;
  }, [students]);

  const groupsByIdMap = useMemo(() => {
    const map = new Map<string, Group>();
    for (let i = 0; i < groups.length; i++) {
      map.set(groups[i].id, groups[i]);
    }
    return map;
  }, [groups]);

  const teachersByIdMap = useMemo(() => {
    const map = new Map<string, Teacher>();
    for (let i = 0; i < teachers.length; i++) {
      map.set(teachers[i].id, teachers[i]);
    }
    return map;
  }, [teachers]);

  // تجميع الطلاب المنتظمين حسب الحلقة مرة واحدة بدل تكرار الفلترة آلاف المرات
  const activeStudentsByTahfeezGroup = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (s.status !== 'active' || !s.tahfeezGroupId) continue;
      if (!map.has(s.tahfeezGroupId)) map.set(s.tahfeezGroupId, []);
      map.get(s.tahfeezGroupId)!.push(s);
    }
    return map;
  }, [students]);

  const activeStudentsByTarbawiGroup = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (s.status !== 'active' || !s.tarbawiGroupId) continue;
      if (!map.has(s.tarbawiGroupId)) map.set(s.tarbawiGroupId, []);
      map.get(s.tarbawiGroupId)!.push(s);
    }
    return map;
  }, [students]);

  const getActiveStudentsForGroup = React.useCallback((group: Group): Student[] => {
    if (group.departmentId === 'tahfeez') return activeStudentsByTahfeezGroup.get(group.id) || [];
    if (group.departmentId === 'tarbawi') return activeStudentsByTarbawiGroup.get(group.id) || [];
    return [];
  }, [activeStudentsByTahfeezGroup, activeStudentsByTarbawiGroup]);

  const selectedDayArabicName = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dateObj = new Date(y, m - 1, d);
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return dayNames[dateObj.getDay()];
  }, [selectedDate]);

  // نتائج البحث العام (غير مقيد بمجموعة)
  const globalSearchResults = useMemo(() => {
    const q = normalizeArabicSearch(globalStudentSearch);
    if (q.length < 2) return [];
    const results: Student[] = [];
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (s.status !== 'active') continue;
      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) continue;
      const nameNorm = normalizeArabicSearch(s.fullName);
      const phone = String(s.guardianPhone || '').trim();
      const gradeNorm = normalizeArabicSearch(s.grade || '');
      if (nameNorm.includes(q) || phone.includes(q) || gradeNorm.includes(q)) {
        results.push(s);
        if (results.length >= 12) break;
      }
    }
    return results;
  }, [students, globalStudentSearch, selectedBranchId]);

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
      const teacherName = teachersByIdMap.get(g.teacherId)?.fullName;
      const activeCount = getActiveStudentsForGroup(g).length;
      return {
        value: g.id,
        label: g.name,
        subLabel: teacherName
          ? `المعلم: ${teacherName} • ${g.days.join('، ')} (${activeCount} منتظم)`
          : `${g.days.join('، ')} (${activeCount} منتظم)`
      };
    });
  }, [availableGroups, teachersByIdMap, getActiveStudentsForGroup]);

  const activeGroup = useMemo(() => {
    return availableGroups.find(g => g.id === selectedGroupId) || availableGroups[0];
  }, [availableGroups, selectedGroupId]);

  const activeTeacher = activeGroup ? teachersByIdMap.get(activeGroup.teacherId) : undefined;

  const groupStudents = useMemo(() => {
    if (!activeGroup) return [];
    return getActiveStudentsForGroup(activeGroup);
  }, [activeGroup, getActiveStudentsForGroup]);

  // خريطة أرقام الطلاب داخل الحلقة O(1)
  const studentIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < groupStudents.length; i++) {
      map.set(groupStudents[i].id, i + 1);
    }
    return map;
  }, [groupStudents]);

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

  // فهرسة سجلات الحضور للتاريخ والقسم المختارين فقط لسرعة الوصول O(1)
  const attendanceForSelectedDateMap = useMemo(() => {
    const map = new Map<string, StudentAttendanceRecord>();
    for (let i = 0; i < studentAttendance.length; i++) {
      const rec = studentAttendance[i];
      if (rec.date === selectedDate && rec.departmentId === selectedDeptId) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [studentAttendance, selectedDate, selectedDeptId]);

  const liveSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let excused = 0;
    for (let i = 0; i < groupStudents.length; i++) {
      const st = attendanceSheet[groupStudents[i].id]?.status || 'present';
      if (st === 'absent') absent++;
      else if (st === 'excused') excused++;
      else present++;
    }
    return {
      total: groupStudents.length,
      present,
      absent,
      excused
    };
  }, [groupStudents, attendanceSheet]);

  useEffect(() => {
    setStudentSearchQuery('');
  }, [activeGroup?.id, selectedDeptId]);

  // تهيئة ورقة التحضير عند تغيير الحلقة أو التاريخ فقط
  useEffect(() => {
    if (!activeGroup) return;
    const initialMap: Record<string, { 
      status: AttendanceStatus; 
      excuseReason?: string; 
    }> = {};
     
    for (let i = 0; i < groupStudents.length; i++) {
      const s = groupStudents[i];
      const existing = attendanceForSelectedDateMap.get(s.id);
      if (existing) {
        initialMap[s.id] = { 
          status: existing.status, 
          excuseReason: existing.excuseReason
        };
      } else {
        initialMap[s.id] = { status: 'present' };
      }
    }
    setAttendanceSheet(initialMap);
  }, [activeGroup?.id, selectedDate, groupStudents, attendanceForSelectedDateMap]);

  const isScheduledDay = useMemo(() => {
    if (!activeGroup) return true;
    return checkGroupMatchesDate(activeGroup.days, selectedDate);
  }, [activeGroup, selectedDate]);

  const persistSingleStudentStatus = (
    studentObj: Student,
    status: AttendanceStatus,
    excuseReason?: string,
    overrideTarget?: { departmentId: string; groupId: string }
  ) => {
    const targetDeptId = overrideTarget?.departmentId || activeGroup?.departmentId || selectedDeptId;
    const targetGroupId =
      overrideTarget?.groupId ||
      activeGroup?.id ||
      (targetDeptId === 'tarbawi' ? studentObj.tarbawiGroupId : studentObj.tahfeezGroupId);

    if (!targetGroupId) return;

    saveStudentAttendanceBatch([
      {
        studentId: studentObj.id,
        departmentId: targetDeptId,
        groupId: targetGroupId,
        date: selectedDate,
        status,
        excuseReason
      }
    ]);

    const statusLabel =
      status === 'absent'
        ? 'غائب'
        : status === 'excused'
        ? 'غائب بعذر'
        : 'حاضر';

    setSaveSuccessNotice(
      `تم الحفظ التلقائي: (${studentObj.fullName}) — ${statusLabel}${
        status !== 'present' ? ' • جاهز الآن للإرسال في رسائل واتساب' : ''
      }`
    );
  };

  const handleSetStatus = (
    studentId: string,
    status: AttendanceStatus,
    overrideTarget?: { departmentId: string; groupId: string }
  ) => {
    const targetStudent = studentsByIdMap.get(studentId);
    if (!targetStudent) return;

    if (status === 'excused') {
      setActiveExcuseStudentId(studentId);
      setActiveExcuseOverrideGroup(overrideTarget || null);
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
      persistSingleStudentStatus(targetStudent, status, undefined, overrideTarget);
    }
  };

  const handleConfirmExcuse = () => {
    if (!activeExcuseStudentId) return;
    const targetStudent = studentsByIdMap.get(activeExcuseStudentId);
    const finalReason = tempExcuseReason.trim() || 'عذر قهري';

    setAttendanceSheet(prev => ({
      ...prev,
      [activeExcuseStudentId]: { 
        ...(prev[activeExcuseStudentId] || { status: 'excused' }), 
        status: 'excused', 
        excuseReason: finalReason
      }
    }));

    if (targetStudent) {
      persistSingleStudentStatus(
        targetStudent,
        'excused',
        finalReason,
        activeExcuseOverrideGroup || undefined
      );
    }

    setActiveExcuseStudentId(null);
    setActiveExcuseOverrideGroup(null);
  };

  // تحديث وحفظ الكل حاضر مباشرة
  const handleMarkAllPresent = () => {
    if (!activeGroup || groupStudents.length === 0) return;

    const updated: Record<string, { status: AttendanceStatus; excuseReason?: string }> = {};
    const records = groupStudents.map(s => {
      updated[s.id] = { status: 'present' };
      return {
        studentId: s.id,
        departmentId: activeGroup.departmentId,
        groupId: activeGroup.id,
        date: selectedDate,
        status: 'present' as AttendanceStatus,
        excuseReason: undefined
      };
    });

    setAttendanceSheet(updated);
    saveStudentAttendanceBatch(records);
    setSaveSuccessNotice(`تم تسجيل وحفظ حضور جميع طلاب الحلقة (${groupStudents.length} طالب) بنجاح!`);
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
    setSaveSuccessNotice('تم حفظ تحضير الحلقة بالكامل بنجاح! احتسبت النقاط وحُدث عداد الغياب.');
  };

  const handleJumpToStudentGroup = (student: Student) => {
    const targetGroupId =
      selectedDeptId === 'tarbawi' ? student.tarbawiGroupId : student.tahfeezGroupId;
    if (!targetGroupId) return;
    setFilterByDay(false);
    setSelectedGroupId(targetGroupId);
    setStudentSearchQuery(student.fullName);
    setGlobalStudentSearch('');
  };

  const renderNearRecallBadge = (absenceCount: number, isBanned: boolean) => {
    if (isBanned || absenceCount >= level1Threshold) return null;
    const remainingToRecall = level1Threshold - absenceCount;

    if (remainingToRecall === 1) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] bg-orange-100 text-orange-900 border border-orange-300 px-2 py-0.5 rounded-md font-extrabold animate-pulse">
          <BellRing className="w-3 h-3 text-orange-600" />
          باقي غياب واحد على الاستدعاء ({absenceCount}/{level1Threshold})
        </span>
      );
    }

    if (remainingToRecall === 2) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md font-bold">
          <AlertTriangle className="w-3 h-3 text-amber-600" />
          مقترب من الاستدعاء ({absenceCount}/{level1Threshold})
        </span>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      
      {/* Top Filter & Group Selector */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E8DCCF] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#4A2F18]">دفتر تحضير الطلاب</h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                <Zap className="w-3 h-3 text-emerald-600" />
                حفظ تلقائي فوري للغياب
              </span>
            </div>
            <p className="text-xs text-[#8C6D53]">
              رصد الحضور والغياب اليومي للطلاب المنتظمين، ويظهر الغياب فوراً في تبويب رسائل واتساب بمجرد الضغط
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

        {/* Global Student Search Bar */}
        <div className="pt-3 border-t border-[#E8DCCF]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#4A2F18]">
              <Users className="w-3.5 h-3.5 text-[#B9895B]" />
              <span>بحث سريع شامل عن أي طالب (في جميع الحلقات دون التقيد بمجموعة)</span>
            </label>
            {globalStudentSearch.trim().length >= 2 && (
              <span className="text-[11px] font-bold text-[#8C6D53]">
                النتائج المطابقة: <strong className="text-[#4A2F18]">{globalSearchResults.length}</strong>
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#8C6D53] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalStudentSearch}
              onChange={(e) => setGlobalStudentSearch(e.target.value)}
              placeholder="اكتب اسم أي طالب أو رقم هاتف ولي الأمر للوصول إليه ورصد غيابه فوراً من أي حلقة..."
              className="w-full pr-10 pl-9 py-2.5 text-xs rounded-xl border border-[#D8C3AE] bg-[#FAF6F0] text-[#4A2F18] placeholder-[#8C6D53]/80 font-bold focus:border-[#4A2F18] focus:bg-white focus:outline-hidden transition"
            />
            {globalStudentSearch && (
              <button
                type="button"
                onClick={() => setGlobalStudentSearch('')}
                title="مسح البحث الشامل"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {globalStudentSearch.trim().length >= 2 && (
            <div className="mt-2 bg-[#FAF6F0] border border-[#D8C3AE] rounded-xl divide-y divide-[#E8DCCF] max-h-80 overflow-y-auto shadow-sm">
              {globalSearchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#8C6D53] font-semibold">
                  لا يوجد طالب منتظم مطابق لـ "{globalStudentSearch}"
                </div>
              ) : (
                globalSearchResults.map((stu) => {
                  const targetGrpId =
                    selectedDeptId === 'tarbawi' ? stu.tarbawiGroupId : stu.tahfeezGroupId;
                  const targetGrp = targetGrpId ? groupsByIdMap.get(targetGrpId) : undefined;
                  const existingRec = attendanceForSelectedDateMap.get(stu.id);
                  const currentSt: AttendanceStatus =
                    attendanceSheet[stu.id]?.status || existingRec?.status || 'present';
                  const absCount = getStudentAbsenceCountThisMonth(stu.id);
                  const ban = checkStudentBan(stu.id);

                  return (
                    <div
                      key={stu.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F4EBE0] transition"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-xs text-[#4A2F18]">{stu.fullName}</span>
                          <span className="text-[10px] bg-[#E8DCCF]/70 text-[#4A2F18] px-2 py-0.5 rounded font-bold">
                            {targetGrp ? `حلقة: ${targetGrp.name}` : 'بدون حلقة محددة في هذا القسم'}
                          </span>
                          {ban.isBanned && (
                            <span className="flex items-center gap-1 text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold">
                              <ShieldAlert className="w-3 h-3 text-red-600" />
                              ممنوع من الدخول
                            </span>
                          )}
                          {renderNearRecallBadge(absCount, ban.isBanned)}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[#8C6D53]">
                          <span>{stu.grade}</span>
                          <span>•</span>
                          <span>جوال: {stu.guardianPhone || '—'}</span>
                          <span>•</span>
                          <span className={`font-bold ${absCount >= 4 ? 'text-orange-700' : 'text-[#4A2F18]'}`}>
                            غياب الشهر: {absCount}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {targetGrp && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleSetStatus(stu.id, 'present', {
                                  departmentId: selectedDeptId,
                                  groupId: targetGrp.id
                                })
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                currentSt === 'present'
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              <span>حاضر</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleSetStatus(stu.id, 'absent', {
                                  departmentId: selectedDeptId,
                                  groupId: targetGrp.id
                                })
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                currentSt === 'absent'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-red-50 text-red-600 hover:bg-red-100'
                              }`}
                            >
                              <X className="w-3 h-3" />
                              <span>غائب</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleSetStatus(stu.id, 'excused', {
                                  departmentId: selectedDeptId,
                                  groupId: targetGrp.id
                                })
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                currentSt === 'excused'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                              }`}
                            >
                              <HelpCircle className="w-3 h-3" />
                              <span>بعذر</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleJumpToStudentGroup(stu)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-[#D8C3AE] text-[#4A2F18] hover:bg-[#F6EEE4] transition cursor-pointer"
                            >
                              فتح الحلقة
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Group Info Strip & Schedule Notice */}
        {activeGroup && (
          <div className="pt-3 border-t border-[#E8DCCF] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-[#4A2F18]">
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 font-bold">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveSuccessNotice}</span>
          </div>
          {onNavigateToWhatsApp && (
            <button
              onClick={onNavigateToWhatsApp}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold transition shadow-xs cursor-pointer shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>فتح رسائل واتساب للإرسال</span>
            </button>
          )}
        </div>
      )}

      {/* Student Attendance List */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-[#4A2F18]">قائمة الطلاب المنتظمين للتحضير الفوري</h3>
            <span className="text-[11px] text-[#8C6D53]">
              الحاضر يكتسب +1 نقطة • الغياب يحفظ تلقائياً ويُحسب في العداد الشهري
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeGroup && groupStudents.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-[#E8DCCF] text-[11px] font-extrabold tabular-nums">
                <span className="text-[#4A2F18] px-1.5">الإجمالي: {liveSummary.total}</span>
                <span className="text-[#E8DCCF]">|</span>
                <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  حاضر: {liveSummary.present}
                </span>
                <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded-md">
                  غائب: {liveSummary.absent}
                </span>
                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                  بعذر: {liveSummary.excused}
                </span>
              </div>
            )}

            {activeGroup && groupStudents.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#8C6D53] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={studentSearchQuery}
                  onChange={(e) => setStudentSearchQuery(e.target.value)}
                  placeholder="بحث داخل الحلقة..."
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
        </div>

        {studentSearchQuery.trim() !== '' && activeGroup && groupStudents.length > 0 && (
          <div className="px-4 py-2 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center justify-between text-[11px] text-[#8C6D53]">
            <span>
              نتائج البحث داخل الحلقة: <strong className="text-[#4A2F18] tabular-nums">{filteredGroupStudents.length}</strong> من أصل <strong className="text-[#4A2F18] tabular-nums">{groupStudents.length}</strong> طالب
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
              const studentNumber = studentIndexMap.get(student.id) || 1;
              const currentStatus = attendanceSheet[student.id]?.status || 'present';
              const excuseReason = attendanceSheet[student.id]?.excuseReason;
              const absenceCount = getStudentAbsenceCountThisMonth(student.id);
              const banInfo = checkStudentBan(student.id);
              const isNearRecall = !banInfo.isBanned && (absenceCount === level1Threshold - 1 || absenceCount === level1Threshold - 2);

              return (
                <div
                  key={student.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                    banInfo.isBanned
                      ? 'bg-red-50/40 hover:bg-red-50/70'
                      : isNearRecall
                      ? 'bg-amber-50/40 hover:bg-amber-50/70'
                      : 'hover:bg-[#FDFBF9]'
                  }`}
                >
                  
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F6EEE4] text-[#4A2F18] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {studentNumber}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        {banInfo.isBanned && (
                          <span className="flex items-center gap-1 text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold" title={banInfo.details}>
                            <ShieldAlert className="w-3 h-3 text-red-600" />
                            ممنوع من الدخول ({banInfo.reasons[0]?.split('—')[0]})
                          </span>
                        )}
                        {renderNearRecallBadge(absenceCount, banInfo.isBanned)}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8C6D53] mt-0.5">
                        <span>{student.grade}</span>
                        <span>•</span>
                        <span className={`font-bold tabular-nums ${
                          absenceCount >= level1Threshold ? 'text-red-700' :
                          absenceCount >= level1Threshold - 2 ? 'text-orange-700' : 'text-[#4A2F18]'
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
                onClick={() => {
                  setActiveExcuseStudentId(null);
                  setActiveExcuseOverrideGroup(null);
                }}
                className="px-3 py-1.5 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmExcuse}
                className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
              >
                تأكيد وحفظ العذر
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
