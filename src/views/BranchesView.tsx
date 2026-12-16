const ALL_NAV_ITEMS: { 
  id: NavTab; 
  label: string; 
  shortLabel: string; 
  icon: React.FC<{ className?: string }>;
  priority?: boolean;
}[] = [
  { id: 'dashboard', label: 'لوحة التحكم والإحصائيات', shortLabel: 'الرئيسية', icon: LayoutDashboard, priority: true },
  { id: 'branches', label: 'الفروع والحلقات والمعلمين', shortLabel: 'الفروع والحلقات', icon: Building2 },
  { id: 'students', label: 'الطلاب والتقديم', shortLabel: 'الطلاب', icon: GraduationCap, priority: true },
  { id: 'student_attendance', label: 'تحضير الطلاب', shortLabel: 'التحضير', icon: CalendarCheck, priority: true },
  { id: 'finance', label: 'التحصيل المالي ومبيعات الكتب', shortLabel: 'المالية', icon: CreditCard, priority: true },
  { id: 'discipline', label: 'شؤون الانضباط والمنع', shortLabel: 'الانضباط', icon: AlertTriangle },
  { id: 'teacher_attendance', label: 'حضور المعلمين', shortLabel: 'المعلمون', icon: Clock },
  { id: 'whatsapp', label: 'رسائل واتساب', shortLabel: 'واتساب', icon: MessageSquare },
  { id: 'reports', label: 'التقارير والطباعة', shortLabel: 'التقارير', icon: FileText },
  { id: 'points', label: 'النقاط والجوائز', shortLabel: 'الجوائز', icon: Award },
  { id: 'settings', label: 'الإعدادات وسياسات المدرسة', shortLabel: 'الإعدادات', icon: Settings },
];
