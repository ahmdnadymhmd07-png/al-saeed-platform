import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Send, 
  Calendar,
  Search,
  AlertCircle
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
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState('');

  // دالة مساعدة لجلب اسم الفرع الخاص بالطالب أو السجل
  const getBranchName = (branchId?: string) => {
    if (!branchId) return 'الفرع الرئيسي';
    return branches.find(b => b.id === branchId)?.name || 'الفرع الرئيسي';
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

  // دالة مساعدة لمطابقة البحث بالاسم (مع تطبيع الهمزات) أو رقم الهاتف
  const matchesStudentSearch = (name?: string, phone?: string): boolean => {
    const q = normalizeArabicSearch(searchQuery);
    if (!q) return true;
    const nameMatch = normalizeArabicSearch(name || '').includes(q);
    const phoneMatch = String(phone || '').includes(searchQuery.trim());
    return nameMatch || phoneMatch;
  };

  // Find students absent on selectedDate
  const absentTodayAttendance = useMemo(() => {
    return studentAttendance.filter(a => {
      if (a.date !== selectedDate) return false;
      if (a.status !== 'absent') return false;
      if (selectedBranchId !== 'all' && a.branchId !== selectedBranchId) return false;
      if (searchQuery.trim()) {
        const st = students.find(s => s.id === a.studentId);
        if (!matchesStudentSearch(st?.fullName, st?.guardianPhone)) return false;
      }
      return true;
    });
  }, [studentAttendance, selectedDate, selectedBranchId, searchQuery, students]);

  // Find students excused on selectedDate
  const excusedTodayAttendance = useMemo(() => {
    return studentAttendance.filter(a => {
      if (a.date !== selectedDate) return false;
      if (a.status !== 'excused') return false;
      if (selectedBranchId !== 'all' && a.branchId !== selectedBranchId) return false;
      if (searchQuery.trim()) {
        const st = students.find(s => s.id === a.studentId);
        if (!matchesStudentSearch(st?.fullName, st?.guardianPhone)) return false;
      }
      return true;
    });
  }, [studentAttendance, selectedDate, selectedBranchId, searchQuery, students]);

  // Find overdue dues
  const overdueDues = useMemo(() => {
    return dues.filter(d => {
      if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return false;
      if (d.status === 'paid') return false;
      if (d.kind !== 'subscription') return false;
      if (searchQuery.trim()) {
        const st = students.find(s => s.id === d.studentId);
        if (!matchesStudentSearch(st?.fullName, st?.guardianPhone)) return false;
      }
      return true;
    });
  }, [dues, selectedBranchId, searchQuery, students]);

  // Filter logs by branch & search
  const filteredLogs = useMemo(() => {
    return messageLogs.filter(log => {
      if (selectedBranchId !== 'all') {
        const st = students.find(s => s.id === log.studentId);
        if (st && st.branchId !== selectedBranchId) return false;
      }
      if (searchQuery.trim()) {
        if (!matchesStudentSearch(log.studentName, log.phone)) return false;
      }
      return true;
    });
  }, [messageLogs, selectedBranchId, searchQuery, students]);

  // Handle single send
  const handleSendMessage = async (
    studentId: string,
    type: 'absent' | 'excused' | 'late',
    customText: string
  ) => {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.guardianPhone) return;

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
  };

  const selectedDayArabic = useMemo(() => getArabicDayName(selectedDate), [selectedDate]);

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">إشعارات ورسائل أولياء الأمور عبر واتساب</h2>
            <p className="text-xs text-[#8C6D53]">
              توليد رسائل فورية مجهزة بروابط wa.me مباشرة دون الحاجة لحفظ الأرقام بالهاتف (يدعم {'{اليوم}'} و{'{الفرع}'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* اختيار التاريخ لتنبيهات الغياب والأعذار */}
            <div className="flex items-center gap-1.5 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF] text-xs">
              <Calendar className="w-4 h-4 text-[#8C6D53]" />
              <span className="font-bold text-[#4A2F18]">التاريخ ({selectedDayArabic}):</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent font-bold text-[#4A2F18] focus:outline-hidden cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-[#F6EEE4] p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('absent')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'absent' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                تنبيهات الغياب ({absentTodayAttendance.length})
              </button>
              <button
                onClick={() => setActiveTab('excused')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'excused' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                الغياب بعذر ({excusedTodayAttendance.length})
              </button>
              <button
                onClick={() => setActiveTab('late')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'late' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                المتأخرون مالياً ({overdueDues.length})
              </button>
              <button
                onClick={() => setActiveTab('logs')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  activeTab === 'logs' ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D]'
                }`}
              >
                سجل الرسائل ({filteredLogs.length})
              </button>
            </div>
          </div>
        </div>

        {/* شريط بحث سريع */}
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute right-3 top-2 text-[#8C6D53]" />
          <input
            type="text"
            placeholder="بحث باسم الطالب أو رقم ولي الأمر..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-9 py-1.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
          />
        </div>
      </div>

      {/* Tab 1: Absent Students Queue */}
      {activeTab === 'absent' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب الغائبين ليوم {selectedDayArabic} ({selectedDate})
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              الغياب بعذر متاح في تبويب «الغياب بعذر»
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {absentTodayAttendance.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد حالات غياب غير مبررة مسجلة في هذا التاريخ.
              </div>
            ) : (
              absentTodayAttendance.map(att => {
                const student = students.find(s => s.id === att.studentId);
                if (!student) return null;

                const groupId = att.departmentId === 'tahfeez' ? student.tahfeezGroupId : student.tarbawiGroupId;
                const groupName = groups.find(g => g.id === groupId)?.name || 'الحلقة المعتمدة';
                const branchName = getBranchName(student.branchId || att.branchId);
                const dayName = getArabicDayName(att.date || selectedDate);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;

                const hasSent = messageLogs.some(
                  l => l.studentId === att.studentId && l.text.includes(selectedDate)
                );

                const defaultAbsentTpl =
                  'السلام عليكم ورحمة الله وبركاته 🌿\nولي أمر الطالب/ ـة *{اسم_الطالب}*،\n\nنحيطكم علماً بتسجيل غياب الطالب/ ـة عن الحضور:\n🗓️ *اليوم:* {اليوم}\n📅 *التاريخ:* {التاريخ}\n🏫 *الفرع:* {الفرع}\n📖 *القسم:* {القسم}\n🤍 *المجموعة:* {المجموعة}\n\nنرجو المتابعة وحثه/ها على المواظبة والالتزام.\n*إدارة {اسم_المدرسة}* 🕌';
                const template = messageTemplates.find(t => t.type === 'absent')?.template || defaultAbsentTpl;

                const msgText = generateMessageText(template, {
                  اسم_الطالب: student.fullName,
                  اليوم: dayName,
                  التاريخ: selectedDate,
                  القسم: att.departmentId === 'tahfeez' ? 'قسم التحفيظ' : 'لقاء الجمعة التربوي',
                  المجموعة: groupName,
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName
                });

                return (
                  <div key={att.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FDFBF9]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span className="text-[10px] text-[#8C6D53] tabular-nums dir-ltr">
                          ({student.guardianPhone || 'بدون رقم'})
                        </span>
                        <span className="text-[10px] bg-[#F6EEE4] text-[#6D4C3D] px-2 py-0.5 rounded font-bold">
                          {branchName}
                        </span>
                        {hasSent && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                            تم فتح الرابط مسبقاً
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1 bg-[#FBF8F5] p-2 rounded-lg border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasPhone ? (
                        <button
                          onClick={() => handleSendMessage(att.studentId, 'absent', msgText)}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال واتساب (wa.me)</span>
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
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب الغائبين بعذر ليوم {selectedDayArabic} ({selectedDate})
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              إشعار قبول العذر ومتابعة استدراك ما فات الطالب
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {excusedTodayAttendance.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد حالات غياب بعذر مسجلة في هذا التاريخ.
              </div>
            ) : (
              excusedTodayAttendance.map(att => {
                const student = students.find(s => s.id === att.studentId);
                if (!student) return null;

                const groupId = att.departmentId === 'tahfeez' ? student.tahfeezGroupId : student.tarbawiGroupId;
                const groupName = groups.find(g => g.id === groupId)?.name || 'الحلقة المعتمدة';
                const branchName = getBranchName(student.branchId || att.branchId);
                const dayName = getArabicDayName(att.date || selectedDate);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;

                const hasSent = messageLogs.some(
                  l => l.studentId === att.studentId && l.text.includes(selectedDate)
                );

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
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName,
                  العذر: rawReason || 'عذر مقبول',
                  تفاصيل_العذر: excuseClause
                });

                return (
                  <div key={att.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FDFBF9]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span className="text-[10px] text-[#8C6D53] tabular-nums dir-ltr">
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
                            تم فتح الرابط مسبقاً
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1 bg-[#FBF8F5] p-2 rounded-lg border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasPhone ? (
                        <button
                          onClick={() => handleSendMessage(att.studentId, 'excused', msgText)}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال واتساب (wa.me)</span>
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
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#4A2F18]">
              قائمة الطلاب المتأخرين في سداد الاشتراكات الشهرية
            </h3>
            <span className="text-[11px] text-[#8C6D53]">
              تذكير أولياء الأمور قبل سريان قرار تعليق الحضور
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {overdueDues.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد اشتراكات متأخرة حالياً.
              </div>
            ) : (
              overdueDues.map(due => {
                const student = students.find(s => s.id === due.studentId);
                if (!student) return null;

                const remaining = due.amount - due.paidAmount;
                const branchName = getBranchName(student.branchId || due.branchId);
                const hasPhone = formatEgyptPhoneForWhatsApp(student.guardianPhone).length >= 11;

                const defaultLateTpl =
                  'السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب {اسم_الطالب}، نذكركم بسداد متأخرات الاشتراك الشهري لشهر {الشهر} وقيمتها {المبلغ} جنيهاً في {اسم_المدرسة} ({الفرع}). جزاكم الله خيراً.';
                const template = messageTemplates.find(t => t.type === 'late')?.template || defaultLateTpl;

                const msgText = generateMessageText(template, {
                  اسم_الطالب: student.fullName,
                  المبلغ: remaining.toString(),
                  الشهر: due.month,
                  الفرع: branchName,
                  اسم_المدرسة: settings.schoolName
                });

                return (
                  <div key={due.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FDFBF9]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#4A2F18]">{student.fullName}</span>
                        <span className="text-xs font-black text-red-700 tabular-nums">
                          متبقي: {remaining} ج (شهر {due.month})
                        </span>
                        <span className="text-[10px] bg-[#F6EEE4] text-[#6D4C3D] px-2 py-0.5 rounded font-bold">
                          {branchName}
                        </span>
                        <span className="text-[10px] text-[#8C6D53] tabular-nums dir-ltr">
                          ({student.guardianPhone || 'بدون رقم'})
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8C6D53] mt-1 bg-[#FBF8F5] p-2 rounded-lg border border-[#E8DCCF]/60 max-w-2xl whitespace-pre-line">
                        "{msgText}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasPhone ? (
                        <button
                          onClick={() => handleSendMessage(due.studentId, 'late', msgText)}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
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
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#4A2F18]">سجل الرسائل وتنبيهات الواتساب</h3>
            <span className="text-[11px] text-[#8C6D53]">
              توثيق عمليات الإرسال لمنع التكرار
            </span>
          </div>

          <div className="divide-y divide-[#E8DCCF]">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C6D53]">
                لا توجد رسائل موثقة بعد.
              </div>
            ) : (
              filteredLogs.map(log => (
                <div key={log.id} className="p-4 flex items-center justify-between gap-4 hover:bg-[#FDFBF9] text-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-bold text-[#4A2F18]">
                      <span>{log.studentName}</span>
                      <span className="text-[10px] text-[#8C6D53] font-normal tabular-nums dir-ltr">({log.phone})</span>
                      <span className="text-[10px] bg-[#F6EEE4] text-[#8C6D53] px-2 py-0.5 rounded font-bold">{log.type}</span>
                    </div>
                    <p className="text-[11px] text-[#8C6D53] mt-1 whitespace-pre-line">{log.text}</p>
                  </div>
                  <div className="text-left text-[#8C6D53] text-[11px] tabular-nums shrink-0">
                    {new Date(log.sentAt).toLocaleString('ar-EG')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

    </div>
  );
};
