import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, Reward } from '../types';
import { SearchableSelect, SearchableSelectOption } from './StudentsView';
import { 
  Gift, 
  Trophy, 
  Plus, 
  CheckCircle, 
  Sparkles,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  Info,
  Filter,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  X
} from 'lucide-react';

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

export const PointsView: React.FC = () => {
  const { 
    students, 
    rewards, 
    rewardGrants, 
    getStudentPoints, 
    deliverReward, 
    addManualPoints, 
    addReward,
    updateReward,
    deleteReward,
    selectedBranchId, 
    currentUser 
  } = useApp();

  const isAdmin = currentUser?.role === 'admin';

  // تحديد حجم الشاشة لرسم واجهة واحدة فقط (موبايل أو كمبيوتر)
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [showInfoBanner, setShowInfoBanner] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const handleResize = () => setIsMobileView(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  // الافتراضي = 1 (يعني يخفي اللي نقاطهم 0 تلقائياً ويظهر بس اللي بدأ يجمع نقاط)
  const [minPointsFilter, setMinPointsFilter] = useState<number>(1);
  const [onlyEligibleFilter, setOnlyEligibleFilter] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showAllGrants, setShowAllGrants] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isBonusModalOpen, setIsBonusModalOpen] = useState(false);
  const [bonusStudentId, setBonusStudentId] = useState('');
  const [bonusPoints, setBonusPoints] = useState(5);
  const [bonusReason, setBonusReason] = useState('إتقان حفظ وتلاوة الجزء كاملاً بدون أخطاء');
  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);

  // Add reward modal
  const [isAddRewardOpen, setIsAddRewardOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newThreshold, setNewThreshold] = useState<number>(20);
  const [newDesc, setNewDesc] = useState('');

  // Edit reward modal
  const [rewardToEdit, setRewardToEdit] = useState<Reward | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editThreshold, setEditThreshold] = useState<number>(20);
  const [editDesc, setEditDesc] = useState('');

  // Delivery confirmation modal
  const [deliveryCandidate, setDeliveryCandidate] = useState<{ student: Student; reward: Reward } | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, minPointsFilter, onlyEligibleFilter, selectedBranchId]);

  // فهرس سريع للطلاب O(1)
  const studentsMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (let i = 0; i < students.length; i++) map.set(students[i].id, students[i]);
    return map;
  }, [students]);

  // ترتيب سلم الجوائز تصاعدياً حسب النقاط لضمان دقة شريط التقدم
  const sortedRewards = useMemo(() => {
    return [...rewards].sort((a, b) => a.threshold - b.threshold);
  }, [rewards]);

  const lowestRewardThreshold = sortedRewards[0]?.threshold || 20;

  // Filter active students by branch
  const activeBranchStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) return false;
      if (s.status === 'left' || s.status === 'dropped') return false;
      return true;
    });
  }, [students, selectedBranchId]);

  // حساب نقاط كل الطلاب مرة واحدة فقط (O(1) lookup) لمنع التكرار أثناء الترتيب والفلترة
  const pointsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < activeBranchStudents.length; i++) {
      const id = activeBranchStudents[i].id;
      map.set(id, getStudentPoints(id));
    }
    return map;
  }, [activeBranchStudents, getStudentPoints]);

  // خيارات الطلاب للبحث السريع في نافذة النقاط التشجيعية
  const studentSelectOptions: SearchableSelectOption[] = useMemo(() => {
    return activeBranchStudents.map(s => ({
      value: s.id,
      label: s.fullName,
      subLabel: `${s.grade} • الرصيد الحالي: ${pointsMap.get(s.id) ?? 0} نقطة`
    }));
  }, [activeBranchStudents, pointsMap]);

  // فلترة الجدول: بالبحث + بالحد الأدنى للنقاط + بالمستحقين للجوائز + الترتيب التنازلي
  const rankedStudents = useMemo(() => {
    const qNorm = normalizeArabicText(searchQuery);
    const filtered = activeBranchStudents.filter(s => {
      const pts = pointsMap.get(s.id) ?? 0;

      if (pts < minPointsFilter) return false;
      if (onlyEligibleFilter && pts < lowestRewardThreshold) return false;

      if (qNorm) {
        return normalizeArabicText(s.fullName).includes(qNorm);
      }
      return true;
    });
    return filtered.sort((a, b) => (pointsMap.get(b.id) ?? 0) - (pointsMap.get(a.id) ?? 0));
  }, [activeBranchStudents, pointsMap, searchQuery, minPointsFilter, onlyEligibleFilter, lowestRewardThreshold]);

  const totalPages = Math.max(1, Math.ceil(rankedStudents.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return rankedStudents.slice(start, start + PAGE_SIZE);
  }, [rankedStudents, safeCurrentPage]);

  // إحصائية سريعة لعدد الطلاب الذين لديهم نقاط (> 0)
  const studentsWithPointsCount = useMemo(() => {
    let count = 0;
    pointsMap.forEach(pts => {
      if (pts > 0) count++;
    });
    return count;
  }, [pointsMap]);

  // فلترة وترتيب سجل الجوائز المسلمة حسب الفرع المختار (الأحدث أولاً)
  const branchGrants = useMemo(() => {
    return rewardGrants
      .filter(g => {
        if (selectedBranchId === 'all') return true;
        const st = studentsMap.get(g.studentId);
        return st?.branchId === selectedBranchId;
      })
      .sort((a, b) => (b.earnedAt || '').localeCompare(a.earnedAt || ''));
  }, [rewardGrants, selectedBranchId, studentsMap]);

  // عدد الجوائز المسلمة لكل جائزة
  const grantCountByReward = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < branchGrants.length; i++) {
      const rId = branchGrants[i].rewardId;
      map.set(rId, (map.get(rId) ?? 0) + 1);
    }
    return map;
  }, [branchGrants]);

  const handleOpenDeliverModal = (student: Student, reward: Reward) => {
    setDeliveryCandidate({ student, reward });
  };

  // Confirm delivery with double-submit guard
  const handleConfirmDeliver = async () => {
    if (!deliveryCandidate || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await deliverReward(deliveryCandidate.student.id, deliveryCandidate.reward.id);
      setDeliveryNotice(`تم تسليم (${deliveryCandidate.reward.title}) للطالب (${deliveryCandidate.student.fullName}) بنجاح، وتوثيق ذلك في سجل الشرف التاريخي وتصفير رصيد النقاط.`);
      setDeliveryCandidate(null);
      setTimeout(() => setDeliveryNotice(null), 6000);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit manual bonus points
  const handleAddBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusStudentId || bonusPoints <= 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addManualPoints(bonusStudentId, bonusPoints, bonusReason.trim() || 'نقاط تشجيعية');
      setIsBonusModalOpen(false);
      setBonusReason('إتقان حفظ وتلاوة الجزء كاملاً بدون أخطاء');
      setDeliveryNotice(`تم منح ${bonusPoints} نقاط تشجيعية للطالب بنجاح.`);
      setTimeout(() => setDeliveryNotice(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Add Reward
  const handleSaveNewReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || newThreshold <= 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addReward({
        title: newTitle.trim(),
        threshold: newThreshold,
        description: newDesc.trim() || 'جائزة تكريمية من المدرسة',
        active: true
      });
      setIsAddRewardOpen(false);
      setNewTitle('');
      setNewThreshold(20);
      setNewDesc('');
      setDeliveryNotice(`تمت إضافة الهدية الجديدة بنجاح إلى سلم الجوائز.`);
      setTimeout(() => setDeliveryNotice(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Edit Reward
  const handleSaveEditReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardToEdit || !editTitle.trim() || editThreshold <= 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await updateReward(rewardToEdit.id, {
        title: editTitle.trim(),
        threshold: editThreshold,
        description: editDesc.trim()
      });
      setRewardToEdit(null);
      setDeliveryNotice(`تم تعديل بيانات الهدية (${editTitle.trim()}) بنجاح.`);
      setTimeout(() => setDeliveryNotice(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedGrants = showAllGrants ? branchGrants : branchGrants.slice(0, 15);

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-base font-bold text-[#4A2F18]">النقاط التحفيزية ومنظومة الجوائز التكريمية</h2>
          <p className="text-xs text-[#8C6D53]">
            احتساب نقطة لكل حصة حضور، وتصفير الرصيد تلقائياً عند تسليم الجائزة وتوثيق السجل
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setIsAddRewardOpen(true)}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#8C6D53]" />
              <span>إضافة هدية</span>
            </button>

            <button
              onClick={() => {
                setBonusStudentId(activeBranchStudents[0]?.id || '');
                setBonusPoints(5);
                setIsBonusModalOpen(true);
              }}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#D8C3AE]" />
              <span>منح نقاط تشجيعية</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Explanatory Banner */}
      <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl overflow-hidden text-xs text-amber-950">
        <button
          type="button"
          onClick={() => setShowInfoBanner(prev => !prev)}
          className="w-full p-3.5 flex items-center justify-between gap-2 text-right cursor-pointer md:cursor-default"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 text-amber-800 font-bold">
              <Info className="w-4 h-4" />
            </div>
            <h4 className="font-bold text-amber-900 text-xs">آلية احتساب النقاط وخانة «إجراء التسليم»</h4>
          </div>
          <span className="md:hidden text-amber-800">
            {showInfoBanner ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showInfoBanner && (
          <div className="px-4 pb-4 pt-0 text-[11px] leading-relaxed text-amber-900/90 border-t border-amber-200/50 md:border-t-0">
            عندما يحضر الطالب الحلقات القرآنية يكتسب نقطة تلقائية مع كل حضور؛ وعند بلوغ مجموع نقاطه الحد المقرر لأي هدية في السلم، تظهر له شارة <strong>«مستحق جائزة!»</strong>.
            <br />
            <strong>خانة «إجراء التسليم»:</strong> عند الضغط على <strong>(تسليم الجائزة)</strong> يتم توثيق الاستلام رسمياً باسم الطالب وتاريخ اليوم والقائم بالتسليم في <strong>سجل الشرف التاريخي</strong>، ويُصفر عداد النقاط النشط ليعود إلى 0 ليبدأ مرحلة تحفيز جديدة.
          </div>
        )}
      </div>

      {deliveryNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{deliveryNotice}</span>
        </div>
      )}

      {/* Rewards Catalog Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-[#4A2F18]">سلم الجوائز والتحفيز المعتمد</h3>
          <span className="text-[11px] text-[#8C6D53]">إجمالي الجوائز: {sortedRewards.length}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {sortedRewards.map(reward => (
            <div key={reward.id} className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-[#B9895B] to-[#4A2F18]" />
              
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-[#F6EEE4] flex items-center justify-center text-[#B9895B]">
                    <Trophy className="w-4 h-4" />
                  </div>
                  
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-[#4A2F18] bg-[#F6EEE4] px-2.5 py-1 rounded-md tabular-nums">
                      {reward.threshold} نقطة
                    </span>
                    
                    {isAdmin && (
                      <>
                        <button
                          onClick={() => {
                            setRewardToEdit(reward);
                            setEditTitle(reward.title);
                            setEditThreshold(reward.threshold);
                            setEditDesc(reward.description);
                          }}
                          title="تعديل الهدية"
                          className="p-1.5 rounded-md hover:bg-[#F6EEE4] text-[#4A2F18] transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {sortedRewards.length > 1 && (
                          <button
                            disabled={isSubmitting}
                            onClick={async () => {
                              if (window.confirm(`هل أنت متأكد من حذف الهدية (${reward.title})؟`)) {
                                setIsSubmitting(true);
                                try {
                                  await deleteReward(reward.id);
                                  setDeliveryNotice(`تم حذف الهدية بنجاح.`);
                                  setTimeout(() => setDeliveryNotice(null), 4000);
                                } finally {
                                  setIsSubmitting(false);
                                }
                              }
                            }}
                            title="حذف الهدية"
                            className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <h4 className="font-bold text-xs text-[#4A2F18]">{reward.title}</h4>
                <p className="text-[11px] text-[#8C6D53] mt-1">{reward.description}</p>
              </div>

              <div className="pt-3 mt-3 border-t border-[#E8DCCF] text-[11px] text-[#8C6D53] flex items-center justify-between">
                <span>تصفير الرصيد عند التسليم</span>
                <span className="text-emerald-700 font-bold">
                  {grantCountByReward.get(reward.id) ?? 0} سُلمت
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard Section with Smart Points Filters */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-[#4A2F18]">
                لوحة شرف وتنافس الطلاب ({rankedStudents.length} من أصل {studentsWithPointsCount} لديهم نقاط)
              </h3>
              <p className="text-[11px] text-[#8C6D53]">
                يتم إخفاء الطلاب أصحاب الرصيد (0) تلقائياً للتركيز على المتفاعلين
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute right-3 top-2.5 text-[#8C6D53]" />
              <input
                type="text"
                placeholder="بحث باسم الطالب..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-3 pr-9 py-2 text-xs rounded-xl border border-[#E8DCCF] bg-[#FFFFFF] w-full sm:w-56"
              />
            </div>
          </div>

          {/* شريط الفلترة بالحد الأدنى للنقاط */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-2 border-t border-[#E8DCCF]/70 text-[11px]">
            <div className="flex items-center gap-1 font-bold text-[#4A2F18] ml-1">
              <Filter className="w-3.5 h-3.5 text-[#8C6D53]" />
              <span>الفلتر:</span>
            </div>

            {[
              { label: 'النشطون (1+)', value: 1 },
              { label: '5+ نقاط', value: 5 },
              { label: '10+ نقاط', value: 10 },
              { label: '20+ نقطة', value: 20 },
              { label: 'الكل (مع 0)', value: 0 },
            ].map(preset => (
              <button
                key={preset.value}
                type="button"
                onClick={() => {
                  setMinPointsFilter(preset.value);
                  setOnlyEligibleFilter(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  minPointsFilter === preset.value && !onlyEligibleFilter
                    ? 'bg-[#4A2F18] text-white shadow-2xs'
                    : 'bg-[#FFFFFF] text-[#6D4C3D] border border-[#E8DCCF] hover:bg-[#EADDCF]'
                }`}
              >
                {preset.label}
              </button>
            ))}

            {/* فلتر المستحقين لجائزة فقط */}
            <button
              type="button"
              onClick={() => setOnlyEligibleFilter(prev => !prev)}
              className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                onlyEligibleFilter
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Gift className="w-3 h-3" />
              <span>المستحقون ({lowestRewardThreshold}+)</span>
            </button>

            {/* إدخال رقم مخصص للحد الأدنى */}
            <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1 rounded-lg border border-[#E8DCCF] sm:mr-auto">
              <span className="text-[#8C6D53] font-bold">حد ≥</span>
              <input
                type="number"
                min="0"
                value={minPointsFilter}
                onChange={(e) => {
                  setMinPointsFilter(Math.max(0, Number(e.target.value)));
                  setOnlyEligibleFilter(false);
                }}
                className="w-11 text-center font-black text-[#4A2F18] tabular-nums focus:outline-hidden bg-[#FBF8F5] rounded px-1"
              />
              <span className="text-[#8C6D53]">نقطة</span>
            </div>
          </div>
        </div>

        {/* Pagination Top Bar */}
        {totalPages > 1 && (
          <div className="px-4 py-2.5 bg-[#FBF8F5] border-b border-[#E8DCCF] flex items-center justify-between text-xs">
            <span className="text-[#8C6D53] font-bold tabular-nums">
              عرض {(safeCurrentPage - 1) * PAGE_SIZE + 1} - {Math.min(safeCurrentPage * PAGE_SIZE, rankedStudents.length)} من {rankedStudents.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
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
                className="px-2.5 py-1 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* CONDITIONAL RENDER: MOBILE CARDS OR DESKTOP TABLE */}
        {isMobileView ? (
          <div className="divide-y divide-[#E8DCCF]">
            {paginatedStudents.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-[#8C6D53]">
                {studentsWithPointsCount === 0
                  ? 'لا يوجد طلاب حصلوا على نقاط بعد (كل الطلاب رصيدهم 0 حالياً).'
                  : 'لا يوجد طلاب يطابقون حد النقاط أو البحث المحدد.'}
              </div>
            ) : (
              paginatedStudents.map((student, idx) => {
                const globalRank = (safeCurrentPage - 1) * PAGE_SIZE + idx;
                const currentPoints = pointsMap.get(student.id) ?? 0;
                const eligibleReward = [...sortedRewards]
                  .reverse()
                  .find(r => currentPoints >= r.threshold);
                const nextReward =
                  sortedRewards.find(r => r.threshold > currentPoints) ||
                  sortedRewards[sortedRewards.length - 1];
                const targetPoints = nextReward ? nextReward.threshold : 20;
                const progressPct = Math.min(100, Math.round((currentPoints / targetPoints) * 100));

                return (
                  <div key={student.id} className="p-3.5 space-y-2.5 bg-white">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs tabular-nums shrink-0 ${
                          globalRank === 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' :
                          globalRank === 1 ? 'bg-slate-100 text-slate-800 border border-slate-300' :
                          globalRank === 2 ? 'bg-orange-100 text-orange-900 border border-orange-300' :
                          'bg-[#F6EEE4] text-[#8C6D53]'
                        }`}>
                          {globalRank + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="font-extrabold text-xs text-[#4A2F18] block truncate">
                            {student.fullName}
                          </span>
                          <span className="text-[10px] text-[#8C6D53] block">{student.grade}</span>
                        </div>
                      </div>

                      <div className="px-2.5 py-1 rounded-xl bg-[#F6EEE4] border border-[#E8DCCF] text-center shrink-0">
                        <span className="text-sm font-black text-[#4A2F18] tabular-nums">{currentPoints}</span>
                        <span className="text-[10px] text-[#8C6D53] mr-1 font-bold">نقطة</span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="bg-[#FBF8F5] p-2.5 rounded-xl border border-[#E8DCCF]/70">
                      <div className="flex items-center justify-between text-[10px] text-[#8C6D53] mb-1">
                        <span>الهدف: {nextReward?.title.split('(')[0]}</span>
                        <span className="tabular-nums font-bold text-[#4A2F18]">{currentPoints}/{targetPoints}</span>
                      </div>
                      <div className="w-full bg-[#E8DCCF] h-2 rounded-full overflow-hidden">
                        <div 
                          style={{ width: `${progressPct}%` }}
                          className="bg-[#B9895B] h-full rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>

                    {eligibleReward ? (
                      <div className="flex flex-col gap-2 pt-0.5">
                        <div className="flex items-center justify-between text-[11px] bg-amber-50 border border-amber-200 text-amber-900 px-2.5 py-1.5 rounded-lg font-bold">
                          <span className="flex items-center gap-1">
                            <Gift className="w-3.5 h-3.5 text-amber-600" />
                            <span>مستحق: {eligibleReward.title}</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenDeliverModal(student, eligibleReward)}
                          className="w-full py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Gift className="w-4 h-4 text-[#D8C3AE]" />
                          <span>تسليم الجائزة الآن وتصفير النقاط</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#8C6D53] text-left">
                        متبقي {Math.max(0, targetPoints - currentPoints)} نقطة للهدية القادمة
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E8DCCF] text-[#8C6D53] font-bold">
                  <th className="py-3 px-4">الترتيب</th>
                  <th className="py-3 px-4">الطالب</th>
                  <th className="py-3 px-3">الرصيد الحالي</th>
                  <th className="py-3 px-3">التقدم نحو الجائزة القادمة</th>
                  <th className="py-3 px-3">حالة الاستحقاق</th>
                  <th className="py-3 px-4 text-center">إجراء التسليم (تسليم الجائزة)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCCF]">
                {paginatedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#8C6D53]">
                      {studentsWithPointsCount === 0
                        ? 'لا يوجد طلاب حصلوا على نقاط بعد (كل الطلاب رصيدهم 0 حالياً).'
                        : 'لا يوجد طلاب يطابقون حد النقاط أو البحث المحدد.'}
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((student, idx) => {
                    const globalRank = (safeCurrentPage - 1) * PAGE_SIZE + idx;
                    const currentPoints = pointsMap.get(student.id) ?? 0;
                    const eligibleReward = [...sortedRewards]
                      .reverse()
                      .find(r => currentPoints >= r.threshold);
                    const nextReward =
                      sortedRewards.find(r => r.threshold > currentPoints) ||
                      sortedRewards[sortedRewards.length - 1];
                    const targetPoints = nextReward ? nextReward.threshold : 20;
                    const progressPct = Math.min(100, Math.round((currentPoints / targetPoints) * 100));

                    return (
                      <tr key={student.id} className="hover:bg-[#FDFBF9] transition">
                        
                        <td className="py-3 px-4">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] tabular-nums ${
                            globalRank === 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' :
                            globalRank === 1 ? 'bg-slate-100 text-slate-800' :
                            globalRank === 2 ? 'bg-orange-100 text-orange-900' :
                            'bg-[#F6EEE4] text-[#8C6D53]'
                          }`}>
                            {globalRank + 1}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-bold text-[#4A2F18] block">{student.fullName}</span>
                          <span className="text-[10px] text-[#8C6D53]">{student.grade}</span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-sm font-black text-[#4A2F18] tabular-nums">{currentPoints}</span>
                          <span className="text-[10px] text-[#8C6D53] mr-1">نقطة</span>
                        </td>

                        <td className="py-3 px-3 min-w-[160px]">
                          <div className="flex items-center justify-between text-[10px] text-[#8C6D53] mb-1">
                            <span>{nextReward?.title.split('(')[0]}</span>
                            <span className="tabular-nums font-bold">{currentPoints}/{targetPoints}</span>
                          </div>
                          <div className="w-full bg-[#F6EEE4] h-2 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${progressPct}%` }}
                              className="bg-[#B9895B] h-full rounded-full transition-all duration-300"
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          {eligibleReward ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-md text-[11px] font-black">
                              <Gift className="w-3.5 h-3.5 text-amber-600" />
                              <span>مستحق: {eligibleReward.title}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#8C6D53]">
                              متبقي {Math.max(0, targetPoints - currentPoints)} نقطة للهدية القادمة
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center">
                          {eligibleReward ? (
                            <button
                              onClick={() => handleOpenDeliverModal(student, eligibleReward)}
                              className="px-3 py-1.5 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1 mx-auto"
                            >
                              <Gift className="w-3.5 h-3.5 text-[#D8C3AE]" />
                              <span>تسليم الجائزة الآن</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#8C6D53]">—</span>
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
        {totalPages > 1 && (
          <div className="px-4 py-3 bg-[#FBF8F5] border-t border-[#E8DCCF] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
            <span className="font-bold text-[#4A2F18] tabular-nums">
              صفحة {safeCurrentPage} من {totalPages}
            </span>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E8DCCF] bg-white text-[#4A2F18] font-bold disabled:opacity-40 hover:bg-[#F6EEE4] transition cursor-pointer flex items-center gap-1"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Delivered Grants History */}
      <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-[#4A2F18]">
            سجل الشرف والجوائز المسلمة تاريخياً ({branchGrants.length})
          </h3>
        </div>
        <div className="divide-y divide-[#E8DCCF]">
          {displayedGrants.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#8C6D53]">
              لم يتم تسليم جوائز بعد.
            </div>
          ) : (
            displayedGrants.map(grant => {
              const student = studentsMap.get(grant.studentId);
              return (
                <div key={grant.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold text-[#4A2F18] block">{student?.fullName || 'طالب غير محدد'}</span>
                      <span className="text-[11px] text-[#8C6D53]">
                        الجائزة: <strong>{grant.rewardTitle}</strong> ({grant.pointsCost} نقطة)
                      </span>
                    </div>
                  </div>

                  <div className="sm:text-left text-[11px] text-[#8C6D53] pr-11 sm:pr-0">
                    <div className="font-bold text-[#4A2F18] tabular-nums">تاريخ التسليم: {grant.earnedAt}</div>
                    <div>المسؤول: {grant.deliveredBy || 'إدارة المدرسة'}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {branchGrants.length > 15 && (
          <div className="pt-3 border-t border-[#E8DCCF] text-center">
            <button
              type="button"
              onClick={() => setShowAllGrants(prev => !prev)}
              className="px-4 py-1.5 rounded-lg bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] text-xs font-bold cursor-pointer"
            >
              {showAllGrants ? 'عرض أحدث 15 فقط' : `عرض السجل بالكامل (${branchGrants.length})`}
            </button>
          </div>
        )}
      </div>

      {/* MODAL 1: ADD NEW REWARD */}
      {isAddRewardOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">إضافة هدية / مكافأة جديدة لسلم الجوائز</h3>
              <button onClick={() => setIsAddRewardOpen(false)} disabled={isSubmitting} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNewReward} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">اسم الجائزة / الهدية:</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مصحف التهجد الفاخر، ساعة حائط الأذان..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">عدد النقاط المطلوبة للاستحقاق:</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newThreshold}
                  onChange={(e) => setNewThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">وصف الجائزة أو الهدف التشجيعي:</label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="وصف مختصر للهدية..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsAddRewardOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'جارٍ الإضافة...' : 'إضافة الجائزة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT REWARD */}
      {rewardToEdit && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">تعديل بيانات الهدية والمكافأة</h3>
              <button onClick={() => setRewardToEdit(null)} disabled={isSubmitting} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditReward} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">اسم الجائزة / الهدية:</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">عدد النقاط المطلوبة للاستحقاق:</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={editThreshold}
                  onChange={(e) => setEditThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">وصف الجائزة:</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setRewardToEdit(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'جارٍ الحفظ...' : 'حفظ التعديل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CONFIRM REWARD DELIVERY */}
      {deliveryCandidate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-amber-300 shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-800 shrink-0">
                <Gift className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#4A2F18]">تأكيد تسليم الجائزة وتصفير الرصيد</h3>
                <p className="text-[11px] text-[#8C6D53]">توثيق واقعة التسليم الرسمي للطالب</p>
              </div>
            </div>

            <div className="p-3 bg-[#F6EEE4] rounded-xl border border-[#E8DCCF] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#8C6D53]">الطالب المكرم:</span>
                <span className="font-bold text-[#4A2F18]">{deliveryCandidate.student.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C6D53]">الجائزة المستحقة:</span>
                <span className="font-black text-amber-900">{deliveryCandidate.reward.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C6D53]">تكلفة النقاط المخصومة:</span>
                <span className="font-black tabular-nums text-red-700">-{deliveryCandidate.reward.threshold} نقطة</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-[#E8DCCF] text-[11px]">
                <span className="text-[#8C6D53]">رصيد النقاط بعد التسليم:</span>
                <span className="font-bold text-emerald-800">0 نقطة (يبدأ دورة جديدة)</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8DCCF]">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeliveryCandidate(null)}
                className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDeliver}
                className="px-5 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-200" />
                <span>{isSubmitting ? 'جارٍ التسليم...' : 'تأكيد التسليم وتصفير الرصيد'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: MANUAL BONUS POINTS */}
      {isBonusModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">منح نقاط تشجيعية يدوية (بقرار المدير)</h3>
              <button onClick={() => setIsBonusModalOpen(false)} disabled={isSubmitting} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddBonusPoints} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">الطالب:</label>
                <SearchableSelect
                  options={studentSelectOptions}
                  value={bonusStudentId}
                  onChange={setBonusStudentId}
                  placeholder="اختر الطالب المستحق..."
                  searchPlaceholder="ابحث باسم الطالب..."
                  emptyMessage="لا يوجد طالب مطابق"
                  buttonClassName="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] text-[#4A2F18] font-bold hover:border-[#B9895B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">عدد النقاط الإضافية:</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={bonusPoints}
                  onChange={(e) => setBonusPoints(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5] font-black tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A2F18] mb-1">سبب المنح / الإنجاز:</label>
                <input
                  type="text"
                  required
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                  placeholder="مثال: إتقان التجويد، المشاركة في مسابقة القرآن..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E8DCCF] bg-[#FBF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DCCF]">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsBonusModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'جارٍ الإضافة...' : 'إضافة النقاط'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
