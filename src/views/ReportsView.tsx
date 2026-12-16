import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import { 
  FileText, 
  Printer, 
  ShieldAlert, 
  Users, 
  UserCheck, 
  DollarSign, 
  BookOpen, 
  AlertTriangle,
  Building2,
  PenTool,
  ClipboardList,
  Search,
  ChevronDown,
  Check,
  X,
  RotateCcw
} from 'lucide-react';

interface ReportsViewProps {
  onOpenGateReport?: () => void;
  onSelectStudent?: (student: Student) => void;
  initialStudentId?: string;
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

interface SearchableOption {
  value: string;
  label: string;
  subLabel?: string;
  group?: string;
}

interface SearchableDropdownProps {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
}

const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  options,
  value,
  onChange,
  placeholder = 'اختر من القائمة...',
  searchPlaceholder = 'اكتب للبحث السريع...',
  emptyMessage = 'لا توجد نتائج مطابقة',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeArabicText(query);
    if (!q) return options;
    return options.filter((opt) => {
      const labelMatch = normalizeArabicText(opt.label).includes(q);
      const subMatch = opt.subLabel ? normalizeArabicText(opt.subLabel).includes(q) : false;
      const groupMatch = opt.group ? normalizeArabicText(opt.group).includes(q) : false;
      return labelMatch || subMatch || groupMatch;
    });
  }, [options, query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-white font-bold text-[#4A2F18] hover:border-[#B9895B] transition cursor-pointer text-right"
      >
        <div className="min-w-0 flex-1 truncate">
          {selectedOption ? (
            <span>
              {selectedOption.label}
              {selectedOption.subLabel && (
                <span className="text-[11px] font-normal text-[#8C6D53] mr-1.5">
                  ({selectedOption.subLabel})
                </span>
              )}
            </span>
          ) : (
            <span className="text-[#8C6D53] font-normal">{placeholder}</span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-[#8C6D53] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full min-w-[260px] bg-white rounded-xl border border-[#D8C3AE] shadow-xl overflow-hidden">
          <div className="p-2 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[#8C6D53] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full text-xs bg-transparent focus:outline-hidden text-[#4A2F18] placeholder:text-[#8C6D53]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-0.5 text-[#8C6D53] hover:text-[#4A2F18] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-[#F6EEE4]">
            {filteredOptions.length === 0 ? (
              <div className="py-5 px-3 text-center text-[11px] text-[#8C6D53]">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 text-right text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#4A2F18] text-white font-bold'
                        : 'text-[#4A2F18] hover:bg-[#FBF8F5]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{opt.label}</div>
                      {opt.subLabel && (
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            isSelected ? 'text-[#D8C3AE]' : 'text-[#8C6D53]'
                          }`}
                        >
                          {opt.subLabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-[#D8C3AE]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ReportsView: React.FC<ReportsViewProps> = ({ 
  onSelectStudent,
  initialStudentId
}) => {
  const { 
    students = [], 
    teachers = [], 
    groups = [], 
    teacherAttendance = [], 
    dues = [], 
    settings = {} as any, 
    branches = [], 
    selectedBranchId, 
    checkStudentBan,
    getStudentAbsenceCountThisMonth 
  } = useApp();

  const [activeReportType, setActiveReportType] = useState<string>('guardian_summons');
  const [selectedStudentForDoc, setSelectedStudentForDoc] = useState<string>(initialStudentId || students[0]?.id || '');
  const [selectedGroupForRoll, setSelectedGroupForRoll] = useState<string>(groups[0]?.id || '');

  useEffect(() => {
    if (initialStudentId) {
      setActiveReportType('guardian_summons');
      setSelectedStudentForDoc(initialStudentId);
    }
  }, [initialStudentId]);

  const [isEditable, setIsEditable] = useState<boolean>(true);

  const [reportSearchQuery, setReportSearchQuery] = useState<string>('');
  const [reportGroupFilter, setReportGroupFilter] = useState<string>('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState<string>('active');
  const [financeStatusFilter, setFinanceStatusFilter] = useState<string>('unpaid');
  const [financeMonthFilter, setFinanceMonthFilter] = useState<string>('all');
  const [teacherDateFilter, setTeacherDateFilter] = useState<string>(new Date().toISOString().slice(0, 10));

  const [summonsTitle, setSummonsTitle] = useState<string>('خطاب استدعاء ولي أمر رسمي (شؤون الانضباط)');
  const [summonsSubtitle, setSummonsSubtitle] = useState<string>('يُسلّم باليد للطالب لتبليغ ولي الأمر بالحضور لمقر إدارة المدرسة');
  const [summonsReasonKind, setSummonsReasonKind] = useState<string>('تكرار الغياب');
  const [summonsDeadline, setSummonsDeadline] = useState<string>('خلال 48 ساعة');
  const [summonsOfficer, setSummonsOfficer] = useState<string>('المشرف العام');
  const [summonsBody, setSummonsBody] = useState<string>(
    'نحيط سيادتكم علماً بأنه نظراً لتغيب نجلكم وتجاوزه الحد المقرر في لائحة الانضباط لمدرسة السعيد القرآنية، نرجو من سيادتكم التكرم بالحضور لمقر إدارة المدرسة لمقابلة المشرف العام في موعد غايته (خلال 48 ساعة) من تاريخ هذا الخطاب.'
  );
  const [summonsWarning, setSummonsWarning] = useState<string>(
    'تنبيه هام: عدم الحضور يترتب عليه تعليق دخول الطالب للحلقات القرآنية وفق اللائحة المعتمدة بالمدرسة.'
  );
  const [summonsTearoffText, setSummonsTearoffText] = useState<string>(
    'أقر أنا ولي أمر الطالب المذكور أعلاه باستلامي خطاب الاستدعاء الرسمي الصادر من مدرسة السعيد القرآنية، وسأحضر للإدارة بمشيئة الله تعالى في الموعد المحدد.'
  );

  const buildSummonsTemplate = (kind: string, officer: string, deadline: string) => {
    const safeOfficer = officer.trim() || 'المشرف العام';
    const safeDeadline = deadline.trim() || 'خلال 48 ساعة';

    if (kind === 'تراجع الحفظ') {
      return {
        body: `نحيط سيادتكم علماً بوجود تراجع ملحوظ في مستوى حفظ ومراجعة نجلكم خلال الفترة الأخيرة، وحرصاً على تقدمه القرآني، نرجو من سيادتكم التكرم بالحضور لمقر إدارة المدرسة لمقابلة ${safeOfficer} في موعد غايته (${safeDeadline}) للتشاور ووضع خطة تحسين مشتركة.`,
        warning: 'ملاحظة: التعاون بين البيت والمدرسة ركيزة أساسية لتثبيت حفظ كتاب الله تعالى.'
      };
    }
    if (kind === 'مخالفة سلوكية') {
      return {
        body: `نحيط سيادتكم علماً بصدور ملاحظة سلوكية تستوجب حضوركم العاجل لمقر المدرسة لمقابلة ${safeOfficer} في موعد غايته (${safeDeadline}) لمناقشة الأمر مع الإدارة التربوية.`,
        warning: 'تنبيه هام: الانضباط الأخلاقي شرط أساسي للاستمرار في حلقات القرآن الكريم.'
      };
    }
    if (kind === 'متأخرات مالية') {
      return {
        body: `نحيط سيادتكم علماً بوجود متأخرات في الرسوم الشهرية المقررة، ويرجى التكرم بمراجعة مكتب الحسابات والشؤون المالية بالمدرسة في موعد غايته (${safeDeadline}) لتسوية الموقف.`,
        warning: 'تنبيه: لتجنب تعليق استلام الكتب أو تعليق الدخول يرجى المبادرة بالتسوية.'
      };
    }
    return {
      body: `نحيط سيادتكم علماً بأنه نظراً لتغيب نجلكم وتجاوزه الحد المقرر في لائحة الانضباط لمدرسة السعيد القرآنية، نرجو من سيادتكم التكرم بالحضور لمقر إدارة المدرسة لمقابلة ${safeOfficer} في موعد غايته (${safeDeadline}) من تاريخ هذا الخطاب.`,
      warning: 'تنبيه هام: عدم الحضور يترتب عليه تعليق دخول الطالب للحلقات القرآنية وفق اللائحة المعتمدة بالمدرسة.'
    };
  };

  const handleReasonKindChange = (kind: string) => {
    setSummonsReasonKind(kind);
    const tpl = buildSummonsTemplate(kind, summonsOfficer, summonsDeadline);
    setSummonsBody(tpl.body);
    setSummonsWarning(tpl.warning);
  };

  const handleDeadlineChange = (val: string) => {
    setSummonsDeadline(val);
    const tpl = buildSummonsTemplate(summonsReasonKind, summonsOfficer, val);
    setSummonsBody(tpl.body);
  };

  const handleOfficerChange = (val: string) => {
    setSummonsOfficer(val);
    const tpl = buildSummonsTemplate(summonsReasonKind, val, summonsDeadline);
    setSummonsBody(tpl.body);
  };

  const handleResetSummons = () => {
    setSummonsTitle('خطاب استدعاء ولي أمر رسمي (شؤون الانضباط)');
    setSummonsSubtitle('يُسلّم باليد للطالب لتبليغ ولي الأمر بالحضور لمقر إدارة المدرسة');
    setSummonsReasonKind('تكرار الغياب');
    setSummonsDeadline('خلال 48 ساعة');
    setSummonsOfficer('المشرف العام');
    const tpl = buildSummonsTemplate('تكرار الغياب', 'المشرف العام', 'خلال 48 ساعة');
    setSummonsBody(tpl.body);
    setSummonsWarning(tpl.warning);
    setSummonsTearoffText('أقر أنا ولي أمر الطالب المذكور أعلاه باستلامي خطاب الاستدعاء الرسمي الصادر من مدرسة السعيد القرآنية، وسأحضر للإدارة بمشيئة الله تعالى في الموعد المحدد.');
  };

  const branchStudents = useMemo(
    () => (selectedBranchId === 'all' ? students : students.filter((s) => s.branchId === selectedBranchId)),
    [students, selectedBranchId]
  );

  const branchGroups = useMemo(
    () =>
      groups.filter(
        (g) =>
          g.active !== false &&
          (selectedBranchId === 'all' || !g.branchId || g.branchId === selectedBranchId)
      ),
    [groups, selectedBranchId]
  );

  const currentBranchName =
    selectedBranchId === 'all'
      ? 'الإدارة المركزية (كافة الفروع)'
      : branches.find((b) => b.id === selectedBranchId)?.name || 'الفرع المعتمد';

  const studentSearchOptions: SearchableOption[] = useMemo(() => {
    return branchStudents.map((s) => {
      const grpName = groups.find((g) => g.id === s.tahfeezGroupId)?.name || 'حلقة عامة';
      const statusTag = s.status === 'dropped' ? ' • منقطع' : s.status === 'suspended' ? ' • مفصول مؤقتاً' : '';
      return {
        value: s.id,
        label: s.fullName,
        subLabel: `${s.grade} • ${grpName}${s.guardianPhone ? ` • ${s.guardianPhone}` : ''}${statusTag}`
      };
    });
  }, [branchStudents, groups]);

  const groupSearchOptions: SearchableOption[] = useMemo(() => {
    return branchGroups.map((g) => {
      const teacherName = teachers.find((t) => t.id === g.teacherId)?.fullName || 'المحفظ';
      const branchName = selectedBranchId === 'all' ? branches.find((b) => b.id === g.branchId)?.name : '';
      return {
        value: g.id,
        label: g.name,
        subLabel: [teacherName, branchName, g.days?.join('، ')].filter(Boolean).join(' • ')
      };
    });
  }, [branchGroups, teachers, branches, selectedBranchId]);

  useEffect(() => {
    if (branchStudents.length > 0 && !branchStudents.some((s) => s.id === selectedStudentForDoc)) {
      setSelectedStudentForDoc(branchStudents[0].id);
    }
  }, [branchStudents, selectedStudentForDoc]);

  useEffect(() => {
    if (branchGroups.length > 0 && !branchGroups.some((g) => g.id === selectedGroupForRoll)) {
      setSelectedGroupForRoll(branchGroups[0].id);
    }
  }, [branchGroups, selectedGroupForRoll]);

  const handleSelectReportType = (typeId: string) => {
    setActiveReportType(typeId);
    setReportSearchQuery('');
    setReportGroupFilter('all');
  };

  const targetStudent =
    branchStudents.find((s) => s.id === selectedStudentForDoc) || branchStudents[0] || students[0];

  const activeRollGroup = branchGroups.find((g) => g.id === selectedGroupForRoll) || branchGroups[0];
  const activeRollTeacher = teachers.find((t) => t.id === activeRollGroup?.teacherId);
  const activeRollStudents = useMemo(() => {
    if (!activeRollGroup) return [];
    return students.filter(
      (s) =>
        s.status === 'active' &&
        (s.tahfeezGroupId === activeRollGroup.id || s.tarbawiGroupId === activeRollGroup.id)
    );
  }, [students, activeRollGroup]);

  const filteredBannedStudents = useMemo(() => {
    const qNorm = normalizeArabicText(reportSearchQuery);
    const rawQ = reportSearchQuery.trim();
    return branchStudents.filter((s) => {
      if (!checkStudentBan || !checkStudentBan(s.id).isBanned) return false;
      if (reportGroupFilter !== 'all' && s.tahfeezGroupId !== reportGroupFilter && s.tarbawiGroupId !== reportGroupFilter) {
        return false;
      }
      if (rawQ) {
        const nameMatch = normalizeArabicText(s.fullName).includes(qNorm);
        const phoneMatch = (s.guardianPhone || '').includes(rawQ);
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [branchStudents, checkStudentBan, reportGroupFilter, reportSearchQuery]);

  const filteredGeneralStudents = useMemo(() => {
    const qNorm = normalizeArabicText(reportSearchQuery);
    const rawQ = reportSearchQuery.trim();
    return branchStudents.filter((s) => {
      if (studentStatusFilter !== 'all' && s.status !== studentStatusFilter) return false;
      if (reportGroupFilter !== 'all' && s.tahfeezGroupId !== reportGroupFilter && s.tarbawiGroupId !== reportGroupFilter) {
        return false;
      }
      if (rawQ) {
        const nameMatch = normalizeArabicText(s.fullName).includes(qNorm);
        const phoneMatch = (s.guardianPhone || '').includes(rawQ);
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [branchStudents, studentStatusFilter, reportGroupFilter, reportSearchQuery]);

  const availableFinanceMonths = useMemo(() => {
    const set = new Set<string>();
    dues.forEach((d) => {
      if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return;
      if (d.month) set.add(d.month);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [dues, selectedBranchId]);

  const filteredDues = useMemo(() => {
    const qNorm = normalizeArabicText(reportSearchQuery);
    const rawQ = reportSearchQuery.trim();
    return dues.filter((d) => {
      if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return false;
      if (financeStatusFilter === 'unpaid' && d.status === 'paid') return false;
      if (financeStatusFilter === 'paid' && d.status !== 'paid') return false;
      if (financeMonthFilter !== 'all' && d.month !== financeMonthFilter) return false;

      if (rawQ) {
        const student = students.find((s) => s.id === d.studentId);
        const nameMatch = student ? normalizeArabicText(student.fullName).includes(qNorm) : false;
        const phoneMatch = student?.guardianPhone ? student.guardianPhone.includes(rawQ) : false;
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [dues, students, selectedBranchId, financeStatusFilter, financeMonthFilter, reportSearchQuery]);

  const financeTotals = useMemo(() => {
    const totalAmount = filteredDues.reduce((sum, d) => sum + (d.amount || 0), 0);
    const totalPaid = filteredDues.reduce((sum, d) => sum + (d.paidAmount || 0), 0);
    const totalRemaining = Math.max(0, totalAmount - totalPaid);
    return { totalAmount, totalPaid, totalRemaining };
  }, [filteredDues]);

  const filteredTeachers = useMemo(() => {
    const qNorm = normalizeArabicText(reportSearchQuery);
    const rawQ = reportSearchQuery.trim();
    return teachers.filter((t) => {
      if (selectedBranchId !== 'all' && t.branchId !== selectedBranchId) return false;
      if (rawQ) {
        const nameMatch = normalizeArabicText(t.fullName).includes(qNorm);
        const phoneMatch = (t.phone || '').includes(rawQ);
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [teachers, selectedBranchId, reportSearchQuery]);

  const currentMonthYearArabic = new Date().toLocaleDateString('ar-EG', {
    month: 'long',
    year: 'numeric'
  });

  const handlePrint = () => {
    window.print();
  };

  const showTableFilterBar = ['gatekeeper', 'students', 'finance', 'teachers'].includes(activeReportType);

  const renderClickableStudentName = (student?: Student, fallback: string = 'طالب') => {
    if (!student) return <span className="font-bold text-black">{fallback}</span>;
    if (onSelectStudent) {
      return (
        <button
          type="button"
          onClick={() => onSelectStudent(student)}
          className="font-bold text-[#4A2F18] hover:text-[#B9895B] underline decoration-dotted print:no-underline print:text-black text-right cursor-pointer"
          title="فتح ملف الطالب الشامل"
        >
          {student.fullName}
        </button>
      );
    }
    return <span className="font-bold text-black">{student.fullName}</span>;
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Control Panel (hidden in print) */}
      <div className="no-print bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#E8DCCF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">الدفاتر الميدانية والوثائق الحضورية والتقارير الإدارية</h2>
            <p className="text-xs text-[#8C6D53] mt-0.5">
              طباعة خطابات استدعاء أولياء الأمور، كشوف الحلقات الورقية، وكشوفات المتابعة مع إمكانية البحث والتخصيص والتعديل المباشر قبل الطباعة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsEditable(!isEditable)}
              className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                isEditable 
                  ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-2xs' 
                  : 'bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isEditable ? 'التعديل الحر: مُفعل' : 'تفعيل التعديل الحر'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-none justify-center flex items-center gap-2 px-5 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#D8C3AE]" />
              <span>طباعة المستند (A4)</span>
            </button>
          </div>
        </div>

        {/* Categories Selector */}
        <div className="space-y-3">
          <div>
            <span className="text-[11px] font-extrabold text-[#4A2F18] mb-2 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#B9895B]" />
              <span>وثائق ونماذج العمل الحضوري المباشر مع الطالب وولي الأمر:</span>
            </span>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 text-xs">
              {[
                { id: 'guardian_summons', label: 'خطاب استدعاء ولي الأمر (مع كعب استلام)', icon: AlertTriangle },
                { id: 'paper_roll', label: 'كشف حضور الحلقة الورقي (للتعليق)', icon: ClipboardList },
              ].map(type => {
                const Icon = type.icon;
                const isActive = activeReportType === type.id;
                return (
                  <button
                    key={type.id}
                    onClick={() => handleSelectReportType(type.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#4A2F18] text-white shadow-2xs'
                        : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#D8C3AE]' : 'text-[#8C6D53]'}`} />
                    <span>{type.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#E8DCCF]">
            <span className="text-[11px] font-bold text-[#8C6D53] mb-2 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>التقارير والكشوفات الإدارية والمالية:</span>
            </span>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 text-xs">
              {[
                { id: 'gatekeeper', label: 'كشف الممنوعين من الدخول (للبوابة والأمن)', icon: ShieldAlert, danger: true },
                { id: 'students', label: 'كشف قيد الطلاب العام المعتمد', icon: Users },
                { id: 'finance', label: 'كشف التحصيل والمتأخرات المالية', icon: DollarSign },
                { id: 'branch_comparison', label: 'تقرير مقارنة أداء الفروع', icon: Building2 },
                { id: 'teachers', label: 'كشف دوام وحضور المعلمين', icon: UserCheck }
              ].map(type => {
                const Icon = type.icon;
                const isActive = activeReportType === type.id;
                return (
                  <button
                    key={type.id}
                    onClick={() => handleSelectReportType(type.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold transition cursor-pointer text-[11px] ${
                      isActive
                        ? 'bg-[#4A2F18] text-white shadow-2xs'
                        : type.danger
                        ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                        : 'bg-gray-100 text-[#4A2F18] hover:bg-gray-200'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#D8C3AE]' : ''}`} />
                    <span>{type.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Searchable Student Picker for Guardian Summons */}
          {activeReportType === 'guardian_summons' && (
            <div className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs">
              <span className="font-extrabold text-[#4A2F18] shrink-0">تخصيص المستند لطالب محدد:</span>
              <SearchableDropdown
                options={studentSearchOptions}
                value={selectedStudentForDoc}
                onChange={setSelectedStudentForDoc}
                placeholder="ابحث واختر الطالب..."
                searchPlaceholder="اكتب اسم الطالب، رقم ولي الأمر، أو اسم الحلقة..."
                emptyMessage="لا يوجد طالب مطابق في هذا الفرع"
                className="flex-1 max-w-xl"
              />
            </div>
          )}

          {/* Guardian Summons Controls */}
          {activeReportType === 'guardian_summons' && (
            <div className="p-4 bg-[#FBF8F5] rounded-xl border border-[#B9895B]/40 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-2">
                <div className="flex items-center gap-2">
                  <PenTool className="w-4 h-4 text-[#B9895B]" />
                  <span className="font-extrabold text-xs text-[#4A2F18]">لوحة التعديل والتحكم في نص خطاب الاستدعاء</span>
                </div>
                <button
                  type="button"
                  onClick={handleResetSummons}
                  className="text-[11px] text-[#8C6D53] hover:text-[#4A2F18] font-bold underline cursor-pointer"
                >
                  استعادة الافتراضي
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">سبب الاستدعاء السريع:</label>
                  <select
                    value={summonsReasonKind}
                    onChange={(e) => handleReasonKindChange(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E8DCCF] bg-white font-bold text-[#4A2F18]"
                  >
                    <option value="تكرار الغياب">تكرار الغياب وتجاوز الحد</option>
                    <option value="تراجع الحفظ">تراجع ملحوظ في الحفظ والمراجعة</option>
                    <option value="مخالفة سلوكية">ملاحظة سلوكية وانضباطية</option>
                    <option value="متأخرات مالية">متأخرات مالية ومصروفات</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">المهلة المحددة للحضور:</label>
                  <input
                    type="text"
                    value={summonsDeadline}
                    onChange={(e) => handleDeadlineChange(e.target.value)}
                    placeholder="خلال 48 ساعة"
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E8DCCF] bg-white font-bold text-[#4A2F18]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">المطلوب مقابلته:</label>
                  <input
                    type="text"
                    value={summonsOfficer}
                    onChange={(e) => handleOfficerChange(e.target.value)}
                    placeholder="المشرف العام / مدير المدرسة"
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E8DCCF] bg-white font-bold text-[#4A2F18]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">نص الخطاب الموجه لولي الأمر:</label>
                <textarea
                  rows={2}
                  value={summonsBody}
                  onChange={(e) => setSummonsBody(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-lg border border-[#E8DCCF] bg-white text-[#2C1810] font-medium leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Searchable Group Picker for Paper Roll */}
          {activeReportType === 'paper_roll' && (
            <div className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs">
              <span className="font-extrabold text-[#4A2F18] shrink-0">اختيار الحلقة لطباعة كشف التحضير الورقي:</span>
              <SearchableDropdown
                options={groupSearchOptions}
                value={selectedGroupForRoll}
                onChange={setSelectedGroupForRoll}
                placeholder="ابحث واختر الحلقة..."
                searchPlaceholder="اكتب اسم الحلقة أو اسم الشيخ المحفظ..."
                emptyMessage="لا توجد حلقات مطابقة"
                className="flex-1 max-w-xl"
              />
            </div>
          )}

          {/* Dynamic Filter Bar for Administrative Tables */}
          {showTableFilterBar && (
            <div className="p-3.5 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="relative">
                <Search className="w-4 h-4 absolute right-3 top-3 text-[#8C6D53]" />
                <input
                  type="text"
                  placeholder={activeReportType === 'teachers' ? 'بحث باسم المعلم أو الهاتف...' : 'بحث باسم الطالب أو هاتف ولي الأمر...'}
                  value={reportSearchQuery}
                  onChange={(e) => setReportSearchQuery(e.target.value)}
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] focus:outline-hidden focus:border-[#4A2F18]"
                />
              </div>

              {(activeReportType === 'gatekeeper' || activeReportType === 'students') && (
                <div>
                  <select
                    value={reportGroupFilter}
                    onChange={(e) => setReportGroupFilter(e.target.value)}
                    className="w-full py-2 px-2.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-medium"
                  >
                    <option value="all">جميع الحلقات</option>
                    {branchGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {activeReportType === 'students' && (
                <div>
                  <select
                    value={studentStatusFilter}
                    onChange={(e) => setStudentStatusFilter(e.target.value)}
                    className="w-full py-2 px-2.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold"
                  >
                    <option value="active">الطلاب المنتظمون فقط</option>
                    <option value="dropped">الطلاب المنقطعون</option>
                    <option value="suspended">المفصولون مؤقتاً</option>
                    <option value="all">جميع حالات القيد</option>
                  </select>
                </div>
              )}

              {activeReportType === 'finance' && (
                <>
                  <div>
                    <select
                      value={financeStatusFilter}
                      onChange={(e) => setFinanceStatusFilter(e.target.value)}
                      className="w-full py-2 px-2.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold"
                    >
                      <option value="unpaid">المتأخرات وغير المسدد فقط</option>
                      <option value="paid">المسدد بالكامل فقط</option>
                      <option value="all">جميع الاستحقاقات</option>
                    </select>
                  </div>

                  <div>
                    <select
                      value={financeMonthFilter}
                      onChange={(e) => setFinanceMonthFilter(e.target.value)}
                      className="w-full py-2 px-2.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-medium tabular-nums"
                    >
                      <option value="all">جميع الأشهر</option>
                      {availableFinanceMonths.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {activeReportType === 'teachers' && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#8C6D53] shrink-0">تاريخ الدوام:</span>
                  <input
                    type="date"
                    value={teacherDateFilter}
                    onChange={(e) => setTeacherDateFilter(e.target.value)}
                    className="w-full py-2 px-2.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold tabular-nums"
                  />
                </div>
              )}

              {(reportSearchQuery || reportGroupFilter !== 'all') && (
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setReportSearchQuery('');
                      setReportGroupFilter('all');
                    }}
                    className="text-[11px] font-bold text-[#8C6D53] hover:text-[#4A2F18] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>مسح البحث والفلترة</span>
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* ========================================================================= */}
      {/* PRINTABLE SHEET CONTAINER (A4 FORMATTED)                                 */}
      {/* ========================================================================= */}
      <div 
        contentEditable={isEditable} 
        suppressContentEditableWarning={true}
        className={`printable-report-area bg-[#FFFFFF] p-4 sm:p-10 rounded-2xl border border-[#E8DCCF] shadow-sm text-black transition-all overflow-x-auto ${
          isEditable ? 'ring-2 ring-amber-400/40' : ''
        }`}
      >
        {isEditable && (
          <div className="no-print mb-4 p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs font-bold text-amber-900 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <PenTool className="w-4 h-4 text-amber-700 shrink-0" />
              <span>وضع التحرير الحر نَشط: انقر مباشرة فوق أي عنوان أو نص أو خلية جدول لتعديلها قبل الطباعة.</span>
            </span>
          </div>
        )}
        
        {/* Document Official Header */}
        <div className="border-b-2 border-black pb-4 mb-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-extrabold text-black">{settings?.associationName || 'الجمعية الخيرية'}</h1>
              <h2 className="text-sm font-black text-black mt-0.5">{settings?.schoolName || 'مدرسة السعيد القرآنية'}</h2>
              <h3 className="text-xs font-bold text-gray-700 mt-0.5">{currentBranchName}</h3>
            </div>
            
            {settings?.reportShowLogo !== false && (
              <img 
                src={settings?.logoUrl || '/school_logo.jpg'} 
                alt="شعار المدرسة" 
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-black/40 shadow-xs shrink-0"
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.src = '/school_logo.jpg'; }}
              />
            )}
          </div>

          <div className="mt-3 pt-2 border-t border-gray-300 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-700 font-bold">
            <span>التاريخ: <strong className="text-black tabular-nums">{new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</strong></span>
            <span>العام الدراسي: <strong className="text-black">1447-1448 هـ / 2026-2027 م</strong></span>
            <span>رقم الوثيقة: <strong className="text-black font-mono">DOC-{targetStudent ? targetStudent.id.toUpperCase() : 'PRINT'}-2026</strong></span>
          </div>
        </div>

        {/* DOCUMENT: CLASSROOM PAPER ATTENDANCE ROLL SHEET */}
        {activeReportType === 'paper_roll' && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-black pb-2">
              <h2 className="text-base font-black text-black">دفتر كشف حضور وغياب الحلقة الورقي (للتعليق بالحلقة)</h2>
              <p className="text-xs text-gray-800 mt-0.5">
                الحلقة: <strong>{activeRollGroup?.name || 'غير المحددة'}</strong> • المحفظ: <strong>{activeRollTeacher?.fullName || 'الشيخ'}</strong> • الفرع: <strong>{branches.find(b => b.id === activeRollGroup?.branchId)?.name || currentBranchName}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-gray-800">
              <span>مواعيد الحلقة: {activeRollGroup?.days ? activeRollGroup.days.join('، ') : 'السبت، الاثنين، الأربعاء'} ({activeRollGroup?.startTime || '15:30'} – {activeRollGroup?.endTime || '17:30'})</span>
              <span>شهر: {currentMonthYearArabic} • عدد الطلاب المنتظمين: {activeRollStudents.length}</span>
            </div>

            {activeRollStudents.length === 0 ? (
              <div className="p-8 text-center text-xs font-bold text-gray-600 border border-black rounded">
                لا يوجد طلاب منتظمون مقيدون في هذه الحلقة حالياً لطباعة الكشف.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-[10px] border border-black">
                  <thead>
                    <tr className="bg-gray-100 font-bold border-b border-black text-center">
                      <th className="py-2 px-1 border-l border-black w-8">م</th>
                      <th className="py-2 px-2 border-l border-black w-44 text-right">اسم الطالب رباعي</th>
                      <th className="py-2 px-1 border-l border-black w-16">الصف</th>
                      {Array.from({ length: 12 }).map((_, i) => (
                        <th key={i} className="py-1 px-0.5 border-l border-black text-center w-6 tabular-nums">
                          {i + 1}
                        </th>
                      ))}
                      <th className="py-2 px-1 border-l border-black w-16">إجمالي الحضور</th>
                      <th className="py-2 px-1 border-l border-black w-16">إجمالي الغياب</th>
                      <th className="py-2 px-2 w-32">ملاحظات المحفظ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black">
                    {activeRollStudents.map((s, idx) => (
                      <tr key={s.id} className="h-8">
                        <td className="py-1 px-1 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                        <td className="py-1 px-2 border-l border-black font-bold text-black text-xs">{s.fullName}</td>
                        <td className="py-1 px-1 border-l border-black text-center">{s.grade}</td>
                        {Array.from({ length: 12 }).map((_, i) => (
                          <td key={i} className="py-1 px-0.5 border-l border-black text-center"></td>
                        ))}
                        <td className="py-1 px-1 border-l border-black text-center text-[10px]">......</td>
                        <td className="py-1 px-1 border-l border-black text-center text-[10px]">......</td>
                        <td className="py-1 px-2 text-[9px] text-gray-400">...................</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-700 pt-2 border-t border-black">
              <span>الرموز المعتمدة: [ ✔ حاضر ] [ ✘ غائب ] [ ع غائب بعذر ]</span>
              <span>توقيع الشيخ المحفظ: .......................................</span>
            </div>
          </div>
        )}

        {/* DOCUMENT: GUARDIAN SUMMONS */}
        {activeReportType === 'guardian_summons' && targetStudent && (
          <div className="space-y-6">
            <div className="text-center border-b-2 border-black pb-2">
              <h2 className="text-base font-black text-black">{summonsTitle}</h2>
              <p className="text-xs text-gray-800 mt-0.5">{summonsSubtitle}</p>
            </div>

            <div className="p-4 border border-black rounded-lg space-y-3 text-xs leading-relaxed">
              <div className="flex flex-wrap justify-between gap-2 font-bold border-b border-gray-300 pb-2">
                <span>إلى ولي أمر الطالب: <strong>{targetStudent.fullName}</strong></span>
                <span>الصف: <strong>{targetStudent.grade}</strong> • الحلقة: <strong>{groups.find(g => g.id === targetStudent.tahfeezGroupId)?.name || '—'}</strong></span>
              </div>

              <div className="whitespace-pre-line leading-relaxed text-xs text-[#2C1810]">
                {summonsBody}
              </div>

              <div className="p-2.5 bg-red-50 border border-red-300 rounded text-[11px] text-red-900 font-bold">
                {summonsWarning}
              </div>
            </div>

            <div className="pt-6 border-t-2 border-dashed border-black space-y-3 text-xs">
              <div className="flex flex-wrap justify-between gap-2 font-bold">
                <span>كعب استلام إخطار الاستدعاء (يقطعه ولي الأمر ويوقعه ويعيده مع الطالب):</span>
                <span>التاريخ: ..... / ..... / 2026 م</span>
              </div>
              <p className="text-[11px] text-gray-800">{summonsTearoffText}</p>
              <div className="flex flex-wrap justify-between items-end gap-3 pt-3 font-bold">
                <span>رقم هاتف ولي الأمر: <span className="tabular-nums dir-ltr inline-block">{targetStudent.guardianPhone || '.......................................'}</span></span>
                <span>توقيع ولي الأمر: .......................................</span>
              </div>
            </div>
          </div>
        )}

        {/* DOCUMENT: GATEKEEPER BANNED STUDENTS */}
        {activeReportType === 'gatekeeper' && (
          <div className="space-y-4">
            <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-900">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 text-red-700 shrink-0" />
                <div>
                  <h3 className="text-sm font-black">كشف الممنوعين من الدخول اليوم</h3>
                  <p className="text-xs text-red-700 mt-0.5">
                    يُسلّم هذا الكشف يومياً لمشرف البوابة لمنع الطلاب المدرجة أسماؤهم من دخول الحلقات لحين مراجعة الإدارة.
                  </p>
                </div>
              </div>
              <div className="text-center font-black text-lg sm:text-xl tabular-nums bg-white px-4 py-2 rounded-lg border border-red-300 shrink-0">
                {filteredBannedStudents.length} ممنوع
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-red-100 text-red-900 font-bold border-b border-black">
                    <th className="py-2.5 px-3 border-l border-black w-12 text-center">م</th>
                    <th className="py-2.5 px-4 border-l border-black">الاسم رباعي</th>
                    <th className="py-2.5 px-3 border-l border-black">المرحلة والصف</th>
                    <th className="py-2.5 px-3 border-l border-black">هاتف ولي الأمر</th>
                    <th className="py-2.5 px-4">سبب المنع والإجراء المطلوب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black">
                  {filteredBannedStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-emerald-800 font-bold">
                        لا يوجد أي طالب ممنوع من الدخول ضمن نطاق البحث الحالي.
                      </td>
                    </tr>
                  ) : (
                    filteredBannedStudents.map((student, idx) => {
                      const ban = checkStudentBan ? checkStudentBan(student.id) : { details: '' };
                      return (
                        <tr key={student.id} className="hover:bg-red-50/40">
                          <td className="py-2.5 px-3 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-4 border-l border-black">{renderClickableStudentName(student)}</td>
                          <td className="py-2.5 px-3 border-l border-black">{student.grade}</td>
                          <td className="py-2.5 px-3 border-l border-black tabular-nums dir-ltr text-right font-medium">{student.guardianPhone}</td>
                          <td className="py-2.5 px-4 text-red-700 font-bold">{ban.details}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DOCUMENT: STUDENTS GENERAL LIST */}
        {activeReportType === 'students' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-black border-b border-black pb-2">
              سجل قيد الطلاب المعتمد — عدد السجلات المعروضة ({filteredGeneralStudents.length} طالب)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-gray-100 text-black font-bold border-b border-black">
                    <th className="py-2.5 px-3 border-l border-black w-12 text-center">م</th>
                    <th className="py-2.5 px-4 border-l border-black">الاسم رباعي</th>
                    <th className="py-2.5 px-3 border-l border-black">الصف والمرحلة</th>
                    <th className="py-2.5 px-3 border-l border-black">هاتف ولي الأمر</th>
                    <th className="py-2.5 px-3 border-l border-black">حلقة التحفيظ</th>
                    <th className="py-2.5 px-3 border-l border-black">لقاء الجمعة</th>
                    <th className="py-2.5 px-3">الحالة والغياب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black">
                  {filteredGeneralStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-600 font-bold">
                        لا توجد سجلات طلاب مطابقة لخيارات الفلترة الحالية.
                      </td>
                    </tr>
                  ) : (
                    filteredGeneralStudents.map((s, idx) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                        <td className="py-2 px-4 border-l border-black">{renderClickableStudentName(s)}</td>
                        <td className="py-2 px-3 border-l border-black">{s.grade}</td>
                        <td className="py-2 px-3 border-l border-black tabular-nums dir-ltr text-right">{s.guardianPhone}</td>
                        <td className="py-2 px-3 border-l border-black">{groups.find(g => g.id === s.tahfeezGroupId)?.name || '—'}</td>
                        <td className="py-2 px-3 border-l border-black">{groups.find(g => g.id === s.tarbawiGroupId)?.name || '—'}</td>
                        <td className="py-2 px-3 tabular-nums font-bold">
                          {s.status === 'active'
                            ? `منتظم (${getStudentAbsenceCountThisMonth ? getStudentAbsenceCountThisMonth(s.id) : 0} غياب)`
                            : s.status === 'dropped'
                            ? `منقطع (${s.droppedReason || 'بدون سبب'})`
                            : 'مفصول مؤقتاً'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DOCUMENT: FINANCIAL DUES */}
        {activeReportType === 'finance' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black pb-2">
              <h3 className="text-sm font-bold text-black">
                تقرير الاستحقاقات المالية والتحصيل ومتأخرات الطلاب ({filteredDues.length} بند)
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
                <span>المستحق: {financeTotals.totalAmount.toLocaleString()} ج</span>
                <span className="text-emerald-800">المحصل: {financeTotals.totalPaid.toLocaleString()} ج</span>
                <span className="text-red-700">المتبقي: {financeTotals.totalRemaining.toLocaleString()} ج</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-gray-100 text-black font-bold border-b border-black">
                    <th className="py-2.5 px-3 border-l border-black w-12 text-center">م</th>
                    <th className="py-2.5 px-4 border-l border-black">الطالب</th>
                    <th className="py-2.5 px-3 border-l border-black">الشهر والبند</th>
                    <th className="py-2.5 px-3 border-l border-black">المستحق</th>
                    <th className="py-2.5 px-3 border-l border-black">المحصل</th>
                    <th className="py-2.5 px-3 border-l border-black">المتبقي</th>
                    <th className="py-2.5 px-3">حالة السداد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black">
                  {filteredDues.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-600 font-bold">
                        لا توجد استحقاقات مالية مطابقة لخيارات الفلترة الحالية.
                      </td>
                    </tr>
                  ) : (
                    filteredDues.map((d, idx) => {
                      const student = students.find(s => s.id === d.studentId);
                      const rem = Math.max(0, d.amount - d.paidAmount);
                      return (
                        <tr key={d.id}>
                          <td className="py-2 px-3 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                          <td className="py-2 px-4 border-l border-black">{renderClickableStudentName(student)}</td>
                          <td className="py-2 px-3 border-l border-black">{d.month} ({d.kind === 'fine' ? 'غرامة' : 'اشتراك'})</td>
                          <td className="py-2 px-3 border-l border-black tabular-nums font-bold">{d.amount} ج</td>
                          <td className="py-2 px-3 border-l border-black tabular-nums text-emerald-800 font-bold">{d.paidAmount} ج</td>
                          <td className="py-2 px-3 border-l border-black tabular-nums text-red-700 font-black">{rem} ج</td>
                          <td className="py-2 px-3 font-bold">{d.status === 'paid' ? 'مسدد' : 'متأخر'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredDues.length > 0 && (
                  <tfoot>
                    <tr className="bg-gray-100 font-black border-t-2 border-black">
                      <td colSpan={3} className="py-2.5 px-4 border-l border-black text-left">الإجمالي الكلي:</td>
                      <td className="py-2.5 px-3 border-l border-black tabular-nums">{financeTotals.totalAmount.toLocaleString()} ج</td>
                      <td className="py-2.5 px-3 border-l border-black tabular-nums text-emerald-800">{financeTotals.totalPaid.toLocaleString()} ج</td>
                      <td className="py-2.5 px-3 border-l border-black tabular-nums text-red-700">{financeTotals.totalRemaining.toLocaleString()} ج</td>
                      <td className="py-2.5 px-3">—</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* DOCUMENT: BRANCH COMPARISON */}
        {activeReportType === 'branch_comparison' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-black border-b border-black pb-2">
              تقرير المقارنة الشاملة بين فروع المدرسة القرآنية
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-gray-100 text-black font-bold border-b border-black">
                    <th className="py-2.5 px-3 border-l border-black text-center w-10">م</th>
                    <th className="py-2.5 px-4 border-l border-black">اسم الفرع</th>
                    <th className="py-2.5 px-3 border-l border-black">المدينة والمسؤول</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">الطلاب المنتظمون</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">المعلمون</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">السعة والإشغال</th>
                    <th className="py-2.5 px-3 border-l border-black">المحصل المالي</th>
                    <th className="py-2.5 px-3 border-l border-black">المتأخرات</th>
                    <th className="py-2.5 px-3 text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black">
                  {branches.map((b, idx) => {
                    const bStudents = students.filter(s => s.branchId === b.id && s.status === 'active');
                    const bTeachers = teachers.filter(t => t.branchId === b.id);
                    const bDues = dues.filter(d => d.branchId === b.id);
                    const bCollected = bDues.reduce((sum, d) => sum + d.paidAmount, 0);
                    const bTotalDue = bDues.reduce((sum, d) => sum + d.amount, 0);
                    const bArrears = Math.max(0, bTotalDue - bCollected);
                    const bCapacity = b.capacity || 100;
                    const bOccupancy = Math.min(100, Math.round((bStudents.length / bCapacity) * 100));

                    return (
                      <tr key={b.id}>
                        <td className="py-2.5 px-3 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-4 border-l border-black font-bold text-black">{b.name}</td>
                        <td className="py-2.5 px-3 border-l border-black">{b.city} — {b.managerName}</td>
                        <td className="py-2.5 px-3 border-l border-black text-center tabular-nums font-black">{bStudents.length}</td>
                        <td className="py-2.5 px-3 border-l border-black text-center tabular-nums">{bTeachers.length}</td>
                        <td className="py-2.5 px-3 border-l border-black text-center tabular-nums font-bold">{bStudents.length}/{bCapacity} ({bOccupancy}%)</td>
                        <td className="py-2.5 px-3 border-l border-black tabular-nums font-bold text-emerald-800">{bCollected.toLocaleString()} ج</td>
                        <td className="py-2.5 px-3 border-l border-black tabular-nums font-black text-red-700">{bArrears.toLocaleString()} ج</td>
                        <td className="py-2.5 px-3 text-center font-bold">{b.active ? 'نشط' : 'متوقف'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DOCUMENT: TEACHERS ATTENDANCE ROLL */}
        {activeReportType === 'teachers' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-black border-b border-black pb-2">
              كشف حضور وانصراف المعلمين والمحفظين — بتاريخ ({teacherDateFilter})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-gray-100 text-black font-bold border-b border-black">
                    <th className="py-2.5 px-3 border-l border-black w-10 text-center">م</th>
                    <th className="py-2.5 px-4 border-l border-black">اسم المعلم / المحفظ</th>
                    <th className="py-2.5 px-3 border-l border-black">رقم الهاتف</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">الحالة</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">وقت الحضور</th>
                    <th className="py-2.5 px-3 border-l border-black text-center">وقت الانصراف</th>
                    <th className="py-2.5 px-4">سبب العذر / الملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black">
                  {filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-600 font-bold">
                        لا يوجد معلمون مطابقون لخيارات البحث الحالية.
                      </td>
                    </tr>
                  ) : (
                    filteredTeachers.map((t, idx) => {
                      const att = teacherAttendance.find(
                        a => a.teacherId === t.id && a.date === teacherDateFilter
                      );
                      return (
                        <tr key={t.id}>
                          <td className="py-2.5 px-3 border-l border-black text-center font-bold tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-4 border-l border-black font-bold">{t.fullName}</td>
                          <td className="py-2.5 px-3 border-l border-black tabular-nums dir-ltr text-right">{t.phone}</td>
                          <td className="py-2.5 px-3 border-l border-black text-center font-bold">
                            {!att ? (
                              <span className="text-gray-500">لم يُسجَّل</span>
                            ) : att.status === 'absent' ? (
                              <span className="text-red-700">غائب</span>
                            ) : att.status === 'excused' ? (
                              <span className="text-amber-800">معذور</span>
                            ) : (
                              <span className="text-emerald-800">حاضر</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 border-l border-black text-center tabular-nums">
                            {att && att.status === 'present' ? (att.checkIn || '15:30') : '—'}
                          </td>
                          <td className="py-2.5 px-3 border-l border-black text-center tabular-nums">
                            {att && att.status === 'present' ? (att.checkOut || '18:00') : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-gray-700">
                            {!att
                              ? 'لم يتم تسجيل دوام لهذا التاريخ'
                              : att.excuseReason || (att.status === 'present' ? 'دوام منتظم' : '—')}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
