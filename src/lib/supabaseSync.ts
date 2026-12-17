import { supabase, ensureSupabaseSession, isSupabaseConfigured } from './supabase';
import {
  Branch,
  User,
  Department,
  Teacher,
  Group,
  Family,
  Student,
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
  SchoolSettings
} from '../types';
import { OFFICIAL_SCHOOL_LOGO } from '../data/initialData';

// 💡 دالة معالجة التواريخ
function sDate(d: any): string {
  if (!d) return new Date().toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

// الأعمدة الآمنة للقراءة (بدون الأعمدة المحجوبة أمنياً مثل password و master_admin_pin)
const SAFE_SELECT_COLUMNS: Record<string, string> = {
  users: 'id, username, full_name, role, role_custom_title, branch_ids, allowed_modules, phone, active, created_at, updated_at',
  settings: 'id, school_name, association_name, logo_url, phone, email, address, fee_plans, sibling_discount_amount, absence_thresholds, absence_fine_amount, suspension_months, due_day, grace_days, send_excused_absent_whats_app, terms_text, report_header_title, report_subtitle, report_show_logo, report_footer_notes, report_supervisor_title, report_finance_title, report_director_title, report_stamp_text, report_gate_notes, updated_at'
};

// =========================================================================
// 📦 إدارة طابور التخزين المحلي والمزامنة عند انقطاع الإنترنت (Offline Queue)
// =========================================================================
const OFFLINE_QUEUE_KEY = 'alsaeed_offline_sync_queue';

export interface QueueItem {
  id: string;
  tableName: string;
  action: 'upsert' | 'delete';
  record: any;
  timestamp: number;
}

export interface SyncQueueResult {
  processed: number;
  failed: number;
  remaining: number;
}

type SyncListener = (result: SyncQueueResult) => void;
const syncListeners = new Set<SyncListener>();

export function subscribeToSyncQueue(listener: SyncListener): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

function notifySyncListeners(result: SyncQueueResult) {
  syncListeners.forEach((fn) => {
    try {
      fn(result);
    } catch {
      // ignore listener errors
    }
  });
}

function getOfflineQueue(): QueueItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const data = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = data ? JSON.parse(data) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: QueueItem[]) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error('Failed to save offline queue', err);
  }
}

function addToOfflineQueue(tableName: string, action: 'upsert' | 'delete', record: any) {
  const queue = getOfflineQueue();
  const recordId = record?.id || `q_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const newItem: QueueItem = {
    id: recordId,
    tableName,
    action,
    record: action === 'delete' ? { id: recordId } : { ...record, id: recordId },
    timestamp: Date.now()
  };

  const filtered = queue.filter((q) => !(q.tableName === tableName && q.record?.id === recordId));
  filtered.push(newItem);
  saveOfflineQueue(filtered);
  console.log(`[Offline Queue] تم حفظ العملية (${action}) محلياً لجدول "${tableName}".`);
}

export async function processOfflineQueue(): Promise<SyncQueueResult> {
  const currentQueue = getOfflineQueue();
  if (!isSupabaseConfigured || !supabase) {
    return { processed: 0, failed: 0, remaining: currentQueue.length };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { processed: 0, failed: 0, remaining: currentQueue.length };
  }
  if (currentQueue.length === 0) {
    return { processed: 0, failed: 0, remaining: 0 };
  }

  await ensureSupabaseSession();

  console.log(`[Offline Sync] بدء مزامنة ${currentQueue.length} عنصر مع Supabase...`);
  let processed = 0;
  let failed = 0;
  const remainingQueue: QueueItem[] = [];

  for (const item of currentQueue) {
    try {
      if (item.action === 'upsert') {
        const { error } = await supabase
          .from(item.tableName)
          .upsert(item.record, { onConflict: 'id' });
        if (error) throw error;
      } else if (item.action === 'delete') {
        const { error } = await supabase
          .from(item.tableName)
          .delete()
          .eq('id', item.record.id);
        if (error) throw error;
      }
      processed++;
    } catch (err) {
      console.error(`[Offline Sync Error] فشل مزامنة عنصر من جدول ${item.tableName}:`, err);
      failed++;
      remainingQueue.push(item);
    }
  }

  saveOfflineQueue(remainingQueue);
  const result: SyncQueueResult = {
    processed,
    failed,
    remaining: remainingQueue.length
  };
  notifySyncListeners(result);
  return result;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[Network] عادت الشبكة! بدء المزامنة التلقائية...');
    processOfflineQueue();
  });
}

// =========================================================================
// 🔐 دوال المصادقة والأمان عبر السيرفر (Supabase RPC)
// =========================================================================

export async function verifyStaffLoginRpc(identifier: string, password: string): Promise<User | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    await ensureSupabaseSession();
    const { data, error } = await supabase.rpc('verify_staff_login', {
      p_identifier: identifier,
      p_password: password
    });
    if (error || !data || !Array.isArray(data) || data.length === 0) {
      return null;
    }
    return mappers.user.fromDb(data[0]);
  } catch {
    return null;
  }
}

export async function isMasterPinConfiguredRpc(): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    await ensureSupabaseSession();
    const { data, error } = await supabase.rpc('is_master_pin_configured');
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function verifyMasterPinRpc(pin: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    await ensureSupabaseSession();
    const { data, error } = await supabase.rpc('verify_master_pin', { p_pin: pin });
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function resetStaffPasswordWithPinRpc(
  userId: string,
  pin: string,
  newPassword: string
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    await ensureSupabaseSession();
    const { data, error } = await supabase.rpc('reset_staff_password_with_pin', {
      p_user_id: userId,
      p_pin: pin,
      p_new_password: newPassword
    });
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

// =========================================================================
// Mappers: App Types <-> Supabase Database Records
// =========================================================================

export const mappers = {
  branch: {
    toDb: (b: Branch) => ({
      id: b.id,
      name: b.name,
      address: b.address || '',
      phone: b.phone || '',
      manager_name: b.managerName || null,
      city: b.city || null,
      capacity: Number(b.capacity) || 100,
      established_date: b.establishedDate || null,
      notes: b.notes || null,
      active: Boolean(b.active)
    }),
    fromDb: (r: any): Branch => ({
      id: r.id,
      name: r.name,
      address: r.address || '',
      phone: r.phone || '',
      managerName: r.manager_name || undefined,
      city: r.city || undefined,
      capacity: Number(r.capacity) || 100,
      establishedDate: r.established_date || undefined,
      notes: r.notes || undefined,
      active: Boolean(r.active)
    })
  },

  user: {
    toDb: (u: User) => {
      const payload: Record<string, any> = {
        id: u.id,
        username: u.username,
        full_name: u.fullName,
        role: u.role,
        role_custom_title: u.roleCustomTitle || null,
        branch_ids: u.branchIds,
        allowed_modules: u.allowedModules || null,
        phone: u.phone || null,
        active: Boolean(u.active)
      };
      if (u.password && u.password.trim() !== '') {
        payload.password = u.password.trim();
      }
      return payload;
    },
    fromDb: (r: any): User => ({
      id: r.id,
      username: r.username,
      fullName: r.full_name,
      role: r.role,
      roleCustomTitle: r.role_custom_title || undefined,
      branchIds: Array.isArray(r.branch_ids) ? r.branch_ids : ['all'],
      allowedModules: Array.isArray(r.allowed_modules) ? r.allowed_modules : undefined,
      phone: r.phone || undefined,
      password: r.password || undefined,
      active: Boolean(r.active)
    })
  },

  department: {
    toDb: (d: Department) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      points_per_session: Number(d.pointsPerSession) || 1,
      active: Boolean(d.active)
    }),
    fromDb: (r: any): Department => ({
      id: r.id,
      code: r.code,
      name: r.name,
      pointsPerSession: Number(r.points_per_session) || 1,
      active: Boolean(r.active)
    })
  },

  teacher: {
    toDb: (t: Teacher) => ({
      id: t.id,
      full_name: t.fullName,
      phone: t.phone || '',
      branch_id: t.branchId,
      department_ids: t.departmentIds,
      active: Boolean(t.active),
      notes: t.notes || null
    }),
    fromDb: (r: any): Teacher => ({
      id: r.id,
      fullName: r.full_name,
      phone: r.phone || '',
      branchId: r.branch_id,
      departmentIds: Array.isArray(r.department_ids) ? r.department_ids : ['tahfeez'],
      active: Boolean(r.active),
      notes: r.notes || undefined
    })
  },

  group: {
    toDb: (g: Group) => ({
      id: g.id,
      name: g.name,
      department_id: g.departmentId,
      branch_id: g.branchId,
      teacher_id: g.teacherId,
      days: g.days,
      start_time: g.startTime,
      end_time: g.endTime,
      capacity: Number(g.capacity) || 20,
      year: g.year,
      active: Boolean(g.active)
    }),
    fromDb: (r: any): Group => ({
      id: r.id,
      name: r.name,
      departmentId: r.department_id,
      branchId: r.branch_id,
      teacherId: r.teacher_id,
      days: Array.isArray(r.days) ? r.days : [],
      startTime: r.start_time,
      endTime: r.end_time,
      capacity: Number(r.capacity) || 20,
      year: r.year,
      active: Boolean(r.active)
    })
  },

  family: {
    toDb: (f: Family) => ({
      id: f.id,
      family_name: f.familyName,
      guardian_phone: f.guardianPhone,
      note: f.note || null
    }),
    fromDb: (r: any): Family => ({
      id: r.id,
      familyName: r.family_name || 'عائلة',
      guardianPhone: r.guardian_phone || '',
      note: r.note || undefined
    })
  },

  student: {
    toDb: (s: Student) => {
      const validFamilyId = s.familyId && s.familyId.startsWith('fam_') ? s.familyId : null;

      return {
        id: s.id,
        branch_id: s.branchId,
        full_name: s.fullName,
        national_id: s.nationalId || null,
        birth_date: s.birthDate || null,
        gender: s.gender || 'male',
        grade: s.grade,
        stage: s.stage,
        guardian_phone: s.guardianPhone,
        is_orphan: Boolean(s.isOrphan),
        fee_mode: s.feeMode,
        fee_discount_amount: Number(s.feeDiscountAmount) || 0,
        fee_reason: s.feeReason || null,
        family_id: validFamilyId,
        join_date: s.joinDate,
        status: s.status,
        dropped_reason: s.droppedReason || null,
        dropped_date: s.droppedDate || null,
        agreement_accepted: Boolean(s.agreementAccepted),
        agreement_date: s.agreementDate,
        tahfeez_group_id: s.tahfeezGroupId || null,
        tarbawi_group_id: s.tarbawiGroupId || null,
        notes: s.notes || null
      };
    },
    fromDb: (r: any): Student => {
      const rawGender = String(r.gender || '').replace(/['"]/g, '').trim().toLowerCase();

      let cleanGender: 'male' | 'female' = 'male';
      if (rawGender === 'female' || rawGender === 'أنثى' || rawGender === 'أنثي') {
        cleanGender = 'female';
      } else if (rawGender === 'male' || rawGender === 'ذكر') {
        cleanGender = 'male';
      } else {
        const cleanName = String(r.full_name || r.fullName || '').trim().replace(/[\u064B-\u0652]/g, '');
        const firstName = cleanName.split(/\s+/)[0] || '';
        const femaleNames = new Set([
          'أمل', 'مودة', 'مي', 'ندى', 'منى', 'رضوى', 'هبة', 'شهد', 'جنى', 'ملك', 'نور',
          'مريم', 'فاطمة', 'عائشة', 'خديجة', 'زينب', 'رقية', 'أم كلثوم', 'أسماء', 'هاجر',
          'سارة', 'شيماء', 'إيمان', 'آية', 'آيات', 'ملاك', 'روان', 'ريناد', 'فريدة', 'منة',
          'بسملة', 'تسنيم', 'رحمة', 'حبيبة', 'سلمى', 'سمية', 'جويرية', 'ياسمين', 'إسراء'
        ]);

        if (femaleNames.has(firstName) || (firstName.endsWith('ة') && !['حمزة', 'طلحة', 'عبيدة'].includes(firstName))) {
          cleanGender = 'female';
        }
      }

      return {
        id: r.id,
        branchId: r.branch_id || 'b1',
        fullName: r.full_name || '',
        nationalId: r.national_id || undefined,
        birthDate: r.birth_date || undefined,
        gender: cleanGender,
        grade: r.grade || 'الصف الأول الابتدائي',
        stage: r.stage || 'primary',
        guardianPhone: r.guardian_phone || '',
        isOrphan: Boolean(r.is_orphan),
        feeMode: r.fee_mode || 'normal',
        feeDiscountAmount: Number(r.fee_discount_amount) || 0,
        feeReason: r.fee_reason || undefined,
        familyId: r.family_id || undefined,
        joinDate: r.join_date || '',
        status: r.status || 'active',
        droppedReason: r.dropped_reason || undefined,
        droppedDate: r.dropped_date || undefined,
        agreementAccepted: Boolean(r.agreement_accepted),
        agreementDate: r.agreement_date || '',
        tahfeezGroupId: r.tahfeez_group_id || undefined,
        tarbawiGroupId: r.tarbawi_group_id || undefined,
        notes: r.notes || undefined,
        createdAt: r.created_at || new Date().toISOString(),
        updatedAt: r.updated_at || new Date().toISOString()
      };
    }
  },

  studentAttendance: {
    toDb: (a: StudentAttendance) => ({
      id: a.id,
      branch_id: a.branchId,
      student_id: a.studentId,
      department_id: a.departmentId,
      group_id: a.groupId,
      date: a.date,
      status: a.status,
      excuse_reason: a.excuseReason || null,
      entered_by: a.enteredBy || null
    }),
    fromDb: (r: any): StudentAttendance => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      studentId: r.student_id,
      departmentId: r.department_id,
      groupId: r.group_id,
      date: sDate(r.date),
      status: r.status,
      excuseReason: r.excuse_reason || undefined,
      enteredBy: r.entered_by || 'مشرفة الغياب',
      createdAt: r.created_at || new Date().toISOString()
    })
  },

  teacherAttendance: {
    toDb: (a: TeacherAttendance) => ({
      id: a.id,
      branch_id: a.branchId,
      teacher_id: a.teacherId,
      date: a.date,
      status: a.status,
      check_in: a.checkIn || null,
      check_out: a.checkOut || null,
      late_minutes: Number(a.lateMinutes) || 0,
      early_leave_minutes: Number(a.earlyLeaveMinutes) || 0,
      worked_minutes: Number(a.workedMinutes) || 0,
      excuse_reason: a.excuseReason || null,
      source: a.source || 'register',
      entered_by: a.enteredBy || null
    }),
    fromDb: (r: any): TeacherAttendance => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      teacherId: r.teacher_id,
      date: sDate(r.date),
      status: r.status || 'present',
      checkIn: r.check_in || undefined,
      checkOut: r.check_out || undefined,
      lateMinutes: Number(r.late_minutes) || 0,
      earlyLeaveMinutes: Number(r.early_leave_minutes) || 0,
      workedMinutes: Number(r.worked_minutes) || 0,
      excuseReason: r.excuse_reason || undefined,
      source: r.source || 'register',
      enteredBy: r.entered_by || 'مشرفة الغياب',
      createdAt: r.created_at || new Date().toISOString()
    })
  },

  disciplineCase: {
    toDb: (c: DisciplineCase) => ({
      id: c.id,
      branch_id: c.branchId,
      student_id: c.studentId,
      month: c.month,
      level: c.level,
      status: c.status,
      absence_count: Number(c.absenceCount) || 0,
      guardian_attended_at: c.guardianAttendedAt || null,
      guardian_name: c.guardianName || null,
      fine_due_id: c.fineDueId || null,
      suspended_from: c.suspendedFrom || null,
      suspended_to: c.suspendedTo || null,
      note: c.note || null,
      closed_by: c.closedBy || null,
      exceptional_unban_reason: c.exceptionalUnbanReason || null
    }),
    fromDb: (r: any): DisciplineCase => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      studentId: r.student_id,
      month: r.month,
      level: (r.level || 1) as 1 | 2 | 3,
      status: r.status || 'open',
      absenceCount: Number(r.absence_count) || 0,
      guardianAttendedAt: r.guardian_attended_at || undefined,
      guardianName: r.guardian_name || undefined,
      fineDueId: r.fine_due_id || undefined,
      suspendedFrom: r.suspended_from || undefined,
      suspendedTo: r.suspended_to || undefined,
      note: r.note || undefined,
      closedBy: r.closed_by || undefined,
      exceptionalUnbanReason: r.exceptional_unban_reason || undefined,
      createdAt: r.created_at || new Date().toISOString(),
      updatedAt: r.updated_at || new Date().toISOString()
    })
  },

  studentNote: {
    toDb: (n: StudentNote) => ({
      id: n.id,
      student_id: n.studentId,
      type: n.type,
      text: n.text,
      date: n.date,
      user_id: n.userId || null,
      user_name: n.userName || null
    }),
    fromDb: (r: any): StudentNote => ({
      id: r.id,
      studentId: r.student_id,
      type: r.type || 'behavior',
      text: r.text,
      date: sDate(r.date),
      userId: r.user_id || 'u1',
      userName: r.user_name || 'إدارة المدرسة'
    })
  },

  due: {
    toDb: (d: Due) => ({
      id: d.id,
      branch_id: d.branchId,
      student_id: d.studentId,
      month: d.month,
      kind: d.kind,
      gross_amount: Number(d.grossAmount) || 0,
      orphan_discount: Number(d.orphanDiscount) || 0,
      sibling_discount: Number(d.siblingDiscount) || 0,
      amount: Number(d.amount) || 0,
      paid_amount: Number(d.paidAmount) || 0,
      status: d.status,
      discipline_case_id: d.disciplineCaseId || null,
      due_date: d.dueDate
    }),
    fromDb: (r: any): Due => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      studentId: r.student_id,
      month: r.month,
      kind: r.kind || 'subscription',
      grossAmount: Number(r.gross_amount) || 0,
      orphanDiscount: Number(r.orphan_discount) || 0,
      siblingDiscount: Number(r.sibling_discount) || 0,
      amount: Number(r.amount) || 0,
      paidAmount: Number(r.paid_amount) || 0,
      status: r.status || 'unpaid',
      disciplineCaseId: r.discipline_case_id || undefined,
      dueDate: r.due_date || '',
      createdAt: r.created_at || new Date().toISOString()
    })
  },

  payment: {
    toDb: (p: Payment) => ({
      id: p.id,
      branch_id: p.branchId,
      due_id: p.dueId,
      student_id: p.studentId,
      amount: Number(p.amount) || 0,
      date: p.date,
      method: p.method,
      receipt_no: p.receiptNo,
      user_id: p.userId,
      user_name: p.userName,
      notes: p.notes || null
    }),
    fromDb: (r: any): Payment => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      dueId: r.due_id,
      studentId: r.student_id,
      amount: Number(r.amount) || 0,
      date: sDate(r.date),
      method: r.method || 'cash',
      receiptNo: r.receipt_no,
      userId: r.user_id || 'u3',
      userName: r.user_name || 'أ. محمود بدوي إبراهيم',
      notes: r.notes || undefined
    })
  },

  storeItem: {
    toDb: (s: StoreItem) => ({
      id: s.id,
      branch_id: s.branchId,
      name: s.name,
      type: s.type,
      unit_price: Number(s.unitPrice) || 0,
      stock: Number(s.stock) || 0,
      description: s.description || null,
      active: Boolean(s.active)
    }),
    fromDb: (r: any): StoreItem => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      name: r.name,
      type: r.type || 'book',
      unitPrice: Number(r.unit_price) || 0,
      stock: Number(r.stock) || 0,
      description: r.description || undefined,
      active: Boolean(r.active)
    })
  },

  sale: {
    toDb: (s: Sale) => ({
      id: s.id,
      branch_id: s.branchId,
      item_id: s.itemId,
      item_name: s.itemName,
      student_id: s.studentId || null,
      student_name: s.studentName || null,
      quantity: Number(s.quantity) || 1,
      unit_price: Number(s.unitPrice) || 0,
      total: Number(s.total) || 0,
      date: s.date,
      receipt_no: s.receiptNo,
      user_id: s.userId
    }),
    fromDb: (r: any): Sale => ({
      id: r.id,
      branchId: r.branch_id || 'b1',
      itemId: r.item_id || '',
      itemName: r.item_name || 'صنف',
      studentId: r.student_id || undefined,
      studentName: r.student_name || undefined,
      quantity: Number(r.quantity) || 1,
      unitPrice: Number(r.unit_price) || 0,
      total: Number(r.total) || 0,
      date: sDate(r.date),
      receiptNo: r.receipt_no,
      userId: r.user_id || 'u3'
    })
  },

  pointsLedger: {
    toDb: (p: PointsEntry) => ({
      id: p.id,
      student_id: p.studentId,
      department_id: p.departmentId || null,
      points: Number(p.points) || 0,
      reason: p.reason,
      source_attendance_id: p.sourceAttendanceId || null,
      note: p.note || null,
      date: p.date
    }),
    fromDb: (r: any): PointsEntry => ({
      id: r.id,
      studentId: r.student_id,
      departmentId: r.department_id || undefined,
      points: Number(r.points) || 0,
      reason: r.reason || 'attendance',
      sourceAttendanceId: r.source_attendance_id || undefined,
      note: r.note || undefined,
      date: sDate(r.date)
    })
  },

  reward: {
    toDb: (rw: Reward) => ({
      id: rw.id,
      title: rw.title,
      threshold: Number(rw.threshold) || 20,
      description: rw.description || '',
      active: Boolean(rw.active)
    }),
    fromDb: (r: any): Reward => ({
      id: r.id,
      title: r.title,
      threshold: Number(r.threshold) || 20,
      description: r.description || '',
      active: Boolean(r.active)
    })
  },

  rewardGrant: {
    toDb: (g: RewardGrant) => ({
      id: g.id,
      student_id: g.studentId,
      reward_id: g.rewardId || null,
      reward_title: g.rewardTitle,
      points_cost: Number(g.pointsCost) || 0,
      earned_at: g.earnedAt,
      delivered: Boolean(g.delivered),
      delivered_at: g.deliveredAt || null,
      delivered_by: g.deliveredBy || null
    }),
    fromDb: (r: any): RewardGrant => ({
      id: r.id,
      studentId: r.student_id,
      rewardId: r.reward_id || undefined,
      rewardTitle: r.reward_title || 'جائزة',
      pointsCost: Number(r.points_cost) || 0,
      earnedAt: sDate(r.earned_at),
      delivered: Boolean(r.delivered),
      deliveredAt: r.delivered_at || undefined,
      deliveredBy: r.delivered_by || undefined
    })
  },

  messageTemplate: {
    toDb: (m: MessageTemplate) => ({
      id: m.id,
      type: m.type,
      name: m.name,
      template: m.template
    }),
    fromDb: (r: any): MessageTemplate => ({
      id: r.id,
      type: r.type,
      name: r.name,
      template: r.template
    })
  },

  messageLog: {
    toDb: (m: MessageLog) => ({
      id: m.id,
      student_id: m.studentId || null,
      student_name: m.studentName || null,
      phone: m.phone,
      type: m.type,
      text: m.text,
      sent_at: m.sentAt
    }),
    fromDb: (r: any): MessageLog => ({
      id: r.id,
      studentId: r.student_id || '',
      studentName: r.student_name || '',
      phone: r.phone,
      type: r.type || 'absent',
      text: r.text,
      sentAt: r.sent_at || new Date().toISOString()
    })
  },

  auditLog: {
    toDb: (a: AuditLog) => ({
      id: a.id,
      user_id: a.userId,
      user_name: a.userName,
      action: a.action,
      details: a.details,
      timestamp: a.timestamp
    }),
    fromDb: (r: any): AuditLog => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      action: r.action,
      details: r.details,
      timestamp: r.timestamp || new Date().toISOString()
    })
  },

  settings: {
    toDb: (s: SchoolSettings) => {
      const payload: Record<string, any> = {
        id: 'main_settings',
        school_name: s.schoolName,
        association_name: s.associationName,
        logo_url: s.logoUrl,
        phone: s.phone,
        email: s.email,
        address: s.address,
        fee_plans: s.feePlans,
        sibling_discount_amount: Number(s.siblingDiscountAmount) || 0,
        absence_thresholds: s.absenceThresholds,
        absence_fine_amount: Number(s.absenceFineAmount) || 0,
        suspension_months: Number(s.suspensionMonths) || 2,
        due_day: Number(s.dueDay) || 10,
        grace_days: Number(s.graceDays) || 5,
        send_excused_absent_whats_app: Boolean(s.sendExcusedAbsentWhatsApp),
        terms_text: s.termsText,
        report_header_title: s.reportHeaderTitle || null,
        report_subtitle: s.reportSubtitle || null,
        report_show_logo: s.reportShowLogo ?? true,
        report_footer_notes: s.reportFooterNotes || null,
        report_supervisor_title: s.reportSupervisorTitle || null,
        report_finance_title: s.reportFinanceTitle || null,
        report_director_title: s.reportDirectorTitle || null,
        report_stamp_text: s.reportStampText || null,
        report_gate_notes: s.reportGateNotes || null
      };
      if (s.masterAdminPin !== undefined) {
        payload.master_admin_pin = s.masterAdminPin.trim() || null;
      }
      return payload;
    },
    fromDb: (r: any): SchoolSettings => ({
      schoolName: r.school_name || 'مدرسة السعيد القرآنية',
      associationName: r.association_name || 'الجمعية الشرعية لتعاون العاملين بالكتاب والسنة المحمدية',
      logoUrl: r.logo_url || OFFICIAL_SCHOOL_LOGO || '/school_logo.jpg',
      phone: r.phone || '',
      email: r.email || '',
      address: r.address || '',
      feePlans: Array.isArray(r.fee_plans) ? r.fee_plans : [],
      siblingDiscountAmount: Number(r.sibling_discount_amount) || 10,
      absenceThresholds: r.absence_thresholds || { level1: 6, level2: 8, level3: 10 },
      absenceFineAmount: Number(r.absence_fine_amount) || 50,
      suspensionMonths: Number(r.suspension_months) || 2,
      dueDay: Number(r.due_day) || 10,
      graceDays: Number(r.grace_days) || 5,
      sendExcusedAbsentWhatsApp: Boolean(r.send_excused_absent_whats_app),
      termsText: r.terms_text || '',
      reportHeaderTitle: r.report_header_title || undefined,
      reportSubtitle: r.report_subtitle || undefined,
      reportShowLogo: r.report_show_logo ?? true,
      reportFooterNotes: r.report_footer_notes || undefined,
      reportSupervisorTitle: r.report_supervisor_title || undefined,
      reportFinanceTitle: r.report_finance_title || undefined,
      reportDirectorTitle: r.report_director_title || undefined,
      reportStampText: r.report_stamp_text || undefined,
      reportGateNotes: r.report_gate_notes || undefined
    })
  }
};

/**
 * Fetch all records from a Supabase table with mapping
 */
export async function fetchTable<T>(
  tableName: string,
  fromDb: (r: any) => T,
  fallback: T[]
): Promise<T[]> {
  try {
    if (!supabase || !isSupabaseConfigured) return fallback;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return fallback;

    await ensureSupabaseSession();
    const selectCols = SAFE_SELECT_COLUMNS[tableName] || '*';
    const { data, error } = await supabase.from(tableName).select(selectCols);
    if (error) {
      console.warn(`[Supabase] Error fetching "${tableName}": ${error.message}`);
      return fallback;
    }
    if (Array.isArray(data) && data.length > 0) {
      return data.map(fromDb);
    }
    return fallback;
  } catch (err) {
    console.error(`[Supabase] Exception fetching "${tableName}":`, err);
    return fallback;
  }
}

/**
 * Upsert single record to Supabase (دعم العمل أوفلاين وسلس)
 */
export async function upsertRecord(tableName: string, record: any): Promise<boolean> {
  try {
    if (!supabase || !isSupabaseConfigured) {
      addToOfflineQueue(tableName, 'upsert', record);
      return false;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      addToOfflineQueue(tableName, 'upsert', record);
      return true;
    }

    await ensureSupabaseSession();
    const { error } = await supabase
      .from(tableName)
      .upsert(record, { onConflict: 'id' });

    if (error) {
      console.warn(`[Supabase Error] تعذر الحفظ المباشر في "${tableName}":`, error.message, error.details || '');
      addToOfflineQueue(tableName, 'upsert', record);
      return false;
    }
    console.log(`[Supabase Success] تم الحفظ بنجاح في "${tableName}"`);
    return true;
  } catch (err: any) {
    console.warn(`[Supabase Exception] تحويل للطابور المحلي لجدول "${tableName}":`, err);
    addToOfflineQueue(tableName, 'upsert', record);
    return false;
  }
}

export async function insertBatch(tableName: string, records: any[]): Promise<boolean> {
  if (!records || records.length === 0) return true;
  try {
    if (!supabase || !isSupabaseConfigured) {
      records.forEach((r) => addToOfflineQueue(tableName, 'upsert', r));
      return false;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      records.forEach((r) => addToOfflineQueue(tableName, 'upsert', r));
      return true;
    }

    await ensureSupabaseSession();
    const { error } = await supabase
      .from(tableName)
      .upsert(records, { onConflict: 'id' });

    if (error) {
      console.warn(`[Supabase Batch Error] تحويل الدفعة للطابور المحلي:`, error.message, error.details || '');
      records.forEach((r) => addToOfflineQueue(tableName, 'upsert', r));
      return false;
    }
    return true;
  } catch (err: any) {
    console.warn(`[Supabase Batch Exception] تحويل الدفعة للطابور المحلي:`, err);
    records.forEach((r) => addToOfflineQueue(tableName, 'upsert', r));
    return false;
  }
}

/**
 * Delete record from Supabase
 */
export async function deleteRecord(tableName: string, id: string): Promise<boolean> {
  try {
    if (!supabase || !isSupabaseConfigured) {
      addToOfflineQueue(tableName, 'delete', { id });
      return false;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      addToOfflineQueue(tableName, 'delete', { id });
      return true;
    }

    await ensureSupabaseSession();
    const { error } = await supabase.from(tableName).delete().eq('id', id);
    if (error) {
      console.warn(`[Supabase Delete Error] تحويل عملية الحذف للطابور:`, error.message);
      addToOfflineQueue(tableName, 'delete', { id });
      return false;
    }
    return true;
  } catch (err: any) {
    console.warn(`[Supabase Delete Exception] تحويل الحذف للطابور:`, err);
    addToOfflineQueue(tableName, 'delete', { id });
    return false;
  }
}

export function getPendingSyncCount(): number {
  return getOfflineQueue().length;
}

export function hasPendingChangesForTable(tableName: string): boolean {
  return getOfflineQueue().some((item) => item.tableName === tableName);
}
