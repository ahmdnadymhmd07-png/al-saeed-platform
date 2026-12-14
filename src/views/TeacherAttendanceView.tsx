import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { TeacherAttendanceSource } from '../types';
import { 
  Check, 
  Save, 
  UserCheck,
  Search,
  X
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

// دالة مرنة لمطابقة يوم الحلقة مع اليوم المختار بغض النظر عن الهمزات (الإثنين / الاثنين، الأحد / الاحد)
const groupRunsOnDay = (groupDays: string[] | string | undefined, targetDayArabic: string): boolean => {
  if (!groupDays || !targetDayArabic) return false;
  const targetNorm = normalizeArabicSearch(targetDayArabic);
  const daysArr = Array.isArray(groupDays) ? groupDays : String(groupDays).split(/[،,]/);
  return daysArr.some(d => normalizeArabicSearch(d) === targetNorm);
};

export const TeacherAttendanceView: React.FC = () => {
  const { 
    teachers = [], 
    groups = [], 
    teacherAttendance = [], 
    saveTeacherAttendance, 
    selectedBranchId, 
    currentUser 
  } = useApp();

  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [source, setSource] = useState<TeacherAttendanceSource>('register');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>('');

  // 1. تحديد اسم اليوم باللغة العربية بناءً على التاريخ المحدد
  const selectedDayName = useMemo(() => {
    if (!selectedDate) return '';
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = y && m && d ? new Date(y, m - 1, d) : new Date(selectedDate);
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return days[dateObj.getDay()];
  }, [selectedDate]);

  // 2. تصفية المعلمين: يظهر المعلم الذي لديه مجموعة/حلقة مجدولة في يوم التاريخ المحدد (مع تطبيع الهمزات)
  const branchTeachers = useMemo(() => {
    return teachers.filter(teacher => {
      // التصفية حسب الفرع
      if (selectedBranchId !== 'all' && teacher.branchId !== selectedBranchId) return false;
      // التأكد من أن حساب المعلم نشط
      if (!teacher.active) return false;

      // البحث عن المجموعات المسندة لهذا المعلم والتي تعمل في اليوم المحدد (مثلاً "الإثنين" أو "الاثنين")
      const hasGroupToday = groups.some(group => {
        if (group.active === false) return false;
        const isTeacherForGroup = group.teacherId === teacher.id;
        return isTeacherForGroup && groupRunsOnDay(group.days, selectedDayName);
      });

      return hasGroupToday;
    });
  }, [teachers, groups, selectedBranchId, selectedDayName]);

  // 3. تصفية المعلمين المعروضين حسب خانة البحث
  const filteredTeachers = useMemo(() => {
    const q = normalizeArabicSearch(teacherSearchQuery);
    if (!q) return branchTeachers;

    return branchTeachers.filter(teacher => {
      const nameNorm = normalizeArabicSearch(teacher.fullName);
      const phone = String(teacher.phone || '').trim();
      const teacherGroupsNames = groups
        .filter(g => g.active !== false && g.teacherId === teacher.id && groupRunsOnDay(g.days, selectedDayName))
        .map(g => normalizeArabicSearch(g.name))
        .join(' ');

      return nameNorm.includes(q) || phone.includes(q) || teacherGroupsNames.includes(q);
    });
  }, [branchTeachers, teacherSearchQuery, groups, selectedDayName]);

  // Form entries map
  const [entries, setEntries] = useState<Record<string, { status: 'present'|'absent'|'excused'; checkIn: string; checkOut: string; excuseReason: string }>>({});

  // Sync entries when date or branch changes
  React.useEffect(() => {
    const map: Record<string, { status: 'present'|'absent'|'excused'; checkIn: string; checkOut: string; excuseReason: string }> = {};
    branchTeachers.forEach(t => {
      const existing = teacherAttendance.find(ta => ta.teacherId === t.id && ta.date === selectedDate);
      if (existing) {
        map[t.id] = {
          status: existing.status,
          checkIn: existing.checkIn || '15:30',
          checkOut: existing.checkOut || '18:00',
          excuseReason: existing.excuseReason || ''
        };
      } else {
        map[t.id] = {
          status: 'present',
          checkIn: '15:30',
          checkOut: '18:00',
          excuseReason: ''
        };
      }
    });
    setEntries(map);
    setSaveNotice(null);
  }, [selectedDate, branchTeachers, teacherAttendance]);

  // Update single field
  const updateTeacherEntry = (teacherId: string, updates: Partial<{ status: 'present'|'absent'|'excused'; checkIn: string; checkOut: string; excuseReason: string }>) => {
    setEntries(prev => ({
      ...prev,
      [teacherId]: { ...(prev[teacherId] || { status: 'present', checkIn: '15:30', checkOut: '18:00', excuseReason: '' }), ...updates }
    }));
  };

  // Save all teachers attendance for current date
  const handleSaveAll = () => {
    branchTeachers.forEach(t => {
      const entry = entries[t.id] || { status: 'present', checkIn: '15:30', checkOut: '18:00', excuseReason: '' };
      saveTeacherAttendance({
        branchId: t.branchId,
        teacherId: t.id,
        date: selectedDate,
        status: entry.status,
        checkIn: entry.status === 'present' ? entry.checkIn : undefined,
        checkOut: entry.status === 'present' ? entry.checkOut : undefined,
        excuseReason: entry.status === 'excused' ? (entry.excuseReason?.trim() || 'عذر مقبول مسبقاً') : undefined,
        source,
        enteredBy: currentUser.fullName
      });
    });

    setSaveNotice(`تم حفظ دفتر حضور المعلمين ليوم ${selectedDayName} (${selectedDate}) بنجاح.`);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header Card */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E8DCCF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">دفتر حضور وانصراف المعلمين والمحفظين</h2>
            <p className="text-xs text-[#8C6D53]">
              عرض المعلمين المجدولين ليوم <strong className="text-[#4A2F18]">({selectedDayName})</strong> وتوثيق ساعات العمل والحضور.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveAll}
              disabled={branchTeachers.length === 0}
              className="flex items-center gap-2 px-5 py-2 bg-[#4A2F18] hover:bg-[#382312] disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer border border-[#4A2F18]"
            >
              <Save className="w-4 h-4 text-[#D8C3AE]" />
              <span>حفظ سجل اليوم</span>
            </button>
          </div>
        </div>

        {/* Date & Source selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Teachers Attendance Input Grid */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                className="w-full pr-8 pl-8 py-1.5 text-xs rounded-xl border border-[#E8DCCF] bg-[#FFFFFF] text-[#4A2F18] placeholder-[#8C6D53]/70 font-semibold focus:border-[#B9895B] focus:outline-hidden transition"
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
              const originalIndex = branchTeachers.findIndex(t => t.id === teacher.id);
              const entry = entries[teacher.id] || { status: 'present', checkIn: '15:30', checkOut: '18:00' };
              const teacherGroupsToday = groups.filter(
                g => g.active !== false && g.teacherId === teacher.id && groupRunsOnDay(g.days, selectedDayName)
              );

              return (
                <div key={teacher.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FDFBF9] transition">
                  
                  {/* Teacher Info */}
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F6EEE4] text-[#4A2F18] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {originalIndex + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-xs text-[#4A2F18]">{teacher.fullName}</h4>
                      <div className="flex items-center gap-2 text-[11px] text-[#8C6D53] mt-0.5">
                        <span className="tabular-nums dir-ltr">{teacher.phone}</span>
                        <span>•</span>
                        <span className="text-emerald-800 font-semibold">
                          حلقات اليوم: {teacherGroupsToday.map(g => g.name).join('، ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Timing Inputs */}
                  <div className="flex flex-wrap items-center gap-4">
                    
                    {/* Status Toggle */}
                    <div className="flex items-center gap-1 bg-[#F6EEE4] p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'present' })}
                        className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                          entry.status === 'present' ? 'bg-emerald-700 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        حاضر
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'absent' })}
                        className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                          entry.status === 'absent' ? 'bg-red-600 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        غائب
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTeacherEntry(teacher.id, { status: 'excused' })}
                        className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                          entry.status === 'excused' ? 'bg-amber-600 text-white shadow-2xs' : 'text-[#6D4C3D]'
                        }`}
                      >
                        عذر
                      </button>
                    </div>

                    {/* Time fields */}
                    {entry.status === 'present' && (
                      <div className="flex items-center gap-3 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#8C6D53] font-medium">الحضور:</span>
                          <input
                            type="time"
                            value={entry.checkIn}
                            onChange={(e) => updateTeacherEntry(teacher.id, { checkIn: e.target.value })}
                            className="px-2 py-1 rounded-md border border-[#E8DCCF] bg-[#FBF8F5] text-xs font-bold text-[#4A2F18]"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#8C6D53] font-medium">الانصراف:</span>
                          <input
                            type="time"
                            value={entry.checkOut}
                            onChange={(e) => updateTeacherEntry(teacher.id, { checkOut: e.target.value })}
                            className="px-2 py-1 rounded-md border border-[#E8DCCF] bg-[#FBF8F5] text-xs font-bold text-[#4A2F18]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Excuse Reason Input */}
                    {entry.status === 'excused' && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 bg-amber-50 p-2 rounded-xl border border-amber-200">
                        <span className="text-[11px] font-bold text-amber-900 whitespace-nowrap">سبب العذر:</span>
                        <input
                          type="text"
                          placeholder="بيان سبب العذر..."
                          value={entry.excuseReason || ''}
                          onChange={(e) => updateTeacherEntry(teacher.id, { excuseReason: e.target.value })}
                          className="px-2.5 py-1 text-xs rounded-lg border border-amber-300 bg-white text-[#4A2F18] min-w-[180px] font-medium"
                        />
                        <div className="flex items-center gap-1">
                          {['وعكة صحية', 'ظرف عائلي', 'مأمورية رسمية', 'عذر مسبق'].map(reason => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => updateTeacherEntry(teacher.id, { excuseReason: reason })}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold transition cursor-pointer"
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
