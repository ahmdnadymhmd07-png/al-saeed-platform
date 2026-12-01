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
  CalendarCheck
} from 'lucide-react';

interface StudentAttendanceViewProps {
  onNavigateToWhatsApp?: () => void;
}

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
  const [filterByDay, setFilterByDay] = useState<boolean>(true); // تفعيل الفلترة حسب اليوم تلقائياً
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
   
  // Local attendance state for current sheet
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, { 
    status: AttendanceStatus; 
    excuseReason?: string;
  }>>({});
  const [activeExcuseStudentId, setActiveExcuseStudentId] = useState<string | null>(null);
  const [tempExcuseReason, setTempExcuseReason] = useState<string>('');
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // اسم اليوم العربي للتاريخ المختار للعرض التوضيحي
  const selectedDayArabicName = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dateObj = new Date(y, m - 1, d);
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return dayNames[dateObj.getDay()];
  }, [selectedDate]);

  // Filter groups by department, branch, AND selected day of week
  const availableGroups = useMemo(() => {
    return groups.filter(g => {
      if (g.departmentId !== selectedDeptId) return false;
      if (selectedBranchId !== 'all' && g.branchId !== selectedBranchId) return false;
      if (filterByDay && !checkGroupMatchesDate(g.days, selectedDate)) return false;
      return true;
    });
  }, [groups, selectedDeptId, selectedBranchId, filterByDay, selectedDate]);

  // خيارات الحلقات / المجموعات للقائمة القابلة للبحث السريع
  const groupSelectOptions: SearchableSelectOption[] = useMemo(() => {
    return availableGroups.map((g) => {
      const teacherName = teachers.find((t) => t.id === g.teacherId)?.fullName;
      return {
        value: g.id,
        label: g.name,
        subLabel: teacherName
          ? `المعلم: ${teacherName} • ${g.days.join('، ')}`
          : g.days.join('، ')
      };
    });
  }, [availableGroups, teachers]);

  // Keep group selection synced automatically when date/dept/branch changes
  const activeGroup = useMemo(() => {
    return availableGroups.find(g => g.id === selectedGroupId) || availableGroups[0];
  }, [availableGroups, selectedGroupId]);

  const activeTeacher = teachers.find(t => t.id === activeGroup?.teacherId);

  // Group Students: enrolled in this group
  const groupStudents = useMemo(() => {
    if (!activeGroup) return [];
    return students.filter(s => {
      if (s.status === 'suspended') return false; 
      if (s.status === 'left') return false;
      if (activeGroup.departmentId === 'tahfeez') return s.tahfeezGroupId === activeGroup.id;
      if (activeGroup.departmentId === 'tarbawi') return s.tarbawiGroupId === activeGroup.id;
      return false;
    });
  }, [students, activeGroup]);

  // Load existing attendance for this date & group, or initialize default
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

  // Check if date matches group scheduled days
  const isScheduledDay = useMemo(() => {
    if (!activeGroup) return true;
    return checkGroupMatchesDate(activeGroup.days, selectedDate);
  }, [activeGroup, selectedDate]);

  // Set single student status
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

  // Confirm Excuse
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

  // Mark All Present
  const handleMarkAllPresent = () => {
    const updated: Record<string, { status: AttendanceStatus; excuseReason?: string }> = {};
    groupStudents.forEach(s => {
      updated[s.id] = { 
        status: 'present'
      };
    });
    setAttendanceSheet(updated);
  };

  // Save Attendance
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
              رصد الحضور والغياب اليومي للطلاب، والربط المباشر بلائحة الانضباط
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
          
          {/* Date Choice (أولاً ليحدد اليوم) */}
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

          {/* Department Choice */}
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

          {/* Group Choice (Searchable & Filtered by Day) */}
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
                  ? `لا توجد حلقات يوم ${selectedDayArabicName}`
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
              <span>عدد المقيدين: <strong className="text-[#8C6D53] tabular-nums">{groupStudents.length} طالب</strong></span>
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
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#4A2F18]">قائمة الطلاب للتحضير الفوري</h3>
          <span className="text-[11px] text-[#8C6D53]">
            الحاضر يكتسب +1 نقطة • الغياب يحسب في العداد الشهري
          </span>
        </div>

        <div className="divide-y divide-[#E8DCCF]">
          {!activeGroup ? (
            <div className="p-10 text-center text-xs text-[#8C6D53] space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F6EEE4] text-[#8C6D53] flex items-center justify-center mx-auto border border-[#E8DCCF]">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="font-bold text-[#4A2F18] text-sm">
                لا توجد حلقات مجدولة في هذا القسم ليوم {selectedDayArabicName}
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
              لا يوجد طلاب مسجلون في هذه الحلقة حالياً. يمكنك تسكين الطلاب في الحلقة من تبويب (الطلاب والتقديم).
            </div>
          ) : (
            groupStudents.map((student, idx) => {
              const currentStatus = attendanceSheet[student.id]?.status || 'present';
              const excuseReason = attendanceSheet[student.id]?.excuseReason;
              const absenceCount = getStudentAbsenceCountThisMonth(student.id);
              const banInfo = checkStudentBan(student.id);

              return (
                <div key={student.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FDFBF9] transition">
                  
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F6EEE4] text-[#4A2F18] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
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
              وفق شروط الالتحاق: "لا غياب إلا لعذر قهري مع بيان العذر". يرجى توثيق سبب الغذر المعتمد:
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
