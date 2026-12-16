import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Due, Payment, StoreItem, Student } from '../types';
import { SearchableSelect, SearchableSelectOption } from './StudentsView';
import { 
  DollarSign, 
  CreditCard, 
  Printer, 
  Search, 
  Calendar, 
  CheckCircle, 
  Receipt,
  Sparkles,
  RefreshCw,
  BookOpen,
  Plus,
  ShoppingCart,
  Edit3,
  Trash2,
  Package,
  TrendingUp,
  BarChart2,
  ChevronRight,
  ChevronLeft,
  X
} from 'lucide-react';

interface FinanceViewProps {
  onPrintReceipt: (payment: Payment) => void;
  initialSubTab?: 'subscriptions' | 'books' | 'payments' | 'summary';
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

const PAGE_SIZE = 40;

export const FinanceView: React.FC<FinanceViewProps> = ({ onPrintReceipt, initialSubTab = 'subscriptions' }) => {
  const { 
    dues, 
    payments, 
    students, 
    storeItems,
    sales, 
    generateMonthlyDues, 
    recordPayment, 
    recordSale,
    addStoreItem,
    updateStoreItem,
    deleteStoreItem,
    selectedBranchId, 
    currentUser 
  } = useApp();

  // تحديد حجم الشاشة لرسم عرض واحد فقط (موبايل أو كمبيوتر)
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobileView(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // فهرس سريع للطلاب O(1) لمنع التهنيج عند ربط الاشتراكات والإيصالات
  const studentsByIdMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (let i = 0; i < students.length; i++) {
      map.set(students[i].id, students[i]);
    }
    return map;
  }, [students]);

  // Top sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'subscriptions' | 'books' | 'payments' | 'summary'>(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const [currentMonth, setCurrentMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [filterByMonth, setFilterByMonth] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [duesPage, setDuesPage] = useState<number>(1);
  const [paymentsPage, setPaymentsPage] = useState<number>(1);
  const [isGeneratingDues, setIsGeneratingDues] = useState<boolean>(false);
  
  // Payment modal state
  const [activeDueToPay, setActiveDueToPay] = useState<Due | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<Payment['method']>('cash');
  const [payNotes, setPayNotes] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);
  const [lastRecordedPayment, setLastRecordedPayment] = useState<Payment | null>(null);
  const [paySuccessNotice, setPaySuccessNotice] = useState<string | null>(null);

  // Book Store state
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [isSellModalOpen, setIsSellModalOpen] = useState(false);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<StoreItem | null>(null);
  const [isSubmittingStore, setIsSubmittingStore] = useState(false);
  
  // Sell form state
  const [sellItemId, setSellItemId] = useState<string>('');
  const [sellQuantity, setSellQuantity] = useState<number>(1);
  const [sellStudentId, setSellStudentId] = useState<string>('');
  const [storeNotice, setStoreNotice] = useState<string | null>(null);

  // New Item form state
  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState<StoreItem['type']>('book');
  const [newItemPrice, setNewItemPrice] = useState<number>(25);
  const [newItemStock, setNewItemStock] = useState<number>(50);
  const [newItemDesc, setNewItemDesc] = useState('');

  // Edit Item form state
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<StoreItem['type']>('book');
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editStock, setEditStock] = useState<number>(0);
  const [editDesc, setEditDesc] = useState('');
  const [editActive, setEditActive] = useState(true);

  // إعادة ضبط الصفحات عند تغيير الفلاتر
  useEffect(() => {
    setDuesPage(1);
  }, [selectedBranchId, filterByMonth, currentMonth, statusFilter, kindFilter, searchQuery]);

  useEffect(() => {
    setPaymentsPage(1);
  }, [selectedBranchId, activeSubTab]);

  // خيارات الطلاب للبحث السريع في نافذة البيع
  const studentSelectOptions: SearchableSelectOption[] = useMemo(() => {
    const branchList = selectedBranchId === 'all' 
      ? students 
      : students.filter(s => s.branchId === selectedBranchId);
    return [
      { value: '', label: 'مشتري عام (نقدي مباشر)', subLabel: 'بدون ربط بطالب محدد' },
      ...branchList.map(s => ({
        value: s.id,
        label: s.fullName,
        subLabel: `${s.grade}${s.guardianPhone ? ` • ${s.guardianPhone}` : ''}`
      }))
    ];
  }, [students, selectedBranchId]);

  // Filter branch & month dues with O(1) student lookup
  const filteredDues = useMemo(() => {
    const qNorm = normalizeArabicText(searchQuery);
    const rawQ = searchQuery.trim();

    return dues.filter(d => {
      if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return false;
      if (filterByMonth && currentMonth && d.month !== currentMonth) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      
      if (rawQ) {
        const student = studentsByIdMap.get(d.studentId);
        if (!student) return false;
        const nameMatch = normalizeArabicText(student.fullName).includes(qNorm);
        const phoneMatch = (student.guardianPhone || '').includes(rawQ);
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [dues, selectedBranchId, filterByMonth, currentMonth, statusFilter, kindFilter, searchQuery, studentsByIdMap]);

  // تقسيم صفحات الاشتراكات
  const totalDuesPages = Math.max(1, Math.ceil(filteredDues.length / PAGE_SIZE));
  const safeDuesPage = Math.min(duesPage, totalDuesPages);
  const paginatedDues = useMemo(() => {
    const start = (safeDuesPage - 1) * PAGE_SIZE;
    return filteredDues.slice(start, start + PAGE_SIZE);
  }, [filteredDues, safeDuesPage]);

  // Financial statistics (Memoized)
  const { totalDueAmount, totalCollected, totalArrears, totalDiscounts } = useMemo(() => {
    let dueSum = 0;
    let paidSum = 0;
    let discSum = 0;
    for (let i = 0; i < filteredDues.length; i++) {
      const d = filteredDues[i];
      dueSum += d.amount;
      paidSum += d.paidAmount;
      discSum += (d.orphanDiscount + d.siblingDiscount);
    }
    return {
      totalDueAmount: dueSum,
      totalCollected: paidSum,
      totalArrears: Math.max(0, dueSum - paidSum),
      totalDiscounts: discSum
    };
  }, [filteredDues]);

  // Store sales & payments filtered by branch
  const branchSales = useMemo(() => {
    return selectedBranchId === 'all' ? sales : sales.filter(s => s.branchId === selectedBranchId);
  }, [sales, selectedBranchId]);

  const branchPayments = useMemo(() => {
    return selectedBranchId === 'all' ? payments : payments.filter(p => p.branchId === selectedBranchId);
  }, [payments, selectedBranchId]);

  // دمج وتقسيم صفحات سجل المقبوضات والمبيعات الموحد
  const combinedLedger = useMemo(() => {
    const items: Array<
      | { kind: 'payment'; sortDate: string; data: Payment }
      | { kind: 'sale'; sortDate: string; data: typeof branchSales[number] }
    > = [];

    for (let i = 0; i < branchPayments.length; i++) {
      items.push({ kind: 'payment', sortDate: branchPayments[i].date, data: branchPayments[i] });
    }
    for (let i = 0; i < branchSales.length; i++) {
      items.push({ kind: 'sale', sortDate: branchSales[i].date, data: branchSales[i] });
    }

    items.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    return items;
  }, [branchPayments, branchSales]);

  const totalPaymentsPages = Math.max(1, Math.ceil(combinedLedger.length / PAGE_SIZE));
  const safePaymentsPage = Math.min(paymentsPage, totalPaymentsPages);
  const paginatedLedger = useMemo(() => {
    const start = (safePaymentsPage - 1) * PAGE_SIZE;
    return combinedLedger.slice(start, start + PAGE_SIZE);
  }, [combinedLedger, safePaymentsPage]);

  const totalSalesRevenue = useMemo(
    () => branchSales.reduce((acc, curr) => acc + curr.total, 0),
    [branchSales]
  );

  // Filter store items properly by branch (fixed hardcoded b1 leak)
  const branchStoreItems = useMemo(() => {
    return storeItems.filter(item => {
      if (selectedBranchId !== 'all' && item.branchId && item.branchId !== selectedBranchId) return false;
      return true;
    });
  }, [storeItems, selectedBranchId]);

  const filteredStoreItems = useMemo(() => {
    const qNorm = normalizeArabicText(bookSearchQuery);
    if (!qNorm) return branchStoreItems;
    return branchStoreItems.filter(item => normalizeArabicText(item.name).includes(qNorm));
  }, [branchStoreItems, bookSearchQuery]);

  const handleGenerateDues = async () => {
    if (isGeneratingDues) return;
    setIsGeneratingDues(true);
    try {
      await generateMonthlyDues(currentMonth);
    } finally {
      setIsGeneratingDues(false);
    }
  };

  // Open Payment Modal
  const handleOpenPay = (due: Due) => {
    const remaining = Math.max(0, due.amount - due.paidAmount);
    setActiveDueToPay(due);
    setPayAmount(remaining);
    setPayMethod('cash');
    setPayNotes('');
    setPaySuccessNotice(null);
  };

  // Submit Payment
  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDueToPay || isSubmittingPay) return;

    const remaining = Math.max(0, activeDueToPay.amount - activeDueToPay.paidAmount);
    const validAmount = Math.min(remaining, Math.max(0, Number(payAmount)));
    if (validAmount <= 0) return;

    setIsSubmittingPay(true);
    try {
      const payment = await recordPayment({
        branchId: activeDueToPay.branchId,
        dueId: activeDueToPay.id,
        studentId: activeDueToPay.studentId,
        amount: validAmount,
        date: new Date().toISOString().slice(0, 10),
        method: payMethod,
        notes: payNotes.trim()
      });

      setActiveDueToPay(null);
      if (payment) {
        setLastRecordedPayment(payment);
        setPaySuccessNotice(`تم تسجيل الدفعة بنجاح برقم إيصال ${payment.receiptNo}. وتم رفع أي تعليق مرتبط فوراً!`);
        onPrintReceipt(payment);
      }
    } finally {
      setIsSubmittingPay(false);
    }
  };

  // Open Edit Item Modal
  const handleOpenEditItem = (item: StoreItem) => {
    setItemToEdit(item);
    setEditName(item.name);
    setEditType(item.type);
    setEditPrice(item.unitPrice);
    setEditStock(item.stock);
    setEditDesc(item.description || '');
    setEditActive(item.active);
  };

  // Submit Item Edit
  const handleSaveItemEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemToEdit || !editName.trim() || editPrice <= 0 || isSubmittingStore) return;

    setIsSubmittingStore(true);
    try {
      await updateStoreItem(itemToEdit.id, {
        name: editName.trim(),
        type: editType,
        unitPrice: editPrice,
        stock: editStock,
        description: editDesc.trim(),
        active: editActive
      });

      setItemToEdit(null);
      setStoreNotice(`تم تحديث بيانات الصنف (${editName.trim()}) والمخزون بنجاح!`);
      setTimeout(() => setStoreNotice(null), 4000);
    } finally {
      setIsSubmittingStore(false);
    }
  };

  // Handle Add Item
  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim() || newItemPrice <= 0 || isSubmittingStore) return;

    setIsSubmittingStore(true);
    try {
      await addStoreItem({
        branchId: selectedBranchId === 'all' ? 'b1' : selectedBranchId,
        name: newItemName.trim(),
        type: newItemType,
        unitPrice: newItemPrice,
        stock: newItemStock,
        description: newItemDesc.trim(),
        active: true
      });

      setIsAddItemModalOpen(false);
      setNewItemName('');
      setNewItemPrice(25);
      setNewItemStock(50);
      setNewItemDesc('');
      setStoreNotice(`تمت إضافة الصنف الجديد بنجاح إلى كتالوج المكتبة والمستلزمات.`);
      setTimeout(() => setStoreNotice(null), 4000);
    } finally {
      setIsSubmittingStore(false);
    }
  };

  // Execute Sale
  const handleExecuteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingStore) return;
    const item = storeItems.find(i => i.id === sellItemId);
    if (!item || sellQuantity <= 0 || sellQuantity > item.stock) return;

    setIsSubmittingStore(true);
    try {
      const student = sellStudentId ? studentsByIdMap.get(sellStudentId) : undefined;
      const total = item.unitPrice * sellQuantity;

      const sale = await recordSale({
        branchId: selectedBranchId === 'all' ? (item.branchId || 'b1') : selectedBranchId,
        itemId: item.id,
        itemName: item.name,
        studentId: student?.id,
        studentName: student?.fullName,
        quantity: sellQuantity,
        unitPrice: item.unitPrice,
        total,
        date: new Date().toISOString().slice(0, 10)
      });

      setIsSellModalOpen(false);
      if (sale) {
        setStoreNotice(`تم تسجيل حركة البيع بنجاح برقم إيصال ${sale.receiptNo}! المتبقي في المخزن: ${Math.max(0, item.stock - sellQuantity)} قطعة.`);
        setTimeout(() => setStoreNotice(null), 5000);
      }
    } finally {
      setIsSubmittingStore(false);
    }
  };

  const canManageFinance = currentUser?.role === 'admin' || currentUser?.role === 'finance';

  return (
    <div className="space-y-6">
      
      {/* Top Banner and Navigation Tabs */}
      <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border-b border-[#E8DCCF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#4A2F18]">التحصيل المالي الشامل ومبيعات الكتب</h2>
            <p className="text-xs text-[#8C6D53]">
              إدارة الاشتراكات الشهرية، متأخرات الطلاب، كتالوج مبيعات الكتب والمستلزمات، وسجل الإيصالات الموحد
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center justify-between sm:justify-start gap-2 bg-[#F6EEE4] px-3 py-1.5 rounded-xl border border-[#E8DCCF] text-xs w-full sm:w-auto">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#8C6D53]" />
                <span className="font-bold text-[#4A2F18]">الشهر:</span>
                <input
                  type="month"
                  value={currentMonth}
                  onChange={(e) => {
                    setCurrentMonth(e.target.value);
                    setFilterByMonth(true);
                  }}
                  className="bg-transparent font-bold text-[#4A2F18] focus:outline-hidden"
                />
              </div>
              <label className="flex items-center gap-1 pr-2 border-r border-[#E8DCCF] text-[11px] font-bold text-[#6D4C3D] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filterByMonth}
                  onChange={(e) => setFilterByMonth(e.target.checked)}
                  className="accent-[#4A2F18] rounded cursor-pointer"
                />
                <span>فلترة بالشهر</span>
              </label>
            </div>

            {canManageFinance && (
              <button
                onClick={handleGenerateDues}
                disabled={isGeneratingDues}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
                title="إنشاء مطالبات اشتراك الشهر لجميع الطلاب المقيدين تلقائياً وتطبيق إعفاءات الأيتام وخصومات الإخوة وفق اللائحة"
              >
                <RefreshCw className={`w-4 h-4 text-[#D4AF37] ${isGeneratingDues ? 'animate-spin' : ''}`} />
                <span>{isGeneratingDues ? 'جارٍ التوليد...' : 'توليد استحقاقات الشهر للنشطين'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Unified Sub-Tabs Navigation (Responsive 2x2 on mobile, flex row on desktop) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-1 text-xs font-bold">
          <button
            onClick={() => setActiveSubTab('subscriptions')}
            className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl transition cursor-pointer ${
              activeSubTab === 'subscriptions' 
                ? 'bg-[#4A2F18] text-white shadow-2xs' 
                : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
            }`}
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            <span className="truncate">الاشتراكات ({filteredDues.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('books')}
            className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl transition cursor-pointer ${
              activeSubTab === 'books' 
                ? 'bg-[#4A2F18] text-white shadow-2xs' 
                : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">الكتب والمخزن ({branchStoreItems.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('payments')}
            className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl transition cursor-pointer ${
              activeSubTab === 'payments' 
                ? 'bg-[#4A2F18] text-white shadow-2xs' 
                : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
            }`}
          >
            <Receipt className="w-4 h-4 shrink-0" />
            <span className="truncate">الإيصالات ({combinedLedger.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('summary')}
            className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl transition cursor-pointer ${
              activeSubTab === 'summary' 
                ? 'bg-[#4A2F18] text-white shadow-2xs' 
                : 'bg-[#F6EEE4] text-[#6D4C3D] hover:bg-[#EADDCF]'
            }`}
          >
            <BarChart2 className="w-4 h-4 shrink-0" />
            <span className="truncate">الملخص المالي</span>
          </button>
        </div>

        {/* Quick Financial Summary Strips */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 text-xs pt-1">
          <div className="bg-[#F6EEE4]/60 p-3 rounded-xl border border-[#E8DCCF]">
            <span className="text-[#8C6D53] block text-[11px]">
              إجمالي اشتراكات {filterByMonth ? currentMonth : 'كل الشهور'}
            </span>
            <span className="text-sm sm:text-base font-black text-[#4A2F18] tabular-nums mt-0.5 block">
              {totalDueAmount.toLocaleString()} ج.م
            </span>
          </div>

          <div className="bg-emerald-50/80 p-3 rounded-xl border border-emerald-200">
            <span className="text-emerald-800 block text-[11px]">المحصل الفعلي (اشتراكات)</span>
            <span className="text-sm sm:text-base font-black text-emerald-900 tabular-nums mt-0.5 block">
              {totalCollected.toLocaleString()} ج.م
            </span>
          </div>

          <div className="bg-red-50/80 p-3 rounded-xl border border-red-200">
            <span className="text-red-800 block text-[11px]">المتأخرات غير المسددة</span>
            <span className="text-sm sm:text-base font-black text-red-900 tabular-nums mt-0.5 block">
              {totalArrears.toLocaleString()} ج.م
            </span>
          </div>

          <div className="bg-blue-50/80 p-3 rounded-xl border border-blue-200">
            <span className="text-blue-800 block text-[11px]">إيرادات مبيعات الكتب</span>
            <span className="text-sm sm:text-base font-black text-blue-900 tabular-nums mt-0.5 block">
              {totalSalesRevenue.toLocaleString()} ج.م
            </span>
          </div>
        </div>
      </div>

      {paySuccessNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{paySuccessNotice}</span>
          </div>
          {lastRecordedPayment && (
            <button
              type="button"
              onClick={() => onPrintReceipt(lastRecordedPayment)}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الإيصال</span>
            </button>
          )}
        </div>
      )}

      {storeNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{storeNotice}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 1: MONTHLY SUBSCRIPTIONS & DUES                                  */}
      {/* ========================================================================= */}
      {activeSubTab === 'subscriptions' && (
        <div className="space-y-4">
          
          {/* Filter Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#FFFFFF] p-3.5 rounded-xl border border-[#E8DCCF]">
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="w-4 h-4 absolute right-3 top-2.5 text-[#8C6D53]" />
              <input
                type="text"
                placeholder="بحث باسم الطالب أو رقم الهاتف..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-3 pr-9 py-1.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
              />
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium"
              >
                <option value="all">كل حالات السداد</option>
                <option value="unpaid">غير مسدد (متأخر)</option>
                <option value="paid">مسدد بالكامل</option>
              </select>
            </div>

            <div>
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-medium"
              >
                <option value="all">كل بنود المطالبات</option>
                <option value="subscription">اشتراك شهري</option>
                <option value="fine">غرامة انضباط وغياب</option>
              </select>
            </div>
          </div>

          {/* Dues List (Paginated Mobile Cards + Desktop Table) */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
            
            {/* Pagination Header */}
            <div className="px-4 py-2.5 bg-[#FBF8F5] border-b border-[#E8DCCF] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-bold text-[#4A2F18]">
                إجمالي المطالبات: <span className="text-[#8C6D53] tabular-nums">{filteredDues.length}</span>
                {filteredDues.length > PAGE_SIZE && (
                  <span className="text-[11px] font-normal text-[#8C6D53] mr-2">
                    (عرض {(safeDuesPage - 1) * PAGE_SIZE + 1} - {Math.min(safeDuesPage * PAGE_SIZE, filteredDues.length)})
                  </span>
                )}
              </div>

              {totalDuesPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeDuesPage <= 1}
                    onClick={() => setDuesPage(p => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>السابق</span>
                  </button>
                  <span className="px-2.5 py-1 rounded-lg bg-[#4A2F18] text-white font-bold tabular-nums text-[11px]">
                    {safeDuesPage} / {totalDuesPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeDuesPage >= totalDuesPages}
                    onClick={() => setDuesPage(p => Math.min(totalDuesPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {isMobileView ? (
              /* MOBILE CARDS VIEW */
              <div className="divide-y divide-[#E8DCCF]">
                {paginatedDues.length === 0 ? (
                  <div className="py-10 px-4 text-center text-xs text-[#8C6D53]">
                    لا توجد مطالبات أو استحقاقات مطابقة للشهر والمرشحات المحددة.
                  </div>
                ) : (
                  paginatedDues.map(due => {
                    const student = studentsByIdMap.get(due.studentId);
                    const remaining = Math.max(0, due.amount - due.paidAmount);

                    return (
                      <div key={due.id} className="p-3.5 space-y-2.5 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-extrabold text-xs text-[#4A2F18] block leading-snug">
                              {student?.fullName || 'طالب غير محدد'}
                            </span>
                            <span className="text-[11px] text-[#8C6D53] block mt-0.5">
                              {student?.grade || '—'} • شهر <strong className="text-[#4A2F18]">{due.month}</strong>
                            </span>
                          </div>

                          <div className="shrink-0">
                            {due.status === 'paid' ? (
                              <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px] border border-emerald-200">
                                مسدد بالكامل
                              </span>
                            ) : (
                              <span className="text-red-700 font-bold bg-red-50 px-2 py-0.5 rounded text-[10px] border border-red-200">
                                متبقي {remaining} ج
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#FBF8F5] border border-[#E8DCCF]/80 text-center text-[11px]">
                          <div>
                            <span className="text-[10px] text-[#8C6D53] block">الأساسي</span>
                            <span className="font-bold text-[#4A2F18] tabular-nums">{due.grossAmount} ج</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-[#8C6D53] block">المطلوب</span>
                            <span className="font-black text-[#4A2F18] tabular-nums">{due.amount} ج</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-[#8C6D53] block">المدفوع</span>
                            <span className="font-bold text-emerald-800 tabular-nums">{due.paidAmount} ج</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="text-[10px] text-[#8C6D53]">
                            {due.kind === 'subscription' ? 'اشتراك شهري' : 'غرامة انضباط'}
                            {(due.orphanDiscount > 0 || due.siblingDiscount > 0) && (
                              <span className="text-blue-700 font-bold mr-1.5">
                                ({due.orphanDiscount > 0 ? `يتيم -${due.orphanDiscount}` : ''} {due.siblingDiscount > 0 ? `إخوة -${due.siblingDiscount}` : ''})
                              </span>
                            )}
                          </div>

                          {due.status !== 'paid' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenPay(due)}
                              className="px-3.5 py-1.5 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1"
                            >
                              <DollarSign className="w-3.5 h-3.5 text-[#D8C3AE]" />
                              <span>سداد وإيصال</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>تم السداد</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* DESKTOP TABLE VIEW */
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6EEE4] border-b border-[#E8DCCF] text-[#4A2F18] font-bold">
                      <th className="py-3 px-4">الطالب والفرع</th>
                      <th className="py-3 px-3">الشهر والبند</th>
                      <th className="py-3 px-3">الاشتراك الأساسي</th>
                      <th className="py-3 px-3">الخصومات (أيتام/إخوة)</th>
                      <th className="py-3 px-3">المطلوب سداده</th>
                      <th className="py-3 px-3">المدفوع</th>
                      <th className="py-3 px-3">الحالة</th>
                      <th className="py-3 px-4 text-center">إجراء السداد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DCCF]">
                    {paginatedDues.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#8C6D53]">
                          لا توجد مطالبات أو استحقاقات مطابقة للشهر والمرشحات المحددة.
                        </td>
                      </tr>
                    ) : (
                      paginatedDues.map(due => {
                        const student = studentsByIdMap.get(due.studentId);

                        return (
                          <tr key={due.id} className="hover:bg-[#FDFBF9] transition">
                            
                            <td className="py-3 px-4">
                              <span className="font-bold text-[#4A2F18] block">{student?.fullName || 'طالب غير محدد'}</span>
                              <span className="text-[10px] text-[#8C6D53]">{student?.grade}</span>
                            </td>

                            <td className="py-3 px-3">
                              <span className="font-bold text-[#4A2F18] block">{due.month}</span>
                              <span className="text-[10px] text-[#8C6D53]">
                                {due.kind === 'subscription' ? 'اشتراك شهري موحد' : 'غرامة انضباط (غياب 8+)'}
                              </span>
                            </td>

                            <td className="py-3 px-3 tabular-nums font-bold text-[#4A2F18]">
                              {due.grossAmount} ج
                            </td>

                            <td className="py-3 px-3">
                              {(due.orphanDiscount > 0 || due.siblingDiscount > 0) ? (
                                <div className="text-[11px] font-bold text-blue-700">
                                  {due.orphanDiscount > 0 && <span>يتيم: -{due.orphanDiscount} ج </span>}
                                  {due.siblingDiscount > 0 && <span>إخوة: -{due.siblingDiscount} ج</span>}
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#8C6D53]">بدون خصم</span>
                              )}
                            </td>

                            <td className="py-3 px-3 tabular-nums font-black text-sm text-[#4A2F18]">
                              {due.amount} ج
                            </td>

                            <td className="py-3 px-3 tabular-nums font-bold text-emerald-800">
                              {due.paidAmount} ج
                            </td>

                            <td className="py-3 px-3">
                              {due.status === 'paid' ? (
                                <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                                  مسدد
                                </span>
                              ) : (
                                <span className="text-red-700 font-bold bg-red-50 px-2 py-0.5 rounded text-[11px] border border-red-200">
                                  متأخر ({due.amount - due.paidAmount} ج)
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-4 text-center">
                              {due.status !== 'paid' ? (
                                <button
                                  onClick={() => handleOpenPay(due)}
                                  className="px-3 py-1.5 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1 mx-auto"
                                >
                                  <DollarSign className="w-3.5 h-3.5 text-[#D8C3AE]" />
                                  <span>سداد وإيصال</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-emerald-700 font-semibold flex items-center justify-center gap-1">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>تم السداد</span>
                                </span>
                              )}
                            </td>

                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Bottom Pagination */}
            {totalDuesPages > 1 && (
              <div className="px-4 py-3 bg-[#FBF8F5] border-t border-[#E8DCCF] flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  disabled={safeDuesPage <= 1}
                  onClick={() => setDuesPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <span className="font-bold text-[#4A2F18] tabular-nums">
                  صفحة {safeDuesPage} من {totalDuesPages}
                </span>
                <button
                  type="button"
                  disabled={safeDuesPage >= totalDuesPages}
                  onClick={() => setDuesPage(p => Math.min(totalDuesPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: BOOK STORE & MERCHANDISE                                       */}
      {/* ========================================================================= */}
      {activeSubTab === 'books' && (
        <div className="space-y-5">
          
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF]">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="w-4 h-4 absolute right-3 top-2.5 text-[#8C6D53]" />
              <input
                type="text"
                placeholder="بحث باسم الكتاب أو المصحف أو المقرر الدراسي..."
                value={bookSearchQuery}
                onChange={(e) => setBookSearchQuery(e.target.value)}
                className="w-full pl-3 pr-9 py-1.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAddItemModalOpen(true)}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#8C6D53]" />
                <span>إضافة صنف</span>
              </button>
              
              <button
                onClick={() => {
                  const firstAvailable = branchStoreItems.find(i => i.active && i.stock > 0);
                  setSellItemId(firstAvailable?.id || branchStoreItems[0]?.id || '');
                  setSellQuantity(1);
                  setSellStudentId('');
                  setIsSellModalOpen(true);
                }}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4 text-[#D8C3AE]" />
                <span>بيع فوري</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-[#4A2F18]">كتالوج الأصناف المتاحة وإدارة المخزون والأسعار</h3>
              <span className="text-[11px] text-[#8C6D53] hidden sm:inline">يمكنك تعديل أي صنف أو تحديث سعره ومخزونه مباشرة</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredStoreItems.map(item => {
                const isLowStock = item.stock <= 5;
                return (
                  <div 
                    key={item.id} 
                    className={`bg-[#FFFFFF] p-4 rounded-xl border shadow-2xs flex flex-col justify-between transition ${
                      !item.active ? 'opacity-60 bg-gray-50 border-gray-300' : 'border-[#E8DCCF] hover:border-[#B9895B]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] bg-[#F6EEE4] text-[#8C6D53] font-bold px-2 py-0.5 rounded">
                          {item.type === 'book' ? 'كتاب منهجي' :
                           item.type === 'notebook' ? 'دفتر دراسي' :
                           item.type === 'mushaf' ? 'مصحف شريف' : 'مستلزمات أخرى'}
                        </span>
                        <span className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded ${
                          isLowStock ? 'bg-red-100 text-red-800 animate-pulse' : 'bg-gray-100 text-[#4A2F18]'
                        }`}>
                          المخزون: {item.stock}
                        </span>
                      </div>

                      <h4 className="font-bold text-xs text-[#4A2F18] line-clamp-2">{item.name}</h4>
                      {item.description && (
                        <p className="text-[10px] text-[#8C6D53] mt-1 line-clamp-2">{item.description}</p>
                      )}
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#E8DCCF] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-black text-[#4A2F18] tabular-nums">
                          {item.unitPrice} ج.م
                        </span>
                        
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditItem(item)}
                            title="تعديل بيانات وسعر ومخزون الصنف"
                            className="p-1.5 rounded-lg bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] transition cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          
                          {currentUser?.role === 'admin' && (
                            <button
                              onClick={() => {
                                if (window.confirm(`هل أنت متأكد من حذف الصنف (${item.name}) من الكتالوج؟`)) {
                                  deleteStoreItem(item.id);
                                  setStoreNotice(`تم حذف الصنف (${item.name}) بنجاح.`);
                                }
                              }}
                              title="حذف الصنف"
                              className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setSellItemId(item.id);
                          setSellQuantity(1);
                          setSellStudentId('');
                          setIsSellModalOpen(true);
                        }}
                        disabled={item.stock <= 0 || !item.active}
                        className={`w-full py-2 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1.5 ${
                          item.stock <= 0 || !item.active 
                            ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                            : 'bg-[#B9895B] hover:bg-[#A37549] text-white cursor-pointer shadow-2xs'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>{item.stock <= 0 ? 'نفد المخزون' : 'تسجيل بيع فوري'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Sales Ledger */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
            <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#4A2F18]">سجل المبيعات الأخير وإيصالات الكتب</h3>
              <span className="text-xs font-bold text-[#4A2F18] tabular-nums">
                إجمالي إيراد الكتب: {totalSalesRevenue.toLocaleString()} ج.م
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E8DCCF] text-[#8C6D53] font-bold">
                    <th className="py-2.5 px-4">رقم الإيصال</th>
                    <th className="py-2.5 px-3">الصنف المباع</th>
                    <th className="py-2.5 px-3">الكمية</th>
                    <th className="py-2.5 px-3">سعر الوحدة</th>
                    <th className="py-2.5 px-3">الإجمالي</th>
                    <th className="py-2.5 px-3">المشتري (الطالب)</th>
                    <th className="py-2.5 px-4">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DCCF]">
                  {branchSales.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#8C6D53]">
                        لا توجد حركات مبيعات مسجلة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    branchSales.slice(0, 15).map(sale => (
                      <tr key={sale.id} className="hover:bg-[#FDFBF9]">
                        <td className="py-2.5 px-4 font-mono font-bold text-[#4A2F18]">{sale.receiptNo}</td>
                        <td className="py-2.5 px-3 font-medium text-[#4A2F18]">{sale.itemName}</td>
                        <td className="py-2.5 px-3 tabular-nums font-bold">{sale.quantity}</td>
                        <td className="py-2.5 px-3 tabular-nums">{sale.unitPrice} ج</td>
                        <td className="py-2.5 px-3 tabular-nums font-black text-[#4A2F18]">{sale.total} ج</td>
                        <td className="py-2.5 px-3 text-[#8C6D53]">{sale.studentName || 'مشتري عام (نقدي)'}</td>
                        <td className="py-2.5 px-4 tabular-nums text-[#8C6D53]">{sale.date}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: COMBINED PAYMENTS & SALES LEDGER                              */}
      {/* ========================================================================= */}
      {activeSubTab === 'payments' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
          <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#4A2F18]">سجل المقبوضات والإيصالات المسددة (اشتراكات + مبيعات)</h3>
            <span className="text-xs text-[#8C6D53]">
              {branchPayments.length} اشتراكات • {branchSales.length} مبيعات
            </span>
          </div>

          {totalPaymentsPages > 1 && (
            <div className="px-4 py-2 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center justify-between text-xs">
              <span className="text-[#8C6D53] font-bold">
                صفحة {safePaymentsPage} من {totalPaymentsPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePaymentsPage <= 1}
                  onClick={() => setPaymentsPage(p => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer"
                >
                  السابق
                </button>
                <button
                  type="button"
                  disabled={safePaymentsPage >= totalPaymentsPages}
                  onClick={() => setPaymentsPage(p => Math.min(totalPaymentsPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer"
                >
                  التالي
                </button>
              </div>
            </div>
          )}

          {isMobileView ? (
            /* MOBILE LEDGER CARDS */
            <div className="divide-y divide-[#E8DCCF]">
              {paginatedLedger.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8C6D53]">
                  لا توجد إيصالات أو مقبوضات مسجلة حتى الآن.
                </div>
              ) : (
                paginatedLedger.map(entry => {
                  if (entry.kind === 'payment') {
                    const p = entry.data;
                    const student = studentsByIdMap.get(p.studentId);
                    return (
                      <div key={`pay_m_${p.id}`} className="p-3.5 space-y-2 bg-white">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs text-[#4A2F18]">{p.receiptNo}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              اشتراك شهري
                            </span>
                          </div>
                          <span className="font-black text-sm text-emerald-900 tabular-nums">{p.amount} ج</span>
                        </div>
                        <div className="text-xs font-bold text-[#4A2F18]">{student?.fullName || '—'}</div>
                        <div className="flex items-center justify-between text-[11px] text-[#8C6D53] pt-1">
                          <span>{p.date} • المحصل: {p.userName}</span>
                          <button
                            type="button"
                            onClick={() => onPrintReceipt(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#F6EEE4] text-[#4A2F18] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>إيصال</span>
                          </button>
                        </div>
                      </div>
                    );
                  } else {
                    const s = entry.data;
                    return (
                      <div key={`sale_m_${s.id}`} className="p-3.5 space-y-1.5 bg-white">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs text-[#4A2F18]">{s.receiptNo}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                              مبيعات كتب ({s.quantity})
                            </span>
                          </div>
                          <span className="font-black text-sm text-blue-900 tabular-nums">{s.total} ج</span>
                        </div>
                        <div className="text-xs font-bold text-[#4A2F18]">
                          {s.itemName} {s.studentName ? `— (${s.studentName})` : ''}
                        </div>
                        <div className="text-[11px] text-[#8C6D53]">{s.date} • نقدي (مبيعات)</div>
                      </div>
                    );
                  }
                })
              )}
            </div>
          ) : (
            /* DESKTOP LEDGER TABLE */
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E8DCCF] text-[#8C6D53] font-bold">
                    <th className="py-3 px-4">رقم الإيصال</th>
                    <th className="py-3 px-3">نوع الحركة</th>
                    <th className="py-3 px-3">البيان / المستفيد</th>
                    <th className="py-3 px-3">المبلغ</th>
                    <th className="py-3 px-3">طريقة السداد</th>
                    <th className="py-3 px-3">المحصل</th>
                    <th className="py-3 px-4">التاريخ</th>
                    <th className="py-3 px-3 text-center">إيصال</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DCCF]">
                  {paginatedLedger.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-[#8C6D53]">
                        لا توجد إيصالات أو مقبوضات مسجلة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    paginatedLedger.map(entry => {
                      if (entry.kind === 'payment') {
                        const p = entry.data;
                        const student = studentsByIdMap.get(p.studentId);
                        return (
                          <tr key={`pay_${p.id}`} className="hover:bg-[#FDFBF9]">
                            <td className="py-2.5 px-4 font-mono font-bold text-[#4A2F18]">{p.receiptNo}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                اشتراك شهري
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-medium text-[#4A2F18]">{student?.fullName || '—'}</td>
                            <td className="py-2.5 px-3 tabular-nums font-black text-emerald-900">{p.amount} ج</td>
                            <td className="py-2.5 px-3 text-[#8C6D53]">
                              {p.method === 'cash' ? 'نقدي (الخزينة)' :
                               p.method === 'vodafone_cash' ? 'فودافون كاش' :
                               p.method === 'fawry' ? 'فوري' : 'تحويل بنكي'}
                            </td>
                            <td className="py-2.5 px-3 text-[#8C6D53]">{p.userName}</td>
                            <td className="py-2.5 px-4 tabular-nums text-[#8C6D53]">{p.date}</td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => onPrintReceipt(p)}
                                title="طباعة الإيصال"
                                className="p-1.5 rounded-lg bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] transition cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      } else {
                        const s = entry.data;
                        return (
                          <tr key={`sale_${s.id}`} className="hover:bg-[#FDFBF9]">
                            <td className="py-2.5 px-4 font-mono font-bold text-[#4A2F18]">{s.receiptNo}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                                مبيعات كتب ({s.quantity})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-medium text-[#4A2F18]">
                              {s.itemName} {s.studentName ? `— (${s.studentName})` : ''}
                            </td>
                            <td className="py-2.5 px-3 tabular-nums font-black text-blue-900">{s.total} ج</td>
                            <td className="py-2.5 px-3 text-[#8C6D53]">نقدي (مبيعات)</td>
                            <td className="py-2.5 px-3 text-[#8C6D53]">—</td>
                            <td className="py-2.5 px-4 tabular-nums text-[#8C6D53]">{s.date}</td>
                            <td className="py-2.5 px-3 text-center text-[#8C6D53]">—</td>
                          </tr>
                        );
                      }
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 4: FINANCIAL SUMMARY & ANALYTICS                                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'summary' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-3">
            <h3 className="font-bold text-xs text-[#4A2F18] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#B9895B]" />
              <span>معدل التحصيل ونسب السداد للمدرسة</span>
            </h3>
            
            <div className="space-y-2 pt-2 text-xs">
              <div>
                <div className="flex justify-between text-[#8C6D53] mb-1">
                  <span>نسبة تحصيل الاشتراكات</span>
                  <span className="tabular-nums font-bold">
                    {totalDueAmount > 0 ? Math.round((totalCollected / totalDueAmount) * 100) : 0}%
                  </span>
                </div>
                <div className="w-full bg-[#F6EEE4] h-2.5 rounded-full overflow-hidden">
                  <div 
                    style={{ width: `${totalDueAmount > 0 ? Math.min(100, Math.round((totalCollected / totalDueAmount) * 100)) : 0}%` }}
                    className="bg-emerald-600 h-full rounded-full"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8DCCF] grid grid-cols-2 gap-3 text-[11px]">
                <div className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  <span className="text-[#8C6D53] block">إجمالي الخصومات الممنوحة</span>
                  <span className="text-sm font-black text-blue-800 tabular-nums mt-0.5 block">
                    {totalDiscounts.toLocaleString()} ج.م
                  </span>
                </div>
                <div className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  <span className="text-[#8C6D53] block">متوسط الاشتراك للطالب</span>
                  <span className="text-sm font-black text-[#4A2F18] tabular-nums mt-0.5 block">
                    {filteredDues.length > 0 ? Math.round(totalDueAmount / filteredDues.length) : 0} ج.م
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs space-y-3">
            <h3 className="font-bold text-xs text-[#4A2F18] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#B9895B]" />
              <span>حركة مخزون الكتب والمبيعات الميدانية</span>
            </h3>

            <div className="space-y-2 text-xs">
              <p className="text-[#8C6D53] text-[11px] leading-relaxed">
                يتم خصم الكميات المباعة من المخزون تلقائياً عند تأكيد البيع وإصدار إيصال الاستلام برقم تسلسلي موثق.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  <span className="text-[#8C6D53] block text-[11px]">إجمالي قطع المخزون الحالي</span>
                  <span className="text-base font-black text-[#4A2F18] tabular-nums mt-0.5 block">
                    {branchStoreItems.reduce((acc, i) => acc + i.stock, 0)} قطعة
                  </span>
                </div>

                <div className="p-3 bg-[#FBF8F5] rounded-xl border border-[#E8DCCF]">
                  <span className="text-[#8C6D53] block text-[11px]">إجمالي القطع المباعة</span>
                  <span className="text-base font-black text-emerald-800 tabular-nums mt-0.5 block">
                    {branchSales.reduce((acc, s) => acc + s.quantity, 0)} قطعة
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: EDIT STORE ITEM                                                  */}
      {/* ========================================================================= */}
      {itemToEdit && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <div className="flex items-center gap-2 text-[#4A2F18]">
                <Edit3 className="w-5 h-5 text-[#B9895B]" />
                <h3 className="font-bold text-sm">تعديل بيانات الصنف وسعر البيع والمخزون</h3>
              </div>
              <button 
                onClick={() => setItemToEdit(null)}
                disabled={isSubmittingStore}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItemEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">اسم الصنف:</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">نوع الصنف:</label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as StoreItem['type'])}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                  >
                    <option value="book">كتاب منهجي</option>
                    <option value="notebook">دفتر دراسي</option>
                    <option value="mushaf">مصحف شريف</option>
                    <option value="other">مستلزمات أخرى</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">سعر الوحدة (ج):</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">الرصيد في المخزن:</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editStock}
                    onChange={(e) => setEditStock(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">حالة التوفر:</label>
                  <select
                    value={editActive ? 'active' : 'inactive'}
                    onChange={(e) => setEditActive(e.target.value === 'active')}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                  >
                    <option value="active">متاح للبيع (نشط)</option>
                    <option value="inactive">معطل مؤقتاً</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">وصف الصنف أو الفئة المستهدفة:</label>
                <input
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="مثال: مخصص لطلاب المرحلة الابتدائية..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setItemToEdit(null)}
                  disabled={isSubmittingStore}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStore}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle className="w-4 h-4 text-[#D8C3AE]" />
                  <span>{isSubmittingStore ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADD NEW STORE ITEM                                               */}
      {/* ========================================================================= */}
      {isAddItemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">إضافة صنف جديد لكتالوج المدرسة</h3>
              <button onClick={() => setIsAddItemModalOpen(false)} disabled={isSubmittingStore} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">اسم الصنف أو الكتاب:</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: كراس حفظ جزء عم، فتح الرحمن..."
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">التصنيف:</label>
                  <select
                    value={newItemType}
                    onChange={(e) => setNewItemType(e.target.value as StoreItem['type'])}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                  >
                    <option value="book">كتاب منهجي</option>
                    <option value="notebook">دفتر دراسي</option>
                    <option value="mushaf">مصحف شريف</option>
                    <option value="other">صنف آخر</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">سعر الوحدة (ج):</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">الرصيد الابتدائي في المخزن:</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newItemStock}
                  onChange={(e) => setNewItemStock(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">ملاحظات أو وصف إضافي:</label>
                <input
                  type="text"
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="وصف مختصر..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setIsAddItemModalOpen(false)}
                  disabled={isSubmittingStore}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStore}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingStore ? 'جارٍ الإضافة...' : 'إضافة الصنف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: INSTANT SALE                                                     */}
      {/* ========================================================================= */}
      {isSellModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">تسجيل حركة بيع كتب أو مستلزمات</h3>
              <button onClick={() => setIsSellModalOpen(false)} disabled={isSubmittingStore} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteSale} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">اختر الصنف المراد بيعه:</label>
                <select
                  value={sellItemId}
                  onChange={(e) => {
                    setSellItemId(e.target.value);
                    setSellQuantity(1);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
                >
                  {branchStoreItems.filter(i => i.active).map(item => (
                    <option key={item.id} value={item.id} disabled={item.stock <= 0}>
                      {item.name} — ({item.unitPrice} ج) [المتوفر: {item.stock}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">الكمية:</label>
                  <input
                    type="number"
                    min="1"
                    max={storeItems.find(i => i.id === sellItemId)?.stock || 1}
                    required
                    value={sellQuantity}
                    onChange={(e) => setSellQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A2F18] mb-1">المبلغ الإجمالي:</label>
                  <div className="px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#F6EEE4] font-black text-[#4A2F18] tabular-nums">
                    {((storeItems.find(i => i.id === sellItemId)?.unitPrice || 0) * sellQuantity)} ج.م
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">المشتري (اختياري لربط البيع بالطالب):</label>
                <SearchableSelect
                  options={studentSelectOptions}
                  value={sellStudentId}
                  onChange={setSellStudentId}
                  placeholder="مشتري عام (نقدي مباشر)"
                  searchPlaceholder="ابحث باسم الطالب أو رقم الهاتف..."
                  emptyMessage="لا يوجد طالب مطابق"
                  buttonClassName="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold hover:border-[#B9895B]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setIsSellModalOpen(false)}
                  disabled={isSubmittingStore}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStore}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <ShoppingCart className="w-4 h-4 text-[#D8C3AE]" />
                  <span>{isSubmittingStore ? 'جارٍ التسجيل...' : 'تأكيد البيع وإصدار الإيصال'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: RECORD PAYMENT FOR DUE                                           */}
      {/* ========================================================================= */}
      {activeDueToPay && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">تسجيل دفعة اشتراك / غرامة</h3>
              <button onClick={() => setActiveDueToPay(null)} disabled={isSubmittingPay} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-3">
              <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF]">
                <div className="text-[11px] text-[#8C6D53]">الطالب:</div>
                <div className="font-bold text-xs text-[#4A2F18]">
                  {studentsByIdMap.get(activeDueToPay.studentId)?.fullName}
                </div>
                <div className="flex justify-between items-center mt-2 text-[11px]">
                  <span>المستحق: <strong>{activeDueToPay.amount} ج</strong></span>
                  <span>المدفوع سابقاً: <strong>{activeDueToPay.paidAmount} ج</strong></span>
                  <span className="text-red-700 font-bold">
                    المتبقي: {Math.max(0, activeDueToPay.amount - activeDueToPay.paidAmount)} ج
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">المبلغ المدفوع الآن (ج):</label>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, activeDueToPay.amount - activeDueToPay.paidAmount)}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-black tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">طريقة السداد:</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as Payment['method'])}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                >
                  <option value="cash">نقدي (خزينة المدرسة)</option>
                  <option value="vodafone_cash">محفظة إلكترونية (فودافون كاش)</option>
                  <option value="fawry">فوري / أمان</option>
                  <option value="bank_transfer">تحويل بنكي</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">ملاحظات التحصيل:</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="رقم العملية، اسم المودع..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  onClick={() => setActiveDueToPay(null)}
                  disabled={isSubmittingPay}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPay}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Printer className="w-4 h-4 text-[#D8C3AE]" />
                  <span>{isSubmittingPay ? 'جارٍ التسجيل...' : 'تأكيد وطباعة الإيصال الرسمي'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
