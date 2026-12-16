import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, Group, Branch } from '../types';
import { 
  Send, 
  Calendar,
  Search,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';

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

// التاريخ المحلي بصيغة YYYY-MM-DD (لتجنب فرق توقيت UTC بعد منتصف الليل)
const getLocalTodayISO = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// تحويل الوقت من 24 ساعة إلى 12 ساعة (ص / م)
const formatTime12h = (time24?: string): string => {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  const h24 = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h24) || isNaN(m)) return time24;
  const period = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
};

// تنسيق التاريخ والوقت في السجل بنظام 12 ساعة
const formatDateTime12h = (isoString: string): string => {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (isNaN(dt.getTime())) return isoString;
  return dt.toLocaleString('ar-EG', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

const PAGE_SIZE = 30;

export const WhatsAppView: React.FC = () => {
  const { 
    students = [], 
    groups = [],
    branches = [],
    studentAttendance = [], 
    dues = [], 
    messageTemplates = [], 
    messageLogs = [], 
    logMessageSent, 
    settings, 
    selectedBranchId 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'absent' | 'excused' | 'late' | 'logs'>('absent');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayISO());
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedDate, searchQuery, selectedBranchId]);

  // فهارس سريعة O(1) لمنع تكرار .find() داخل الحلقات
  const studentsMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (let i = 0; i < students.length; i++) map.set(students[i].id, students[i]);
    return map;
  }, [students]);

  const groupsMap = useMemo(() => {
    const map = new Map<string, Group>();
    for (let i = 0; i < groups.length; i++) map.set(groups[i].id, groups[i]);
    return map;
  }, [groups]);

  const branchesMap = useMemo(() => {
    const map = new Map<string, Branch>();
    for (let i = 0; i < branches.length; i++) map.set(branches[i].id, branches[i]);
    return map;
  }, [branches]);

  // فهرسة الرسائل المرسلة مسبقاً لكل طالب لتسريع التحقق O(1)
  const studentLogsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (let i = 0; i < messageLogs.length; i++) {
      const log = messageLogs[i];
      const existing = map.get(log.studentId);
      if (existing) {
        existing.push(log.text);
      } else {
        map.set(log.studentId, [log.text]);
      }
    }
    return map;
  }, [messageLogs]);

  const hasSentWithKeyword = (studentId: string, keyword: string): boolean => {
    if (!keyword) return false;
    const texts = studentLogsMap.get(studentId);
    if (!texts) return false;
    return texts.some(t => t.includes(keyword));
  };

  // دالة مساعدة لجلب اسم الفرع الخاص بالطالب أو السجل
  const getBranchName = (branchId?: string) => {
    if (!branchId) return 'الفرع الرئيسي';
    return branchesMap.get(branchId)?.name || 'الفرع الرئيسي';
  };

  // دالة مساعدة لاستخراج اسم اليوم بالعربية من التاريخ YYYY-MM-DD
  const getArabicDayName = (dateStr: string): string => {
    const [y, m, d] = (dateStr || '').split('-').map(Number);
    if (!y || !m || !d) return '';
    const dateObj = new Date(y, m - 1, d);
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return days[dateObj.getDay()] || '';
  };

  // تنسيق الرقم المصري ليعمل مع wa.me (تحويل 01xxxxxxxxx إلى 201xxxxxxxxx)
  const formatEgyptPhoneForWhatsApp = (phone: string): string => {
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.startsWith('0020')) {
      digits = digits.slice(2);
    } else if (digits.startsWith('01') && digits.length === 11) {
      digits = `2${digits}`;
    } else if (digits.startsWith('1') && digits.length === 10) {
      digits = `20${digits}`;
    }
    return digits;
  };

  // Build WhatsApp URL
  const buildWhatsAppLink = (phone: string, text: string) => {
    const cleanPhone = formatEgyptPhoneForWhatsApp(phone);
    const encoded = encodeURIComponent(text);
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  };

  // Compose text with template substitution
  const generateMessageText = (templateStr: string, vars: Record<string, string>) => {
    let result = templateStr;
    Object.keys(vars).forEach(key => {
      result = result.replaceAll(`{${key}}`, vars[key] ?? '');
    });
    return result;
  };

  const normalizedQuery = useMemo(() => normalizeArabicSearch(searchQuery), [searchQuery]);
  const rawTrimmedQuery = searchQuery.trim();

  // دالة مساعدة لمطابقة البحث بالاسم (مع تطبيع الهمزات) أو رقم الهاتف
  const matchesStudentSearch = (name?: string, phone?: string): boolean => {
    if (!rawTrimmedQuery) return true;
    const nameMatch = normalizedQuery ? normalizeArabicSearch(name || '').includes(normalizedQuery) : false;
    const phoneMatch = String(phone || '').includes(rawTrimmedQuery);
    return nameMatch || phoneMatch;
  };

  // Find students absent on selectedDate
  const absentTodayAttendance = useMemo(() => {
    return studentAttendance.filter(a => {
      if (a.date !== selectedDate) return false;
      if (a.status !== 'absent') return false;
      if (selectedBranchId !== 'all' && a.branchId !== selectedBranchId) return false;
      const st = studentsMap.get(a.studentId);
      if (!st) return false;
      if (rawTrimmedQuery && !matchesStudentSearch(st.fullName, st.guardianPhone)) return false;
      return true;
    });
  }, [studentAttendance, selectedDate, selectedBranchId, rawTrimmedQuery, normalizedQuery, studentsMap]);

  // Find students excused on selectedDate
  const excusedTodayAttendance = useMemo(() => {
    return studentAttendance.filter(a => {
      if (a.date !== selectedDate) return false;
      if (a.status !== 'excused') return false;
      if (selectedBranchId !== 'all' && a.branchId !== selectedBranchId) return false;
      const st = studentsMap.get(a.studentId);
      if (!st) return false;
      if (rawTrimmedQuery && !matchesStudentSearch(st.fullName, st.guardianPhone)) return false;
      return true;
    });
  }, [studentAttendance, selectedDate, selectedBranchId, rawTrimmedQuery, normalizedQuery, studentsMap]);

  // Find overdue dues
  const overdueDues = useMemo(() => {
    return dues.filter(d => {
      if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return false;
      if (d.status === 'paid') return false;
      if (d.kind !== 'subscription') return false;
      const st = studentsMap.get(d.studentId);
      if (!st || st.status === 'left' || st.status === 'dropped') return false;
      if (rawTrimmedQuery && !matchesStudentSearch(st.fullName, st.guardianPhone)) return false;
      return true;
    });
  }, [dues, selectedBranchId, rawTrimmedQuery, normalizedQuery, studentsMap]);

  // Filter & sort logs newest first
  const filteredLogs = useMemo(() => {
    return messageLogs
      .filter(log => {
        if (selectedBranchId !== 'all') {
          const st = studentsMap.get(log.studentId);
          if (st && st.branchId !== selectedBranchId) return false;
        }
        if (rawTrimmedQuery && !matchesStudentSearch(log.studentName, log.phone)) return false;
        return true;
      })
      .sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''));
  }, [messageLogs, selectedBranchId, rawTrimmedQuery, normalizedQuery, studentsMap]);

  // Handle single send with double-click lock
  const handleSendMessage = async (
    rowKey: string,
    studentId: string,
    type: 'absent' | 'excused' | 'late',
    customText: string
  ) => {
    if (sendingKey) return;
    const student = studentsMap.get(studentId);
    if (!student || !student.guardianPhone) return;

    setSendingKey(rowKey);
    try {
      const tpl = messageTemplates.find(t => (t.type as string) === type) || messageTemplates[0];
      const fallbackLabel =
        type === 'absent' ? 'تنبيه غياب' : type === 'excused' ? 'إشعار غياب بعذر' : 'تذكير سداد';
      const logTypeName = tpl?.name || fallbackLabel;

      await logMessageSent({
        studentId: student.id,
        studentName: student.fullName,
        phone: student.guardianPhone,
        type: logTypeName,
        text: customText
      });

      const url = buildWhatsAppLink(student.guardianPhone, customText);
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setSendingKey(null);
    }
  };

  const handleCopyText = async (rowKey: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(rowKey);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const selectedDayArabic = useMemo(() => getArabicDayName(selectedDate), [selectedDate]);

  // حساب إجمالي العناصر والصفحات للتبويب النشط
  const activeListLength =
    activeTab === 'absent'
      ? absentTodayAttendance.length
      : activeTab === 'excused'
      ? excusedTodayAttendance.length
      : activeTab === 'late'
      ? overdueDues.length
      : filteredLogs.length;

  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStart = (safeCurrentPage - 1) * PAGE_SIZE;
  const pageEnd = pageStart + PAGE_SIZE;

  const paginatedAbsent = useMemo(
    () => absentTodayAttendance.slice(pageStart, pageEnd),
    [absentTodayAttendance, pageStart, pageEnd]
  );
  const paginatedExcused = useMemo(
    () => excusedTodayAttendance.slice(pageStart, pageEnd),
    [excusedTodayAttendance, pageStart, pageEnd]
  );
  const paginatedOverdue = useMemo(
    () => overdueDues.slice(pageStart, pageEnd),
    [overdueDues, pageStart, pageEnd]
  );
  const paginatedLogs = useMemo(
    () => filteredLogs.slice(pageStart, pageEnd),
    [filteredLogs, pageStart, pageEnd]
  );

  const getGroupSchedule12h = (group?: Group): string => {
    if (!group || !group.startTime) return '';
    return `${formatTime12h(group.startTime)} - ${formatTime12h(group.endTime)}`;
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full max-w-full overflow-x-clip">
      
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">إشعارات ورسائل أولياء الأمور عبر واتساب</h2>
            <p className="text-xs text-[#8C6D53]">
              توليد رسائل فورية مجهزة بروابط wa.me مباشرة دون الحاجة لحفظ الأرقام بالهاتف
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            {/* اختيار التاريخ لتنبيهات الغياب والأعذار */}
            <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF] text-xs">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#8C6D53] shrink-0" />
                <span className="font-bold text-[#4A2F18]">التاريخ ({selectedDayArabic}):</span>
              </div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent font-bold text-[#4A2F18] focus:outline-hidden cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-[#F6EEE4] p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('absent')}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'absent' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                الغياب ({absentTodayAttendance.length})
              </button>
              <button
                onClick={() => setActiveTab('excused')}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'excused' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                بعذر ({excusedTodayAttendance.length})
              </button>
              <button
                onClick={() => setActiveTab('late')}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'late' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                المتأخرون ({overdueDues.length})
              </button>
              <button
                onClick={() => setActiveTab('logs')}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'logs' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                السجل ({filteredLogs.length})
              </button>
            </div>
          </div>
        </div>

        {/* شريط بحث سريع */}
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-[#8C6D53]" />
          <input
            type="text"
            placeholder="بحث باسم الطالب أو رقم ولي الأمر..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5]"
          />
        </div>
      </div>

      {/* Top Pagination Bar */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-2.5 rounded-xl border border-[#E8DCCF] flex items-center justify-between text-xs">
          <span className="text-[#8C6D53] font-bold tabular-nums">
            عرض {pageStart + 1} - {Math.min(pageEnd, activeListLength)} من {activeListLength}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span>السابق</span>
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-[#4A2F18] text-white font-bold tabular-nums text-[11px]">
              {safeCurrentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <span>التالي</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Tab 1: Absent Students Queue */}
      {activeTab === 'absent' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب الغائبين ليوم {selectedDayArabic} ({selectedDate})
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              الغياب بعذر متاح في تبويب «بعذر»
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {paginatedAbsent.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد حالات غياب غير مبررة مسجلة في هذا التاريخ.
              </div>
            ) : (
              paginatedAbsent.map(att => {
                const student = studentsMap.get(att.studentId);
                if (!student) return null;

                const groupId = att.departmentId === 'tahfeez' ? student.tahfeezGroupId : student.tarbawiGroupId;
                const groupObj = groupId ? groupsMap.get(groupId) : undefined;
                const groupName = groupObj?.name || 'الحلقة المعتمدة';
                const branchName = getBranchName(student.branchId || att.branchId);
                const dayName = getArabicDayName(att.date || selectedDate);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;
                const hasSent = hasSentWithKeyword(att.studentId, selectedDate);

                const defaultAbsentTpl =
                  'السلام عليكم ورحمة الله وبركاته 🌿\nولي أمر الطالب/ ـة *{اسم_الطالب}*،\n\nنحيطكم علماً بتسجيل غياب الطالب/ ـة عن الحضور:\n🗓️ *اليوم:* {اليوم}\n📅 *التاريخ:* {التاريخ}\n🏫 *الفرع:* {الفرع}\n📖 *القسم:* {القسم}\n🤍 *المجموعة:* {المجموعة}\n\nنرجو المتابعة وحثه/ها على المواظبة والالتزام.\n*إدارة {اسم_المدرسة}* 🕌';
                const template = messageTemplates.find(t => t.type === 'absent')?.template || defaultAbsentTpl;

                const msgText = generateMessageText(template, {
                  اسم_الطالب: student.fullName,
                  اليوم: dayName,
                  التاريخ: selectedDate,
                  القسم: att.departmentId === 'tahfeez' ? 'قسم التحفيظ' : 'لقاء الجمعة التربوي',
                  المجموعة: groupName,
                  الموعد: getGroupSchedule12h(groupObj),
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName
                });

                const rowKey = `absent_${att.id}`;

                return (
                  <div key={att.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FDFBF9]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span dir="ltr" className="text-[10px] text-[#8C6D53] tabular-nums">
                          ({student.guardianPhone || 'بدون رقم'})
                        </span>
                        <span className="text-[10px] bg-[#F6EEE4] text-[#6D4C3D] px-2 py-0.5 rounded font-bold">
                          {branchName}
                        </span>
                        {hasSent && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                            تم الإرسال مسبقاً
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1.5 bg-[#FBF8F5] p-2.5 rounded-xl border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyText(rowKey, msgText)}
                        title="نسخ نص الرسالة"
                        className="px-3 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                      >
                        {copiedKey === rowKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === rowKey ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      {hasPhone ? (
                        <button
                          type="button"
                          disabled={sendingKey === rowKey}
                          onClick={() => handleSendMessage(rowKey, att.studentId, 'absent', msgText)}
                          className="flex-1 sm:flex-initial px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال واتساب</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-[11px] font-bold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>رقم الهاتف غير مكتمل</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 1.5: Excused Students Queue */}
      {activeTab === 'excused' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب الغائبين بعذر ليوم {selectedDayArabic} ({selectedDate})
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              إشعار قبول العذر ومتابعة استدراك ما فات الطالب
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {paginatedExcused.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد حالات غياب بعذر مسجلة في هذا التاريخ.
              </div>
            ) : (
              paginatedExcused.map(att => {
                const student = studentsMap.get(att.studentId);
                if (!student) return null;

                const groupId = att.departmentId === 'tahfeez' ? student.tahfeezGroupId : student.tarbawiGroupId;
                const groupObj = groupId ? groupsMap.get(groupId) : undefined;
                const groupName = groupObj?.name || 'الحلقة المعتمدة';
                const branchName = getBranchName(student.branchId || att.branchId);
                const dayName = getArabicDayName(att.date || selectedDate);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;
                const hasSent = hasSentWithKeyword(att.studentId, selectedDate);

                const rawReason = (
                  att.excuseReason ||
                  (att as any).excuse_reason ||
                  (att as any).note ||
                  (att as any).reason ||
                  (att as any).excuse ||
                  ''
                ).trim();
                const excuseClause = rawReason ? ` (سبب العذر: ${rawReason})` : '';

                const defaultExcusedTpl =
                  'السلام عليكم ورحمة الله وبركاته 🌿\nولي أمر الطالب/ ـة *{اسم_الطالب}*،\n\nنحيطكم علماً بتسجيل غياب الطالب/ ـة *بعذر مقبول* وفق البيانات التالية:\n🗓️ *اليوم:* {اليوم}\n📅 *التاريخ:* {التاريخ}\n🏫 *الفرع:* {الفرع}\n📖 *القسم:* {القسم}\n🤍 *المجموعة:* {المجموعة}\n📝 *سبب العذر:* {العذر}\n\nنرجو متابعته وحثه/ها على استدراك ما فاته/ها.\n*إدارة {اسم_المدرسة}* 🕌';
                const template =
                  messageTemplates.find(t => (t.type as string) === 'excused')?.template || defaultExcusedTpl;

                const msgText = generateMessageText(template, {
                  اسم_الطالب: student.fullName,
                  اليوم: dayName,
                  التاريخ: selectedDate,
                  القسم: att.departmentId === 'tahfeez' ? 'قسم التحفيظ' : 'لقاء الجمعة التربوي',
                  المجموعة: groupName,
                  الموعد: getGroupSchedule12h(groupObj),
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName,
                  العذر: rawReason || 'عذر مقبول',
                  تفاصيل_العذر: excuseClause
                });

                const rowKey = `excused_${att.id}`;

                return (
                  <div key={att.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FDFBF9]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span dir="ltr" className="text-[10px] text-[#8C6D53] tabular-nums">
                          ({student.guardianPhone || 'بدون رقم'})
                        </span>
                        <span className="text-[10px] bg-[#F6EEE4] text-[#6D4C3D] px-2 py-0.5 rounded font-bold">
                          {branchName}
                        </span>
                        {rawReason && (
                          <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-bold">
                            العذر: {rawReason}
                          </span>
                        )}
                        {hasSent && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                            تم الإرسال مسبقاً
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1.5 bg-[#FBF8F5] p-2.5 rounded-xl border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyText(rowKey, msgText)}
                        title="نسخ نص الرسالة"
                        className="px-3 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                      >
                        {copiedKey === rowKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === rowKey ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      {hasPhone ? (
                        <button
                          type="button"
                          disabled={sendingKey === rowKey}
                          onClick={() => handleSendMessage(rowKey, att.studentId, 'excused', msgText)}
                          className="flex-1 sm:flex-initial px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال واتساب</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-[11px] font-bold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>رقم الهاتف غير مكتمل</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Overdue Fees Queue */}
      {activeTab === 'late' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب المتأخرين في سداد الاشتراكات الشهرية
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              تذكير أولياء الأمور قبل سريان قرار تعليق الحضور
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {paginatedOverdue.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد اشتراكات متأخرة حالياً.
              </div>
            ) : (
              paginatedOverdue.map(due => {
                const student = studentsMap.get(due.studentId);
                if (!student) return null;

                const remaining = due.amount - due.paidAmount;
                const branchName = getBranchName(student.branchId || due.branchId);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;
                const hasSent = hasSentWithKeyword(due.studentId, due.month);

                const defaultLateTpl =
                  'السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب {اسم_الطالب}، نذكركم بسداد متأخرات الاشتراك الشهري لشهر {الشهر} وقيمتها {المبلغ} جنيهاً في {اسم_المدرسة} ({الفرع}). جزاكم الله خيراً.';
                const template = messageTemplates.find(t => t.type === 'late')?.template || defaultLateTpl;

                const msgText = generateMessageText(template, {
                  اسم_الطالب: student.fullName,
                  المبلغ: remaining.toString(),
                  الشهر: due.month,
                  اليوم: selectedDayArabic,
                  التاريخ: selectedDate,
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName
                });

                const rowKey = `late_${due.id}`;

                return (
                  <div key={due.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FDFBF9]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span className="text-xs font-black text-red-700 tabular-nums">
                          متبقي: {remaining} ج (شهر {due.month})
                        </span>
                        <span className="text-[10px] bg-[#F6EEE4] text-[#6D4C3D] px-2 py-0.5 rounded font-bold">
                          {branchName}
                        </span>
                        <span dir="ltr" className="text-[10px] text-[#8C6D53] tabular-nums">
                          ({student.guardianPhone || 'بدون رقم'})
                        </span>
                        {hasSent && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                            تم التذكير مسبقاً
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1.5 bg-[#FBF8F5] p-2.5 rounded-xl border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyText(rowKey, msgText)}
                        title="نسخ نص الرسالة"
                        className="px-3 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                      >
                        {copiedKey === rowKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === rowKey ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      {hasPhone ? (
                        <button
                          type="button"
                          disabled={sendingKey === rowKey}
                          onClick={() => handleSendMessage(rowKey, due.studentId, 'late', msgText)}
                          className="flex-1 sm:flex-initial px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال تنبيه سداد</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-[11px] font-bold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>رقم الهاتف غير مكتمل</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Logs */}
      {activeTab === 'logs' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-bold text-[#4A2F18]">سجل الرسائل وتنبيهات الواتساب</h3>
            <span className="text-[11px] text-[#8C6D53]">
              توثيق عمليات الإرسال بالتوقيت (نظام 12 ساعة) لمنع التكرار
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {paginatedLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد رسائل موثقة بعد.
              </div>
            ) : (
              paginatedLogs.map(log => (
                <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 hover:bg-[#FDFBF9] text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-bold text-[#4A2F18]">
                      <span>{log.studentName}</span>
                      <span dir="ltr" className="text-[10px] text-[#8C6D53] font-normal tabular-nums">({log.phone})</span>
                      <span className="text-[10px] bg-[#F6EEE4] text-[#8C6D53] px-2 py-0.5 rounded font-bold">{log.type}</span>
                    </div>
                    <p className="text-[11px] text-[#8C6D53] mt-1 whitespace-pre-line">{log.text}</p>
                  </div>
                  <div className="text-right sm:text-left text-[#8C6D53] text-[11px] tabular-nums shrink-0 font-semibold">
                    {formatDateTime12h(log.sentAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Bottom Pagination Bar */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-3 rounded-xl border border-[#E8DCCF] flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            disabled={safeCurrentPage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>
          <span className="font-bold text-[#4A2F18] tabular-nums">
            صفحة {safeCurrentPage} من {totalPages}
          </span>
          <button
            type="button"
            disabled={safeCurrentPage >= totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}

    </div>
  );
};
