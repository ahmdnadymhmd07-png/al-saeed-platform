import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, EducationalStage, FeeMode, Group, Teacher } from '../types';
import { 
  UserPlus, 
  Search, 
  Download, 
  ShieldAlert, 
  Eye, 
  Trash2, 
  Printer, 
  CheckCircle2, 
  AlertCircle,
  AlertTriangle,
  UserMinus,
  RefreshCw,
  X,
  Edit3,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check,
  Phone,
  BookOpen,
  Calendar
} from 'lucide-react';

interface StudentsViewProps {
  onSelectStudent: (student: Student) => void;
  onPrintAdmissionSlip: (student: Student) => void;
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

export interface SearchableSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  group?: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  buttonClassName?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'اختر من القائمة...',
  searchPlaceholder = 'اكتب للبحث السريع...',
  emptyMessage = 'لا توجد نتائج مطابقة للبحث',
  className = '',
  buttonClassName = ''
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
      setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const groupedItems = useMemo(() => {
    const groupsMap = new Map<string, SearchableSelectOption[]>();
    filteredOptions.forEach((opt) => {
      const grp = opt.group || '';
      if (!groupsMap.has(grp)) groupsMap.set(grp, []);
      groupsMap.get(grp)!.push(opt);
    });
    return Array.from(groupsMap.entries());
  }, [filteredOptions]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 text-right transition cursor-pointer ${
          buttonClassName ||
          'px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold text-[#4A2F18] hover:border-[#B9895B]'
        }`}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : <span className="text-[#8C6D53] font-normal">{placeholder}</span>}
        </span>
        <ChevronDown className={`w-4 h-4 text-[#8C6D53] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full min-w-[230px] bg-white rounded-xl border border-[#D8C3AE] shadow-xl overflow-hidden">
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

          <div className="max-h-56 overflow-y-auto divide-y divide-[#F6EEE4]">
            {filteredOptions.length === 0 ? (
              <div className="py-5 px-3 text-center text-[11px] text-[#8C6D53]">
                {emptyMessage}
              </div>
            ) : (
              groupedItems.map(([groupName, items]) => (
                <div key={groupName || 'default'}>
                  {groupName && (
                    <div className="px-3 py-1 bg-[#F6EEE4]/80 text-[10px] font-extrabold text-[#8C6D53] sticky top-0">
                      {groupName}
                    </div>
                  )}
                  {items.map((opt) => {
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
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const GRADE_GROUPS: {
  groupLabel: string;
  stage: EducationalStage;
  grades: string[];
}[] = [
  {
    groupLabel: 'مرحلة الحضانة',
    stage: 'primary',
    grades: ['أولى حضانة', 'ثانية حضانة']
  },
  {
    groupLabel: 'المرحلة الابتدائية',
    stage: 'primary',
    grades: [
      'الصف الأول الابتدائي',
      'الصف الثاني الابتدائي',
      'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي',
      'الصف الخامس الابتدائي',
      'الصف السادس الابتدائي'
    ]
  },
  {
    groupLabel: 'المرحلة الإعدادية',
    stage: 'prep',
    grades: [
      'الصف الأول الإعدادي',
      'الصف الثاني الإعدادي',
      'الصف الثالث الإعدادي'
    ]
  },
  {
    groupLabel: 'المرحلة الثانوية',
    stage: 'secondary_up',
    grades: [
      'الصف الأول الثانوي',
      'الصف الثاني الثانوي',
      'الصف الثالث الثانوي'
    ]
  },
  {
    groupLabel: 'المرحلة الجامعية والخريجون',
    stage: 'secondary_up',
    grades: [
      'الفرقة الأولى جامعي',
      'الفرقة الثانية جامعي',
      'الفرقة الثالثة جامعي',
      'الفرقة الرابعة جامعي',
      'الفرقة الخامسة جامعي',
      'خريج'
    ]
  }
];

const ALL_STANDARD_GRADES = GRADE_GROUPS.flatMap(g => g.grades);

const getStageForGrade = (gradeValue: string): EducationalStage => {
  const found = GRADE_GROUPS.find(g => g.grades.includes(gradeValue));
  if (found) return found.stage;
  if (gradeValue.includes('حضانة') || gradeValue.includes('الابتدائي')) return 'primary';
  if (gradeValue.includes('الإعدادي') || gradeValue.includes('الاعدادي')) return 'prep';
  return 'secondary_up';
};

const checkIsFemale = (genderValue: string | undefined | null): boolean => {
  if (!genderValue) return false;
  const normalized = String(genderValue).trim().toLowerCase();
  return normalized === 'female' || normalized === 'أنثى' || normalized === 'أنثي';
};

const parseNationalId = (nationalId: string) => {
  if (!nationalId || nationalId.length !== 14) return null;

  const centuryCode = parseInt(nationalId.charAt(0), 10);
  let century = 0;
  if (centuryCode === 2) century = 1900;
  else if (centuryCode === 3) century = 2000;
  else return null;

  const year = century + parseInt(nationalId.substring(1, 3), 10);
  const month = parseInt(nationalId.substring(3, 5), 10);
  const day = parseInt(nationalId.substring(5, 7), 10);

  const birthDateObj = new Date(year, month - 1, day);
  if (
    isNaN(birthDateObj.getTime()) ||
    birthDateObj.getFullYear() !== year ||
    birthDateObj.getMonth() !== month - 1 ||
    birthDateObj.getDate() !== day
  ) {
    return null;
  }

  const birthDateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const today = new Date();
  let ageYears = today.getFullYear() - year;
  let ageMonths = today.getMonth() - (month - 1);
  let ageDays = today.getDate() - day;

  if (ageDays < 0) {
    ageMonths--;
    const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
    ageDays += lastMonth.getDate();
  }

  if (ageMonths < 0) {
    ageYears--;
    ageMonths += 12;
  }

  return {
    birthDate: birthDateString,
    ageText: `${ageYears} سنة، و ${ageMonths} شهر، و ${ageDays} يوم`
  };
};

interface DuplicateMatch {
  student: Student;
  matchType: 'national_id' | 'exact_name' | 'similar_name';
}

const PAGE_SIZE = 40;

export const StudentsView: React.FC<StudentsViewProps> = ({ onSelectStudent, onPrintAdmissionSlip }) => {
  const { 
    students, 
    groups, 
    teachers, 
    branches, 
    families, 
    selectedBranchId, 
    addStudent, 
    updateStudent, 
    deleteStudent, 
    setStudentDropped,
    reactivateStudent,
    checkStudentBan,
    getStudentAbsenceCountThisMonth,
    currentUser
  } = useApp();

  // تحديد حجم الشاشة لرسم عرض واحد فقط (موبايل أو كمبيوتر) بدل رسم الاثنين معاً
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobileView(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // فهارس سريعة O(1) للحلقات والمعلمين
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

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [bannedFilter, setBannedFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  
  const [studentToDrop, setStudentToDrop] = useState<Student | null>(null);
  const [dropReason, setDropReason] = useState('انتقال لظروف عائلية أو سكنية');
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);
  
  const [studentToDeletePermanent, setStudentToDeletePermanent] = useState<Student | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [studentBranchId, setStudentBranchId] = useState<string>(
    selectedBranchId !== 'all' ? selectedBranchId : branches[0]?.id || 'b1'
  );
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [ageDetails, setAgeDetails] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [stage, setStage] = useState<EducationalStage>('primary');
  const [grade, setGrade] = useState('الصف الرابع الابتدائي');
  const [tahfeezGroupId, setTahfeezGroupId] = useState(groups.find(g => g.departmentId === 'tahfeez')?.id || '');
  const [tarbawiGroupId, setTarbawiGroupId] = useState(groups.find(g => g.departmentId === 'tarbawi')?.id || '');
  const [guardianPhone, setGuardianPhone] = useState('');
  
  const [isOrphan, setIsOrphan] = useState(false);
  const [hasSpecialFeeException, setHasSpecialFeeException] = useState(false);
  const [feeMode, setFeeMode] = useState<FeeMode>('normal');
  const [feeDiscountAmount, setFeeDiscountAmount] = useState<number>(0);
  const [feeReason, setFeeReason] = useState('');

  const [familyId, setFamilyId] = useState<string>('');
  const [joinDate, setJoinDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [confirmDuplicateName, setConfirmDuplicateName] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setGroupFilter('all');
  }, [selectedBranchId]);

  // العودة للصفحة الأولى عند تغيير أي فلتر أو بحث
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedBranchId, statusFilter, genderFilter, stageFilter, groupFilter, bannedFilter, searchQuery]);

  const gradeOptions: SearchableSelectOption[] = useMemo(() => {
    const list: SearchableSelectOption[] = [];
    if (grade && !ALL_STANDARD_GRADES.includes(grade)) {
      list.push({ value: grade, label: grade, group: 'صف مسجل سابقاً' });
    }
    GRADE_GROUPS.forEach((grp) => {
      grp.grades.forEach((g) => {
        list.push({
          value: g,
          label: g,
          group: grp.groupLabel
        });
      });
    });
    return list;
  }, [grade]);

  const tahfeezGroupOptions: SearchableSelectOption[] = useMemo(() => {
    return groups
      .filter(
        (g) =>
          g.departmentId === 'tahfeez' &&
          (g.active !== false || g.id === tahfeezGroupId) &&
          (g.branchId === studentBranchId || !g.branchId)
      )
      .map((g) => {
        const teacherName = teachersByIdMap.get(g.teacherId)?.fullName;
        return {
          value: g.id,
          label: g.name,
          subLabel: teacherName ? `المعلم: ${teacherName} • ${g.days.join('، ')}` : g.days.join('، ')
        };
      });
  }, [groups, teachersByIdMap, studentBranchId, tahfeezGroupId]);

  const tarbawiGroupOptions: SearchableSelectOption[] = useMemo(() => {
    return groups
      .filter(
        (g) =>
          g.departmentId === 'tarbawi' &&
          (g.active !== false || g.id === tarbawiGroupId) &&
          (g.branchId === studentBranchId || !g.branchId)
      )
      .map((g) => {
        const teacherName = teachersByIdMap.get(g.teacherId)?.fullName;
        return {
          value: g.id,
          label: g.name,
          subLabel: teacherName ? `المعلم: ${teacherName} • ${g.days.join('، ')}` : g.days.join('، ')
        };
      });
  }, [groups, teachersByIdMap, studentBranchId, tarbawiGroupId]);

  const filterGroupOptions: SearchableSelectOption[] = useMemo(() => {
    const list: SearchableSelectOption[] = [{ value: 'all', label: 'جميع الحلقات' }];
    groups
      .filter((g) => {
        if (g.active === false) return false;
        if (selectedBranchId !== 'all' && g.branchId && g.branchId !== selectedBranchId) return false;
        return true;
      })
      .forEach((g) => {
        const teacherName = teachersByIdMap.get(g.teacherId)?.fullName;
        const branchName = selectedBranchId === 'all' ? branches.find((b) => b.id === g.branchId)?.name : undefined;
        const subParts = [
          teacherName ? `المعلم: ${teacherName}` : '',
          branchName || ''
        ].filter(Boolean);

        list.push({
          value: g.id,
          label: g.name,
          subLabel: subParts.length > 0 ? subParts.join(' • ') : undefined,
          group: g.departmentId === 'tahfeez' ? 'حلقات التحفيظ' : 'لقاء الجمعة التربوي'
        });
      });
    return list;
  }, [groups, teachersByIdMap, branches, selectedBranchId]);

  const handleStudentBranchChange = (newBranchId: string) => {
    setStudentBranchId(newBranchId);
    const branchTahfeez = groups.filter(
      (g) => g.departmentId === 'tahfeez' && g.active !== false && (g.branchId === newBranchId || !g.branchId)
    );
    if (!branchTahfeez.some((g) => g.id === tahfeezGroupId)) {
      setTahfeezGroupId(branchTahfeez[0]?.id || '');
    }

    const branchTarbawi = groups.filter(
      (g) => g.departmentId === 'tarbawi' && g.active !== false && (g.branchId === newBranchId || !g.branchId)
    );
    if (!branchTarbawi.some((g) => g.id === tarbawiGroupId)) {
      setTarbawiGroupId(branchTarbawi[0]?.id || '');
    }
  };

  const handleNationalIdChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 14);
    setNationalId(cleaned);

    if (cleaned.length === 14) {
      const parsed = parseNationalId(cleaned);
      if (parsed) {
        setBirthDate(parsed.birthDate);
        setAgeDetails(parsed.ageText);
      } else {
        setBirthDate('');
        setAgeDetails('الرقم القومي غير صحيح أو التاريخ غير صالح');
      }
    } else {
      setBirthDate('');
      setAgeDetails('');
    }
  };

  const duplicateStudentMatches = useMemo<DuplicateMatch[]>(() => {
    if (!isFormOpen) return [];
    const normInputName = normalizeArabicText(fullName);
    const inputTokens = normInputName.split(' ').filter(Boolean);
    const inputThreeTokens = inputTokens.length >= 3 ? inputTokens.slice(0, 3).join(' ') : '';
    const cleanNatId = nationalId.trim();

    if (inputTokens.length < 3 && cleanNatId.length !== 14) return [];

    const matches: DuplicateMatch[] = [];

    for (const s of students) {
      if (editingStudentId && s.id === editingStudentId) continue;

      if (cleanNatId.length === 14 && s.nationalId && s.nationalId.trim() === cleanNatId) {
        matches.push({ student: s, matchType: 'national_id' });
        continue;
      }

      const normExisting = normalizeArabicText(s.fullName);
      if (normInputName && normExisting === normInputName) {
        matches.push({ student: s, matchType: 'exact_name' });
        continue;
      }

      if (inputThreeTokens) {
        const existingTokens = normExisting.split(' ').filter(Boolean);
        if (existingTokens.length >= 3 && existingTokens.slice(0, 3).join(' ') === inputThreeTokens) {
          matches.push({ student: s, matchType: 'similar_name' });
        }
      }
    }

    return matches;
  }, [isFormOpen, fullName, nationalId, students, editingStudentId]);

  const hasNationalIdDuplicate = useMemo(
    () => duplicateStudentMatches.some((m) => m.matchType === 'national_id'),
    [duplicateStudentMatches]
  );

  const hasNameDuplicate = useMemo(
    () => duplicateStudentMatches.some((m) => m.matchType === 'exact_name' || m.matchType === 'similar_name'),
    [duplicateStudentMatches]
  );

  const detectedSiblings = useMemo(() => {
    if (!isFormOpen) return [];
    const cleanPhone = guardianPhone.replace(/\D/g, '').slice(-9);
    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    const fatherNamePattern = nameParts.length >= 2 ? nameParts.slice(1).join(' ') : '';

    if (!cleanPhone && fatherNamePattern.length < 3) return [];

    return students.filter(s => {
      if (editingStudentId && s.id === editingStudentId) return false;
      if (normalizeArabicText(s.fullName) === normalizeArabicText(fullName)) return false;

      const sPhone = s.guardianPhone ? s.guardianPhone.replace(/\D/g, '').slice(-9) : '';
      const isPhoneMatch = cleanPhone.length >= 9 && sPhone === cleanPhone;

      const sNameParts = s.fullName.trim().split(/\s+/).filter(Boolean);
      const sFatherNamePattern = sNameParts.length >= 2 ? sNameParts.slice(1).join(' ') : '';
      const isNameMatch = fatherNamePattern.length >= 4 && sFatherNamePattern.includes(fatherNamePattern);

      return isPhoneMatch || isNameMatch;
    });
  }, [isFormOpen, guardianPhone, fullName, students, editingStudentId]);

  const familyAndSiblingsOptions: SearchableSelectOption[] = useMemo(() => {
    if (!isFormOpen) return [];
    const list: SearchableSelectOption[] = [
      {
        value: '',
        label: 'طالب منفرد (بدون أسرة مسجلة)',
        subLabel: 'لا يُطبّق عليه خصم الإخوة'
      }
    ];

    const addedValues = new Set<string>(['']);

    detectedSiblings.forEach((s) => {
      const val = s.familyId || s.id;
      if (!addedValues.has(val)) {
        addedValues.add(val);
        list.push({
          value: val,
          label: `شقيق/ة: ${s.fullName}`,
          subLabel: `${s.grade}${s.guardianPhone ? ` • هاتف: ${s.guardianPhone}` : ''}`,
          group: 'أشقاء مكتشفون تلقائياً'
        });
      }
    });

    families.forEach((f) => {
      if (!addedValues.has(f.id)) {
        addedValues.add(f.id);
        const subParts = [
          f.guardianPhone ? `هاتف: ${f.guardianPhone}` : '',
          f.note || ''
        ].filter(Boolean);
        list.push({
          value: f.id,
          label: f.familyName,
          subLabel: subParts.join(' • ') || undefined,
          group: 'الأسر المسجلة بالنظام'
        });
      }
    });

    students
      .filter((s) => {
        if (editingStudentId && s.id === editingStudentId) return false;
        if (s.status === 'left' || s.status === 'dropped') return false;
        return !studentBranchId || s.branchId === studentBranchId;
      })
      .forEach((s) => {
        const val = s.familyId || s.id;
        if (!addedValues.has(val)) {
          addedValues.add(val);
          list.push({
            value: val,
            label: s.fullName,
            subLabel: `${s.grade}${s.guardianPhone ? ` • ${s.guardianPhone}` : ''}`,
            group: 'ربط بطالب مسجل بالفرع'
          });
        }
      });

    return list;
  }, [isFormOpen, detectedSiblings, families, students, studentBranchId, editingStudentId]);

  const filteredStudents = useMemo(() => {
    const queryNorm = normalizeArabicText(searchQuery);
    const rawQuery = searchQuery.trim();

    return students.filter(s => {
      const isFemale = checkIsFemale(s.gender);
      const actualGender = isFemale ? 'female' : 'male';

      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (genderFilter !== 'all' && actualGender !== genderFilter) return false;
      if (stageFilter !== 'all' && s.stage !== stageFilter) return false;
      if (groupFilter !== 'all' && s.tahfeezGroupId !== groupFilter && s.tarbawiGroupId !== groupFilter) return false;
      if (bannedFilter === 'banned') {
        if (!checkStudentBan(s.id).isBanned) return false;
      }
      if (rawQuery) {
        const matchesName = normalizeArabicText(s.fullName).includes(queryNorm);
        const matchesPhone = (s.guardianPhone || '').includes(rawQuery);
        const matchesNatId = (s.nationalId || '').includes(rawQuery);
        if (!matchesName && !matchesPhone && !matchesNatId) return false;
      }
      return true;
    });
  }, [students, selectedBranchId, statusFilter, genderFilter, stageFilter, groupFilter, bannedFilter, searchQuery, checkStudentBan]);

  // تقسيم النتائج إلى صفحات (40 طالب لكل صفحة) لمنع تهنيج الموبايل
  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedStudents = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredStudents, safeCurrentPage]);

  const selectedTahfeezGroup = groupsByIdMap.get(tahfeezGroupId);
  const selectedTahfeezTeacher = selectedTahfeezGroup ? teachersByIdMap.get(selectedTahfeezGroup.teacherId) : undefined;

  const selectedTarbawiGroup = groupsByIdMap.get(tarbawiGroupId);
  const selectedTarbawiTeacher = selectedTarbawiGroup ? teachersByIdMap.get(selectedTarbawiGroup.teacherId) : undefined;

  const handleGuardianPhoneChange = (val: string) => {
    setGuardianPhone(val);
  };

  const handleStageChange = (newStage: EducationalStage) => {
    setStage(newStage);
    if (newStage === 'primary') setGrade('الصف الرابع الابتدائي');
    else if (newStage === 'prep') setGrade('الصف الأول الإعدادي');
    else setGrade('الصف الأول الثانوي');
  };

  const handleGradeChange = (newGrade: string) => {
    setGrade(newGrade);
    setStage(getStageForGrade(newGrade));
  };

  const handleToggleOrphan = (checked: boolean) => {
    setIsOrphan(checked);
    if (checked) {
      setHasSpecialFeeException(false);
      setFeeMode('exempt');
      setFeeDiscountAmount(0);
      if (!feeReason || feeReason === 'غير مقتدر مادياً') {
        setFeeReason('إعفاء أيتام');
      }
    } else {
      setFeeMode('normal');
      setFeeDiscountAmount(0);
      setFeeReason('');
    }
  };

  const handleToggleFeeException = (checked: boolean) => {
    setHasSpecialFeeException(checked);
    if (checked) {
      setIsOrphan(false);
      setFeeMode('exempt');
      setFeeDiscountAmount(0);
      if (!feeReason || feeReason === 'إعفاء أيتام') {
        setFeeReason('غير مقتدر مادياً');
      }
    } else {
      setFeeMode('normal');
      setFeeDiscountAmount(0);
      setFeeReason('');
    }
  };

  const handleFeeModeSelectChange = (newMode: FeeMode) => {
    setFeeMode(newMode);
    if (newMode === 'normal') {
      setFeeDiscountAmount(0);
      setFeeReason('');
    } else if (newMode === 'exempt') {
      setFeeDiscountAmount(0);
      if (!feeReason) {
        setFeeReason(isOrphan ? 'إعفاء أيتام' : 'غير مقتدر مادياً');
      }
    } else if (newMode === 'discount') {
      if (!feeReason || feeReason === 'إعفاء أيتام') {
        setFeeReason(isOrphan ? 'خصم أيتام' : 'خصم لظروف خاصة');
      }
    }
  };

  const resetFormFields = (targetBranchId?: string) => {
    const activeBranch = targetBranchId || (selectedBranchId !== 'all' ? selectedBranchId : branches[0]?.id || 'b1');
    setEditingStudentId(null);
    setFullName('');
    setNationalId('');
    setBirthDate('');
    setAgeDetails('');
    setGender('male');
    setStage('primary');
    setGrade('الصف الرابع الابتدائي');
    setTahfeezGroupId(
      groups.find(g => g.departmentId === 'tahfeez' && g.active !== false && (g.branchId === activeBranch || !g.branchId))?.id || ''
    );
    setTarbawiGroupId(
      groups.find(g => g.departmentId === 'tarbawi' && g.active !== false && (g.branchId === activeBranch || !g.branchId))?.id || ''
    );
    setGuardianPhone('');
    setIsOrphan(false);
    setHasSpecialFeeException(false);
    setFeeMode('normal');
    setFeeDiscountAmount(0);
    setFeeReason('');
    setFamilyId('');
    setNotes('');
    setAgreementAccepted(false);
    setConfirmDuplicateName(false);
    setFormError(null);
  };

  const handleOpenAddNew = () => {
    const defaultBranch = selectedBranchId !== 'all' ? selectedBranchId : branches[0]?.id || 'b1';
    setStudentBranchId(defaultBranch);
    resetFormFields(defaultBranch);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (student: Student) => {
    const isFemale = checkIsFemale(student.gender);
    setEditingStudentId(student.id);
    setStudentBranchId(student.branchId);
    setFullName(student.fullName);
    setNationalId(student.nationalId || '');
    if (student.nationalId && student.nationalId.length === 14) {
      const parsed = parseNationalId(student.nationalId);
      if (parsed) {
        setBirthDate(parsed.birthDate);
        setAgeDetails(parsed.ageText);
      }
    } else {
      setBirthDate(student.birthDate || '');
      setAgeDetails('');
    }
    setGender(isFemale ? 'female' : 'male');
    setStage(student.stage);
    setGrade(student.grade || 'الصف الرابع الابتدائي');
    setTahfeezGroupId(student.tahfeezGroupId || '');
    setTarbawiGroupId(student.tarbawiGroupId || '');
    setGuardianPhone(student.guardianPhone);

    const orphanFlag = Boolean(student.isOrphan);
    const currentFeeMode: FeeMode = student.feeMode || 'normal';
    const isSpecialException = !orphanFlag && (currentFeeMode === 'exempt' || currentFeeMode === 'discount');

    setIsOrphan(orphanFlag);
    setHasSpecialFeeException(isSpecialException);
    if (orphanFlag) {
      setFeeMode(currentFeeMode);
    } else if (isSpecialException) {
      setFeeMode(currentFeeMode);
    } else {
      setFeeMode('normal');
    }
    setFeeDiscountAmount(student.feeDiscountAmount || 0);
    setFeeReason(student.feeReason || '');

    setFamilyId(student.familyId || '');
    setJoinDate(student.joinDate || new Date().toISOString().slice(0, 10));
    setNotes(student.notes || '');
    setAgreementAccepted(true);
    setConfirmDuplicateName(false);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 4) {
      setFormError('الاسم رباعي إلزامي: يرجى كتابة الاسم الرباعي كاملاً (4 أجزاء على الأقل)');
      return;
    }

    if (nationalId && nationalId.length !== 14) {
      setFormError('الرقم القومي يجب أن يكون 14 رقماً بالضبط');
      return;
    }

    if (hasNationalIdDuplicate) {
      const dup = duplicateStudentMatches.find(m => m.matchType === 'national_id')?.student;
      setFormError(`لا يمكن الحفظ: الرقم القومي مسجل مسبقاً للطالب (${dup?.fullName})!`);
      return;
    }

    if (hasNameDuplicate && !confirmDuplicateName) {
      setFormError('تنبيه: يوجد طالب مسجل مسبقاً بنفس الاسم! يرجى مراجعة التنبيه أسفل حقل الاسم وتأكيد أنه طالب مختلف إذا رغبت في المتابعة.');
      return;
    }

    const cleaned = guardianPhone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setFormError('يرجى إدخال رقم هاتف ولي الأمر صحيحاً');
      return;
    }
    let finalPhone = cleaned;
    if (finalPhone.startsWith('0')) {
      finalPhone = '20' + finalPhone.substring(1);
    } else if (!finalPhone.startsWith('20')) {
      finalPhone = '20' + finalPhone;
    }

    const hasAnyFeeSpecial = isOrphan || hasSpecialFeeException;
    if (hasAnyFeeSpecial && feeMode === 'discount' && (!feeDiscountAmount || feeDiscountAmount <= 0)) {
      setFormError('يرجى إدخال قيمة الخصم بالجنيه');
      return;
    }

    if (hasSpecialFeeException && feeMode !== 'normal' && !feeReason.trim()) {
      setFormError('يرجى كتابة سبب الإعفاء أو الخصم (مثل: غير مقتدر مادياً / بحث اجتماعي)');
      return;
    }

    if (!agreementAccepted) {
      setFormError('يجب تأكيد اطلاع ولي الأمر على شروط الالتحاق والموافقة عليها');
      return;
    }

    setIsSubmitting(true);

    try {
      const finalFeeMode: FeeMode = hasAnyFeeSpecial ? feeMode : 'normal';
      const finalDiscountAmount = finalFeeMode === 'discount' ? feeDiscountAmount : 0;
      const finalReason = finalFeeMode !== 'normal'
        ? (feeReason.trim() || (isOrphan ? 'إعفاء أيتام' : 'غير مقتدر مادياً'))
        : '';

      const studentData = {
        branchId: studentBranchId,
        fullName: fullName.trim(),
        nationalId: nationalId.trim() || undefined,
        birthDate: birthDate || undefined,
        gender: gender,
        grade,
        stage,
        guardianPhone: finalPhone,
        isOrphan,
        feeMode: finalFeeMode,
        feeDiscountAmount: finalDiscountAmount,
        feeReason: finalReason,
        familyId: familyId || (detectedSiblings.length > 0 ? (detectedSiblings[0].familyId || detectedSiblings[0].id) : undefined),
        joinDate,
        notes: notes.trim(),
        status: 'active' as const,
        agreementAccepted: true,
        agreementDate: joinDate,
        tahfeezGroupId,
        tarbawiGroupId
      };

      if (editingStudentId) {
        await updateStudent(editingStudentId, studentData);
        setActionSuccessNotice(`تم تعديل بيانات الطالب (${fullName.trim()}) بنجاح!`);
        setTimeout(() => setActionSuccessNotice(null), 4000);
        setIsFormOpen(false);
        resetFormFields();
      } else {
        const newStudent = await addStudent(studentData);
        setIsFormOpen(false);
        resetFormFields();
        if (newStudent) {
          onPrintAdmissionSlip(newStudent);
        }
      }
    } catch (err: any) {
      setFormError('حدث خطأ أثناء حفظ البيانات في Supabase: ' + (err?.message || 'خطأ غير معروف'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['المعرف', 'الاسم رباعي', 'الرقم القومي', 'تاريخ الميلاد', 'النوع', 'المرحلة', 'الصف', 'هاتف ولي الأمر', 'اليتيم', 'حالة الاشتراك', 'سبب الإعفاء/الخصم', 'الحالة'];
    const rows = filteredStudents.map(s => {
      const isFemale = checkIsFemale(s.gender);
      return [
        s.id,
        `"${s.fullName}"`,
        s.nationalId || '',
        s.birthDate || '',
        isFemale ? 'أنثى' : 'ذكر',
        s.stage === 'primary' ? 'ابتدائي' : s.stage === 'prep' ? 'إعدادي' : 'ثانوي فما فوق',
        `"${s.grade}"`,
        s.guardianPhone,
        s.isOrphan ? 'يتيم' : 'غير يتيم',
        s.feeMode,
        `"${s.feeReason || ''}"`,
        s.status
      ];
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `طلاب_مدرسة_السعيد_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const showFeeDetailsBox = isOrphan || hasSpecialFeeException;

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body, html {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
          }
          .printable-admission-modal {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            height: auto !important;
            padding-top: 12mm !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs no-print">
        <div>
          <h2 className="text-base font-bold text-[#4A2F18]">شؤون الطلاب واستمارة القيد والتسجيل</h2>
          <p className="text-xs text-[#8C6D53]">
            تسجيل الطلاب الجدد، الرقم القومي والحساب التلقائي للعمر، تعديل البيانات، وربط الإخوة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleExportCSV}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-lg text-xs font-bold transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#8C6D53]" />
            <span>تصدير CSV</span>
          </button>
           
          {(currentUser?.role === 'admin' || currentUser?.role === 'data_entry') && (
            <button
              onClick={handleOpenAddNew}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#D8C3AE]" />
              <span>استمارة تقديم طالب جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-[#FFFFFF] p-3.5 rounded-xl border border-[#E8DCCF] no-print">
        <div className="relative col-span-2 sm:col-span-1">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-[#8C6D53]" />
          <input
            type="text"
            placeholder="بحث بالاسم، الهاتف، أو الرقم القومي..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-9 py-1.5 text-xs rounded-lg border border-[#E8DCCF] focus:outline-hidden focus:border-[#4A2F18] bg-[#FBF8F5]"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] focus:outline-hidden bg-[#FBF8F5] text-[#4A2F18] font-bold"
          >
            <option value="all">كل حالات القيد</option>
            <option value="active">الطلاب المنتظمون</option>
            <option value="dropped">الطلاب المنقطعون</option>
            <option value="suspended">المفصولون مؤقتاً</option>
          </select>
        </div>

        <div>
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] focus:outline-hidden bg-[#FBF8F5] text-[#4A2F18] font-medium"
          >
            <option value="all">الجميع (بنين وبنات)</option>
            <option value="male">بنين (ذكور)</option>
            <option value="female">بنات (إناث)</option>
          </select>
        </div>

        <div>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] focus:outline-hidden bg-[#FBF8F5] text-[#4A2F18] font-medium"
          >
            <option value="all">جميع المراحل</option>
            <option value="primary">ابتدائي (50 ج)</option>
            <option value="prep">إعدادي (65 ج)</option>
            <option value="secondary_up">ثانوي فما فوق (80 ج)</option>
          </select>
        </div>

        <div>
          <SearchableSelect
            options={filterGroupOptions}
            value={groupFilter}
            onChange={setGroupFilter}
            placeholder="جميع الحلقات"
            searchPlaceholder="ابحث باسم الحلقة أو المعلم..."
            buttonClassName="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium"
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <select
            value={bannedFilter}
            onChange={(e) => setBannedFilter(e.target.value)}
            className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] focus:outline-hidden bg-[#FBF8F5] text-[#4A2F18] font-medium"
          >
            <option value="all">كافة حالات الدخول</option>
            <option value="banned">الممنوعون فقط</option>
          </select>
        </div>
      </div>

      {actionSuccessNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{actionSuccessNotice}</span>
        </div>
      )}

      {/* Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-2 sm:p-4 pt-4 sm:pt-6 md:pt-10 overflow-y-auto printable-admission-modal">
          <div className="bg-[#FFFFFF] w-full max-w-2xl rounded-2xl border border-[#E8DCCF] shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col print:max-h-none print:shadow-none print:border-none">
            
            <div className="bg-[#4A2F18] p-4 text-white flex items-center justify-between shrink-0 no-print">
              <div>
                <h3 className="text-sm font-bold">
                  {editingStudentId ? 'تعديل بيانات الطالب المسجل' : 'استمارة تقديم وقيد طالب جديد'}
                </h3>
                <p className="text-[11px] text-[#D8C3AE]">التحاق بالمدرسة القرآنية ولقاء الجمعة التربوي</p>
              </div>
              <button 
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
                className="text-white hover:text-red-200 p-1 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitStudent} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 print:overflow-visible print:p-0">
              
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-bold text-red-700 flex items-center gap-2 no-print">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  الفرع / المدرسة المخصصة <span className="text-red-600">*</span>
                </label>
                <select
                  value={studentBranchId}
                  onChange={(e) => handleStudentBranchChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold text-[#4A2F18]"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  الاسم رباعي (إلزامي، 4 أجزاء على الأقل) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: عمر أحمد محمد الشافعي"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setConfirmDuplicateName(false);
                  }}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-hidden bg-[#FBF8F5] ${
                    duplicateStudentMatches.length > 0
                      ? 'border-amber-500 ring-2 ring-amber-500/20'
                      : 'border-[#E8DCCF] focus:border-[#4A2F18]'
                  }`}
                />

                {duplicateStudentMatches.length > 0 && (
                  <div className={`mt-2.5 p-3.5 rounded-xl border space-y-2.5 no-print ${
                    hasNationalIdDuplicate
                      ? 'bg-red-50 border-red-300 text-red-950'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}>
                    <div className="flex items-start gap-2">
                      <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${
                        hasNationalIdDuplicate ? 'text-red-600' : 'text-amber-600'
                      }`} />
                      <div className="text-xs space-y-0.5">
                        <span className="font-extrabold block">
                          {hasNationalIdDuplicate
                            ? 'تنبيه هام: الرقم القومي مسجل لطالب آخر بالفعل!'
                            : 'تنبيه: يوجد طالب مسجل مسبقاً بنفس الاسم أو باسم مطابق!'}
                        </span>
                        <span className="text-[11px] opacity-90 block">
                          يرجى التحقق من السجلات التالية قبل الإضافة لتجنب تكرار قيد الطالب:
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {duplicateStudentMatches.map(({ student: dup, matchType }) => {
                        const dupBranch = branches.find(b => b.id === dup.branchId)?.name || 'فرع غير محدد';
                        const dupGroup = groupsByIdMap.get(dup.tahfeezGroupId || '')?.name || 'بدون حلقة';
                        return (
                          <div
                            key={dup.id}
                            className="p-2.5 bg-white rounded-lg border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-[#4A2F18]">{dup.fullName}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  dup.status === 'active'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : dup.status === 'dropped'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-purple-100 text-purple-800'
                                }`}>
                                  {dup.status === 'active' ? 'منتظم' : dup.status === 'dropped' ? 'منقطع' : 'مفصول مؤقتاً'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-700">
                                  {matchType === 'national_id'
                                    ? 'تطابق الرقم القومي'
                                    : matchType === 'exact_name'
                                    ? 'تطابق الاسم الرباعي'
                                    : 'تشابه الاسم الثلاثي'}
                                </span>
                              </div>
                              <div className="text-[#8C6D53]">
                                {dupBranch} • {dup.grade} • {dupGroup} • هاتف: <span className="font-mono">{dup.guardianPhone}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {dup.status === 'dropped' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    reactivateStudent(dup.id);
                                    setIsFormOpen(false);
                                    resetFormFields();
                                    setActionSuccessNotice(`تمت إعادة قيد وتفعيل الطالب (${dup.fullName}) بنجاح بدلاً من تكرار ملفه!`);
                                    setTimeout(() => setActionSuccessNotice(null), 5000);
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>إعادة قيد وتفعيل</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(dup)}
                                className="px-2.5 py-1 rounded-md bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] font-bold text-[11px] cursor-pointer"
                              >
                                تعديل ملفه
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {!hasNationalIdDuplicate && (
                      <label className="flex items-center gap-2 pt-1 text-xs font-bold text-amber-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={confirmDuplicateName}
                          onChange={(e) => setConfirmDuplicateName(e.target.checked)}
                          className="w-4 h-4 rounded text-[#4A2F18] cursor-pointer"
                        />
                        <span>أؤكد أن هذا طالب جديد مختلف (تشابه أسماء فقط) وأرغب في متابعة التسجيل</span>
                      </label>
                    )}
                  </div>
                )}
              </div>

              <div className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                      الرقم القومي (14 رقماً)
                    </label>
                    <input
                      type="text"
                      maxLength={14}
                      placeholder="أدخل 14 رقماً من شهادة الميلاد"
                      value={nationalId}
                      onChange={(e) => handleNationalIdChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-white text-left tabular-nums font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                      تاريخ الميلاد (المستخرج أوتوماتيكياً)
                    </label>
                    <input
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-white tabular-nums"
                    />
                  </div>
                </div>

                {ageDetails && (
                  <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 flex items-center justify-between">
                    <span>العمر الحالي:</span>
                    <span className="tabular-nums">{ageDetails}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                  النوع (الجنس) <span className="text-red-600">*</span>
                </label>
                <div className="flex items-center gap-6 bg-[#FBF8F5] p-2.5 rounded-lg border border-[#E8DCCF]">
                  <label className="flex items-center gap-2 font-bold text-xs text-[#4A2F18] cursor-pointer">
                    <input
                      type="radio"
                      name="studentGender"
                      value="male"
                      checked={gender === 'male'}
                      onChange={() => setGender('male')}
                      className="w-4 h-4 text-[#4A2F18] cursor-pointer"
                    />
                    <span>ذكر (طالب)</span>
                  </label>

                  <label className="flex items-center gap-2 font-bold text-xs text-[#4A2F18] cursor-pointer">
                    <input
                      type="radio"
                      name="studentGender"
                      value="female"
                      checked={gender === 'female'}
                      onChange={() => setGender('female')}
                      className="w-4 h-4 text-[#4A2F18] cursor-pointer"
                    />
                    <span>أنثى (طالبة)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                    الصف الدراسي <span className="text-red-600">*</span>
                  </label>
                  <SearchableSelect
                    options={gradeOptions}
                    value={grade}
                    onChange={handleGradeChange}
                    placeholder="اختر الصف الدراسي..."
                    searchPlaceholder="اكتب الصف (مثل: الرابع، إعدادي، حضانة)..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                    المرحلة الدراسية
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => handleStageChange(e.target.value as EducationalStage)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-medium text-[#4A2F18] cursor-pointer"
                  >
                    <option value="primary">حضانة وابتدائي (قيمة الاشتراك: 50 ج)</option>
                    <option value="prep">إعدادي (قيمة الاشتراك: 65 ج)</option>
                    <option value="secondary_up">ثانوي فما فوق (قيمة الاشتراك: 80 ج)</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] space-y-3">
                <div className="text-xs font-extrabold text-[#4A2F18] flex items-center justify-between">
                  <span>توزيع القسمين الأساسيين (مجموعة لكل قسم)</span>
                  <span className="text-[11px] text-[#8C6D53]">ابحث باسم الحلقة أو المعلم</span>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-[#E8DCCF]">
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">مجموعة قسم التحفيظ </label>
                  <SearchableSelect
                    options={tahfeezGroupOptions}
                    value={tahfeezGroupId}
                    onChange={setTahfeezGroupId}
                    placeholder="اختر حلقة التحفيظ..."
                    searchPlaceholder="ابحث باسم الحلقة أو الشيخ..."
                    className="mb-1.5"
                    buttonClassName="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#E8DCCF] bg-white font-bold text-[#4A2F18]"
                  />
                  <div className="text-[11px] text-[#8C6D53] flex flex-wrap items-center justify-between gap-1">
                    <span>المعلم: <strong className="text-[#4A2F18]">{selectedTahfeezTeacher?.fullName || 'غير محدد'}</strong></span>
                    <span>الميعاد: <strong className="text-[#4A2F18]">{selectedTahfeezGroup?.days.join('، ')} ({selectedTahfeezGroup?.startTime} - {selectedTahfeezGroup?.endTime})</strong></span>
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-[#E8DCCF]">
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">مجموعة لقاء الجمعة</label>
                  <SearchableSelect
                    options={tarbawiGroupOptions}
                    value={tarbawiGroupId}
                    onChange={setTarbawiGroupId}
                    placeholder="اختر مجموعة اللقاء التربوي..."
                    searchPlaceholder="ابحث باسم المجموعة أو المعلم..."
                    className="mb-1.5"
                    buttonClassName="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#E8DCCF] bg-white font-bold text-[#4A2F18]"
                  />
                  <div className="text-[11px] text-[#8C6D53] flex flex-wrap items-center justify-between gap-1">
                    <span>المعلم: <strong className="text-[#4A2F18]">{selectedTarbawiTeacher?.fullName || 'غير محدد'}</strong></span>
                    <span>الميعاد: <strong className="text-[#4A2F18]">{selectedTarbawiGroup?.days.join('، ')} ({selectedTarbawiGroup?.startTime} - {selectedTarbawiGroup?.endTime})</strong></span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                    رقم ولي الأمر - الأب/الأم (واتساب) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="010XXXXXXXX"
                    value={guardianPhone}
                    onChange={(e) => handleGuardianPhoneChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-left tabular-nums"
                  />
                  <span className="text-[10px] text-[#8C6D53]">يحول تلقائياً للصيغة الدولية +20</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">
                    ربط الإخوة (الأسرة لخصم 10 ج)
                  </label>
                  <SearchableSelect
                    options={familyAndSiblingsOptions}
                    value={familyId}
                    onChange={setFamilyId}
                    placeholder="طالب منفرد (بدون أسرة مسجلة)"
                    searchPlaceholder="ابحث باسم الشقيق، الأسرة، أو الهاتف..."
                  />

                  {detectedSiblings.length > 0 && (
                    <span className="text-[10px] text-emerald-700 font-bold block mt-1">
                      ✓ تم اكتشاف ({detectedSiblings.length}) شقيق/ة برقم الهاتف أو الاسم!
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {!hasSpecialFeeException && (
                    <label htmlFor="isOrphanCheckbox" className="flex items-center gap-2 text-xs font-bold text-[#4A2F18] cursor-pointer">
                      <input
                        type="checkbox"
                        id="isOrphanCheckbox"
                        checked={isOrphan}
                        onChange={(e) => handleToggleOrphan(e.target.checked)}
                        className="w-4 h-4 text-[#4A2F18] rounded cursor-pointer"
                      />
                      <span>الطالب يتيم (تحديد حالة الاشتراك: معفى / خصم / يدفع كاملاً)</span>
                    </label>
                  )}

                  {!isOrphan && (
                    <label htmlFor="isExemptCheckbox" className="flex items-center gap-2 text-xs font-bold text-[#4A2F18] cursor-pointer">
                      <input
                        type="checkbox"
                        id="isExemptCheckbox"
                        checked={hasSpecialFeeException}
                        onChange={(e) => handleToggleFeeException(e.target.checked)}
                        className="w-4 h-4 text-[#4A2F18] rounded cursor-pointer"
                      />
                      <span>طالب معفى / خصم مالي (غير مقتدر أو استثناء)</span>
                    </label>
                  )}

                  {!showFeeDetailsBox && (
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                      نظام السداد الافتراضي: يدفع كاملاً
                    </span>
                  )}
                </div>

                {showFeeDetailsBox && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-amber-200">
                    <div>
                      <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">حالة السداد</label>
                      <select
                        value={isOrphan ? feeMode : (feeMode === 'normal' ? 'exempt' : feeMode)}
                        onChange={(e) => handleFeeModeSelectChange(e.target.value as FeeMode)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-amber-300 bg-white font-bold text-[#4A2F18]"
                      >
                        <option value="exempt">معفى بالكامل (100%)</option>
                        <option value="discount">خصم بمبلغ محدد</option>
                        {isOrphan && (
                          <option value="normal">يدفع الاشتراك كاملاً عادي</option>
                        )}
                      </select>
                    </div>

                    {feeMode === 'discount' && (
                      <div>
                        <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">قيمة الخصم (ج)</label>
                        <input
                          type="number"
                          min={1}
                          value={feeDiscountAmount || ''}
                          onChange={(e) => setFeeDiscountAmount(Number(e.target.value))}
                          placeholder="مثال: 25"
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-amber-300 bg-white tabular-nums font-bold"
                        />
                      </div>
                    )}

                    {feeMode !== 'normal' ? (
                      <div className={feeMode === 'discount' ? 'sm:col-span-1' : 'sm:col-span-2'}>
                        <label className="block text-[11px] font-bold text-[#4A2F18] mb-1">
                          سبب الاستثناء / الإعفاء {hasSpecialFeeException && <span className="text-red-600">*</span>}
                        </label>
                        <input
                          type="text"
                          placeholder={isOrphan ? 'مثال: إعفاء أيتام' : 'مثال: غير مقتدر مادياً / بحث اجتماعي'}
                          value={feeReason}
                          onChange={(e) => setFeeReason(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 bg-white"
                        />
                      </div>
                    ) : (
                      <div className="sm:col-span-2 flex items-end">
                        <div className="w-full px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                          مسجل كيتيم في السجلات ويسدد الاشتراك الشهري كاملاً.
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">تاريخ الالتحاق</label>
                  <input
                    type="date"
                    value={joinDate}
                    onChange={(e) => setJoinDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">ملاحظات إضافية</label>
                  <input
                    type="text"
                    placeholder="أي ملاحظات حول الحفظ أو السلوك..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                  />
                </div>
              </div>

              <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] flex items-center gap-3">
                <input
                  type="checkbox"
                  id="agreementCheckbox"
                  checked={agreementAccepted}
                  onChange={(e) => setAgreementAccepted(e.target.checked)}
                  className="w-4 h-4 text-[#4A2F18] rounded cursor-pointer shrink-0"
                />
                <label htmlFor="agreementCheckbox" className="text-xs font-bold text-[#4A2F18] cursor-pointer">
                  اطّلع ولي الأمر على شروط الالتحاق بمدرسة السعيد ووافق عليها وتعهد بالالتزام بها.
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E8DCCF] no-print">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || hasNationalIdDuplicate}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg transition shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {isSubmitting
                      ? 'جارٍ الحفظ في Supabase...'
                      : editingStudentId
                      ? 'تحديث البيانات'
                      : hasNameDuplicate && confirmDuplicateName
                      ? 'متابعة التسجيل رغم تشابه الاسم'
                      : 'حفظ الطالب وطباعة الاستمارة'}
                  </span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Students List Section */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs no-print">
        
        {/* شريط إحصائيات والتنقل بين الصفحات العلوي */}
        <div className="px-4 py-2.5 bg-[#FBF8F5] border-b border-[#E8DCCF] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-[#4A2F18]">
            إجمالي المطابق: <span className="text-[#8C6D53] tabular-nums">{filteredStudents.length}</span> طالب
            {filteredStudents.length > PAGE_SIZE && (
              <span className="text-[11px] font-normal text-[#8C6D53] mr-2">
                (عرض {(safeCurrentPage - 1) * PAGE_SIZE + 1} - {Math.min(safeCurrentPage * PAGE_SIZE, filteredStudents.length)})
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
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
                className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* 1. MOBILE VIEW: Compact Interactive Cards (يرسم فقط على الموبايل) */}
        {isMobileView ? (
          <div className="divide-y divide-[#E8DCCF]">
            {paginatedStudents.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-[#8C6D53]">
                لا توجد سجلات مطابقة للبحث أو المرشحات المحددة.
              </div>
            ) : (
              paginatedStudents.map(student => {
                const banInfo = checkStudentBan(student.id);
                const absenceCount = getStudentAbsenceCountThisMonth(student.id);
                const tahfeezGrp = student.tahfeezGroupId ? groupsByIdMap.get(student.tahfeezGroupId) : undefined;
                const tarbawiGrp = student.tarbawiGroupId ? groupsByIdMap.get(student.tarbawiGroupId) : undefined;
                const isFemale = checkIsFemale(student.gender);

                return (
                  <div
                    key={student.id}
                    className={`p-3.5 space-y-2.5 transition ${
                      student.status === 'dropped' ? 'bg-amber-50/30' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(student)}
                          className="font-extrabold text-xs text-[#4A2F18] hover:text-[#B9895B] text-right leading-snug cursor-pointer"
                        >
                          {student.fullName}
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isFemale 
                              ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {isFemale ? 'أنثى' : 'ذكر'}
                          </span>

                          {student.status === 'active' ? (
                            <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded text-[10px] border border-emerald-200">
                              منتظم
                            </span>
                          ) : student.status === 'dropped' ? (
                            <span className="text-amber-800 font-bold bg-amber-50 px-1.5 py-0.5 rounded text-[10px] border border-amber-300">
                              منقطع
                            </span>
                          ) : student.status === 'suspended' ? (
                            <span className="text-purple-800 font-bold bg-purple-50 px-1.5 py-0.5 rounded text-[10px] border border-purple-200">
                              فصل مؤقت
                            </span>
                          ) : (
                            <span className="text-[#8C6D53] text-[10px]">مغادر</span>
                          )}

                          {student.isOrphan && (
                            <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold">
                              يتيم
                            </span>
                          )}
                          {student.familyId && (
                            <span className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold">
                              شقيق
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {banInfo.isBanned ? (
                          <span
                            className="inline-flex items-center gap-1 text-red-700 font-bold bg-red-50 px-2 py-1 rounded-md border border-red-200 text-[10px]"
                            title={banInfo.details}
                          >
                            <ShieldAlert className="w-3 h-3 text-red-600" />
                            <span>ممنوع</span>
                          </span>
                        ) : (
                          <span className="inline-block text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px] border border-emerald-200">
                            مسموح
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#FBF8F5] border border-[#E8DCCF]/80 text-[11px]">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-[#8C6D53] block">الصف والمرحلة</span>
                        <span className="font-bold text-[#4A2F18] block truncate">{student.grade}</span>
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] text-[#8C6D53] block">هاتف ولي الأمر</span>
                        <span className="font-bold text-[#4A2F18] tabular-nums dir-ltr inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[#8C6D53]" />
                          {student.guardianPhone}
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] text-[#8C6D53] flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          <span>حلقة التحفيظ</span>
                        </span>
                        <span className="font-bold text-[#4A2F18] block truncate">{tahfeezGrp?.name || '—'}</span>
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] text-[#8C6D53] flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>لقاء الجمعة</span>
                        </span>
                        <span className="font-bold text-[#4A2F18] block truncate">{tarbawiGrp?.name || '—'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] px-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#8C6D53]">غياب الشهر:</span>
                        <span className={`font-bold tabular-nums ${
                          absenceCount >= 8 ? 'text-red-700 font-black' :
                          absenceCount >= 6 ? 'text-amber-700 font-bold' :
                          absenceCount >= 4 ? 'text-amber-600' : 'text-[#4A2F18]'
                        }`}>
                          {absenceCount} من 16
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[#8C6D53]">الاشتراك:</span>
                        {student.feeMode === 'exempt' ? (
                          <span className="text-emerald-700 font-bold">معفى (0 ج)</span>
                        ) : student.feeMode === 'discount' ? (
                          <span className="text-blue-700 font-bold">خصم {student.feeDiscountAmount} ج</span>
                        ) : (
                          <span className="text-[#4A2F18] font-bold">كامل</span>
                        )}
                      </div>
                    </div>

                    {student.status === 'dropped' && (
                      <div className="flex items-center gap-1.5 text-[10px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>منقطع: {student.droppedReason || 'بدون سبب مسجل'} {student.droppedDate ? `(${student.droppedDate})` : ''}</span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#F6EEE4] flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(student)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#4A2F18] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>الملف</span>
                        </button>

                        {(currentUser?.role === 'admin' || currentUser?.role === 'data_entry') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(student)}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onPrintAdmissionSlip(student)}
                          title="طباعة استمارة التقديم"
                          className="p-1.5 rounded-lg bg-[#F6EEE4] text-[#4A2F18] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {student.status === 'dropped' ? (
                          <button
                            type="button"
                            onClick={() => {
                              reactivateStudent(student.id);
                              setActionSuccessNotice(`تمت إعادة قيد وتفعيل الطالب (${student.fullName}) بنجاح!`);
                              setTimeout(() => setActionSuccessNotice(null), 4000);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>إعادة قيد</span>
                          </button>
                        ) : (
                          (currentUser?.role === 'admin' || currentUser?.role === 'data_entry') && (
                            <button
                              type="button"
                              onClick={() => {
                                setStudentToDrop(student);
                                setDropReason('ظروف عائلية أو انشغال دراسي');
                              }}
                              title="تسجيل انقطاع"
                              className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}

                        {currentUser?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setStudentToDeletePermanent(student)}
                            title="حذف نهائي"
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* 2. DESKTOP VIEW: Full Detailed Table (يرسم فقط على الكمبيوتر) */
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6EEE4] border-b border-[#E8DCCF] text-[#4A2F18] font-bold">
                  <th className="py-3 px-4">الطالب والاسم رباعي</th>
                  <th className="py-3 px-3">النوع</th>
                  <th className="py-3 px-3">المرحلة والصف</th>
                  <th className="py-3 px-3">حلقة التحفيظ</th>
                  <th className="py-3 px-3">لقاء الجمعة (التربوي)</th>
                  <th className="py-3 px-3">حالة القيد</th>
                  <th className="py-3 px-3">غياب الشهر</th>
                  <th className="py-3 px-3">الاشتراك</th>
                  <th className="py-3 px-3">حالة الدخول</th>
                  <th className="py-3 px-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCCF]">
                {paginatedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-[#8C6D53]">
                      لا توجد سجلات مطابقة للبحث أو المرشحات المحددة.
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map(student => {
                    const banInfo = checkStudentBan(student.id);
                    const absenceCount = getStudentAbsenceCountThisMonth(student.id);
                    const tahfeezGrp = student.tahfeezGroupId ? groupsByIdMap.get(student.tahfeezGroupId) : undefined;
                    const tarbawiGrp = student.tarbawiGroupId ? groupsByIdMap.get(student.tarbawiGroupId) : undefined;
                    const tahfeezTeacher = tahfeezGrp ? teachersByIdMap.get(tahfeezGrp.teacherId) : undefined;
                    const tarbawiTeacher = tarbawiGrp ? teachersByIdMap.get(tarbawiGrp.teacherId) : undefined;
                    const isFemale = checkIsFemale(student.gender);

                    return (
                      <tr key={student.id} className={`hover:bg-[#FDFBF9] transition ${student.status === 'dropped' ? 'bg-amber-50/20' : ''}`}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => onSelectStudent(student)}
                              className="font-bold text-[#4A2F18] hover:text-[#B9895B] hover:underline text-right cursor-pointer"
                            >
                              {student.fullName}
                            </button>
                            {student.isOrphan && (
                              <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-semibold">
                                يتيم
                              </span>
                            )}
                            {student.familyId && (
                              <span className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded font-semibold" title="مستفيد من خصم الإخوة">
                                شقيق
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#8C6D53] tabular-nums dir-ltr block text-right mt-0.5">
                            {student.guardianPhone} {student.nationalId ? `• قومي: ${student.nationalId}` : ''}
                          </span>
                          {student.status === 'dropped' && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>منقطع: {student.droppedReason || 'بدون سبب مسجل'} {student.droppedDate ? `(بتاريخ ${student.droppedDate})` : ''}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            isFemale 
                              ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {isFemale ? 'أنثى' : 'ذكر'}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-[#4A2F18] font-medium">{student.grade}</span>
                          <span className="block text-[10px] text-[#8C6D53]">
                            {student.stage === 'primary' ? 'ابتدائي (50 ج)' :
                             student.stage === 'prep' ? 'إعدادي (65 ج)' : 'ثانوي (80 ج)'}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-[#4A2F18] font-medium">{tahfeezGrp?.name || '—'}</span>
                          <span className="block text-[10px] text-[#8C6D53]">
                            {tahfeezTeacher?.fullName}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-[#4A2F18] font-medium">{tarbawiGrp?.name || '—'}</span>
                          <span className="block text-[10px] text-[#8C6D53]">
                            {tarbawiTeacher?.fullName}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          {student.status === 'active' ? (
                            <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200 inline-block">
                              منتظم (مقيد)
                            </span>
                          ) : student.status === 'dropped' ? (
                            <span className="text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded text-[11px] border border-amber-300 inline-block">
                              منقطع عن الدراسة
                            </span>
                          ) : student.status === 'suspended' ? (
                            <span className="text-purple-800 font-bold bg-purple-50 px-2 py-0.5 rounded text-[11px] border border-purple-200 inline-block">
                              فصل مؤقت
                            </span>
                          ) : (
                            <span className="text-[#8C6D53] text-[11px]">مغادر</span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <span className={`font-bold tabular-nums text-xs ${
                            absenceCount >= 8 ? 'text-red-700 font-black' :
                            absenceCount >= 6 ? 'text-amber-700 font-bold' :
                            absenceCount >= 4 ? 'text-amber-600' : 'text-[#4A2F18]'
                          }`}>
                            {absenceCount} من 16
                          </span>
                          {absenceCount >= 6 && (
                            <span className="block text-[10px] text-red-600 font-bold">
                              تجاوز الحد (إنذار)
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {student.feeMode === 'exempt' ? (
                            <div>
                              <span className="text-emerald-700 font-bold text-[11px] block">معفى (0 ج)</span>
                              {student.feeReason && (
                                <span className="text-[10px] text-[#8C6D53] block truncate max-w-[110px]" title={student.feeReason}>
                                  {student.feeReason}
                                </span>
                              )}
                            </div>
                          ) : student.feeMode === 'discount' ? (
                            <div>
                              <span className="text-blue-700 font-bold text-[11px] block">خصم {student.feeDiscountAmount} ج</span>
                              {student.feeReason && (
                                <span className="text-[10px] text-[#8C6D53] block truncate max-w-[110px]" title={student.feeReason}>
                                  {student.feeReason}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#4A2F18] text-[11px]">كامل</span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {banInfo.isBanned ? (
                            <div className="flex items-center gap-1.5 text-red-700 font-bold bg-red-50 px-2 py-1 rounded-md border border-red-200">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-600" />
                              <span className="truncate max-w-[120px]" title={banInfo.details}>
                                ممنوع من الدخول
                              </span>
                            </div>
                          ) : (
                            <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded text-[11px]">
                              مسموح
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {(currentUser?.role === 'admin' || currentUser?.role === 'data_entry') && (
                              <button
                                onClick={() => handleOpenEdit(student)}
                                title="تعديل بيانات الطالب"
                                className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              onClick={() => onSelectStudent(student)}
                              title="عرض الملف الشامل"
                              className="p-1.5 rounded-md hover:bg-[#F6EEE4] text-[#4A2F18] transition cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onPrintAdmissionSlip(student)}
                              title="طباعة استمارة التقديم وشروط الالتحاق"
                              className="p-1.5 rounded-md hover:bg-[#F6EEE4] text-[#8C6D53] transition cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>

                            {student.status === 'dropped' ? (
                              <button
                                onClick={() => {
                                  reactivateStudent(student.id);
                                  setActionSuccessNotice(`تمت إعادة قيد وتفعيل الطالب (${student.fullName}) بنجاح!`);
                                  setTimeout(() => setActionSuccessNotice(null), 4000);
                                }}
                                title="إعادة قيد وتفعيل الطالب"
                                className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>إعادة قيد</span>
                              </button>
                            ) : (
                              (currentUser?.role === 'admin' || currentUser?.role === 'data_entry') && (
                                <button
                                  onClick={() => {
                                    setStudentToDrop(student);
                                    setDropReason('ظروف عائلية أو انشغال دراسي');
                                  }}
                                  title="تسجيل انقطاع الطالب (منقطع)"
                                  className="p-1.5 rounded-md hover:bg-amber-100 text-amber-700 transition cursor-pointer"
                                >
                                  <UserMinus className="w-4 h-4" />
                                </button>
                              )
                            )}

                            {currentUser?.role === 'admin' && (
                              <button
                                onClick={() => setStudentToDeletePermanent(student)}
                                title="حذف نهائي من النظام (للمدير)"
                                className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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
        )}

        {/* شريط التنقل السفلي بين الصفحات */}
        {totalPages > 1 && (
          <div className="px-4 py-3 bg-[#FBF8F5] border-t border-[#E8DCCF] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => {
                setCurrentPage(p => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>الصفحة السابقة</span>
            </button>

            <span className="font-bold text-[#4A2F18] tabular-nums">
              صفحة {safeCurrentPage} من {totalPages}
            </span>

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => {
                setCurrentPage(p => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
            >
              <span>الصفحة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modal Drop */}
      {studentToDrop && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-3 text-amber-700">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <UserMinus className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#4A2F18]">تسجيل انقطاع الطالب عن الدراسة</h3>
                <p className="text-[11px] text-[#8C6D53]">الطالب: {studentToDrop.fullName}</p>
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong>ملاحظة هامة:</strong> لن يتم حذف الطالب نهائياً، بل سيتم حفظ سجله بالكامل مع إيقاف المطالبات والغياب اليومي، مع إمكانية <strong>إعادة قيده وتفعيله</strong> في أي وقت بضغطة زر.
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A2F18] mb-1">سبب انقطاع الطالب عن الحضور:</label>
              <input
                type="text"
                value={dropReason}
                onChange={(e) => setDropReason(e.target.value)}
                placeholder="مثال: ظروف أسرية، سفر، انشغال بالدراسة المدرسية..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8DCCF]">
              <button
                type="button"
                onClick={() => setStudentToDrop(null)}
                className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg transition cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudentDropped(studentToDrop.id, dropReason.trim() || 'انقطاع عن الدراسة');
                  setStudentToDrop(null);
                  setActionSuccessNotice(`تم تسجيل انقطاع الطالب (${studentToDrop.fullName}) بنجاح والاحتفاظ بملفه في قائمة المنقطعين.`);
                  setTimeout(() => setActionSuccessNotice(null), 5000);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <UserMinus className="w-4 h-4" />
                <span>تأكيد تسجيل الانقطاع</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Delete */}
      {studentToDeletePermanent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full border border-red-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-700" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#4A2F18]">تأكيد الحذف النهائي للطالب</h3>
                <p className="text-[11px] text-[#8C6D53]">الطالب: {studentToDeletePermanent.fullName}</p>
              </div>
            </div>

            <div className="p-3 bg-red-50 rounded-xl border border-red-200 text-xs text-red-900 leading-relaxed">
              <strong>تحذير لا رجعة فيه:</strong> الحذف النهائي يزيل سجل الطالب نهائياً من قاعدة البيانات. إذا كان الطالب قد غادر أو انقطع فقط، يُفضل اختيار <strong>(تسجيل انقطاع)</strong> بدلاً من الحذف للحفاظ على السجلات المالية والأكاديمية.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8DCCF]">
              <button
                type="button"
                onClick={() => setStudentToDeletePermanent(null)}
                className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg transition cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteStudent(studentToDeletePermanent.id, true);
                  setStudentToDeletePermanent(null);
                  setActionSuccessNotice(`تم حذف سجل الطالب نهائياً من قاعدة البيانات.`);
                  setTimeout(() => setActionSuccessNotice(null), 4000);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف نهائي قطعي</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
