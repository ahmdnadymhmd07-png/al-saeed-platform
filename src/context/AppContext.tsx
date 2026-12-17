import React, { createContext, useContext, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  User,
  Branch,
  Department,
  Teacher,
  Group,
  Student,
  Family,
  StudentAttendance,
  TeacherAttendance,
  DisciplineCase,
  StudentNote,
  Due,
  Payment,
  StoreItem,
  Sale,
  PointsEntry,
  Reward,
  RewardGrant,
  MessageTemplate,
  MessageLog,
  AuditLog,
  SchoolSettings,
  StudentBanInfo,
  StudentStatus,
  EducationalStage
} from '../types';
import {
  initialBranches,
  initialUsers,
  initialDepartments,
  initialTeachers,
  initialGroups,
  initialFamilies,
  initialStudents,
  initialDisciplineCases,
  initialSettings,
  initialDues,
  initialPayments,
  initialStoreItems,
  initialSales,
  initialRewards,
  initialRewardGrants,
  initialStudentAttendance,
  initialPointsLedger,
  initialTeacherAttendance,
  initialStudentNotes,
  initialMessageTemplates,
  initialMessageLogs,
  initialAuditLogs,
  OFFICIAL_SCHOOL_LOGO
} from '../data/initialData';
import { testSupabaseConnection } from '../lib/supabase';
import {
  mappers,
  fetchTable,
  upsertRecord,
  insertBatch,
  deleteRecord,
  processOfflineQueue,
  getPendingSyncCount,
  verifyStaffLoginRpc
} from '../lib/supabaseSync';

// سلم الصفوف الدراسية الموحد للترقية التلقائية في 1 سبتمبر
const ORDERED_GRADES: { grade: string; stage: EducationalStage }[] = [
  { grade: 'أولى حضانة', stage: 'primary' },
  { grade: 'ثانية حضانة', stage: 'primary' },
  { grade: 'الصف الأول الابتدائي', stage: 'primary' },
  { grade: 'الصف الثاني الابتدائي', stage: 'primary' },
  { grade: 'الصف الثالث الابتدائي', stage: 'primary' },
  { grade: 'الصف الرابع الابتدائي', stage: 'primary' },
  { grade: 'الصف الخامس الابتدائي', stage: 'primary' },
  { grade: 'الصف السادس الابتدائي', stage: 'primary' },
  { grade: 'الصف الأول الإعدادي', stage: 'prep' },
  { grade: 'الصف الثاني الإعدادي', stage: 'prep' },
  { grade: 'الصف الثالث الإعدادي', stage: 'prep' },
  { grade: 'الصف الأول الثانوي', stage: 'secondary_up' },
  { grade: 'الصف الثاني الثانوي', stage: 'secondary_up' },
  { grade: 'الصف الثالث الثانوي', stage: 'secondary_up' },
  { grade: 'الفرقة الأولى جامعي', stage: 'secondary_up' },
  { grade: 'الفرقة الثانية جامعي', stage: 'secondary_up' },
  { grade: 'الفرقة الثالثة جامعي', stage: 'secondary_up' },
  { grade: 'الفرقة الرابعة جامعي', stage: 'secondary_up' },
  { grade: 'الفرقة الخامسة جامعي', stage: 'secondary_up' },
  { grade: 'خريج', stage: 'secondary_up' }
];

const FEMALE_NAMES_SET = new Set([
  'مودة', 'مي', 'ندى', 'منى', 'رضوى', 'هبة', 'شهد', 'جنى', 'ملك', 'أمل', 'نور',
  'مريم', 'فاطمة', 'عائشة', 'خديجة', 'زينب', 'رقية', 'أم كلثوم', 'أسماء', 'هاجر',
  'سارة', 'شيماء', 'إيمان', 'آية', 'آيات', 'ملاك', 'روان', 'ريناد', 'فريدة', 'منة',
  'بسملة', 'تسنيم', 'رحمة', 'حبيبة', 'سلمى', 'سمية', 'جويرية', 'ياسمين', 'إسراء',
  'دعاء', 'ميار', 'ميرنا', 'منار', 'مهرة', 'نداء', 'وفاء', 'صابرين', 'شرين', 'شيرين'
]);

const MALE_TAA_NAMES = new Set(['حمزة', 'طلحة', 'عبيدة', 'حذيفة']);

// حساب معرف العام الدراسي الحالي (يبدأ من 1 سبتمبر كل عام، مثلاً: 2026-2027)
const getCurrentAcademicYearKey = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 9 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
};

// حساب الصف الدراسي والمرحلة الجديدة للطالب
const getNextGradeInfo = (currentGrade: string, currentStage: EducationalStage): { grade: string; stage: EducationalStage; changed: boolean } => {
  const normalized = (currentGrade || '').trim();
  if (!normalized || normalized === 'خريج') {
    return { grade: currentGrade, stage: currentStage, changed: false };
  }

  const idx = ORDERED_GRADES.findIndex(item => item.grade === normalized);
  if (idx === -1) {
    return { grade: currentGrade, stage: currentStage, changed: false };
  }

  if (idx >= ORDERED_GRADES.length - 1) {
    return { grade: 'خريج', stage: 'secondary_up', changed: normalized !== 'خريج' };
  }

  const next = ORDERED_GRADES[idx + 1];
  return {
    grade: next.grade,
    stage: next.stage,
    changed: next.grade !== normalized || next.stage !== currentStage
  };
};

const normalizeStudent = (s: any): Student => {
  let gender: 'male' | 'female' = 'male';
  const rawGender = String(s?.gender || s?.sex || '').trim().toLowerCase();

  if (rawGender === 'female' || rawGender === 'أنثى' || rawGender === 'أنثي') {
    gender = 'female';
  } else if (rawGender === 'male' || rawGender === 'ذكر') {
    gender = 'male';
  } else {
    const cleanName = String(s?.fullName || s?.full_name || '').trim().replace(/[\u064B-\u0652]/g, '');
    const firstName = cleanName.split(/\s+/)[0] || '';

    if (FEMALE_NAMES_SET.has(firstName) || (firstName.endsWith('ة') && !MALE_TAA_NAMES.has(firstName))) {
      gender = 'female';
    }
  }

  return {
    ...s,
    gender
  };
};

const DEFAULT_EXCUSED_TEMPLATE: MessageTemplate = {
  id: 'tpl_excused_default',
  type: 'excused' as any,
  name: 'إشعار غياب بعذر',
  template:
    'السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب/ ـة {اسم_الطالب} الكريم، نحيطكم علماً بتسجيل غياب نجلكم بعذر اليوم {التاريخ} عن مجموعة {المجموعة} في {القسم} بـ{اسم_المدرسة}{تفاصيل_العذر}. تم قبول العذر، ونرجو المتابعة وحثه على استدراك ما فاته.'
};

interface AppContextType {
  currentUser: User;
  setCurrentUser: (user: User) => void;
  selectedBranchId: string;
  setSelectedBranchId: (branchId: string) => void;
  branches: Branch[];
  users: User[];
  departments: Department[];
  teachers: Teacher[];
  groups: Group[];
  students: Student[];
  families: Family[];
  studentAttendance: StudentAttendance[];
  teacherAttendance: TeacherAttendance[];
  disciplineCases: DisciplineCase[];
  studentNotes: StudentNote[];
  dues: Due[];
  payments: Payment[];
  storeItems: StoreItem[];
  sales: Sale[];
  pointsLedger: PointsEntry[];
  rewards: Reward[];
  rewardGrants: RewardGrant[];
  messageTemplates: MessageTemplate[];
  messageLogs: MessageLog[];
  auditLogs: AuditLog[];
  settings: SchoolSettings;

  checkStudentBan: (studentId: string) => StudentBanInfo;
  getStudentAbsenceCountThisMonth: (studentId: string, month?: string) => number;
  getStudentPoints: (studentId: string) => number;

  addStudent: (student: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Student>;
  updateStudent: (id: string, updates: Partial<Student>) => Promise<void>;
  deleteStudent: (id: string, permanent?: boolean) => void;
  promoteStudentsToNextGrade: (academicYearLabel?: string) => Promise<number>;
  
  saveStudentAttendanceBatch: (records: { 
    studentId: string; 
    departmentId: string; 
    groupId: string; 
    date: string; 
    status: 'present' | 'absent' | 'excused'; 
    excuseReason?: string;
  }[]) => void;
  saveTeacherAttendance: (record: Omit<TeacherAttendance, 'id' | 'createdAt' | 'lateMinutes' | 'earlyLeaveMinutes' | 'workedMinutes'>) => void;
  
  recordPayment: (payment: Omit<Payment, 'id' | 'receiptNo' | 'userId' | 'userName'>) => Payment;
  generateMonthlyDues: (month: string) => void;
  
  recordSale: (sale: Omit<Sale, 'id' | 'receiptNo' | 'userId'>) => Sale;
  addStoreItem: (item: Omit<StoreItem, 'id'>) => void;
  updateStoreItem: (id: string, item: Partial<StoreItem>) => void;
  
  recordGuardianAttendance: (caseId: string, guardianName: string, note?: string) => void;
  adminExceptionalUnban: (caseId: string, reason: string) => void;
  
  deliverReward: (studentId: string, rewardId: string) => void;
  addManualPoints: (studentId: string, points: number, reason: string) => void;
  
  addStudentNote: (studentId: string, type: 'appearance' | 'behavior' | 'guardian_contact', text: string) => void;
  
  updateSettings: (newSettings: Partial<SchoolSettings>) => void;
  updateMessageTemplate: (id: string, template: string) => void;
  logMessageSent: (log: Omit<MessageLog, 'id' | 'sentAt'>) => void;
  
  addTeacher: (teacher: Omit<Teacher, 'id'>) => void;
  updateTeacher: (id: string, teacher: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;
  addGroup: (group: Omit<Group, 'id'>) => void;
  updateGroup: (id: string, group: Partial<Group>) => void;
  deleteGroup: (id: string) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  updateBranch: (id: string, updates: Partial<Branch>) => void;
  toggleBranchStatus: (id: string) => void;
  deleteBranch: (id: string) => void;
  
  setStudentDropped: (id: string, reason: string) => void;
  reactivateStudent: (id: string) => void;
  deleteStoreItem: (id: string) => void;
  
  addReward: (reward: Omit<Reward, 'id'>) => void;
  updateReward: (id: string, updates: Partial<Reward>) => void;
  deleteReward: (id: string) => void;
  
  addUser: (user: Omit<User, 'id'>) => void;
  updateUser: (id: string, updates: Partial<User>) => void;
  deleteUser: (id: string) => void;
  
  canUserAccessModule: (moduleName: string) => boolean;

  isAuthenticated: boolean;
  login: (usernameOrPhone: string, password?: string) => Promise<boolean> | boolean;
  logout: () => void;
  clearMockData: () => void;

  exportBackupJson: () => string;
  importBackupJson: (jsonString: string) => boolean;
  resetToDemoData: () => void;

  isSupabaseConnected: boolean;
  isSyncing: boolean;
  syncStatusMessage: string;
  seedInitialDataToSupabase: () => Promise<{ success: boolean; message: string }>;
  fetchFromSupabase: () => Promise<{ success: boolean; message: string }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_PREFIX = 'alsaeed_v2_live_';
const AUTH_KEY = 'alsaeed_authenticated_user_id';
const PROMOTION_YEAR_KEY = 'alsaeed_last_promoted_academic_year';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(STORAGE_PREFIX + key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, data: T) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save to storage', err);
  }
}

// هوك لتأجيل الحفظ في localStorage ومنع تجميد الواجهة عند التعامل مع قوائم كبيرة
function useDebouncedStorage<T>(key: string, data: T, delay = 600) {
  const isFirstRun = useRef(true);
  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      saveToStorage(key, data);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [key, data, delay]);
}

const EMPTY_BAN_INFO: StudentBanInfo = { isBanned: false, reasons: [] };

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [branches, setBranches] = useState<Branch[]>(() => loadFromStorage('branches', initialBranches));
  const [users, setUsers] = useState<User[]>(() => loadFromStorage('users', initialUsers));
  
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(AUTH_KEY));
    } catch {
      return false;
    }
  });

  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const savedUserId = localStorage.getItem(AUTH_KEY);
      if (savedUserId) {
        const storedUsers = loadFromStorage<User[]>('users', initialUsers);
        const found = storedUsers.find(u => u.id === savedUserId) || initialUsers.find(u => u.id === savedUserId);
        if (found) return found;
      }
    } catch {
      // ignore
    }
    return initialUsers[0];
  });

  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');

  const [departments, setDepartments] = useState<Department[]>(() => loadFromStorage('departments', initialDepartments));
  const [teachers, setTeachers] = useState<Teacher[]>(() => loadFromStorage('teachers', initialTeachers));
  const [groups, setGroups] = useState<Group[]>(() => loadFromStorage('groups', initialGroups));
  const [students, setStudents] = useState<Student[]>(() => {
    const loaded = loadFromStorage('students', initialStudents);
    return loaded.map(normalizeStudent);
  });
  const [families, setFamilies] = useState<Family[]>(() => loadFromStorage('families', initialFamilies));
  const [studentAttendance, setStudentAttendance] = useState<StudentAttendance[]>(() => loadFromStorage('studentAttendance', initialStudentAttendance));
  const [teacherAttendance, setTeacherAttendance] = useState<TeacherAttendance[]>(() => loadFromStorage('teacherAttendance', initialTeacherAttendance));
  const [disciplineCases, setDisciplineCases] = useState<DisciplineCase[]>(() => loadFromStorage('disciplineCases', initialDisciplineCases));
  const [studentNotes, setStudentNotes] = useState<StudentNote[]>(() => loadFromStorage('studentNotes', initialStudentNotes));
  const [dues, setDues] = useState<Due[]>(() => loadFromStorage('dues', initialDues));
  const [payments, setPayments] = useState<Payment[]>(() => loadFromStorage('payments', initialPayments));
  const [storeItems, setStoreItems] = useState<StoreItem[]>(() => loadFromStorage('storeItems', initialStoreItems));
  const [sales, setSales] = useState<Sale[]>(() => loadFromStorage('sales', initialSales));
  const [pointsLedger, setPointsLedger] = useState<PointsEntry[]>(() => loadFromStorage('pointsLedger', initialPointsLedger));
  const [rewards, setRewards] = useState<Reward[]>(() => loadFromStorage('rewards', initialRewards));
  const [rewardGrants, setRewardGrants] = useState<RewardGrant[]>(() => loadFromStorage('rewardGrants', initialRewardGrants));
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplate[]>(() => loadFromStorage('messageTemplates', initialMessageTemplates));
  const [messageLogs, setMessageLogs] = useState<MessageLog[]>(() => loadFromStorage('messageLogs', initialMessageLogs));
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => loadFromStorage('auditLogs', initialAuditLogs));
  const [settings, setSettings] = useState<SchoolSettings>(() => {
    const loaded = loadFromStorage('settings', initialSettings);
    if (
      !loaded.logoUrl ||
      loaded.logoUrl.includes('placeholder') ||
      loaded.logoUrl.includes('unsplash') ||
      !loaded.logoUrl.includes('school_')
    ) {
      return { ...loaded, logoUrl: OFFICIAL_SCHOOL_LOGO || '/school_logo.jpg' };
    }
    return loaded;
  });

  const promotionCheckedRef = useRef(false);

  const addAuditLog = useCallback((action: string, details: string) => {
    if (!currentUser) return;
    const entry: AuditLog = {
      id: 'al_' + Date.now() + Math.random().toString(36).substring(2, 6),
      userId: currentUser.id,
      userName: currentUser.fullName,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    setAuditLogs(prev => [entry, ...prev]);
  }, [currentUser]);

  // دالة ترقية صفوف الطلاب إلى العام الدراسي التالي
  const promoteStudentsToNextGrade = useCallback(async (academicYearLabel?: string): Promise<number> => {
    const yearLabel = academicYearLabel || getCurrentAcademicYearKey();
    const now = new Date().toISOString();
    let promotedCount = 0;
    const modifiedStudents: Student[] = [];

    const updatedList = students.map(student => {
      if (student.status === 'left') return student;

      const nextInfo = getNextGradeInfo(student.grade, student.stage);
      if (!nextInfo.changed) return student;

      promotedCount++;
      const updatedStudent: Student = normalizeStudent({
        ...student,
        grade: nextInfo.grade,
        stage: nextInfo.stage,
        updatedAt: now
      });
      modifiedStudents.push(updatedStudent);
      return updatedStudent;
    });

    try {
      localStorage.setItem(PROMOTION_YEAR_KEY, yearLabel);
    } catch {
      // ignore
    }

    if (promotedCount > 0) {
      setStudents(updatedList);
      saveToStorage('students', updatedList);
      await insertBatch('students', modifiedStudents.map(mappers.student.toDb));
      addAuditLog(
        'الترقية السنوية التلقائية',
        `تمت ترقية (${promotedCount}) طالباً إلى الصف الدراسي الجديد للعام الدراسي ${yearLabel}`
      );
    }

    return promotedCount;
  }, [students, addAuditLog]);

  // فحص تلقائي لبدء العام الدراسي الجديد في 1 سبتمبر من كل عام
  const checkAndRunSeptemberPromotion = async (currentStudentsList: Student[]) => {
    if (promotionCheckedRef.current) return;
    promotionCheckedRef.current = true;

    const now = new Date();
    const currentAcademicYear = getCurrentAcademicYearKey(now);

    let lastPromotedYear: string | null = null;
    try {
      lastPromotedYear = localStorage.getItem(PROMOTION_YEAR_KEY);
    } catch {
      // ignore
    }

    if (!lastPromotedYear) {
      try {
        localStorage.setItem(PROMOTION_YEAR_KEY, currentAcademicYear);
      } catch {
        // ignore
      }
      return;
    }

    if (lastPromotedYear !== currentAcademicYear && currentStudentsList.length > 0) {
      const isoNow = now.toISOString();
      let promotedCount = 0;
      const modifiedStudents: Student[] = [];

      const updatedList = currentStudentsList.map(student => {
        if (student.status === 'left') return student;

        const nextInfo = getNextGradeInfo(student.grade, student.stage);
        if (!nextInfo.changed) return student;

        promotedCount++;
        const updatedStudent: Student = normalizeStudent({
          ...student,
          grade: nextInfo.grade,
          stage: nextInfo.stage,
          updatedAt: isoNow
        });
        modifiedStudents.push(updatedStudent);
        return updatedStudent;
      });

      try {
        localStorage.setItem(PROMOTION_YEAR_KEY, currentAcademicYear);
      } catch {
        // ignore
      }

      if (promotedCount > 0) {
        setStudents(updatedList);
        saveToStorage('students', updatedList);
        await insertBatch('students', modifiedStudents.map(mappers.student.toDb));
        addAuditLog(
          'ترقية 1 سبتمبر التلقائية',
          `تمت ترقية (${promotedCount}) طالباً تلقائياً بمناسبة بدء العام الدراسي الجديد ${currentAcademicYear}`
        );
      }
    }
  };

  const normalizePhoneForMatch = (p: string) => {
    const digits = (p || '').replace(/\D/g, '');
    if (digits.startsWith('201') && digits.length === 12) return '0' + digits.slice(2);
    if (digits.startsWith('1') && digits.length === 10) return '0' + digits;
    return digits;
  };

  const login = useCallback(async (usernameOrPhone: string, password?: string): Promise<boolean> => {
    const rawInput = usernameOrPhone.trim();
    const trimmed = rawInput.toLowerCase();
    const normalizedInputPhone = normalizePhoneForMatch(rawInput);
    const trimmedPass = (password || '').trim();

    if (!trimmed || !trimmedPass) {
      return false;
    }

    try {
      const rpcUser = await verifyStaffLoginRpc(rawInput, trimmedPass);
      if (rpcUser && rpcUser.active) {
        setUsers(prev => {
          const exists = prev.some(u => u.id === rpcUser.id);
          const next = exists ? prev.map(u => (u.id === rpcUser.id ? { ...u, ...rpcUser } : u)) : [...prev, rpcUser];
          saveToStorage('users', next);
          return next;
        });
        localStorage.setItem(AUTH_KEY, rpcUser.id);
        setCurrentUser(rpcUser);
        setIsAuthenticated(true);
        return true;
      }

      if (normalizedInputPhone && normalizedInputPhone !== rawInput) {
        const rpcUserNorm = await verifyStaffLoginRpc(normalizedInputPhone, trimmedPass);
        if (rpcUserNorm && rpcUserNorm.active) {
          localStorage.setItem(AUTH_KEY, rpcUserNorm.id);
          setCurrentUser(rpcUserNorm);
          setIsAuthenticated(true);
          return true;
        }
      }
    } catch {
      // في حالة عدم توفر الإنترنت ننتقل للتحقق المحلي أدناه
    }

    const found = users.find(u => {
      const uName = (u.username || '').trim().toLowerCase();
      const uPhone = (u.phone || '').trim();
      const uPhoneNorm = normalizePhoneForMatch(uPhone);
      return (
        uName === trimmed ||
        (uPhone !== '' && uPhone === rawInput) ||
        (normalizedInputPhone !== '' && uPhoneNorm === normalizedInputPhone)
      );
    });

    if (!found || !found.active || !found.password) {
      return false;
    }

    if (trimmedPass !== found.password.trim()) {
      return false;
    }

    try {
      localStorage.setItem(AUTH_KEY, found.id);
    } catch {
      // ignore
    }

    setCurrentUser(found);
    setIsAuthenticated(true);
    return true;
  }, [users]);

  const logout = useCallback(() => {
    if (currentUser) {
      const entry: AuditLog = {
        id: 'al_' + Date.now() + Math.random().toString(36).substring(2, 6),
        userId: currentUser.id,
        userName: currentUser.fullName,
        action: 'تسجيل خروج',
        details: `تسجيل خروج المستخدم ${currentUser.fullName}`,
        timestamp: new Date().toISOString()
      };
      const nextLogs = [entry, ...auditLogs];
      setAuditLogs(nextLogs);
      saveToStorage('auditLogs', nextLogs);
      upsertRecord('audit_logs', mappers.auditLog.toDb(entry));
    }
    setIsAuthenticated(false);
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {
      // ignore
    }
  }, [currentUser, auditLogs]);

  const clearMockData = useCallback(() => {
    setStudents([]);
    setFamilies([]);
    setStudentAttendance([]);
    setTeacherAttendance([]);
    setDisciplineCases([]);
    setDues([]);
    setPayments([]);
    setSales([]);
    setRewardGrants([]);
    setPointsLedger([]);
    setStudentNotes([]);
    setAuditLogs([]);

    saveToStorage('students', []);
    saveToStorage('families', []);
    saveToStorage('studentAttendance', []);
    saveToStorage('teacherAttendance', []);
    saveToStorage('disciplineCases', []);
    saveToStorage('dues', []);
    saveToStorage('payments', []);
    saveToStorage('sales', []);
    saveToStorage('rewardGrants', []);
    saveToStorage('pointsLedger', []);
    saveToStorage('studentNotes', []);
    saveToStorage('auditLogs', []);

    addAuditLog('مسح البيانات الوهمية', 'تم مسح وتفريغ كافة البيانات المؤقتة والوهمية من المنصة بنجاح.');
  }, [addAuditLog]);

  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string>('جارٍ الاتصال بقاعدة بيانات Supabase...');

  const fetchFromSupabase = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const pending = getPendingSyncCount();
      setIsSupabaseConnected(false);
      setSyncStatusMessage(
        pending > 0
          ? `وضع العمل بدون إنترنت — لديك (${pending}) عملية محفوظة محلياً بانتظار الشبكة.`
          : 'وضع العمل بدون إنترنت — يتم العرض والحفظ محلياً على الجهاز.'
      );
      await checkAndRunSeptemberPromotion(students);
      return { success: false, message: 'لا يوجد اتصال بالإنترنت حالياً' };
    }

    setIsSyncing(true);
    setSyncStatusMessage('جارٍ فحص ومزامنة البيانات مع Supabase...');
    try {
      const syncResult = await processOfflineQueue();
      if (syncResult.processed > 0) {
        console.log(`[Offline Sync] تم رفع ${syncResult.processed} عملية معلقة بنجاح!`);
      }

      if (getPendingSyncCount() > 0) {
        setIsSyncing(false);
        setSyncStatusMessage(`توجد (${getPendingSyncCount()}) عمليات محفوظة محلياً بانتظار إتمام الرفع...`);
        return { success: false, message: 'بانتظار إتمام رفع التعديلات المحلية' };
      }

      const conn = await testSupabaseConnection();
      setIsSupabaseConnected(conn.success);
      if (!conn.success) {
        setIsSyncing(false);
        setSyncStatusMessage(conn.message);
        await checkAndRunSeptemberPromotion(students);
        return { success: false, message: conn.message };
      }

      const [
        dbBranches,
        dbUsers,
        dbDepts,
        dbTeachers,
        dbGroups,
        dbStudents,
        dbFamilies,
        dbStudentAtt,
        dbTeacherAtt,
        dbDiscipline,
        dbNotes,
        dbDues,
        dbPayments,
        dbStoreItems,
        dbSales,
        dbPoints,
        dbRewards,
        dbRewardGrants,
        dbMsgTemplates,
        dbMsgLogs,
        dbAuditLogs,
        dbSettings
      ] = await Promise.all([
        fetchTable('branches', mappers.branch.fromDb, branches),
        fetchTable('users', mappers.user.fromDb, users),
        fetchTable('departments', mappers.department.fromDb, departments),
        fetchTable('teachers', mappers.teacher.fromDb, teachers),
        fetchTable('groups', mappers.group.fromDb, groups),
        fetchTable('students', mappers.student.fromDb, students),
        fetchTable('families', mappers.family.fromDb, families),
        fetchTable('student_attendance', mappers.studentAttendance.fromDb, studentAttendance),
        fetchTable('teacher_attendance', mappers.teacherAttendance.fromDb, teacherAttendance),
        fetchTable('discipline_cases', mappers.disciplineCase.fromDb, disciplineCases),
        fetchTable('student_notes', mappers.studentNote.fromDb, studentNotes),
        fetchTable('dues', mappers.due.fromDb, dues),
        fetchTable('payments', mappers.payment.fromDb, payments),
        fetchTable('store_items', mappers.storeItem.fromDb, storeItems),
        fetchTable('sales', mappers.sale.fromDb, sales),
        fetchTable('points_ledger', mappers.pointsLedger.fromDb, pointsLedger),
        fetchTable('rewards', mappers.reward.fromDb, rewards),
        fetchTable('reward_grants', mappers.rewardGrant.fromDb, rewardGrants),
        fetchTable('message_templates', mappers.messageTemplate.fromDb, messageTemplates),
        fetchTable('message_logs', mappers.messageLog.fromDb, messageLogs),
        fetchTable('audit_logs', mappers.auditLog.fromDb, auditLogs),
        fetchTable('settings', mappers.settings.fromDb, [settings])
      ]);

      const normalizedDbStudents = dbStudents.length > 0 ? dbStudents.map(normalizeStudent) : students;

      if (dbBranches.length > 0) setBranches(dbBranches);
      if (dbUsers.length > 0) setUsers(dbUsers);
      if (dbDepts.length > 0) setDepartments(dbDepts);
      if (dbTeachers.length > 0) setTeachers(dbTeachers);
      if (dbGroups.length > 0) setGroups(dbGroups);
      if (dbStudents.length > 0) setStudents(normalizedDbStudents);
      if (dbFamilies.length > 0) setFamilies(dbFamilies);
      if (dbStudentAtt.length > 0) setStudentAttendance(dbStudentAtt);
      if (dbTeacherAtt.length > 0) setTeacherAttendance(dbTeacherAtt);
      if (dbDiscipline.length > 0) setDisciplineCases(dbDiscipline);
      if (dbNotes.length > 0) setStudentNotes(dbNotes);
      if (dbDues.length > 0) setDues(dbDues);
      if (dbPayments.length > 0) setPayments(dbPayments);
      if (dbStoreItems.length > 0) setStoreItems(dbStoreItems);
      if (dbSales.length > 0) setSales(dbSales);
      if (dbPoints.length > 0) setPointsLedger(dbPoints);
      if (dbRewards.length > 0) setRewards(dbRewards);
      if (dbRewardGrants.length > 0) setRewardGrants(dbRewardGrants);
      if (dbMsgTemplates.length > 0) setMessageTemplates(dbMsgTemplates);
      if (dbMsgLogs.length > 0) setMessageLogs(dbMsgLogs);
      if (dbAuditLogs.length > 0) setAuditLogs(dbAuditLogs);
      if (dbSettings.length > 0 && dbSettings[0]) setSettings(dbSettings[0]);

      await checkAndRunSeptemberPromotion(normalizedDbStudents);

      setIsSyncing(false);
      setSyncStatusMessage(
        syncResult.processed > 0
          ? `تم رفع (${syncResult.processed}) عملية محلية ومزامنة قاعدة البيانات بنجاح.`
          : 'قاعدة بيانات Supabase متصلة ومحدثة بنجاح.'
      );
      return { success: true, message: 'تم تحميل وتحديث البيانات من Supabase بنجاح.' };
    } catch (err: any) {
      setIsSyncing(false);
      setSyncStatusMessage('تعذر الاتصال بالسيرفر — يتم العمل على البيانات المحفوظة محلياً.');
      await checkAndRunSeptemberPromotion(students);
      return { success: false, message: err?.message || 'خطأ في الاتصال' };
    }
  }, []);

  const seedInitialDataToSupabase = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    setIsSyncing(true);
    setSyncStatusMessage('جارٍ رفع ومزامنة كافة البيانات الأولية إلى Supabase...');
    try {
      await upsertRecord('settings', mappers.settings.toDb(settings));
      if (departments.length > 0) await insertBatch('departments', departments.map(mappers.department.toDb));
      if (branches.length > 0) await insertBatch('branches', branches.map(mappers.branch.toDb));
      if (users.length > 0) await insertBatch('users', users.map(mappers.user.toDb));
      if (teachers.length > 0) await insertBatch('teachers', teachers.map(mappers.teacher.toDb));
      if (groups.length > 0) await insertBatch('groups', groups.map(mappers.group.toDb));
      if (families.length > 0) await insertBatch('families', families.map(mappers.family.toDb));
      if (students.length > 0) await insertBatch('students', students.map(s => mappers.student.toDb(normalizeStudent(s))));
      if (studentAttendance.length > 0) await insertBatch('student_attendance', studentAttendance.map(mappers.studentAttendance.toDb));
      if (teacherAttendance.length > 0) await insertBatch('teacher_attendance', teacherAttendance.map(mappers.teacherAttendance.toDb));
      if (disciplineCases.length > 0) await insertBatch('discipline_cases', disciplineCases.map(mappers.disciplineCase.toDb));
      if (dues.length > 0) await insertBatch('dues', dues.map(mappers.due.toDb));
      if (payments.length > 0) await insertBatch('payments', payments.map(mappers.payment.toDb));
      if (storeItems.length > 0) await insertBatch('store_items', storeItems.map(mappers.storeItem.toDb));
      if (sales.length > 0) await insertBatch('sales', sales.map(mappers.sale.toDb));
      if (pointsLedger.length > 0) await insertBatch('points_ledger', pointsLedger.map(mappers.pointsLedger.toDb));
      if (rewards.length > 0) await insertBatch('rewards', rewards.map(mappers.reward.toDb));
      if (rewardGrants.length > 0) await insertBatch('reward_grants', rewardGrants.map(mappers.rewardGrant.toDb));
      if (messageTemplates.length > 0) await insertBatch('message_templates', messageTemplates.map(mappers.messageTemplate.toDb));
      if (messageLogs.length > 0) await insertBatch('message_logs', messageLogs.map(mappers.messageLog.toDb));
      if (studentNotes.length > 0) await insertBatch('student_notes', studentNotes.map(mappers.studentNote.toDb));
      if (auditLogs.length > 0) await insertBatch('audit_logs', auditLogs.map(mappers.auditLog.toDb));

      setIsSyncing(false);
      setIsSupabaseConnected(true);
      setSyncStatusMessage('تم رفع ومزامنة كافة البيانات الأولية (22 جدولاً) إلى Supabase بنجاح.');
      addAuditLog('مزامنة Supabase', 'تم رفع ومزامنة كافة البيانات الأولية وجداول المنصة إلى قاعدة بيانات Supabase');
      return { success: true, message: 'تم رفع ومزامنة كافة بيانات المدرسة إلى Supabase بنجاح!' };
    } catch (err: any) {
      setIsSyncing(false);
      setSyncStatusMessage('تعذر رفع البيانات.');
      return { success: false, message: err?.message || 'تعذر الرفع' };
    }
  }, [
    settings, departments, branches, users, teachers, groups, families, students,
    studentAttendance, teacherAttendance, disciplineCases, dues, payments,
    storeItems, sales, pointsLedger, rewards, rewardGrants, messageTemplates,
    messageLogs, studentNotes, auditLogs, addAuditLog
  ]);

  useEffect(() => {
    fetchFromSupabase();
  }, [fetchFromSupabase]);

  useEffect(() => {
    const hasExcused = messageTemplates.some(t => (t.type as string) === 'excused');
    if (!hasExcused) {
      setMessageTemplates(prev => {
        if (prev.some(t => (t.type as string) === 'excused')) return prev;
        const next = [...prev, DEFAULT_EXCUSED_TEMPLATE];
        saveToStorage('messageTemplates', next);
        upsertRecord('message_templates', mappers.messageTemplate.toDb(DEFAULT_EXCUSED_TEMPLATE));
        return next;
      });
    }
  }, [messageTemplates]);

  useEffect(() => {
    const handleOnline = async () => {
      setSyncStatusMessage('عادت الشبكة! جارٍ رفع البيانات المحفوظة محلياً...');
      await fetchFromSupabase();
    };

    const handleOffline = () => {
      setIsSupabaseConnected(false);
      setSyncStatusMessage('انقطع الاتصال بالإنترنت — المنصة تعمل الآن في الوضع المحلي (Offline).');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchFromSupabase]);

  // تخزين مؤجل غير حاجب للشاشة (Debounced)
  useDebouncedStorage('branches', branches);
  useDebouncedStorage('users', users);
  useDebouncedStorage('departments', departments);
  useDebouncedStorage('teachers', teachers);
  useDebouncedStorage('groups', groups);
  useDebouncedStorage('students', students);
  useDebouncedStorage('families', families);
  useDebouncedStorage('studentAttendance', studentAttendance);
  useDebouncedStorage('teacherAttendance', teacherAttendance);
  useDebouncedStorage('disciplineCases', disciplineCases);
  useDebouncedStorage('studentNotes', studentNotes);
  useDebouncedStorage('dues', dues);
  useDebouncedStorage('payments', payments);
  useDebouncedStorage('storeItems', storeItems);
  useDebouncedStorage('sales', sales);
  useDebouncedStorage('pointsLedger', pointsLedger);
  useDebouncedStorage('rewards', rewards);
  useDebouncedStorage('rewardGrants', rewardGrants);
  useDebouncedStorage('messageTemplates', messageTemplates);
  useDebouncedStorage('messageLogs', messageLogs);
  useDebouncedStorage('auditLogs', auditLogs);
  useDebouncedStorage('settings', settings);

  // =========================================================================
  // فهرسة سريعة O(1) للبيانات المتكررة
  // =========================================================================

  const pointsByStudentIdMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < pointsLedger.length; i++) {
      const p = pointsLedger[i];
      map.set(p.studentId, (map.get(p.studentId) || 0) + p.points);
    }
    return map;
  }, [pointsLedger]);

  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthAbsenceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < studentAttendance.length; i++) {
      const a = studentAttendance[i];
      if (a.status === 'absent' && a.date.startsWith(currentMonthStr)) {
        map.set(a.studentId, (map.get(a.studentId) || 0) + 1);
      }
    }
    return map;
  }, [studentAttendance, currentMonthStr]);

  const banInfoByStudentIdMap = useMemo(() => {
    const map = new Map<string, StudentBanInfo>();

    const suspendedCaseByStudent = new Map<string, DisciplineCase>();
    const openCaseByStudent = new Map<string, DisciplineCase>();
    for (let i = 0; i < disciplineCases.length; i++) {
      const c = disciplineCases[i];
      if (c.level === 3 && c.status === 'suspended') {
        suspendedCaseByStudent.set(c.studentId, c);
      } else if (c.status === 'open' && (c.level === 1 || c.level === 2)) {
        openCaseByStudent.set(c.studentId, c);
      }
    }

    const dueById = new Map<string, Due>();
    const unpaidSubRemainingByStudent = new Map<string, number>();
    const today = new Date();
    const currentMonth = today.toISOString().slice(0, 7);
    const isPastGrace = today.getDate() > (settings.dueDay + settings.graceDays);

    for (let i = 0; i < dues.length; i++) {
      const d = dues[i];
      dueById.set(d.id, d);
      const isPastMonth = d.month < currentMonth;
      const isCurrentMonthPastGrace = d.month === currentMonth && isPastGrace;
      if ((isPastMonth || isCurrentMonthPastGrace) && d.kind === 'subscription' && d.status !== 'paid') {
        const rem = d.amount - d.paidAmount;
        if (rem > 0) {
          unpaidSubRemainingByStudent.set(d.studentId, (unpaidSubRemainingByStudent.get(d.studentId) || 0) + rem);
        }
      }
    }

    for (let i = 0; i < students.length; i++) {
      const student = students[i];
      const reasons: string[] = [];
      let banType: StudentBanInfo['type'] = undefined;

      if (student.status === 'suspended') {
        const discCase = suspendedCaseByStudent.get(student.id);
        reasons.push(`فصل مؤقت لمدة شهرين لتجاوز 10 غيابات (تاريخ العودة: ${discCase?.suspendedTo || 'غير محدد'})`);
        banType = 'discipline_l3';
      }

      const activeCase = openCaseByStudent.get(student.id);
      if (activeCase) {
        if (activeCase.level === 1) {
          reasons.push('استدعاء ولي الأمر (تجاوز 6 غيابات بدون عذر) — بانتظار حضور ولي الأمر');
          banType = 'discipline_l1';
        } else if (activeCase.level === 2) {
          const fineDue = activeCase.fineDueId ? dueById.get(activeCase.fineDueId) : undefined;
          const fineUnpaid = fineDue && fineDue.status !== 'paid';
          reasons.push(`استدعاء وغرامة انضباط 50 ج (تجاوز 8 غيابات)${fineUnpaid ? ' — الغرامة مستحقة السداد' : ''}`);
          banType = 'discipline_l2';
        }
      }

      const totalRemaining = unpaidSubRemainingByStudent.get(student.id) || 0;
      if (totalRemaining > 0) {
        reasons.push(`تأخر سداد الاشتراك بعد انتهاء مهلة السماح (المتبقي: ${totalRemaining} ج)`);
        if (!banType) banType = 'unpaid_due';
      }

      if (reasons.length > 0) {
        map.set(student.id, {
          isBanned: true,
          reasons,
          type: banType,
          details: reasons.join(' • ')
        });
      }
    }

    return map;
  }, [students, disciplineCases, dues, settings.dueDay, settings.graceDays]);

  const getStudentAbsenceCountThisMonth = useCallback((studentId: string, month = currentMonthStr) => {
    if (month === currentMonthStr) {
      return currentMonthAbsenceMap.get(studentId) || 0;
    }
    return studentAttendance.filter(a => 
      a.studentId === studentId && 
      a.date.startsWith(month) && 
      a.status === 'absent'
    ).length;
  }, [currentMonthAbsenceMap, currentMonthStr, studentAttendance]);

  const getStudentPoints = useCallback((studentId: string) => {
    return pointsByStudentIdMap.get(studentId) || 0;
  }, [pointsByStudentIdMap]);

  const checkStudentBan = useCallback((studentId: string): StudentBanInfo => {
    return banInfoByStudentIdMap.get(studentId) || EMPTY_BAN_INFO;
  }, [banInfoByStudentIdMap]);

  const addStudent = useCallback(async (studentData: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>): Promise<Student> => {
    let finalFamilyId: string | undefined = undefined;

    try {
      if (studentData.familyId && studentData.familyId.trim() !== '') {
        const selectedId = studentData.familyId.trim();
        
        const existingFamily = families.find(f => f.id === selectedId);
        const siblingStudent = students.find(s => s.id === selectedId || s.familyId === selectedId);

        if (existingFamily) {
          finalFamilyId = existingFamily.id;
          await upsertRecord('families', mappers.family.toDb(existingFamily));
        } else if (siblingStudent) {
          if (siblingStudent.familyId && siblingStudent.familyId.startsWith('fam_')) {
            finalFamilyId = siblingStudent.familyId;
          } else {
            finalFamilyId = 'fam_' + Date.now();
            const nameParts = siblingStudent.fullName.trim().split(/\s+/);
            const fatherName = nameParts.length >= 2 ? nameParts.slice(1).join(' ') : siblingStudent.fullName;
            
            const newFamilyObj: Family = {
              id: finalFamilyId,
              familyName: `عائلة ${fatherName}`,
              guardianPhone: studentData.guardianPhone,
              note: 'ربط إخوة تلقائي'
            };

            await upsertRecord('families', mappers.family.toDb(newFamilyObj));
            setFamilies(prev => [...prev, newFamilyObj]);

            const updatedSiblingObj: Student = {
              ...siblingStudent,
              familyId: finalFamilyId,
              updatedAt: new Date().toISOString()
            };

            setStudents(prev => prev.map(s => s.id === siblingStudent.id ? updatedSiblingObj : s));
            await upsertRecord('students', mappers.student.toDb(updatedSiblingObj));
          }
        } else if (selectedId.startsWith('fam_')) {
          finalFamilyId = selectedId;
        }
      }

      const newStudentId = 's' + Date.now();
      const newStudent: Student = normalizeStudent({
        ...studentData,
        familyId: finalFamilyId,
        id: newStudentId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      setStudents(prev => [newStudent, ...prev]);
      await upsertRecord('students', mappers.student.toDb(newStudent));
      addAuditLog('إضافة طالب', `تسجيل الطالب ${studentData.fullName} وربطه بالعائلة بنجاح`);

      return newStudent;
    } catch (err: any) {
      console.error('خطأ أثناء إضافة الطالب:', err);
      alert('حدث خطأ أثناء حفظ البيانات: ' + (err?.message || 'خطأ غير معروف'));
      throw err;
    }
  }, [families, students, addAuditLog]);

  const updateStudent = useCallback(async (id: string, updates: Partial<Student>): Promise<void> => {
    const existing = students.find(s => s.id === id);
    if (!existing) return;

    const updatedStudent = normalizeStudent({
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    });

    setStudents(prev => prev.map(s => (s.id === id ? updatedStudent : s)));
    await upsertRecord('students', mappers.student.toDb(updatedStudent));
    addAuditLog('تعديل بيانات طالب', `تعديل بيانات الطالب رقم ${id}`);
  }, [students, addAuditLog]);

  const deleteStudent = useCallback((id: string, permanent: boolean = false) => {
    if (permanent) {
      setStudents(prev => prev.filter(s => s.id !== id));
      deleteRecord('students', id);
      addAuditLog('حذف نهائي لطالب', `حذف سجل الطالب ${id} نهائياً من قاعدة البيانات`);
    } else {
      const existing = students.find(s => s.id === id);
      if (existing) {
        const updatedStudent: Student = { ...existing, status: 'left' as StudentStatus, updatedAt: new Date().toISOString() };
        setStudents(prev => prev.map(s => (s.id === id ? updatedStudent : s)));
        upsertRecord('students', mappers.student.toDb(updatedStudent));
      }
      addAuditLog('حذف ناعم لطالب', `تغيير حالة الطالب ${id} إلى مغادر`);
    }
  }, [students, addAuditLog]);

  const setStudentDropped = useCallback((id: string, reason: string) => {
    const now = new Date().toISOString();
    const existing = students.find(s => s.id === id);
    if (existing) {
      const updatedStudent: Student = {
        ...existing,
        status: 'dropped' as StudentStatus,
        droppedReason: reason,
        droppedDate: now.slice(0, 10),
        updatedAt: now
      };
      setStudents(prev => prev.map(s => (s.id === id ? updatedStudent : s)));
      upsertRecord('students', mappers.student.toDb(updatedStudent));
    }
    addAuditLog('تسجيل انقطاع طالب', `تسجيل الطالب ${id} كمنقطع بسبب: ${reason}`);
  }, [students, addAuditLog]);

  const reactivateStudent = useCallback((id: string) => {
    const now = new Date().toISOString();
    const existing = students.find(s => s.id === id);
    if (existing) {
      const updatedStudent: Student = {
        ...existing,
        status: 'active' as StudentStatus,
        droppedReason: undefined,
        droppedDate: undefined,
        updatedAt: now
      };
      setStudents(prev => prev.map(s => (s.id === id ? updatedStudent : s)));
      upsertRecord('students', mappers.student.toDb(updatedStudent));
    }
    addAuditLog('إعادة قيد طالب', `إعادة قيد وتنشيط الطالب ${id}`);
  }, [students, addAuditLog]);

  const saveStudentAttendanceBatch = useCallback((records: { 
    studentId: string; 
    departmentId: string; 
    groupId: string; 
    date: string; 
    status: 'present' | 'absent' | 'excused'; 
    excuseReason?: string;
  }[]) => {
    const now = new Date().toISOString();
    const currentMonth = records[0]?.date.slice(0, 7) || now.slice(0, 7);
    const affectedAttendance: StudentAttendance[] = [];
    const pointsToAward: PointsEntry[] = [];
    const pointsToRemoveIds: string[] = [];

    const studentBranchMap = new Map<string, string>();
    for (let i = 0; i < students.length; i++) {
      studentBranchMap.set(students[i].id, students[i].branchId);
    }

    setStudentAttendance(prev => {
      const updated = [...prev];
      const indexMap = new Map<string, number>();
      for (let i = 0; i < updated.length; i++) {
        const a = updated[i];
        indexMap.set(`${a.studentId}_${a.departmentId}_${a.date}`, i);
      }

      records.forEach(rec => {
        const key = `${rec.studentId}_${rec.departmentId}_${rec.date}`;
        const existingIdx = indexMap.get(key);
        const recordEntry: StudentAttendance = {
          id: existingIdx !== undefined ? updated[existingIdx].id : `att_${rec.studentId}_${rec.departmentId}_${rec.date}`,
          branchId: selectedBranchId === 'all' ? (studentBranchMap.get(rec.studentId) || 'b1') : selectedBranchId,
          studentId: rec.studentId,
          departmentId: rec.departmentId,
          groupId: rec.groupId,
          date: rec.date,
          status: rec.status,
          excuseReason: rec.excuseReason,
          enteredBy: currentUser?.fullName || 'النظام',
          createdAt: now
        };
        affectedAttendance.push(recordEntry);
        if (existingIdx !== undefined) {
          updated[existingIdx] = recordEntry;
        } else {
          indexMap.set(key, updated.length);
          updated.push(recordEntry);
        }
      });
      return updated;
    });

    if (affectedAttendance.length > 0) {
      insertBatch('student_attendance', affectedAttendance.map(mappers.studentAttendance.toDb));
    }

    records.forEach(rec => {
      const deterministicPointId = `pt_${rec.studentId}_${rec.departmentId}_${rec.date}`;
      const existingPointsForDay = pointsLedger.filter(
        p =>
          p.id === deterministicPointId ||
          (p.studentId === rec.studentId &&
            p.departmentId === rec.departmentId &&
            p.date === rec.date &&
            p.reason === 'attendance')
      );

      if (rec.status === 'present') {
        if (existingPointsForDay.length === 0) {
          pointsToAward.push({
            id: deterministicPointId,
            studentId: rec.studentId,
            departmentId: rec.departmentId,
            points: 1,
            reason: 'attendance',
            date: rec.date
          });
        }
      } else if (existingPointsForDay.length > 0) {
        existingPointsForDay.forEach(p => pointsToRemoveIds.push(p.id));
      }
    });

    if (pointsToAward.length > 0 || pointsToRemoveIds.length > 0) {
      const removeSet = new Set(pointsToRemoveIds);
      setPointsLedger(prev => {
        const filtered = removeSet.size > 0 ? prev.filter(p => !removeSet.has(p.id)) : prev;
        return [...filtered, ...pointsToAward];
      });

      if (pointsToAward.length > 0) {
        insertBatch('points_ledger', pointsToAward.map(mappers.pointsLedger.toDb));
      }
      pointsToRemoveIds.forEach(ptId => {
        deleteRecord('points_ledger', ptId);
      });
    }

    records.forEach(rec => {
      const existingAbsences = studentAttendance.filter(a => 
        a.studentId === rec.studentId && 
        a.date.startsWith(currentMonth) && 
        a.status === 'absent' &&
        !(a.departmentId === rec.departmentId && a.date === rec.date)
      ).length;
      
      const newAbsenceCount = existingAbsences + (rec.status === 'absent' ? 1 : 0);

      if (newAbsenceCount >= settings.absenceThresholds.level1) {
        const existingCase = disciplineCases.find(c => c.studentId === rec.studentId && c.month === currentMonth);

        if (newAbsenceCount >= settings.absenceThresholds.level3) {
          const suspendedFrom = rec.date;
          const returnDate = new Date(rec.date);
          returnDate.setMonth(returnDate.getMonth() + settings.suspensionMonths);
          const suspendedTo = returnDate.toISOString().slice(0, 10);

          if (existingCase) {
            const updatedCase: DisciplineCase = {
              ...existingCase,
              level: 3,
              status: 'suspended',
              absenceCount: newAbsenceCount,
              suspendedFrom,
              suspendedTo,
              note: `فصل مؤقت لمدة شهرين لتجاوز ${newAbsenceCount} حصص غياب في الشهر الميلادي.`,
              updatedAt: now
            };
            setDisciplineCases(prev => prev.map(c => c.id === existingCase.id ? updatedCase : c));
            upsertRecord('discipline_cases', mappers.disciplineCase.toDb(updatedCase));
          } else {
            const newCase: DisciplineCase = {
              id: 'dc_' + Date.now(),
              branchId: selectedBranchId === 'all' ? 'b1' : selectedBranchId,
              studentId: rec.studentId,
              month: currentMonth,
              level: 3,
              status: 'suspended',
              absenceCount: newAbsenceCount,
              suspendedFrom,
              suspendedTo,
              note: `فصل مؤقت لمدة شهرين لتجاوز ${newAbsenceCount} حصص غياب.`,
              createdAt: now,
              updatedAt: now
            };
            setDisciplineCases(prev => [...prev, newCase]);
            upsertRecord('discipline_cases', mappers.disciplineCase.toDb(newCase));
          }

          setStudents(prev => {
            const updated = prev.map(s => s.id === rec.studentId ? { ...s, status: 'suspended' as const, updatedAt: now } : s);
            const target = updated.find(s => s.id === rec.studentId);
            if (target) upsertRecord('students', mappers.student.toDb(target));
            return updated;
          });
          addAuditLog('تطبيق الفصل المؤقت', `فصل الطالب ${rec.studentId} مؤقتاً لتجاوز 10 غيابات`);

        } else if (newAbsenceCount >= settings.absenceThresholds.level2) {
          const fineDueId = 'due_fine_' + rec.studentId + '_' + Date.now();
          if (existingCase && existingCase.level < 2) {
            const updatedCase: DisciplineCase = {
              ...existingCase,
              level: 2,
              status: 'open',
              absenceCount: newAbsenceCount,
              fineDueId,
              note: `بلوغ ${newAbsenceCount} غيابات — استدعاء مستوى 2 وغرامة ${settings.absenceFineAmount} ج.`,
              updatedAt: now
            };
            setDisciplineCases(prev => prev.map(c => c.id === existingCase.id ? updatedCase : c));
            upsertRecord('discipline_cases', mappers.disciplineCase.toDb(updatedCase));

            const newDue: Due = {
              id: fineDueId,
              branchId: selectedBranchId === 'all' ? 'b1' : selectedBranchId,
              studentId: rec.studentId,
              month: currentMonth,
              kind: 'fine',
              grossAmount: settings.absenceFineAmount,
              orphanDiscount: 0,
              siblingDiscount: 0,
              amount: settings.absenceFineAmount,
              paidAmount: 0,
              status: 'unpaid',
              disciplineCaseId: existingCase.id,
              dueDate: rec.date,
              createdAt: now
            };
            setDues(prev => [...prev, newDue]);
            upsertRecord('dues', mappers.due.toDb(newDue));
            addAuditLog('إضافة غرامة انضباط', `فرض غرامة 50 ج على الطالب ${rec.studentId} لتجاوز 8 غيابات`);
          }
        } else if (newAbsenceCount >= settings.absenceThresholds.level1 && !existingCase) {
          const newCase: DisciplineCase = {
            id: 'dc_' + Date.now(),
            branchId: selectedBranchId === 'all' ? 'b1' : selectedBranchId,
            studentId: rec.studentId,
            month: currentMonth,
            level: 1,
            status: 'open',
            absenceCount: newAbsenceCount,
            note: `استدعاء ولي الأمر ومنع الدخول لبلوغ ${newAbsenceCount} غيابات شهرياً.`,
            createdAt: now,
            updatedAt: now
          };
          setDisciplineCases(prev => [...prev, newCase]);
          upsertRecord('discipline_cases', mappers.disciplineCase.toDb(newCase));
          addAuditLog('فتح استدعاء ولي أمر', `استدعاء ولي أمر الطالب ${rec.studentId} لتجاوز 6 غيابات`);
        }
      }
    });

    addAuditLog('تسجيل حضور الطلاب', `تسجيل حضور ${records.length} طالب بحلقة ${records[0]?.groupId}`);
  }, [students, selectedBranchId, currentUser, pointsLedger, studentAttendance, settings, disciplineCases, addAuditLog]);

  const saveTeacherAttendance = useCallback((record: Omit<TeacherAttendance, 'id' | 'createdAt' | 'lateMinutes' | 'earlyLeaveMinutes' | 'workedMinutes'>) => {
    let lateMinutes = 0;
    let workedMinutes = 0;
    
    if (record.checkIn && record.checkOut) {
      const [inH, inM] = record.checkIn.split(':').map(Number);
      const [outH, outM] = record.checkOut.split(':').map(Number);
      workedMinutes = Math.max(0, (outH * 60 + outM) - (inH * 60 + inM));
      if (inH * 60 + inM > 15 * 60 + 35) {
        lateMinutes = (inH * 60 + inM) - (15 * 60 + 30);
      }
    }

    const newRec: TeacherAttendance = {
      ...record,
      id: 'ta_' + Date.now(),
      lateMinutes,
      earlyLeaveMinutes: 0,
      workedMinutes,
      createdAt: new Date().toISOString()
    };

    setTeacherAttendance(prev => {
      const existing = prev.filter(t => !(t.teacherId === record.teacherId && t.date === record.date));
      return [newRec, ...existing];
    });

    upsertRecord('teacher_attendance', mappers.teacherAttendance.toDb(newRec));
    addAuditLog('حضور المعلمين', `تسجيل حضور المعلم ${record.teacherId} ليوم ${record.date}`);
  }, [addAuditLog]);

  const recordPayment = useCallback((paymentData: Omit<Payment, 'id' | 'receiptNo' | 'userId' | 'userName'>): Payment => {
    const branchCode = paymentData.branchId.toUpperCase();
    const count = payments.length + 101;
    const receiptNo = `REC-${branchCode}-${count}`;

    const newPayment: Payment = {
      ...paymentData,
      id: 'pay_' + Date.now(),
      receiptNo,
      userId: currentUser?.id || 'admin',
      userName: currentUser?.fullName || 'المدير'
    };

    setPayments(prev => [newPayment, ...prev]);

    setDues(prev => prev.map(d => {
      if (d.id === paymentData.dueId) {
        const newPaid = d.paidAmount + paymentData.amount;
        const newStatus: 'paid' | 'partial' | 'unpaid' = newPaid >= d.amount ? 'paid' : (newPaid > 0 ? 'partial' : 'unpaid');
        const updatedDue: Due = {
          ...d,
          paidAmount: newPaid,
          status: newStatus
        };
        upsertRecord('dues', mappers.due.toDb(updatedDue));
        return updatedDue;
      }
      return d;
    }));

    upsertRecord('payments', mappers.payment.toDb(newPayment));
    addAuditLog('تسجيل دفعة وسداد', `تحصيل ${paymentData.amount} ج إيصال رقم ${receiptNo}`);
    return newPayment;
  }, [payments.length, currentUser, addAuditLog]);

  const generateMonthlyDues = useCallback((month: string) => {
    const now = new Date().toISOString();
    const createdDues: Due[] = [];

    const existingMonthStudentIds = new Set<string>();
    for (let i = 0; i < dues.length; i++) {
      const d = dues[i];
      if (d.month === month && d.kind === 'subscription') {
        existingMonthStudentIds.add(d.studentId);
      }
    }

    const familyCounts: Record<string, number> = {};
    const activeStudents = students.filter(s => s.status === 'active');
    activeStudents.forEach(s => {
      if (s.familyId) {
        familyCounts[s.familyId] = (familyCounts[s.familyId] || 0) + 1;
      }
    });

    activeStudents.forEach(s => {
      if (existingMonthStudentIds.has(s.id)) return;

      const stagePlan = settings.feePlans?.find(p => p.stage === s.stage) || settings.feePlans?.[0];
      const grossAmount = Number(stagePlan?.monthlyAmount) || 0;

      let exemptionOrDiscount = 0;
      if (s.feeMode === 'exempt') {
        exemptionOrDiscount = grossAmount;
      } else if (s.feeMode === 'discount') {
        exemptionOrDiscount = Math.min(grossAmount, s.feeDiscountAmount || 0);
      } else if (s.isOrphan) {
        exemptionOrDiscount = grossAmount;
      }

      let siblingDiscount = 0;
      if (s.feeMode !== 'exempt' && s.familyId && (familyCounts[s.familyId] || 0) >= 2) {
        const count = familyCounts[s.familyId];
        siblingDiscount = Math.round((settings.siblingDiscountAmount / count) * 100) / 100;
      }

      const netAmount = Math.max(0, grossAmount - exemptionOrDiscount - siblingDiscount);

      const dueItem: Due = {
        id: 'due_' + s.id + '_' + month,
        branchId: s.branchId,
        studentId: s.id,
        month,
        kind: 'subscription',
        grossAmount,
        orphanDiscount: exemptionOrDiscount,
        siblingDiscount,
        amount: netAmount,
        paidAmount: 0,
        status: netAmount === 0 ? 'paid' : 'unpaid',
        dueDate: `${month}-${String(settings.dueDay).padStart(2, '0')}`,
        createdAt: now
      };

      createdDues.push(dueItem);
    });

    if (createdDues.length > 0) {
      setDues(prev => [...prev, ...createdDues]);
      insertBatch('dues', createdDues.map(mappers.due.toDb));
      addAuditLog('توليد استحقاقات شهرية', `توليد استحقاقات شهر ${month} لعدد ${createdDues.length} طالب`);
    }
  }, [dues, students, settings, addAuditLog]);

  const recordSale = useCallback((saleData: Omit<Sale, 'id' | 'receiptNo' | 'userId'>): Sale => {
    const branchCode = saleData.branchId.toUpperCase();
    const count = sales.length + 101;
    const receiptNo = `SL-${branchCode}-${count}`;

    const newSale: Sale = {
      ...saleData,
      id: 'sale_' + Date.now(),
      receiptNo,
      userId: currentUser?.id || 'admin'
    };

    setSales(prev => [newSale, ...prev]);

    setStoreItems(prev => prev.map(item => {
      if (item.id === saleData.itemId) {
        const updated = { ...item, stock: Math.max(0, item.stock - saleData.quantity) };
        upsertRecord('store_items', mappers.storeItem.toDb(updated));
        return updated;
      }
      return item;
    }));

    upsertRecord('sales', mappers.sale.toDb(newSale));
    addAuditLog('بيع أدوات ومطبوعات', `بيع ${saleData.quantity} من ${saleData.itemName} بمبلغ ${saleData.total} ج إيصال ${receiptNo}`);
    return newSale;
  }, [sales.length, currentUser, addAuditLog]);

  const addStoreItem = useCallback((itemData: Omit<StoreItem, 'id'>) => {
    const newItem: StoreItem = {
      ...itemData,
      id: 'item_' + Date.now()
    };
    setStoreItems(prev => [newItem, ...prev]);
    upsertRecord('store_items', mappers.storeItem.toDb(newItem));
    addAuditLog('إضافة صنف مبيعات', `إضافة ${itemData.name} بسعر ${itemData.unitPrice} ج`);
  }, [addAuditLog]);

  const updateStoreItem = useCallback((id: string, updates: Partial<StoreItem>) => {
    const existing = storeItems.find(item => item.id === id);
    if (!existing) return;
    const updatedItem = { ...existing, ...updates };
    setStoreItems(prev => prev.map(item => (item.id === id ? updatedItem : item)));
    upsertRecord('store_items', mappers.storeItem.toDb(updatedItem));
  }, [storeItems]);

  const recordGuardianAttendance = useCallback((caseId: string, guardianName: string, note?: string) => {
    const now = new Date().toISOString();
    setDisciplineCases(prev => {
      const updatedList = prev.map(c => {
        if (c.id === caseId) {
          const updated: DisciplineCase = {
            ...c,
            status: 'guardian_attended' as const,
            guardianAttendedAt: now,
            guardianName,
            note: (c.note ? c.note + '\n' : '') + `تم حضور ولي الأمر (${guardianName}) في ${now.slice(0, 10)}. ${note || ''}`,
            updatedAt: now
          };
          upsertRecord('discipline_cases', mappers.disciplineCase.toDb(updated));
          return updated;
        }
        return c;
      });
      return updatedList;
    });
    addAuditLog('تسجيل حضور ولي أمر', `تم توثيق حضور ولي الأمر للحالة رقم ${caseId} ورفع المنع`);
  }, [addAuditLog]);

  const adminExceptionalUnban = useCallback((caseId: string, reason: string) => {
    if (currentUser?.role !== 'admin') return;
    const now = new Date().toISOString();
    setDisciplineCases(prev => {
      const updatedList = prev.map(c => {
        if (c.id === caseId) {
          const updated: DisciplineCase = {
            ...c,
            status: 'closed' as const,
            exceptionalUnbanReason: reason,
            closedBy: currentUser.fullName,
            note: (c.note ? c.note + '\n' : '') + `رفع استثنائي بقرار المدير: ${reason}`,
            updatedAt: now
          };
          upsertRecord('discipline_cases', mappers.disciplineCase.toDb(updated));
          return updated;
        }
        return c;
      });
      return updatedList;
    });
    addAuditLog('رفع منع استثنائي', `رفع المنع استثنائياً عن الحالة ${caseId} بالسبب: ${reason}`);
  }, [currentUser, addAuditLog]);

  const deliverReward = useCallback((studentId: string, rewardId: string) => {
    const reward = rewards.find(r => r.id === rewardId);
    if (!reward) return;

    const currentPoints = getStudentPoints(studentId);
    if (currentPoints < reward.threshold) return;

    const now = new Date().toISOString();

    const grant: RewardGrant = {
      id: 'rg_' + Date.now(),
      studentId,
      rewardId,
      rewardTitle: reward.title,
      pointsCost: reward.threshold,
      earnedAt: now.slice(0, 10),
      delivered: true,
      deliveredAt: now.slice(0, 10),
      deliveredBy: currentUser?.fullName || 'المدير'
    };
    setRewardGrants(prev => [grant, ...prev]);
    upsertRecord('reward_grants', mappers.rewardGrant.toDb(grant));

    const resetEntry: PointsEntry = {
      id: 'pt_redeem_' + Date.now(),
      studentId,
      points: -currentPoints,
      reason: 'redeem',
      note: `استلام الجائزة: ${reward.title} وتصفير رصيد النقاط`,
      date: now.slice(0, 10)
    };
    setPointsLedger(prev => [...prev, resetEntry]);
    upsertRecord('points_ledger', mappers.pointsLedger.toDb(resetEntry));

    addAuditLog('تسليم جائزة تحفيزية', `تسليم ${reward.title} للطالب ${studentId} وتصفير النقاط`);
  }, [rewards, getStudentPoints, currentUser, addAuditLog]);

  const addManualPoints = useCallback((studentId: string, points: number, reason: string) => {
    if (currentUser?.role !== 'admin') return;
    const entry: PointsEntry = {
      id: 'pt_' + Date.now(),
      studentId,
      points,
      reason: 'bonus',
      note: reason,
      date: new Date().toISOString().slice(0, 10)
    };
    setPointsLedger(prev => [...prev, entry]);
    upsertRecord('points_ledger', mappers.pointsLedger.toDb(entry));
    addAuditLog('إضافة نقاط يدوية', `منح الطالب ${studentId} ${points} نقاط: ${reason}`);
  }, [currentUser, addAuditLog]);

  const addStudentNote = useCallback((studentId: string, type: 'appearance' | 'behavior' | 'guardian_contact', text: string) => {
    const entry: StudentNote = {
      id: 'sn_' + Date.now(),
      studentId,
      type,
      text,
      date: new Date().toISOString().slice(0, 10),
      userId: currentUser?.id || 'admin',
      userName: currentUser?.fullName || 'المدير'
    };
    setStudentNotes(prev => [entry, ...prev]);
    upsertRecord('student_notes', mappers.studentNote.toDb(entry));
    addAuditLog('إضافة ملاحظة سلوكية للطالب', `ملاحظة (${type}) للطالب ${studentId}`);
  }, [currentUser, addAuditLog]);

  const updateSettings = useCallback((newSettings: Partial<SchoolSettings>) => {
    setSettings(prev => {
      const merged = { ...prev, ...newSettings };
      upsertRecord('settings', mappers.settings.toDb(merged));
      return merged;
    });
    addAuditLog('تحديث إعدادات المدرسة', 'تعديل الإعدادات العامة للمنصة');
  }, [addAuditLog]);

  const updateMessageTemplate = useCallback((id: string, template: string) => {
    setMessageTemplates(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, template } : t);
      const target = updated.find(t => t.id === id);
      if (target) {
        upsertRecord('message_templates', mappers.messageTemplate.toDb(target));
      }
      return updated;
    });
    addAuditLog('تعديل قالب رسالة', `تعديل قالب الرسالة ${id}`);
  }, [addAuditLog]);

  const logMessageSent = useCallback((log: Omit<MessageLog, 'id' | 'sentAt'>) => {
    const entry: MessageLog = {
      ...log,
      id: 'ml_' + Date.now(),
      sentAt: new Date().toISOString()
    };
    setMessageLogs(prev => [entry, ...prev]);
    upsertRecord('message_logs', mappers.messageLog.toDb(entry));
  }, []);

  const addTeacher = useCallback((t: Omit<Teacher, 'id'>) => {
    const newT: Teacher = { ...t, id: 't_' + Date.now() };
    setTeachers(prev => [...prev, newT]);
    upsertRecord('teachers', mappers.teacher.toDb(newT));
    addAuditLog('إضافة معلم', `إضافة المعلم ${t.fullName}`);
  }, [addAuditLog]);

  const updateTeacher = useCallback((id: string, t: Partial<Teacher>) => {
    const existing = teachers.find(item => item.id === id);
    if (!existing) return;
    const updatedTeacher = { ...existing, ...t };
    setTeachers(prev => prev.map(item => (item.id === id ? updatedTeacher : item)));
    upsertRecord('teachers', mappers.teacher.toDb(updatedTeacher));
  }, [teachers]);

  const deleteTeacher = useCallback((id: string) => {
    const teacher = teachers.find(t => t.id === id);
    setTeachers(prev => prev.filter(t => t.id !== id));
    deleteRecord('teachers', id);
    if (teacher) {
      addAuditLog('حذف معلم', `حذف المعلم ${teacher.fullName}`);
    }
  }, [teachers, addAuditLog]);

  const addGroup = useCallback((g: Omit<Group, 'id'>) => {
    const newG: Group = { ...g, id: 'g_' + Date.now() };
    setGroups(prev => [...prev, newG]);
    upsertRecord('groups', mappers.group.toDb(newG));
    addAuditLog('إضافة حلقة/مجموعة', `إضافة مجموعة ${g.name}`);
  }, [addAuditLog]);

  const updateGroup = useCallback((id: string, g: Partial<Group>) => {
    const existing = groups.find(item => item.id === id);
    if (!existing) return;
    const updatedGroup = { ...existing, ...g };
    setGroups(prev => prev.map(item => (item.id === id ? updatedGroup : item)));
    upsertRecord('groups', mappers.group.toDb(updatedGroup));
  }, [groups]);

  const deleteGroup = useCallback((id: string) => {
    const group = groups.find(g => g.id === id);
    setGroups(prev => prev.filter(g => g.id !== id));
    deleteRecord('groups', id);
    if (group) {
      addAuditLog('حذف حلقة', `حذف الحلقة ${group.name}`);
    }
  }, [groups, addAuditLog]);

  const addBranch = useCallback((b: Omit<Branch, 'id'>) => {
    const newB: Branch = { ...b, id: 'b_' + Date.now() };
    setBranches(prev => [...prev, newB]);
    upsertRecord('branches', mappers.branch.toDb(newB));
    addAuditLog('إضافة فرع جديد', `إضافة الفرع ${b.name}`);
  }, [addAuditLog]);

  const updateBranch = useCallback((id: string, updates: Partial<Branch>) => {
    const existing = branches.find(b => b.id === id);
    if (!existing) return;
    const updatedBranch = { ...existing, ...updates };
    setBranches(prev => prev.map(b => (b.id === id ? updatedBranch : b)));
    upsertRecord('branches', mappers.branch.toDb(updatedBranch));
    addAuditLog('تعديل فرع', `تحديث بيانات الفرع ${id}`);
  }, [branches, addAuditLog]);

  const toggleBranchStatus = useCallback((id: string) => {
    const target = branches.find(b => b.id === id);
    if (!target) return;
    const updatedBranch = { ...target, active: !target.active };
    setBranches(prev => prev.map(b => (b.id === id ? updatedBranch : b)));
    upsertRecord('branches', mappers.branch.toDb(updatedBranch));
    addAuditLog('تغيير حالة فرع', `تغيير حالة الفرع ${target.name} إلى ${updatedBranch.active ? 'نشط' : 'معطل'}`);
  }, [branches, addAuditLog]);

  const deleteBranch = useCallback((id: string) => {
    const target = branches.find(b => b.id === id);
    if (target) {
      const updatedBranch = { ...target, active: false };
      setBranches(prev => prev.map(b => (b.id === id ? updatedBranch : b)));
      upsertRecord('branches', mappers.branch.toDb(updatedBranch));
    }
    addAuditLog('تعطيل فرع', `إيقاف العمل بالفرع ${id}`);
  }, [branches, addAuditLog]);

  const deleteStoreItem = useCallback((id: string) => {
    setStoreItems(prev => prev.filter(item => item.id !== id));
    deleteRecord('store_items', id);
    addAuditLog('حذف صنف من المكتبة', `حذف الصنف رقم ${id}`);
  }, [addAuditLog]);

  const addReward = useCallback((rewardData: Omit<Reward, 'id'>) => {
    const newReward: Reward = {
      ...rewardData,
      id: 'rew_' + Date.now()
    };
    setRewards(prev => [...prev, newReward]);
    upsertRecord('rewards', mappers.reward.toDb(newReward));
    addAuditLog('إضافة جائزة جديدة', `إضافة الجائزة ${rewardData.title} بحد ${rewardData.threshold} نقطة`);
  }, [addAuditLog]);

  const updateReward = useCallback((id: string, updates: Partial<Reward>) => {
    const existing = rewards.find(r => r.id === id);
    if (!existing) return;
    const updatedReward = { ...existing, ...updates };
    setRewards(prev => prev.map(r => (r.id === id ? updatedReward : r)));
    upsertRecord('rewards', mappers.reward.toDb(updatedReward));
    addAuditLog('تعديل جائزة', `تحديث بيانات الجائزة ${id}`);
  }, [rewards, addAuditLog]);

  const deleteReward = useCallback((id: string) => {
    setRewards(prev => prev.filter(r => r.id !== id));
    deleteRecord('rewards', id);
    addAuditLog('حذف جائزة', `حذف الجائزة رقم ${id}`);
  }, [addAuditLog]);

  const addUser = useCallback((userData: Omit<User, 'id'>) => {
    const newUser: User = {
      ...userData,
      id: 'u_' + Date.now()
    };
    setUsers(prev => [...prev, newUser]);
    upsertRecord('users', mappers.user.toDb(newUser));
    addAuditLog('إضافة مستخدم جديد', `إنشاء حساب ${newUser.fullName} (${newUser.role})`);
  }, [addAuditLog]);

  const updateUser = useCallback((id: string, updates: Partial<User>) => {
    const existing = users.find(u => u.id === id);
    if (existing) {
      const updatedUser = { ...existing, ...updates };
      setUsers(prev => prev.map(u => (u.id === id ? updatedUser : u)));
      upsertRecord('users', mappers.user.toDb(updatedUser));
    }
    if (currentUser?.id === id) {
      setCurrentUser(prev => ({ ...prev, ...updates }));
    }
    addAuditLog('تعديل مستخدم', `تحديث بيانات أو صلاحيات المستخدم ${id}`);
  }, [users, currentUser?.id, addAuditLog]);

  const deleteUser = useCallback((id: string) => {
    setUsers(prev => prev.filter(u => u.id !== id));
    deleteRecord('users', id);
    addAuditLog('حذف مستخدم', `حذف حساب المستخدم ${id}`);
  }, [addAuditLog]);

  const canUserAccessModule = useCallback((moduleName: string): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;

    if (currentUser.allowedModules && currentUser.allowedModules.length > 0) {
      return currentUser.allowedModules.includes(moduleName);
    }

    switch (currentUser.role) {
      case 'finance':
        return ['dashboard', 'finance', 'reports'].includes(moduleName);
      case 'data_entry':
        return ['dashboard', 'students', 'student_attendance', 'teacher_attendance', 'reports'].includes(moduleName);
      case 'attendance_supervisor':
        return ['dashboard', 'student_attendance', 'teacher_attendance', 'discipline', 'whatsapp', 'reports'].includes(moduleName);
      case 'board':
        return ['dashboard', 'reports', 'branches'].includes(moduleName);
      default:
        return true;
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.branchIds && !currentUser.branchIds.includes('all')) {
      if (!currentUser.branchIds.includes(selectedBranchId)) {
        setSelectedBranchId(currentUser.branchIds[0] || 'b1');
      }
    }
  }, [currentUser, selectedBranchId]);

  const exportBackupJson = useCallback(() => {
    const backup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      branches,
      users,
      departments,
      teachers,
      groups,
      students,
      families,
      studentAttendance,
      teacherAttendance,
      disciplineCases,
      studentNotes,
      dues,
      payments,
      storeItems,
      sales,
      pointsLedger,
      rewards,
      rewardGrants,
      messageTemplates,
      messageLogs,
      settings
    };
    return JSON.stringify(backup, null, 2);
  }, [
    branches, users, departments, teachers, groups, students, families,
    studentAttendance, teacherAttendance, disciplineCases, studentNotes,
    dues, payments, storeItems, sales, pointsLedger, rewards, rewardGrants,
    messageTemplates, messageLogs, settings
  ]);

  const importBackupJson = useCallback((jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (data.branches) setBranches(data.branches);
      if (data.users) setUsers(data.users);
      if (data.departments) setDepartments(data.departments);
      if (data.teachers) setTeachers(data.teachers);
      if (data.groups) setGroups(data.groups);
      if (data.families) setFamilies(data.families);
      if (data.students) setStudents(data.students.map(normalizeStudent));
      if (data.studentAttendance) setStudentAttendance(data.studentAttendance);
      if (data.teacherAttendance) setTeacherAttendance(data.teacherAttendance);
      if (data.disciplineCases) setDisciplineCases(data.disciplineCases);
      if (data.studentNotes) setStudentNotes(data.studentNotes);
      if (data.dues) setDues(data.dues);
      if (data.payments) setPayments(data.payments);
      if (data.storeItems) setStoreItems(data.storeItems);
      if (data.sales) setSales(data.sales);
      if (data.pointsLedger) setPointsLedger(data.pointsLedger);
      if (data.rewards) setRewards(data.rewards);
      if (data.rewardGrants) setRewardGrants(data.rewardGrants);
      if (data.messageTemplates) setMessageTemplates(data.messageTemplates);
      if (data.messageLogs) setMessageLogs(data.messageLogs);
      if (data.settings) setSettings(data.settings);
      addAuditLog('استعادة نسخة احتياطية', 'تمت استعادة البيانات بنجاح من ملف JSON');
      return true;
    } catch (e) {
      console.error('Invalid backup format', e);
      return false;
    }
  }, [addAuditLog]);

  const resetToDemoData = useCallback(() => {
    setBranches(initialBranches);
    setUsers(initialUsers);
    setDepartments(initialDepartments);
    setTeachers(initialTeachers);
    setGroups(initialGroups);
    setStudents(initialStudents.map(normalizeStudent));
    setFamilies(initialFamilies);
    setStudentAttendance(initialStudentAttendance);
    setTeacherAttendance(initialTeacherAttendance);
    setDisciplineCases(initialDisciplineCases);
    setStudentNotes(initialStudentNotes);
    setDues(initialDues);
    setPayments(initialPayments);
    setStoreItems(initialStoreItems);
    setSales(initialSales);
    setPointsLedger(initialPointsLedger);
    setRewards(initialRewards);
    setRewardGrants(initialRewardGrants);
    setMessageTemplates(initialMessageTemplates);
    setMessageLogs(initialMessageLogs);
    setAuditLogs(initialAuditLogs);
    setSettings(initialSettings);
    addAuditLog('إعادة ضبط المصنع', 'تم استرجاع البيانات النموذجية الأولية');
  }, [addAuditLog]);

  const contextValue = useMemo<AppContextType>(() => ({
    currentUser,
    setCurrentUser,
    selectedBranchId,
    setSelectedBranchId,
    branches,
    users,
    departments,
    teachers,
    groups,
    students,
    families,
    studentAttendance,
    teacherAttendance,
    disciplineCases,
    studentNotes,
    dues,
    payments,
    storeItems,
    sales,
    pointsLedger,
    rewards,
    rewardGrants,
    messageTemplates,
    messageLogs,
    auditLogs,
    settings,
    checkStudentBan,
    getStudentAbsenceCountThisMonth,
    getStudentPoints,
    addStudent,
    updateStudent,
    deleteStudent,
    promoteStudentsToNextGrade,
    saveStudentAttendanceBatch,
    saveTeacherAttendance,
    recordPayment,
    generateMonthlyDues,
    recordSale,
    addStoreItem,
    updateStoreItem,
    recordGuardianAttendance,
    adminExceptionalUnban,
    deliverReward,
    addManualPoints,
    addStudentNote,
    updateSettings,
    updateMessageTemplate,
    logMessageSent,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    addGroup,
    updateGroup,
    deleteGroup,
    addBranch,
    updateBranch,
    toggleBranchStatus,
    deleteBranch,
    setStudentDropped,
    reactivateStudent,
    deleteStoreItem,
    addReward,
    updateReward,
    deleteReward,
    addUser,
    updateUser,
    deleteUser,
    canUserAccessModule,
    isAuthenticated,
    login,
    logout,
    clearMockData,
    exportBackupJson,
    importBackupJson,
    resetToDemoData,
    isSupabaseConnected,
    isSyncing,
    syncStatusMessage,
    seedInitialDataToSupabase,
    fetchFromSupabase
  }), [
    currentUser, selectedBranchId, branches, users, departments, teachers, groups,
    students, families, studentAttendance, teacherAttendance, disciplineCases,
    studentNotes, dues, payments, storeItems, sales, pointsLedger, rewards,
    rewardGrants, messageTemplates, messageLogs, auditLogs, settings,
    checkStudentBan, getStudentAbsenceCountThisMonth, getStudentPoints,
    addStudent, updateStudent, deleteStudent, promoteStudentsToNextGrade,
    saveStudentAttendanceBatch, saveTeacherAttendance, recordPayment,
    generateMonthlyDues, recordSale, addStoreItem, updateStoreItem,
    recordGuardianAttendance, adminExceptionalUnban, deliverReward,
    addManualPoints, addStudentNote, updateSettings, updateMessageTemplate,
    logMessageSent, addTeacher, updateTeacher, deleteTeacher, addGroup,
    updateGroup, deleteGroup, addBranch, updateBranch, toggleBranchStatus,
    deleteBranch, setStudentDropped, reactivateStudent, deleteStoreItem,
    addReward, updateReward, deleteReward, addUser, updateUser, deleteUser,
    canUserAccessModule, isAuthenticated, login, logout, clearMockData,
    exportBackupJson, importBackupJson, resetToDemoData, isSupabaseConnected,
    isSyncing, syncStatusMessage, seedInitialDataToSupabase, fetchFromSupabase
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
