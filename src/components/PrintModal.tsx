import React, { useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, Payment, Group } from '../types';
import { Printer, X } from 'lucide-react';

interface PrintModalProps {
  type: 'admission' | 'receipt' | 'gatekeeper' | null;
  student?: Student | null;
  payment?: Payment | null;
  onClose: () => void;
}

const paymentMethodLabels: Record<string, string> = {
  cash: 'نقدي بالخزينة',
  instapay: 'إنستا باي (InstaPay)',
  vodafone_cash: 'فودافون كاش',
  bank_transfer: 'تحويل بنكي',
  card: 'بطاقة إلكترونية'
};

export const PrintModal: React.FC<PrintModalProps> = ({ type, student, payment, onClose }) => {
  const { 
    settings, 
    branches = [], 
    selectedBranchId, 
    students = [], 
    groups = [], 
    checkStudentBan 
  } = useApp();

  useEffect(() => {
    if (!type) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [type, onClose]);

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

  const currentBranch = useMemo(() => {
    const targetBranchId = student?.branchId || payment?.branchId || selectedBranchId;
    return branches.find(b => b.id === targetBranchId) || branches[0];
  }, [branches, student?.branchId, payment?.branchId, selectedBranchId]);

  const bannedRows = useMemo(() => {
    if (type !== 'gatekeeper') return [];
    const list =
      selectedBranchId === 'all'
        ? students
        : students.filter(s => s.branchId === selectedBranchId);

    const rows: { student: Student; details: string }[] = [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const ban = checkStudentBan(s.id);
      if (ban?.isBanned) {
        rows.push({ student: s, details: ban.details || 'ممنوع من الدخول وفق اللائحة' });
      }
    }
    return rows;
  }, [type, selectedBranchId, students, checkStudentBan]);

  if (!type) return null;

  const handlePrint = () => {
    window.print();
  };

  const isFemale = student?.gender === 'female';
  const receiptStudent = payment ? studentsMap.get(payment.studentId) : undefined;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-2 sm:p-4 overflow-y-auto pt-3 sm:pt-8"
    >
      
      {/* CSS مخصص للطباعة يضمن طباعة المستند فقط وإخفاء أي شيء سواه */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          
          #printable-area, #printable-area * {
            visibility: visible !important;
          }

          #printable-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 12px !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="bg-[#FFFFFF] w-full max-w-2xl rounded-2xl border border-[#E8DCCF] shadow-2xl overflow-hidden my-auto">
        
        {/* Modal Controls (hidden during print) */}
        <div className="no-print bg-[#4A2F18] px-3.5 sm:px-4 py-3 text-white flex items-center justify-between gap-2 sticky top-0 z-10 shadow-md">
          <div className="flex items-center gap-2 min-w-0">
            <Printer className="w-4 h-4 text-[#D8C3AE] shrink-0" />
            <h3 className="text-xs font-bold truncate">معاينة المستند الرسمي للطباعة</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 sm:px-4 py-1.5 bg-[#B9895B] hover:bg-[#A37549] text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة المستند الآن</span>
            </button>
            <button 
              type="button"
              onClick={onClose} 
              aria-label="إغلاق"
              className="text-white hover:text-red-200 p-1 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper A4 Layout */}
        <div id="printable-area" className="p-4 sm:p-10 text-xs text-[#2C1810] space-y-5 sm:space-y-6 max-h-[85vh] overflow-y-auto">
          
          {/* Header */}
          <div className="border-b-2 border-[#4A2F18] pb-4 flex items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-black text-[#4A2F18]">{settings.associationName}</h1>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#B9895B] mt-0.5">{settings.schoolName}</h2>
              {currentBranch?.name && (
                <h3 className="text-[11px] sm:text-xs font-bold text-[#8C6D53] mt-0.5">{currentBranch.name}</h3>
              )}
            </div>
            <img 
              src={settings.logoUrl || '/school_logo.jpg'} 
              alt="شعار المدرسة" 
              className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#B9895B]/40 shrink-0"
              referrerPolicy="no-referrer"
              onError={(e) => { e.currentTarget.src = '/school_logo.jpg'; }}
            />
          </div>

          {/* 1. Admission Form Document */}
          {type === 'admission' && student && (
            <div className="space-y-4">
              <div className="text-center pb-2 border-b border-[#E8DCCF]">
                <h3 className="text-sm font-black text-[#4A2F18]">
                  استمارة التحاق {isFemale ? 'طالبة' : 'طالب'} وإقرار الالتزام بالشروط واللوائح
                </h3>
                <span className="text-[11px] text-[#8C6D53]">العام الدراسي 2026-2027 م / 1447-1448 هـ</span>
              </div>

              {/* جدول البيانات الشخصية متضمناً النوع */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 bg-[#FBF8F5] p-3.5 rounded-xl border border-[#E8DCCF] text-xs">
                <div><span>الاسم رباعي:</span> <strong className="text-[#4A2F18]">{student.fullName}</strong></div>
                <div><span>النوع (الجنس):</span> <strong className="text-[#4A2F18]">{isFemale ? 'أنثى' : 'ذكر'}</strong></div>
                <div><span>الصف والمرحلة:</span> <strong className="text-[#4A2F18]">{student.grade}</strong></div>
                <div>
                  <span>رقم ولي الأمر:</span>{' '}
                  <strong dir="ltr" className="tabular-nums inline-block">{student.guardianPhone || '—'}</strong>
                </div>
                <div><span>تاريخ الالتحاق:</span> <strong className="tabular-nums">{student.joinDate || '—'}</strong></div>
                <div>
                  <span>حلقة التحفيظ:</span>{' '}
                  <strong>{(student.tahfeezGroupId && groupsMap.get(student.tahfeezGroupId)?.name) || '—'}</strong>
                </div>
                <div className="sm:col-span-2">
                  <span>لقاء الجمعة التربوي:</span>{' '}
                  <strong>{(student.tarbawiGroupId && groupsMap.get(student.tarbawiGroupId)?.name) || '—'}</strong>
                </div>
              </div>

              {/* التعهد والإقرار مع ضبط التذكير والتأنيث */}
              <div className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] text-[11px] leading-relaxed space-y-1.5">
                <span className="font-bold text-[#4A2F18] block text-xs">إقرار وتعهد ولي الأمر:</span>
                <p>
                  أقر أنا ولي أمر {isFemale ? 'الطالبة المذكورة' : 'الطالب المذكور'} أعلاه باطلاعي على شروط ولوائح مدرسة السعيد القرآنية المعتمدة، وأتعهد بالآتي:
                </p>
                <ol className="list-decimal list-inside space-y-1 text-[#6D4C3D] pr-1 sm:pr-2">
                  <li>الالتزام بمنهج الجمعية الشرعية في كافة أعمالها.</li>
                  <li>الالتزام بالحضور في مجموعة التحفيظ ومجموعة لقاء الجمعة في مواعيدها المحددة.</li>
                  <li>عدم التغيب من الحضور إلا لعذر قهري مع بيان العذر.</li>
                  <li>لضمان استمرارية الطالب، يُطبق نظام الغياب التراكمي على إجمالي الحصص الشهرية (16 حصة: 12 تحفيظ + 4 لقاء الجمعة) كالتالي: (6 حصص: استدعاء ولي الأمر والمنع من الدخول • 8 حصص: استدعاء ولي الأمر وغرامة 50 جنيهاً والمنع • 10 حصص: الفصل المؤقت لمدة شهرين).</li>
                  <li>يتم دفع الاشتراك الشهري في مواعيده المحددة، وبعد انتهاء الميعاد يحق إرجاع الطالب ومنعه من دخول مجموعته (في التحفيظ أو لقاء الجمعة) حتى يسدد الاشتراك.</li>
                  <li>الاهتمام بمستوى الأولاد من ناحية التحفيز والدعم من قبل الوالدين، فصلاح الأولاد من صلاح الوالدين.</li>
                  <li>يُمنع من دخول المدرسة الأولاد والبنات غير الملتزمين بالمظهر (اللباس) الإسلامي الذي أمرنا به الله عز وجل في كتابه وحث عليه نبينا صلى الله عليه وسلم في سنته.</li>
                </ol>
              </div>

              <div className="pt-6 border-t border-[#4A2F18] grid grid-cols-3 gap-2 sm:gap-4 text-center text-[11px] sm:text-xs">
                <div>
                  <span>توقيع ولي الأمر</span>
                  <div className="h-10 border-b border-dotted border-[#8C6D53] w-full max-w-[120px] mx-auto mt-2" />
                </div>
                <div>
                  <span>توقيع مسؤول التسجيل</span>
                  <div className="h-10 border-b border-dotted border-[#8C6D53] w-full max-w-[120px] mx-auto mt-2" />
                </div>
                <div>
                  <span>خاتم المدرسة واعتماد الإدارة</span>
                  <div className="h-10 border-b border-dotted border-[#8C6D53] w-full max-w-[120px] mx-auto mt-2" />
                </div>
              </div>
            </div>
          )}

          {/* 2. Official Payment Receipt Document */}
          {type === 'receipt' && payment && (
            <div className="space-y-4">
              <div className="text-center pb-2 border-b border-[#E8DCCF]">
                <h3 className="text-sm font-black text-[#4A2F18]">
                  إيصال تحصيل وسداد رسمي (رقم: <span className="tabular-nums">{payment.receiptNo}</span>)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 bg-[#FBF8F5] p-3.5 rounded-xl border border-[#E8DCCF] text-xs">
                <div>
                  <span>اسم الطالب:</span>{' '}
                  <strong className="text-[#4A2F18]">{receiptStudent?.fullName || '—'}</strong>
                </div>
                <div>
                  <span>تاريخ السداد:</span>{' '}
                  <strong className="tabular-nums">{payment.date || '—'}</strong>
                </div>
                <div>
                  <span>طريقة الدفع:</span>{' '}
                  <strong>{paymentMethodLabels[payment.method] || payment.method || 'نقدي بالخزينة'}</strong>
                </div>
                <div>
                  <span>المستلم:</span>{' '}
                  <strong>{payment.userName || '—'}</strong>
                </div>
              </div>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-900 text-xs">المبلغ المحصل:</span>
                <span className="text-lg sm:text-xl font-black text-emerald-900 tabular-nums">
                  {Number(payment.amount || 0).toLocaleString()} جنيهاً مصرياً
                </span>
              </div>

              {payment.notes && (
                <div className="text-[11px] text-[#8C6D53] bg-[#FBF8F5] p-2.5 rounded-lg border border-[#E8DCCF]/70">
                  <span>ملاحظات: {payment.notes}</span>
                </div>
              )}

              <div className="pt-6 border-t border-[#4A2F18] grid grid-cols-2 gap-4 text-center text-xs">
                <div>
                  <span>توقيع المحصل</span>
                  <div className="h-10 border-b border-dotted border-[#8C6D53] w-full max-w-[140px] mx-auto mt-2" />
                </div>
                <div>
                  <span>ختم الخزينة المعتمد</span>
                  <div className="h-10 border-b border-dotted border-[#8C6D53] w-full max-w-[140px] mx-auto mt-2" />
                </div>
              </div>
            </div>
          )}

          {/* 3. Gatekeeper Banned List Document */}
          {type === 'gatekeeper' && (
            <div className="space-y-4">
              <div className="text-center pb-2 border-b border-red-300 bg-red-50 p-2.5 rounded-lg">
                <h3 className="text-sm font-black text-red-900">
                  كشف الممنوعين من الدخول اليوم — خاص بالبوابة والأمن المدرسي
                </h3>
                <span className="text-[11px] text-red-700">
                  تاريخ الإصدار: {new Date().toLocaleDateString('ar-EG')} • الإجمالي: {bannedRows.length}
                </span>
              </div>

              {bannedRows.length === 0 ? (
                <div className="py-6 text-center text-emerald-800 font-bold bg-emerald-50/60 rounded-xl border border-emerald-200">
                  لا يوجد أي طالب ممنوع من الدخول اليوم.
                </div>
              ) : (
                <>
                  {/* عرض بطاقات للموبايل عند التصفح (مخفي عند الطباعة) */}
                  <div className="sm:hidden no-print divide-y divide-[#E8DCCF] border border-[#E8DCCF] rounded-xl overflow-hidden">
                    {bannedRows.map(({ student: s, details }, idx) => (
                      <div key={s.id} className="p-3 bg-white space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#4A2F18]">
                            <span className="text-[#8C6D53] tabular-nums ml-1">{idx + 1}.</span>
                            {s.fullName}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#F6EEE4] text-[#6D4C3D] font-bold">
                            {s.gender === 'female' ? 'أنثى' : 'ذكر'} • {s.grade}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8C6D53]">
                          ولي الأمر:{' '}
                          <strong dir="ltr" className="tabular-nums text-[#4A2F18]">
                            {s.guardianPhone || '—'}
                          </strong>
                        </div>
                        <div className="text-[11px] text-red-700 font-bold bg-red-50/70 px-2.5 py-1.5 rounded-lg">
                          {details}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* جدول الطباعة والشاشات المتوسطة والكبيرة */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs border border-[#E8DCCF]">
                      <thead>
                        <tr className="bg-red-100 text-red-900 font-bold border-b border-red-200">
                          <th className="py-2 px-3 border-l border-red-200 text-center w-10">م</th>
                          <th className="py-2 px-4 border-l border-red-200">اسم الطالب</th>
                          <th className="py-2 px-3 border-l border-red-200">النوع</th>
                          <th className="py-2 px-3 border-l border-red-200">الصف</th>
                          <th className="py-2 px-3 border-l border-red-200">رقم ولي الأمر</th>
                          <th className="py-2 px-4">سبب المنع والإجراء المطلوب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DCCF]">
                        {bannedRows.map(({ student: s, details }, idx) => (
                          <tr key={s.id}>
                            <td className="py-2 px-3 border-l border-[#E8DCCF] text-center font-bold tabular-nums">{idx + 1}</td>
                            <td className="py-2 px-4 border-l border-[#E8DCCF] font-bold text-[#4A2F18]">{s.fullName}</td>
                            <td className="py-2 px-3 border-l border-[#E8DCCF]">{s.gender === 'female' ? 'أنثى' : 'ذكر'}</td>
                            <td className="py-2 px-3 border-l border-[#E8DCCF]">{s.grade}</td>
                            <td className="py-2 px-3 border-l border-[#E8DCCF] tabular-nums">
                              <span dir="ltr" className="inline-block">{s.guardianPhone || '—'}</span>
                            </td>
                            <td className="py-2 px-4 text-red-700 font-bold">{details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
