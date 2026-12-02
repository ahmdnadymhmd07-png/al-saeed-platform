import React, { useState, useMemo } from 'react';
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
  Filter
} from 'lucide-react';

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

  const [searchQuery, setSearchQuery] = useState('');
  // الافتراضي = 1 (يعني يخفي اللي نقاطهم 0 تلقائياً ويظهر بس اللي بدأ يجمع نقاط)
  const [minPointsFilter, setMinPointsFilter] = useState<number>(1);
  const [onlyEligibleFilter, setOnlyEligibleFilter] = useState<boolean>(false);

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

  // خيارات الطلاب للبحث السريع في نافذة النقاط التشجيعية (يعرض كل طلاب الفرع النشطين حتى لو رصيدهم 0)
  const studentSelectOptions: SearchableSelectOption[] = useMemo(() => {
    return activeBranchStudents.map(s => ({
      value: s.id,
      label: s.fullName,
      subLabel: `${s.grade} • الرصيد الحالي: ${getStudentPoints(s.id)} نقطة`
    }));
  }, [activeBranchStudents, getStudentPoints]);

  // فلترة الجدول: بالبحث + بالحد الأدنى للنقاط + بالمستحقين للجوائز + الترتيب التنازلي
  const rankedStudents = useMemo(() => {
    const filtered = activeBranchStudents.filter(s => {
      const pts = getStudentPoints(s.id);

      // فلتر الحد الأدنى للنقاط (الافتراضي 1 لإخفاء أصحاب النقاط الصفرية)
      if (pts < minPointsFilter) return false;

      // فلتر المستحقين لجائزة فقط
      if (onlyEligibleFilter && pts < lowestRewardThreshold) return false;

      // فلتر البحث بالاسم
      if (searchQuery.trim()) {
        return s.fullName.toLowerCase().includes(searchQuery.toLowerCase());
      }
      return true;
    });
    return [...filtered].sort((a, b) => getStudentPoints(b.id) - getStudentPoints(a.id));
  }, [activeBranchStudents, searchQuery, minPointsFilter, onlyEligibleFilter, lowestRewardThreshold, getStudentPoints]);

  // إحصائية سريعة لعدد الطلاب الذين لديهم نقاط (> 0)
  const studentsWithPointsCount = useMemo(() => {
    return activeBranchStudents.filter(s => getStudentPoints(s.id) > 0).length;
  }, [activeBranchStudents, getStudentPoints]);

  // فلترة سجل الجوائز المسلمة حسب الفرع المختار
  const branchGrants = useMemo(() => {
    return rewardGrants.filter(g => {
      if (selectedBranchId === 'all') return true;
      const st = students.find(s => s.id === g.studentId);
      return st?.branchId === selectedBranchId;
    });
  }, [rewardGrants, selectedBranchId, students]);

  // Handle open deliver modal
  const handleOpenDeliverModal = (student: Student, reward: Reward) => {
    setDeliveryCandidate({ student, reward });
  };

  // Confirm delivery
  const handleConfirmDeliver = async () => {
    if (!deliveryCandidate) return;
    await deliverReward(deliveryCandidate.student.id, deliveryCandidate.reward.id);
    setDeliveryNotice(`تم تسليم (${deliveryCandidate.reward.title}) للطالب (${deliveryCandidate.student.fullName}) بنجاح، وتوثيق ذلك في سجل الشرف التاريخي وتصفير رصيد النقاط.`);
    setDeliveryCandidate(null);
    setTimeout(() => setDeliveryNotice(null), 6000);
  };

  // Submit manual bonus points
  const handleAddBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusStudentId || bonusPoints <= 0) return;
    await addManualPoints(bonusStudentId, bonusPoints, bonusReason.trim() || 'نقاط تشجيعية');
    setIsBonusModalOpen(false);
    setBonusReason('إتقان حفظ وتلاوة الجزء كاملاً بدون أخطاء');
    setDeliveryNotice(`تم منح ${bonusPoints} نقاط تشجيعية للطالب بنجاح.`);
    setTimeout(() => setDeliveryNotice(null), 4000);
  };

  // Submit Add Reward
  const handleSaveNewReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || newThreshold <= 0) return;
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
  };

  // Submit Edit Reward
  const handleSaveEditReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardToEdit || !editTitle.trim() || editThreshold <= 0) return;
    await updateReward(rewardToEdit.id, {
      title: editTitle.trim(),
      threshold: editThreshold,
      description: editDesc.trim()
    });
    setRewardToEdit(null);
    setDeliveryNotice(`تم تعديل بيانات الهدية (${editTitle.trim()}) بنجاح.`);
    setTimeout(() => setDeliveryNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#4A2F18]">النقاط التحفيزية ومنظومة الجوائز التكريمية</h2>
          <p className="text-xs text-[#8C6D53]">
            احتساب نقطة لكل حصة حضور، وتصفير الرصيد تلقائياً عند تسليم الجائزة وتوثيق السجل
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAddRewardOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#F6EEE4] hover:bg-[#EADDCF] text-[#4A2F18] rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#8C6D53]" />
              <span>إضافة هدية / مكافأة جديدة</span>
            </button>

            <button
              onClick={() => {
                setBonusStudentId(activeBranchStudents[0]?.id || '');
                setBonusPoints(5);
                setIsBonusModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#4A2F18] hover:bg-[#382312] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#D8C3AE]" />
              <span>منح نقاط تشجيعية يدوية</span>
            </button>
          </div>
        )}
      </div>

      {/* Explanatory Banner */}
      <div className="bg-amber-50/70 border border-amber-200/80 p-4 rounded-2xl flex items-start gap-3.5 text-xs text-amber-950">
        <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-800 font-bold">
          <Info className="w-4 h-4" />
        </div>
        <div className="space-y-1">
          <h4 className="font-bold text-amber-900 text-xs">ما هي خانة «إجراء التسليم»؟</h4>
          <p className="text-[11px] leading-relaxed text-amber-900/90">
            عندما يحضر الطالب الحلقات القرآنية يكتسب نقطة تلقائية مع كل حضور؛ وعند بلوغ مجموع نقاطه الحد المقرر لأي هدية في السلم (مثال: 20 نقطة لمصحف، 40 نقطة لساعة)، تظهر له شارة <strong>«مستحق جائزة!»</strong>.
            <br />
            <strong>خانة «إجراء التسليم»:</strong> هي العملية الميدانية التي يقوم فيها المشرف أو المدير بتسليم الجائزة العينية للطالب باليد. وعند الضغط على زر <strong>(تسليم الجائزة)</strong>:
            يتم توثيق الاستلام رسمياً باسم الطالب وتاريخ اليوم والقائم بالتسليم في <strong>سجل الشرف التاريخي</strong>، ويُصفر عداد النقاط النشط ليعود إلى 0 ليبدأ الطالب مرحلة تحفيز جديدة نحو الجائزة التالية.
          </p>
        </div>
      </div>

      {deliveryNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>{deliveryNotice}</span>
        </div>
      )}

      {/* Rewards Catalog Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-[#4A2F18]">سلم الجوائز والتحفيز المعتمد</h3>
          <span className="text-[11px] text-[#8C6D53]">إجمالي الجوائز المعرفة: {sortedRewards.length}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sortedRewards.map(reward => (
            <div key={reward.id} className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E8DCCF] shadow-2xs relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-[#B9895B] to-[#4A2F18]" />
              
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-[#F6EEE4] flex items-center justify-center text-[#B9895B]">
                    <Trophy className="w-4 h-4" />
                  </div>
                  
                  <div className="flex items-center gap-2">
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
                          className="p-1 rounded-md hover:bg-[#F6EEE4] text-[#4A2F18] transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {sortedRewards.length > 1 && (
                          <button
                            onClick={async () => {
                              if (window.confirm(`هل أنت متأكد من حذف الهدية (${reward.title})؟`)) {
                                await deleteReward(reward.id);
                                setDeliveryNotice(`تم حذف الهدية بنجاح.`);
                                setTimeout(() => setDeliveryNotice(null), 4000);
                              }
                            }}
                            title="حذف الهدية"
                            className="p-1 rounded-md hover:bg-red-50 text-red-600 transition cursor-pointer"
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
                  {branchGrants.filter(g => g.rewardId === reward.id).length} سُلمت
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard Table with Smart Points Filters */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8DCCF] overflow-hidden shadow-2xs">
        <div className="p-4 bg-[#F6EEE4] border-b border-[#E8DCCF] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-[#4A2F18]">
                لوحة شرف وتنافس الطلاب ({rankedStudents.length} من أصل {studentsWithPointsCount} لديهم نقاط)
              </h3>
              <p className="text-[11px] text-[#8C6D53]">
                يتم إخفاء الطلاب أصحاب الرصيد (0) تلقائياً للتركيز على المتفاعلين، ويمكنك الفلترة بأي حد للنقاط
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute right-3 top-2 text-[#8C6D53]" />
              <input
                type="text"
                placeholder="بحث باسم الطالب..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-3 pr-9 py-1.5 text-xs rounded-lg border border-[#E8DCCF] bg-[#FFFFFF] w-full sm:w-56"
              />
            </div>
          </div>

          {/* شريط الفلترة بالحد الأدنى للنقاط */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8DCCF]/70 text-[11px]">
            <div className="flex items-center gap-1 font-bold text-[#4A2F18] ml-1">
              <Filter className="w-3.5 h-3.5 text-[#8C6D53]" />
              <span>حد النقاط:</span>
            </div>

            {[
              { label: 'النشطون فقط (1+ نقطة)', value: 1 },
              { label: '5+ نقاط', value: 5 },
              { label: '10+ نقاط', value: 10 },
              { label: '20+ نقطة', value: 20 },
              { label: 'كل الطلاب (بمن فيهم 0)', value: 0 },
            ].map(preset => (
              <button
                key={preset.value}
                type="button"
                onClick={() => {
                  setMinPointsFilter(preset.value);
                  setOnlyEligibleFilter(false);
                }}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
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
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                onlyEligibleFilter
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Gift className="w-3 h-3" />
              <span>المستحقون لجائزة فقط ({lowestRewardThreshold}+)</span>
            </button>

            {/* إدخال رقم مخصص للحد الأدنى */}
            <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1 rounded-lg border border-[#E8DCCF] mr-auto">
              <span className="text-[#8C6D53] font-bold">حد مخصص ≥</span>
              <input
                type="number"
                min="0"
                value={minPointsFilter}
                onChange={(e) => {
                  setMinPointsFilter(Math.max(0, Number(e.target.value)));
                  setOnlyEligibleFilter(false);
                }}
                className="w-12 text-center font-black text-[#4A2F18] tabular-nums focus:outline-hidden bg-[#FBF8F5] rounded px-1"
              />
              <span className="text-[#8C6D53]">نقطة</span>
            </div>
          </div>
        </div>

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
              {rankedStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#8C6D53]">
                    {studentsWithPointsCount === 0
                      ? 'لا يوجد طلاب حصلوا على نقاط بعد (كل الطلاب رصيدهم 0 حالياً).'
                      : 'لا يوجد طلاب يطابقون حد النقاط أو البحث المحدد.'}
                  </td>
                </tr>
              ) : (
                rankedStudents.map((student, idx) => {
                  const currentPoints = getStudentPoints(student.id);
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
                          idx === 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' :
                          idx === 1 ? 'bg-slate-100 text-slate-800' :
                          idx === 2 ? 'bg-orange-100 text-orange-900' :
                          'bg-[#F6EEE4] text-[#8C6D53]'
                        }`}>
                          {idx + 1}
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
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-md text-[11px] font-black animate-pulse">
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
      </div>

      {/* Delivered Grants History */}
      <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#E8DCCF] shadow-2xs">
        <h3 className="text-xs font-bold text-[#4A2F18] mb-3">سجل الشرف والجوائز المسلمة تاريخياً (محفوظ بالكامل)</h3>
        <div className="divide-y divide-[#E8DCCF]">
          {branchGrants.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#8C6D53]">
              لم يتم تسليم جوائز بعد.
            </div>
          ) : (
            branchGrants.map(grant => {
              const student = students.find(s => s.id === grant.studentId);
              return (
                <div key={grant.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold text-[#4A2F18] block">{student?.fullName}</span>
                      <span className="text-[11px] text-[#8C6D53]">
                        الجائزة: <strong>{grant.rewardTitle}</strong> ({grant.pointsCost} نقطة)
                      </span>
                    </div>
                  </div>

                  <div className="text-left text-[11px] text-[#8C6D53]">
                    <div className="font-bold text-[#4A2F18]">تاريخ التسليم: {grant.earnedAt}</div>
                    <div>المسؤول: {grant.deliveredBy || 'إدارة المدرسة'}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* MODAL 1: ADD NEW REWARD */}
      {isAddRewardOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#E8DCCF] shadow-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8DCCF] pb-3">
              <h3 className="font-bold text-sm text-[#4A2F18]">إضافة هدية / مكافأة جديدة لسلم الجوائز</h3>
              <button onClick={() => setIsAddRewardOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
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
                  onClick={() => setIsAddRewardOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer"
                >
                  إضافة الجائزة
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
              <button onClick={() => setRewardToEdit(null)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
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
                  onClick={() => setRewardToEdit(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer"
                >
                  حفظ التعديل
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
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-800">
                <Gift className="w-5 h-5 text-amber-700 animate-bounce" />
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
                onClick={() => setDeliveryCandidate(null)}
                className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDeliver}
                className="px-5 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-200" />
                <span>تأكيد التسليم وتصفير الرصيد</span>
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
              <button onClick={() => setIsBonusModalOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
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
                  onClick={() => setIsBonusModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6D4C3D] hover:bg-[#F6EEE4] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#4A2F18] hover:bg-[#382312] rounded-lg cursor-pointer"
                >
                  إضافة النقاط
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
