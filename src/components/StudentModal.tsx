import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import {
  User,
  Calendar,
  DollarSign,
  Award,
  AlertTriangle,
  FileText,
  ShieldAlert,
  Printer,
  PhoneCall
} from 'lucide-react';

interface StudentModalProps {
  student: Student | null;
  onClose: () => void;
  onPrintAdmissionSlip: (student: Student) => void;
}

const formatTime12h = (timeStr?: string): string => {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  const parts = trimmed.split(':');
  if (parts.length < 2) return trimmed;
  const hours = Number(parts[0]);
  const minutes = parts[1].slice(0, 2);
  if (Number.isNaN(hours)) return trimmed;
  const period = hours >= 12 ? 'م' : 'ص';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${period}`;
};

// توحيد الحروف العربية لتجنب أخطاء مطابقة أسماء الإخوة (أ/إ/آ -> ا ، ة -> ه)
const normalizeArabicName = (name: string): string => {
  return String(name || '')
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
};

export const StudentModal: React.FC<StudentModalProps> = ({ student, onClose, onPrintAdmissionSlip }) => {
  const {
    students = [],
    branches = [],
    groups = [],
    teachers = [],
    studentAttendance = [],
    dues = [],
    payments = [],
    rewardGrants = [],
    disciplineCases = [],
    studentNotes = [],
    addStudentNote,
    checkStudentBan,
    getStudentAbsenceCountThisMonth,
    getStudentPoints
  } = useApp();

  const [activeTab, setActiveTab] = useState<'info' | 'attendance' | 'finance' | 'points' | 'discipline' | 'notes'>('info');
  const [noteType, setNoteType] = useState<'appearance' | 'behavior' | 'guardian_contact'>('behavior');
  const [noteText, setNoteText] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // إعادة ضبط التبويب الافتراضي عند اختيار طالب آخر
  useEffect(() => {
    if (student?.id) {
      setActiveTab('info');
      setNoteText('');
      setIsSavingNote(false);
    }
  }, [student?.id]);

  // إغلاق المودال بمفتاح Escape
  useEffect(() => {
    if (!student) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [student, onClose]);

  // البحث الدقيق عن أشقاء الطالب برقم الهاتف أو التطابق التام لاسم الأب والجد
  const siblings = useMemo(() => {
    if (!student) return [];
    const cleanPhone = student.guardianPhone ? student.guardianPhone.replace(/\D/g, '').slice(-9) : '';
    const nameParts = normalizeArabicName(student.fullName).split(' ').filter(Boolean);
    const fatherFullChain = nameParts.length >= 3 ? nameParts.slice(1).join(' ') : '';

    return students.filter(s => {
      if (s.id === student.id) return false;
      if (s.status === 'left' || s.status === 'dropped') return false;

      const sPhone = s.guardianPhone ? s.guardianPhone.replace(/\D/g, '').slice(-9) : '';
      const isPhoneMatch = cleanPhone.length >= 9 && sPhone === cleanPhone;

      const sNameParts = normalizeArabicName(s.fullName).split(' ').filter(Boolean);
      const sFatherFullChain = sNameParts.length >= 3 ? sNameParts.slice(1).join(' ') : '';
      const isNameMatch = fatherFullChain.length >= 6 && sFatherFullChain === fatherFullChain;

      return isPhoneMatch || isNameMatch || Boolean(student.familyId && s.familyId === student.familyId);
    });
  }, [student, students]);

  // فرز السجلات من الأحدث للأقدم داخل useMemo لمنع إعادة الحساب عند الكتابة في الملاحظات
  const studentAttHistory = useMemo(() => {
    if (!student) return [];
    return studentAttendance
      .filter(a => a.studentId === student.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 20);
  }, [student, studentAttendance]);

  const studentDuesHistory = useMemo(() => {
    if (!student) return [];
    return dues
      .filter(d => d.studentId === student.id)
      .sort((a, b) => (b.month || '').localeCompare(a.month || ''));
  }, [student, dues]);

  const studentPaymentsHistory = useMemo(() => {
    if (!student) return [];
    return payments
      .filter(p => p.studentId === student.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [student, payments]);

  const studentGrantsHistory = useMemo(() => {
    if (!student) return [];
    return rewardGrants.filter(g => g.studentId === student.id);
  }, [student, rewardGrants]);

  const studentDisciplineHistory = useMemo(() => {
    if (!student) return [];
    return disciplineCases.filter(c => c.studentId === student.id);
  }, [student, disciplineCases]);

  const studentNotesList = useMemo(() => {
    if (!student) return [];
    return studentNotes
      .filter(n => n.studentId === student.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [student, studentNotes]);

  if (!student) return null;

  const banInfo = checkStudentBan(student.id);
  const absenceCount = getStudentAbsenceCountThisMonth(student.id);
  const points = getStudentPoints(student.id);

  const branchName = branches.find(b => b.id === student.branchId)?.name || 'غير محدد';
  const tahfeezGrp = groups.find(g => g.id === student.tahfeezGroupId);
  const tarbawiGrp = groups.find(g => g.id === student.tarbawiGroupId);
  const tahfeezTeacherName = teachers.find(t => t.id === tahfeezGrp?.teacherId)?.fullName || '—';
  const tarbawiTeacherName = teachers.find(t => t.id === tarbawiGrp?.teacherId)?.fullName || '—';

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed || isSavingNote) return;
    setIsSavingNote(true);
    try {
      await addStudentNote(student.id, noteType, trimmed);
      setNoteText('');
    } finally {
      setIsSavingNote(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
    >
      <div className="bg-[#FFFFFF] w-full max-w-3xl rounded-t-2xl sm:rounded-2xl border border-[#E8DCCF] shadow-2xl overflow-hidden my-0 sm:my-6 max-h-[92vh] sm:max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#4A2F18] p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#B9895B]/30 border border-[#D8C3AE] flex items-center justify-center font-bold text-lg text-white shrink-0">
              {student.fullName.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-black truncate">{student.fullName}</h3>
                {banInfo.isBanned && (
                  <span className="flex items-center gap-1 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                    <ShieldAlert className="w-3 h-3" />
                    <span>ممنوع من الدخول</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-[#D8C3AE] mt-0.5">
                {student.grade} • فرع: {branchName} • تاريخ الالتحاق: <span className="tabular-nums">{student.joinDate}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
            <button
              type="button"
              onClick={() => onPrintAdmissionSlip(student)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B9895B] hover:bg-[#A37549] text-white rounded-lg text-xs font-bold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الاستمارة والشروط</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="text-white hover:text-red-200 text-lg font-bold px-2.5 py-1 rounded-lg bg-white/10 sm:bg-transparent cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {banInfo.isBanned && (
          <div className="bg-red-50 p-3 sm:p-3.5 border-b border-red-200 flex items-center gap-3 text-red-900 text-xs shrink-0">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <span className="font-bold">أسباب المنع من دخول الحلقات والمدرسة:</span>
              <p className="text-[11px] text-red-700 mt-0.5">{banInfo.details}</p>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 bg-[#F6EEE4] p-1.5 border-b border-[#E8DCCF] overflow-x-auto text-xs shrink-0">
          {[
            { id: 'info', label: 'البيانات والمجموعات', icon: User },
            { id: 'attendance', label: `الحضور والغياب (${absenceCount}/16)`, icon: Calendar },
            { id: 'finance', label: 'الاشتراكات والمدفوعات', icon: DollarSign },
            { id: 'points', label: `النقاط والجوائز (${points} ن)`, icon: Award },
            { id: 'discipline', label: 'شؤون الانضباط', icon: AlertTriangle },
            { id: 'notes', label: 'المظهر والسلوك والتواصل', icon: FileText },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap cursor-pointer ${
                  isActive ? 'bg-[#4A2F18] text-white' : 'text-[#6D4C3D] hover:bg-[#EADDCF]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#D8C3AE]' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Contents */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto text-xs space-y-4">
          
          {/* Info Tab */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FBF8F5] p-4 rounded-xl border border-[#E8DCCF]">
                <div>
                  <span className="text-[#8C6D53] block text-[11px]">رقم هاتف ولي الأمر (واتساب):</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span dir="ltr" className="font-bold text-[#4A2F18] tabular-nums">
                      {student.guardianPhone || 'غير مسجل'}
                    </span>
                    {student.guardianPhone && (
                      <a
                        href={`tel:${student.guardianPhone}`}
                        className="text-emerald-700 hover:text-emerald-800 bg-emerald-50 p-1 rounded-md"
                        title="اتصال هاتفي"
                      >
                        <PhoneCall className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-[#8C6D53] block text-[11px]">حالة الطالب الاجتماعية:</span>
                  <span className="font-bold text-[#4A2F18] block mt-0.5">
                    {student.isOrphan ? 'يتيم الأب' : 'غير يتيم'}
                  </span>
                </div>
                <div>
                  <span className="text-[#8C6D53] block text-[11px]">حالة ونظام السداد:</span>
                  <span className="font-bold text-[#4A2F18] block mt-0.5">
                    {student.feeMode === 'exempt' ? 'معفى بالكامل (100%)' :
                     student.feeMode === 'discount' ? `خصم بمبلغ ${student.feeDiscountAmount} ج` :
                     'سداد عادي كامل'}
                  </span>
                </div>
                <div>
                  <span className="text-[#8C6D53] block text-[11px]">ربط الأسرة (خصم الإخوة):</span>
                  <span className="font-bold text-[#4A2F18] block mt-0.5">
                    {siblings.length > 0 ? (
                      <span className="text-emerald-700 font-bold">
                        مرتبط بـ ({siblings.length}) شقيق/ة: {siblings.map(s => `${s.fullName} (${s.grade})`).join('، ')}
                      </span>
                    ) : (
                      'طالب منفرد (لا يوجد أشقاء مسجلون بالنظام)'
                    )}
                  </span>
                </div>
              </div>

              {/* Core Groups */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                  <span className="font-bold text-xs text-[#4A2F18] block">قسم التحفيظ القرآني</span>
                  <div className="mt-2 text-[11px] text-[#6D4C3D] space-y-1">
                    <p>الحلقة: <strong>{tahfeezGrp?.name || 'غير محدد'}</strong></p>
                    <p>المعلم: <strong>{tahfeezTeacherName}</strong></p>
                    <p>
                      المواعيد:{' '}
                      <strong>
                        {tahfeezGrp?.days?.length
                          ? `${tahfeezGrp.days.join('، ')} (${formatTime12h(tahfeezGrp.startTime)} - ${formatTime12h(tahfeezGrp.endTime)})`
                          : '—'}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                  <span className="font-bold text-xs text-[#4A2F18] block">قسم لقاء الجمعة (التربوي)</span>
                  <div className="mt-2 text-[11px] text-[#6D4C3D] space-y-1">
                    <p>المجموعة: <strong>{tarbawiGrp?.name || 'غير محدد'}</strong></p>
                    <p>المشرف التربوي: <strong>{tarbawiTeacherName}</strong></p>
                    <p>
                      المواعيد:{' '}
                      <strong>
                        {tarbawiGrp?.days?.length
                          ? `${tarbawiGrp.days.join('، ')} (${formatTime12h(tarbawiGrp.startTime)} - ${formatTime12h(tarbawiGrp.endTime)})`
                          : '—'}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Attendance Tab */}
          {activeTab === 'attendance' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#4A2F18]">
                <span>سجل الحصص الأخيرة للقسمين (أحدث 20 حصة)</span>
                <span className="tabular-nums">عداد الغياب الشهري: {absenceCount} من 16</span>
              </div>
              {studentAttHistory.length === 0 ? (
                <p className="text-[#8C6D53] text-center py-6 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  لا توجد سجلات حضور أو غياب مسجلة لهذا الطالب بعد.
                </p>
              ) : (
                <div className="divide-y divide-[#E8DCCF] border border-[#E8DCCF] rounded-xl overflow-hidden">
                  {studentAttHistory.map(att => (
                    <div key={att.id} className="p-3 flex items-center justify-between hover:bg-[#FDFBF9]">
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                          att.status === 'present' ? 'bg-emerald-100 text-emerald-800' :
                          att.status === 'absent' ? 'bg-red-100 text-red-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {att.status === 'present' ? 'حاضر' :
                           att.status === 'absent' ? 'غائب' : 'غائب بعذر'}
                        </span>
                        <div>
                          <span className="font-bold text-[#4A2F18]">
                            {att.departmentId === 'tahfeez' ? 'قسم التحفيظ' : 'لقاء الجمعة التربوي'}
                          </span>
                          {att.excuseReason && (
                            <span className="text-[10px] text-amber-800 block">العذر: {att.excuseReason}</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] text-[#8C6D53] tabular-nums shrink-0">{att.date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Finance Tab */}
          {activeTab === 'finance' && (
            <div className="space-y-4">
              <h4 className="font-bold text-xs text-[#4A2F18]">الاستحقاقات الشهرية والغرامات</h4>
              {studentDuesHistory.length === 0 ? (
                <p className="text-[#8C6D53] text-center py-6 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  لا توجد استحقاقات مالية مسجلة على الطالب.
                </p>
              ) : (
                <div className="space-y-2">
                  {studentDuesHistory.map(d => (
                    <div key={d.id} className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#4A2F18]">
                          {d.kind === 'fine' ? 'غرامة انضباط' : `اشتراك شهر ${d.month}`}
                        </span>
                        <div className="text-[10px] text-[#8C6D53] mt-0.5 flex flex-wrap gap-2">
                          <span>الأصل: {Number(d.grossAmount || 0).toLocaleString()} ج</span>
                          {d.orphanDiscount > 0 && <span>خصم أيتام: -{d.orphanDiscount} ج</span>}
                          {d.siblingDiscount > 0 && <span>خصم إخوة: -{d.siblingDiscount} ج</span>}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="font-black text-[#4A2F18] block tabular-nums">{Number(d.amount || 0).toLocaleString()} ج.م</span>
                        <span className={`text-[10px] font-bold ${
                          d.status === 'paid' ? 'text-emerald-700' : 'text-red-700'
                        }`}>
                          {d.status === 'paid' ? 'مسدد بالكامل' : `متبقي ${(d.amount - d.paidAmount).toLocaleString()} ج`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {studentPaymentsHistory.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h4 className="font-bold text-xs text-[#4A2F18]">سجل إيصالات السداد ({studentPaymentsHistory.length})</h4>
                  <div className="divide-y divide-[#E8DCCF] border border-[#E8DCCF] rounded-xl overflow-hidden bg-[#FBF8F5]">
                    {studentPaymentsHistory.map(p => {
                      const paymentNote = (p as any).notes || (p as any).note;
                      return (
                        <div key={p.id} className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                          <div>
                            <span className="font-bold text-emerald-800 tabular-nums">+{Number(p.amount || 0).toLocaleString()} ج.م</span>
                            {paymentNote && <span className="text-[#8C6D53] mr-2">({paymentNote})</span>}
                          </div>
                          <span className="text-[#8C6D53] tabular-nums shrink-0">{p.date}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Points Tab */}
          {activeTab === 'points' && (
            <div className="space-y-3">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-amber-900">رصيد النقاط التحفيزية الفعلي</span>
                  <p className="text-[11px] text-amber-800">مكتسبة من الحضور والتفوق</p>
                </div>
                <span className="text-2xl font-black text-amber-900 tabular-nums">{points} نقطة</span>
              </div>

              <h4 className="font-bold text-xs text-[#4A2F18] mt-3">سجل الجوائز المستلمة ({studentGrantsHistory.length})</h4>
              {studentGrantsHistory.length === 0 ? (
                <p className="text-[#8C6D53] text-center py-6 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  لم يستلم الطالب جوائز تكريمية بعد.
                </p>
              ) : (
                <div className="space-y-2">
                  {studentGrantsHistory.map(g => (
                    <div key={g.id} className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex items-center justify-between gap-2">
                      <span className="font-bold text-[#4A2F18]">{g.rewardTitle}</span>
                      <span className="text-[11px] text-[#8C6D53] tabular-nums shrink-0">
                        سُلمت بتاريخ: {(g as any).deliveredAt || g.earnedAt || '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Discipline Tab */}
          {activeTab === 'discipline' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-[#4A2F18]">سجل قرارات الاستدعاء والإنذارات</h4>
              <div className="space-y-2">
                {studentDisciplineHistory.length === 0 ? (
                  <p className="text-[#8C6D53] text-center py-6 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                    لا توجد سجلات انضباط على الطالب.
                  </p>
                ) : (
                  studentDisciplineHistory.map(c => (
                    <div key={c.id} className="p-3 bg-red-50/70 border border-red-200 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-red-900">مستوى {c.level} ({c.absenceCount} غيابات)</span>
                        <span className="text-[10px] text-red-700 tabular-nums">{c.month}</span>
                      </div>
                      <p className="text-[11px] text-red-800">{c.note}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Notes Tab */}
          {activeTab === 'notes' && (
            <div className="space-y-4">
              <form onSubmit={handleAddNote} className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] space-y-3">
                <span className="font-bold text-xs text-[#4A2F18] block">تدوين ملاحظة تربوية أو تواصل ولي أمر</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value as any)}
                    className="sm:col-span-1 px-2.5 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-white font-medium text-[#4A2F18]"
                  >
                    <option value="appearance">الزي الإسلامي والمظهر</option>
                    <option value="behavior">السلوك والانضباط</option>
                    <option value="guardian_contact">تواصل مع ولي الأمر</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="اكتب الملاحظة التربوية..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    disabled={isSavingNote}
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-white disabled:opacity-60"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingNote || !noteText.trim()}
                    className="w-full sm:w-auto px-4 py-2 sm:py-1.5 bg-[#4A2F18] hover:bg-[#382312] disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    {isSavingNote ? 'جارٍ الحفظ...' : 'إضافة إلى ملف الطالب'}
                  </button>
                </div>
              </form>

              {studentNotesList.length === 0 ? (
                <p className="text-[#8C6D53] text-center py-6 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  لا توجد ملاحظات تربوية أو سجلات تواصل مسجلة بعد.
                </p>
              ) : (
                <div className="space-y-2">
                  {studentNotesList.map(n => (
                    <div key={n.id} className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                        <span className="font-bold text-[#4A2F18]">
                          {n.type === 'appearance' ? 'الزي الإسلامي والمظهر' :
                           n.type === 'behavior' ? 'السلوك والانضباط' : 'تواصل مع ولي الأمر'}
                        </span>
                        <span className="text-[#8C6D53] tabular-nums">{n.date} • {n.userName}</span>
                      </div>
                      <p className="text-xs text-[#6D4C3D] mt-1">{n.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
