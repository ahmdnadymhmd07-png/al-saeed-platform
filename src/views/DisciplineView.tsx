import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { DisciplineCase } from '../types';
import { 
  UserCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles,
  Search,
  MessageCircle,
  X,
  RotateCcw
} from 'lucide-react';

interface DisciplineViewProps {
  onOpenWhatsApp?: (studentId: string, caseLevel: number) => void;
}

const normalizeArabicText = (text: string): string =>
  String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

export const DisciplineView: React.FC<DisciplineViewProps> = ({ onOpenWhatsApp }) => {
  const { 
    disciplineCases = [], 
    students = [], 
    groups = [],
    branches = [],
    dues = [], 
    recordGuardianAttendance, 
    adminExceptionalUnban, 
    currentUser, 
    selectedBranchId,
    settings
  } = useApp();

  // حالات البحث والفلترة
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'suspended' | 'resolved'>('open');
  const [levelFilter, setLevelFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  // حالات النوافذ المنبثقة
  const [activeCaseForGuardian, setActiveCaseForGuardian] = useState<DisciplineCase | null>(null);
  const [guardianName, setGuardianName] = useState('');
  const [guardianNotes, setGuardianNotes] = useState('');

  const [activeCaseForAdminUnban, setActiveCaseForAdminUnban] = useState<DisciplineCase | null>(null);
  const [adminUnbanReason, setAdminUnbanReason] = useState('');

  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setFeedbackNotice(msg);
    setTimeout(() => setFeedbackNotice(null), 4500);
  };

  // الأشهر المتاحة في سجل الانضباط للفلترة
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    disciplineCases.forEach((c) => {
      if (selectedBranchId !== 'all' && c.branchId !== selectedBranchId) return;
      if (c.month) set.add(c.month);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [disciplineCases, selectedBranchId]);

  // إحصائيات سريعة حسب الفرع المختار
  const branchStats = useMemo(() => {
    const branchCases = disciplineCases.filter(
      (c) => selectedBranchId === 'all' || c.branchId === selectedBranchId
    );
    return {
      total: branchCases.length,
      open: branchCases.filter((c) => c.status === 'open').length,
      suspended: branchCases.filter((c) => c.status === 'suspended').length,
      resolved: branchCases.filter((c) => c.status !== 'open' && c.status !== 'suspended').length,
    };
  }, [disciplineCases, selectedBranchId]);

  // تصفية وترتيب الحالات (المفتوحة أولاً ثم الأحدث)
  const filteredCases = useMemo(() => {
    const qNorm = normalizeArabicText(searchQuery);
    const rawQ = searchQuery.trim();

    return disciplineCases
      .filter((c) => {
        if (selectedBranchId !== 'all' && c.branchId !== selectedBranchId) return false;

        if (statusFilter === 'open' && c.status !== 'open') return false;
        if (statusFilter === 'suspended' && c.status !== 'suspended') return false;
        if (statusFilter === 'resolved' && (c.status === 'open' || c.status === 'suspended')) return false;

        if (levelFilter !== 'all' && String(c.level) !== levelFilter) return false;
        if (monthFilter !== 'all' && c.month !== monthFilter) return false;

        if (rawQ) {
          const student = students.find((s) => s.id === c.studentId);
          const nameMatch = student ? normalizeArabicText(student.fullName).includes(qNorm) : false;
          const phoneMatch = student?.guardianPhone ? student.guardianPhone.includes(rawQ) : false;
          const noteMatch = c.note ? normalizeArabicText(c.note).includes(qNorm) : false;
          if (!nameMatch && !phoneMatch && !noteMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // الحالات المفتوحة تظهر أولاً
        const aPriority = a.status === 'open' ? 0 : a.status === 'suspended' ? 1 : 2;
        const bPriority = b.status === 'open' ? 0 : b.status === 'suspended' ? 1 : 2;
        if (aPriority !== bPriority) return aPriority - bPriority;
        return b.month.localeCompare(a.month);
      });
  }, [disciplineCases, students, selectedBranchId, statusFilter, levelFilter, monthFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'open' || levelFilter !== 'all' || monthFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('open');
    setLevelFilter('all');
    setMonthFilter('all');
  };

  // توثيق حضور ولي الأمر
  const handleRecordGuardian = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseForGuardian || !guardianName.trim()) return;

    recordGuardianAttendance(activeCaseForGuardian.id, guardianName.trim(), guardianNotes.trim());
    setActiveCaseForGuardian(null);
    setGuardianName('');
    setGuardianNotes('');
    showNotice('تم توثيق حضور ولي الأمر بنجاح، ورفع المنع عن الطالب ومتابعة الالتزام.');
  };

  // الرفع الاستثنائي بقرار المدير
  const handleAdminOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseForAdminUnban || !adminUnbanReason.trim()) return;

    adminExceptionalUnban(activeCaseForAdminUnban.id, adminUnbanReason.trim());
    setActiveCaseForAdminUnban(null);
    setAdminUnbanReason('');
    showNotice('تم رفع المنع استثنائياً بقرار من إدارة المدرسة وتوثيق ذلك في سجل العمليات الرقابي.');
  };

  // بيانات الطالب والغرامة للحالة المفتوحة في نافذة ولي الأمر
  const selectedGuardianStudent = activeCaseForGuardian
    ? students.find((s) => s.id === activeCaseForGuardian.studentId)
    : null;
  const selectedGuardianFineDue = activeCaseForGuardian?.fineDueId
    ? dues.find((d) => d.id === activeCaseForGuardian.fineDueId)
    : null;
  const isSelectedFineUnpaid =
    activeCaseForGuardian && activeCaseForGuardian.level >= 2 && selectedGuardianFineDue?.status !== 'paid';

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">شؤون الانضباط ومتابعة الغياب التراكمي</h2>
            <p className="text-xs text-[#8C6D53]">
              متابعة حدود الغياب المعتمدة ({settings?.absenceThresholds?.level1} حصص: استدعاء • {settings?.absenceThresholds?.level2} حصص: غرامة {settings?.absenceFineAmount} ج • {settings?.absenceThresholds?.level3} حصص: فصل مؤقت {settings?.suspensionMonths} شهر)
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200">
              ممنوعون حالياً: {branchStats.open}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200">
              فصل مؤقت: {branchStats.suspended}
            </span>
          </div>
        </div>

        {/* 3 Discipline Threshold Explanation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          
          <div className="p-3 bg-orange-50/80 border border-orange-200 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-orange-900">المستوى الأول ({settings?.absenceThresholds?.level1} حصص غياب)</span>
              <span className="text-[10px] bg-orange-200 text-orange-900 px-1.5 py-0.5 rounded font-bold">إنذار أول</span>
            </div>
            <p className="text-[11px] text-orange-800 mt-1 leading-relaxed">
              فتح استدعاء لولي الأمر، إرسال واتساب، وتعليق دخول الحلقات حتى تسجيل حضور ولي الأمر وتعهده.
            </p>
          </div>

          <div className="p-3 bg-red-50/80 border border-red-200 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-red-900">المستوى الثاني ({settings?.absenceThresholds?.level2} حصص غياب)</span>
              <span className="text-[10px] bg-red-200 text-red-900 px-1.5 py-0.5 rounded font-bold">غرامة + منع</span>
            </div>
            <p className="text-[11px] text-red-800 mt-1 leading-relaxed">
              إضافة غرامة {settings?.absenceFineAmount} ج على الحساب المالي، ولا يرفع المنع إلا بحضور ولي الأمر وسداد الغرامة.
            </p>
          </div>

          <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-purple-900">المستوى الثالث ({settings?.absenceThresholds?.level3} حصص غياب)</span>
              <span className="text-[10px] bg-purple-200 text-purple-900 px-1.5 py-0.5 rounded font-bold">فصل مؤقت</span>
            </div>
            <p className="text-[11px] text-purple-800 mt-1 leading-relaxed">
              فصل مؤقت لمدة {settings?.suspensionMonths} شهر؛ يختفي من كشوف التحضير، وتتوقف الاستحقاقات، ويُحسب تاريخ العودة.
            </p>
          </div>

        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[#FFFFFF] p-3.5 rounded-2xl border border-[#E8DCCF] shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 absolute right-3 top-2 text-[#8C6D53]" />
          <input
            type="text"
            placeholder="بحث باسم الطالب، هاتف ولي الأمر، أو ملاحظات الحالة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-9 py-1.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] focus:outline-hidden focus:border-[#4A2F18]"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full py-1.5 px-2.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
          >
            <option value="open">الحالات المفتوحة فقط ({branchStats.open})</option>
            <option value="suspended">المفصولون مؤقتاً ({branchStats.suspended})</option>
            <option value="resolved">الحالات المغلقة / المسوّاة ({branchStats.resolved})</option>
            <option value="all">جميع السجلات ({branchStats.total})</option>
          </select>
        </div>

        <div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as any)}
            className="w-full py-1.5 px-2.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium"
          >
            <option value="all">كل مستويات الانضباط</option>
            <option value="1">المستوى 1 (إنذار واستدعاء)</option>
            <option value="2">المستوى 2 (غرامة مالية)</option>
            <option value="3">المستوى 3 (فصل مؤقت)</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full py-1.5 px-2.5 rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium tabular-nums"
          >
            <option value="all">كل الأشهر</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              title="إعادة ضبط الفلاتر"
              className="p-2 rounded-lg bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {feedbackNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      {/* Discipline Cases Table */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#4A2F18]">
            {statusFilter === 'open'
              ? 'سجل حالات الانضباط والمنع المفتوحة'
              : statusFilter === 'suspended'
              ? 'سجل حالات الفصل المؤقت'
              : statusFilter === 'resolved'
              ? 'سجل حالات الانضباط المغلقة والمسوّاة'
              : 'السجل الكامل لحالات الانضباط'}
          </h3>
          <span className="text-[11px] font-bold text-[#8C6D53]">
            عدد النتائج المعروضة: {filteredCases.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E8DCCF] text-[#8C6D53] font-bold">
                <th className="py-3 px-4">الطالب والحلقة</th>
                <th className="py-3 px-3">الشهر</th>
                <th className="py-3 px-3">المستوى والغياب</th>
                <th className="py-3 px-3">الغرامة المستحقة</th>
                <th className="py-3 px-3">حالة الإجراء</th>
                <th className="py-3 px-3">التفاصيل والملاحظات</th>
                <th className="py-3 px-4 text-center">إجراءات المتابعة ورفع المنع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DCCF]">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#8C6D53]">
                    {hasActiveFilters
                      ? 'لا توجد حالات انضباط مطابقة لخيارات البحث أو الفلترة الحالية.'
                      : 'سجل الانضباط نظيف، لا توجد حالات استدعاء أو منع مفتوحة حالياً.'}
                  </td>
                </tr>
              ) : (
                filteredCases.map(c => {
                  const student = students.find(s => s.id === c.studentId);
                  const group = groups.find(g => g.id === student?.tahfeezGroupId);
                  const branch = branches.find(b => b.id === c.branchId);
                  const fineDue = dues.find(d => d.id === c.fineDueId);
                  const isFinePaid = fineDue?.status === 'paid';

                  return (
                    <tr key={c.id} className="hover:bg-[#FDFBF9] transition">
                      
                      <td className="py-3 px-4">
                        <span className="font-bold text-[#4A2F18] block">{student?.fullName || 'طالب غير معروف'}</span>
                        <span className="text-[10px] text-[#8C6D53] block mt-0.5">
                          {group?.name || 'بدون حلقة'} {selectedBranchId === 'all' && branch ? `• ${branch.name}` : ''}
                        </span>
                        <span className="text-[10px] text-[#8C6D53] tabular-nums dir-ltr block text-right">
                          {student?.guardianPhone}
                        </span>
                      </td>

                      <td className="py-3 px-3 font-semibold text-[#4A2F18] tabular-nums">
                        {c.month}
                      </td>

                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          c.level === 3 ? 'bg-purple-100 text-purple-900' :
                          c.level === 2 ? 'bg-red-100 text-red-900' :
                          'bg-orange-100 text-orange-900'
                        }`}>
                          مستوى {c.level} ({c.absenceCount} غياب)
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        {c.level >= 2 ? (
                          <div className="flex items-center gap-1.5 font-bold">
                            <span className="tabular-nums">{fineDue?.amount ?? settings?.absenceFineAmount ?? 50} ج</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              isFinePaid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {isFinePaid ? 'مسددة' : 'مستحقة'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#8C6D53] text-[11px]">بدون غرامة</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-block ${
                          c.status === 'open' ? 'bg-red-50 text-red-700 border border-red-200' :
                          c.status === 'suspended' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                          'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {c.status === 'open' ? 'ممنوع من الدخول' :
                           c.status === 'suspended' ? `فصل حتى ${c.suspendedTo || 'نهاية المدة'}` :
                           c.status === 'guardian_attended' ? 'حضر ولي الأمر' : 'مغلقة'}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-[#8C6D53] text-[11px] max-w-xs">
                        <span className="line-clamp-2" title={c.note}>
                          {c.note || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          
                          {/* WhatsApp Notification Button */}
                          {onOpenWhatsApp && c.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => onOpenWhatsApp(c.studentId, c.level)}
                              title="إرسال إشعار استدعاء/انضباط عبر واتساب"
                              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg transition cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Record Guardian Attendance Button */}
                          {c.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCaseForGuardian(c);
                                setGuardianName('');
                                setGuardianNotes('');
                              }}
                              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold transition shadow-xs cursor-pointer flex items-center gap-1"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>توثيق حضور ولي الأمر</span>
                            </button>
                          )}

                          {/* Admin Exceptional Override Button */}
                          {currentUser?.role === 'admin' && c.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCaseForAdminUnban(c);
                                setAdminUnbanReason('');
                              }}
                              className="px-2 py-1 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-lg text-[11px] font-bold transition cursor-pointer"
                              title="رفع المنع استثنائياً بقرار المدير"
                            >
                              رفع استثنائي
                            </button>
                          )}

                          {c.status !== 'open' && (
                            <span className="text-[11px] text-[#8C6D53]">لا يوجد إجراء مطلوب</span>
                          )}

                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Guardian Modal */}
      {activeCaseForGuardian && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-4 overflow-y-auto pt-10 sm:pt-4">
          <div className="bg-[#FFFFFF] w-full max-w-md rounded-2xl border border-[#E8DCCF] shadow-xl overflow-hidden my-auto">
            <div className="bg-[#4A2F18] p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">تسجيل حضور ولي الأمر لرفع الاستدعاء</h3>
                {selectedGuardianStudent && (
                  <p className="text-[11px] text-[#D8C3AE] mt-0.5">
                    الطالب: {selectedGuardianStudent.fullName}
                  </p>
                )}
              </div>
              <button onClick={() => setActiveCaseForGuardian(null)} className="text-white hover:text-red-200 font-bold p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordGuardian} className="p-5 space-y-4 text-xs">
              {isSelectedFineUnpaid && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold block">تنبيه: توجد غرامة انضباط غير مسددة ({selectedGuardianFineDue?.amount ?? settings?.absenceFineAmount ?? 50} ج)</span>
                    <span className="text-[11px]">يرجى التأكد من توجيه ولي الأمر لسداد الغرامة في التحصيل المالي وفق اللائحة.</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  اسم الحاضر من أولياء الأمور <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد محمد الشافعي (الوالد)"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  تعهد ولي الأمر وملاحظات المقابلة
                </label>
                <textarea
                  rows={3}
                  value={guardianNotes}
                  onChange={(e) => setGuardianNotes(e.target.value)}
                  placeholder="تمت مناقشة أسباب الغياب وتعهد بالمتابعة والالتزام بمواعيد الحلقات..."
                  className="w-full p-2.5 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setActiveCaseForGuardian(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد الحضور ورفع المنع</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Override Modal */}
      {activeCaseForAdminUnban && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-4 overflow-y-auto pt-10 sm:pt-4">
          <div className="bg-[#FFFFFF] w-full max-w-md rounded-2xl border border-[#E8DCCF] shadow-xl overflow-hidden my-auto">
            <div className="bg-red-800 p-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">رفع المنع استثنائياً بقرار المدير (سجل رقابي)</h3>
              <button onClick={() => setActiveCaseForAdminUnban(null)} className="text-white hover:text-red-200 font-bold p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdminOverride} className="p-5 space-y-4 text-xs">
              <p className="text-red-700 bg-red-50 p-2.5 rounded-lg border border-red-200 font-medium leading-relaxed">
                تنبيه: المدير وحده يملك صلاحية رفع المنع استثنائياً مع كتابة السبب، وسيتم تدوين هذا الإجراء في سجل العمليات الرقابي (Audit Log).
              </p>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  السبب الإداري المعتمد للاستثناء <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={adminUnbanReason}
                  onChange={(e) => setAdminUnbanReason(e.target.value)}
                  placeholder="اكتب سبب الاستثناء وظروف الطالب الخاصة..."
                  className="w-full p-2.5 text-xs rounded-xl border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setActiveCaseForAdminUnban(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                >
                  تأكيد الرفع وتوثيق القرار
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
