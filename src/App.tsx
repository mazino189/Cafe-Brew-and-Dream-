import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BrewAndDreamReviewGenerator,
  calculateBaseIngredientCost,
  CraftedStepLog,
  DrinkRecipeModel,
  EvaluationOutput,
  FlavorProfile,
  getLedgerAverageSatisfaction,
  getLedgerClosingCash,
  getLedgerNetProfit,
  IngredientModel,
  MachineMaintenanceEngine,
  NPCPersonalityModel,
  NPCSatisfactionCalculator,
  ReviewPostData,
  ShiftLedger,
  ShiftType,
} from './core/engines';
import {
  DramaChoice,
  DramaEventDefinition,
  INITIAL_INGREDIENTS,
  INITIAL_RECIPES,
  INITIAL_REVIEWS,
  INITIAL_UPGRADES,
  NPC_ARCHETYPES,
  SCRIPTED_DRAMA_EVENTS,
  SHOP_THEMES,
  StartupConfig,
  UpgradeItem,
} from './core/data';
import { Cafe3DScene } from './cafe3d/Cafe3DScene';
import { ServedResult3D } from './cafe3d/types';
import {
  createInitialCityState,
  formatCityClock,
  launchCityEvent,
  loadGameFromLocalStorage,
  migrateSavePayload,
  purchaseFromCityBusiness,
  saveGameToLocalStorage,
  stepCitySimulation,
} from './city/citySimulation';
import {
  BUILDING_BY_ID,
  CITY_SAVE_VERSION,
  getArchetypeForCitizen,
} from './city/cityWorldData';
import { recordBrewDreamVisit } from './city/npcSocialAndBusiness';
import { CitySimulationState } from './city/types';
import { City3DViewport } from './city3d/City3DViewport';
import { CityPanels, CitySubView } from './components/CityPanels';

interface ActiveOrderTicket {
  ticketId: string;
  orderNumber: string;
  npc: NPCPersonalityModel;
  recipeId: string;
  size: 'M' | 'L';
  sugarNote: string;
  iceNote: string;
  waitSeconds: number;
  extraItemIds: string[];
}

type NavTab =
  | 'city-3d'
  | 'city-hub'
  | 'pos-counter'
  | 'cafe-3d'
  | 'barista-station'
  | 'drink-recipes'
  | 'inventory-storage'
  | 'shop-upgrades'
  | 'customer-reviews'
  | 'shift-ledger';

const SHIFT_METADATA: Record<
  ShiftType,
  { label: string; timeRange: string; weatherIcon: string; subtitle: string; next: ShiftType }
> = {
  [ShiftType.Morning]: {
    label: 'Ca Sáng',
    timeRange: '07:30 - 11:30',
    weatherIcon: 'sunny',
    subtitle: 'Cao điểm sáng • Khách văn phòng & Khách quen',
    next: ShiftType.NoonRush,
  },
  [ShiftType.NoonRush]: {
    label: 'Ca Trưa',
    timeRange: '11:30 - 14:00',
    weatherIcon: 'light_mode',
    subtitle: 'Giờ cao điểm trưa • Mang đi & Giải khát nhanh',
    next: ShiftType.Afternoon,
  },
  [ShiftType.Afternoon]: {
    label: 'Ca Chiều',
    timeRange: '14:00 - 18:00',
    weatherIcon: 'partly_cloudy_day',
    subtitle: 'Không gian học tập & Làm việc yên tĩnh',
    next: ShiftType.AfternoonEvening,
  },
  [ShiftType.AfternoonEvening]: {
    label: 'Ca Tối',
    timeRange: '18:00 - 22:00',
    weatherIcon: 'nights_stay',
    subtitle: 'Đêm nhạc Acoustic & Hẹn hò phố cổ',
    next: ShiftType.Morning,
  },
};

function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export function App() {
  // 1. Startup & Global Shop State
  const [startupConfig, setStartupConfig] = useState<StartupConfig>({
    capitalTier: 'Medium100M',
    capitalVND: 12450000,
    scoreMultiplier: 1.5,
    modelType: 'SmallCafe',
    modelName: 'Tiệm Cà Phê Phố Cổ',
    dailyRentVND: 250000,
    seatingCapacity: 10,
    themeId: 'theme_traditional',
    themeName: 'Cà Phê Phố Cổ Truyền Thống',
  });
  const [showStartupModal, setShowStartupModal] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<NavTab>('city-3d');
  const [citySubView, setCitySubView] = useState<CitySubView>('map');
  const [cityToast, setCityToast] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [currentShift, setCurrentShift] = useState<ShiftType>(ShiftType.Morning);
  const [cashVND, setCashVND] = useState<number>(12450000);
  const [reputationScore, setReputationScore] = useState<number>(88.0); // 0..100
  const [occupiedTables, setOccupiedTables] = useState<number>(6);

  // 2. Subsystems: Ingredients, Recipes, Upgrades, Reviews
  const [ingredients, setIngredients] = useState<Record<string, IngredientModel>>(INITIAL_INGREDIENTS);
  const [recipes, setRecipes] = useState<DrinkRecipeModel[]>(INITIAL_RECIPES);
  const [upgrades, setUpgrades] = useState<UpgradeItem[]>(INITIAL_UPGRADES);
  const [reviews, setReviews] = useState<ReviewPostData[]>(INITIAL_REVIEWS);
  const [reviewFilter, setReviewFilter] = useState<'all' | '5star' | 'low'>('all');

  // 3. Machine & Barista Station State
  const [dailyMachineCycles, setDailyMachineCycles] = useState<number>(14);
  const [machineCondition01, setMachineCondition01] = useState<number>(0.92);
  const [stepAmounts, setStepAmounts] = useState<Record<number, number>>({});
  const [selectedSweetnessMod, setSelectedSweetnessMod] = useState<'less' | 'normal' | 'more'>('normal');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'vietqr'>('cash');
  const [lastServedResult, setLastServedResult] = useState<ServedResult3D | null>(null);

  // 4. Shift Ledger History
  const [currentLedger, setCurrentLedger] = useState<ShiftLedger>({
    shiftName: 'Ca Sáng (07:30 - 11:30)',
    shiftType: ShiftType.Morning,
    day: 1,
    openingCash: 12000000,
    cashRevenue: 580000,
    rawMaterialExpenses: 130000,
    overheadExpenses: 0,
    ordersCompleted: 18,
    ordersFailed: 0,
    totalSatisfactionSum: 1620,
  });
  const [pastLedgers, setPastLedgers] = useState<ShiftLedger[]>([]);

  // 5. Drama Event Modal State
  const [activeDrama, setActiveDrama] = useState<DramaEventDefinition | null>(null);
  const [dramaOutcome, setDramaOutcome] = useState<DramaChoice | null>(null);

  // 6. Active POS Order Queue
  const [orderQueue, setOrderQueue] = useState<ActiveOrderTicket[]>([
    {
      ticketId: 't_1',
      orderNumber: '#ORD-0142',
      npc: NPC_ARCHETYPES[0], // Chị Hạnh
      recipeId: 'recipe_cf_suada',
      size: 'L',
      sugarNote: 'Ít ngọt (50%)',
      iceNote: 'Nhiều đá • Mang đi',
      waitSeconds: 30,
      extraItemIds: [],
    },
    {
      ticketId: 't_2',
      orderNumber: '#ORD-0143',
      npc: NPC_ARCHETYPES[1], // Minh Khoa
      recipeId: 'recipe_bac_xiu',
      size: 'M',
      sugarNote: 'Ngọt chuẩn (100%)',
      iceNote: 'Đá vừa • Ngồi tại quán',
      waitSeconds: 18,
      extraItemIds: ['recipe_croissant'],
    },
    {
      ticketId: 't_3',
      orderNumber: '#ORD-0144',
      npc: NPC_ARCHETYPES[2], // Chú Sáu
      recipeId: 'recipe_cf_den_phin',
      size: 'M',
      sugarNote: 'Không đường',
      iceNote: 'Pha đậm giọt chậm',
      waitSeconds: 10,
      extraItemIds: [],
    },
  ]);
  const [selectedTicketId, setSelectedTicketId] = useState<string>('t_1');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'all' | 'coffee' | 'tea' | 'specialty' | 'bakery'>('all');
  const [menuSearchQuery, setMenuSearchQuery] = useState<string>('');

  // 7. Living Mini City Simulation State (Restored from versioned LocalStorage if present)
  const initialSave = useMemo(() => loadGameFromLocalStorage(), []);
  const cityStateRef = useRef<CitySimulationState>(
    initialSave?.cityState ?? createInitialCityState(12450000)
  );
  const [cityState, setCityState] = useState<CitySimulationState>(() => cityStateRef.current);

  useEffect(() => {
    if (!initialSave?.shopSnapshot) return;
    const snap = initialSave.shopSnapshot;
    setCashVND(snap.cashVND);
    setReputationScore(snap.reputationScore);
    setCurrentDay(snap.currentDay);
    setCurrentShift(snap.currentShift);
    setIngredients((prev) => {
      const next = { ...prev };
      for (const [id, rem] of Object.entries(snap.ingredientsRemaining)) {
        if (next[id]) next[id] = { ...next[id], remainingUnits: rem };
      }
      return next;
    });
    setUpgrades((prev) =>
      prev.map((u) => ({
        ...u,
        isPurchased: snap.purchasedUpgradeIds.includes(u.id) || u.isPurchased,
      }))
    );
  }, [initialSave]);

  const showNotice = (msg: string) => {
    setCityToast(msg);
  };

  // Derived shop stats from upgrades + city cleanliness
  const shopModifiers = useMemo(() => {
    const cityCleanBonus = (cityState.services.cleanlinessScore - 85) * 0.003;
    let hygiene = 0.84 + cityCleanBonus;
    let ambiance =
      SHOP_THEMES.find((t) => t.id === startupConfig.themeId)?.ambianceBonus ?? 0.86;
    let attitude = 0.88;
    let speedBonus = 0;
    let maintenanceBonus = 0;
    let staffSalaryPerShift = 0;

    for (const upg of upgrades) {
      if (upg.isPurchased) {
        hygiene += upg.hygieneBoost ?? 0;
        ambiance += upg.ambianceBoost ?? 0;
        attitude += upg.attitudeBoost ?? 0;
        speedBonus += upg.speedBonusSeconds ?? 0;
        maintenanceBonus += upg.maintenanceBoost ?? 0;
        staffSalaryPerShift += upg.dailySalaryVND ?? 0;
      }
    }

    return {
      hygieneScore01: Math.min(1, Math.max(0.4, hygiene)),
      ambianceScore01: Math.min(1, ambiance),
      attitudeScore01: Math.min(1, attitude),
      speedBonusSeconds: speedBonus,
      maintenanceBonus,
      staffSalaryPerShift,
    };
  }, [upgrades, startupConfig.themeId, cityState.services.cleanlinessScore]);

  // Selected Ticket & Recipe
  const selectedTicket = useMemo(
    () => orderQueue.find((t) => t.ticketId === selectedTicketId) ?? orderQueue[0] ?? null,
    [orderQueue, selectedTicketId]
  );

  const selectedRecipe = useMemo(() => {
    if (!selectedTicket) return recipes[0];
    return recipes.find((r) => r.recipeId === selectedTicket.recipeId) ?? recipes[0];
  }, [selectedTicket, recipes]);

  // Sync default crafting slider amounts whenever selected recipe changes
  useEffect(() => {
    if (!selectedRecipe) return;
    const defaults: Record<number, number> = {};
    selectedRecipe.craftingSteps.forEach((step, idx) => {
      defaults[idx] = step.targetAmount;
    });
    setStepAmounts(defaults);
    if (selectedTicket?.sugarNote.includes('Ít ngọt')) {
      setSelectedSweetnessMod('less');
    } else {
      setSelectedSweetnessMod('normal');
    }
  }, [selectedRecipe, selectedTicket?.ticketId]);

  // Live Customer Patience Timer Loop (ticks every 1 second unless paused or modal open)
  useEffect(() => {
    if (isPaused || activeDrama || showStartupModal) return;

    const timer = setInterval(() => {
      setOrderQueue((prev) => {
        const updated: ActiveOrderTicket[] = [];
        let expiredCount = 0;

        for (const ticket of prev) {
          const nextWait = ticket.waitSeconds + 1;
          if (nextWait >= ticket.npc.maxWaitTimeSeconds) {
            expiredCount++;
          } else {
            updated.push({ ...ticket, waitSeconds: nextWait });
          }
        }

        if (expiredCount > 0) {
          setReputationScore((r) => Math.max(0, Number((r - expiredCount * 1.5).toFixed(1))));
          setCurrentLedger((l) => ({
            ...l,
            ordersFailed: l.ordersFailed + expiredCount,
          }));
        }

        return updated;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPaused, activeDrama, showStartupModal]);

  // Spawn new customer helper
  const spawnRandomCustomerOrder = () => {
    const npc = NPC_ARCHETYPES[Math.floor(Math.random() * NPC_ARCHETYPES.length)];
    const favId =
      npc.favoriteRecipeIds[Math.floor(Math.random() * npc.favoriteRecipeIds.length)] ?? 'recipe_cf_suada';
    const orderNum = `#ORD-${Math.floor(150 + Math.random() * 840)}`;
    const newTicket: ActiveOrderTicket = {
      ticketId: `t_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      orderNumber: orderNum,
      npc,
      recipeId: favId,
      size: Math.random() > 0.5 ? 'L' : 'M',
      sugarNote: Math.random() > 0.4 ? 'Ít ngọt (50%)' : 'Ngọt chuẩn (100%)',
      iceNote: Math.random() > 0.5 ? 'Nhiều đá • Mang đi' : 'Đá vừa • Dùng tại quán',
      waitSeconds: 2,
      extraItemIds: Math.random() > 0.7 ? ['recipe_croissant'] : [],
    };
    setOrderQueue((prev) => {
      const next = [...prev, newTicket];
      if (next.length === 1) {
        setSelectedTicketId(newTicket.ticketId);
      }
      return next;
    });
  };

  // Spawn real POS ticket from a specific named Town Resident
  const spawnCitizenOrderAtCafe = (npcId: string) => {
    const cit = cityStateRef.current.citizens[npcId];
    if (!cit) return;
    const npc = getArchetypeForCitizen(cit.archetypeId);
    const favId =
      npc.favoriteRecipeIds[Math.floor(Math.random() * npc.favoriteRecipeIds.length)] ?? 'recipe_cf_suada';
    const orderNum = `#CTY-${Math.floor(100 + Math.random() * 899)}`;
    const ticket: ActiveOrderTicket = {
      ticketId: `t_cit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      orderNumber: orderNum,
      npc: { ...npc, archetypeName: cit.name },
      recipeId: favId,
      size: 'M',
      sugarNote: 'Ngọt chuẩn (100%)',
      iceNote: cityStateRef.current.weather.current === 'Rainy' ? 'Ít đá · Dùng tại quán' : 'Đá vừa · Dùng tại quán',
      waitSeconds: 1,
      extraItemIds: [],
    };
    setOrderQueue((prev) => (prev.length < 7 ? [...prev, ticket] : prev));
  };

  // Continuous City Simulation Loop synced with CityClock, Residents, Vehicles & Auto-Save
  useEffect(() => {
    if (isPaused || activeDrama || showStartupModal) return;

    let uiSyncTicks = 0;
    let autoSaveTicks = 0;
    const timer = setInterval(() => {
      stepCitySimulation(cityStateRef.current, 0.14, {
        onBrewOrderArrived: (cit) => {
          spawnCitizenOrderAtCafe(cit.npcId);
        },
        onShiftChanged: (newShift, newDay) => {
          setCurrentShift(newShift);
          setCurrentDay(newDay);
        },
        onConstructionCompleted: (rec) => {
          showNotice(`Hoàn công ${rec.name}! Công trình đã kết nối vào nhịp sống thành phố.`);
        },
      });

      // Keep Brew & Dream business ledger mirrored to live cash
      const brewBiz = cityStateRef.current.businesses.biz_brew_dream;
      if (brewBiz) {
        brewBiz.cashVND = cashVND;
      }

      uiSyncTicks += 1;
      if (uiSyncTicks >= 2) {
        uiSyncTicks = 0;
        setCityState({ ...cityStateRef.current });
      }

      autoSaveTicks += 1;
      if (autoSaveTicks >= 100) {
        autoSaveTicks = 0;
        saveGameToLocalStorage({
          schemaVersion: CITY_SAVE_VERSION,
          savedAtIso: new Date().toISOString(),
          cityState: cityStateRef.current,
          shopSnapshot: {
            cashVND,
            reputationScore,
            currentDay,
            currentShift,
            ingredientsRemaining: Object.fromEntries(
              Object.entries(ingredients).map(([k, v]) => [k, v.remainingUnits])
            ),
            purchasedUpgradeIds: upgrades.filter((u) => u.isPurchased).map((u) => u.id),
          },
        });
      }
    }, 140);

    return () => clearInterval(timer);
  }, [isPaused, activeDrama, showStartupModal, cashVND, reputationScore, currentDay, currentShift, ingredients, upgrades]);

  // City Interactive Handlers (Buying, Wholesale, Services, Events, Save/Load)
  const handleBuyFromCityBusiness = (
    businessId: string,
    itemId: string,
    quantity: number,
    isWholesale: boolean
  ) => {
    const res = purchaseFromCityBusiness(
      cityStateRef.current,
      businessId,
      itemId,
      quantity,
      isWholesale,
      cashVND
    );
    showNotice(res.message);
    if (!res.ok) return;

    setCashVND((c) => c - res.costVND);
    setCurrentLedger((l) => ({
      ...l,
      rawMaterialExpenses: l.rawMaterialExpenses + res.costVND,
    }));
    if (res.linkedIngredientId && res.unitsAdded) {
      setIngredients((prev) => {
        const ing = prev[res.linkedIngredientId!];
        if (!ing) return prev;
        return {
          ...prev,
          [res.linkedIngredientId!]: {
            ...ing,
            remainingUnits: Math.min(ing.maxCapacity, ing.remainingUnits + res.unitsAdded!),
          },
        };
      });
    }
    setCityState({ ...cityStateRef.current });
  };

  const handleDispatchWaste = () => {
    cityStateRef.current.services.wasteAccumulation = Math.max(
      0,
      cityStateRef.current.services.wasteAccumulation - 55
    );
    cityStateRef.current.services.cleanlinessScore = Math.min(
      100,
      Math.round(100 - cityStateRef.current.services.wasteAccumulation * 0.65)
    );
    cityStateRef.current.services.lastWasteDispatchDay = cityStateRef.current.clock.day;
    setCityState({ ...cityStateRef.current });
    showNotice(
      `Đã điều xe thu gom rác thành phố! Độ sạch khu phố đạt ${cityStateRef.current.services.cleanlinessScore}%.`
    );
  };

  const handleVisitClinic = () => {
    const fee = 35000;
    if (cashVND < fee) {
      showNotice('Không đủ 35.000 đ phí khám sức khỏe tại Trạm Y Tế.');
      return;
    }
    setCashVND((c) => c - fee);
    cityStateRef.current.playerStamina = 100;
    cityStateRef.current.services.clinicTreatmentsToday += 1;
    setCityState({ ...cityStateRef.current });
    showNotice('Bác sĩ Minh Tâm đã kiểm tra sức khỏe — Thể lực phục hồi 100%!');
  };

  const handleRestInPark = () => {
    cityStateRef.current.playerStamina = Math.min(100, cityStateRef.current.playerStamina + 25);
    setCityState({ ...cityStateRef.current });
    showNotice(`Nghỉ ngơi bên hồ Công Viên: Thể lực đạt ${Math.round(cityStateRef.current.playerStamina)}%.`);
  };

  const handleLaunchCityEvent = (eventId: string) => {
    const res = launchCityEvent(cityStateRef.current, eventId, cashVND);
    showNotice(res.message);
    if (!res.ok) return;
    setCashVND((c) => c - res.costVND);
    setReputationScore((r) => Math.min(100, Number((r + res.reputationBoost).toFixed(1))));
    setCityState({ ...cityStateRef.current });
    spawnRandomCustomerOrder();
  };

  const handleInteractBuildingAction = (buildingId: string) => {
    const bDef = BUILDING_BY_ID[buildingId];
    if (!bDef) {
      const dyn = cityStateRef.current.constructedBuildings[buildingId];
      if (dyn) {
        setCitySubView(dyn.businessId ? 'businesses' : 'buildings');
        setActiveTab('city-hub');
      }
      return;
    }
    if (bDef.subCategory === 'waste') {
      handleDispatchWaste();
    } else if (bDef.subCategory === 'clinic') {
      handleVisitClinic();
    } else if (bDef.subCategory === 'park') {
      handleRestInPark();
    } else if (bDef.subCategory === 'city_hall') {
      setCitySubView('events');
      setActiveTab('city-hub');
    } else if (bDef.businessId && bDef.businessId !== 'biz_brew_dream') {
      setCitySubView('businesses');
      setActiveTab('city-hub');
    } else {
      setCitySubView('buildings');
      setActiveTab('city-hub');
    }
  };

  const buildSaveEnvelope = () => ({
    schemaVersion: CITY_SAVE_VERSION,
    savedAtIso: new Date().toISOString(),
    cityState: cityStateRef.current,
    shopSnapshot: {
      cashVND,
      reputationScore,
      currentDay,
      currentShift,
      ingredientsRemaining: Object.fromEntries(
        Object.entries(ingredients).map(([k, v]) => [k, v.remainingUnits])
      ),
      purchasedUpgradeIds: upgrades.filter((u) => u.isPurchased).map((u) => u.id),
    },
  });

  // Calculate active receipt total
  const calculateTicketPrice = (ticket: ActiveOrderTicket | null): number => {
    if (!ticket) return 0;
    const mainDrink = recipes.find((r) => r.recipeId === ticket.recipeId);
    let total = mainDrink ? mainDrink.sellingPriceVND : 25000;
    if (ticket.size === 'L') total += 5000;
    for (const extraId of ticket.extraItemIds) {
      const extra = recipes.find((r) => r.recipeId === extraId);
      if (extra) total += extra.sellingPriceVND;
    }
    return total;
  };

  // Serve & Evaluate Order using NPCSatisfactionCalculator
  const handleServeCurrentOrder = (mode: 'quick-pos' | 'precision-barista', overrideTicketId?: string) => {
    const targetTicket = overrideTicketId
      ? orderQueue.find((t) => t.ticketId === overrideTicketId)
      : selectedTicket;
    if (!targetTicket) return;
    const targetRecipe = recipes.find((r) => r.recipeId === targetTicket.recipeId) ?? recipes[0];
    if (!targetRecipe) return;

    // 1. Check & deduct ingredients
    const updatedIngredients = { ...ingredients };
    for (const step of targetRecipe.craftingSteps) {
      const ing = updatedIngredients[step.requiredIngredientId];
      const usedAmount =
        mode === 'precision-barista'
          ? stepAmounts[targetRecipe.craftingSteps.indexOf(step)] ?? step.targetAmount
          : step.targetAmount;
      if (ing) {
        updatedIngredients[step.requiredIngredientId] = {
          ...ing,
          remainingUnits: Math.max(0, ing.remainingUnits - usedAmount),
        };
      }
    }
    setIngredients(updatedIngredients);

    // 2. Build CraftedStepLogs
    const logs: CraftedStepLog[] = targetRecipe.craftingSteps.map((step, index) => {
      const actualAmount =
        mode === 'precision-barista'
          ? stepAmounts[index] ?? step.targetAmount
          : step.targetAmount + (Math.random() * step.allowedTolerance * 0.8 - step.allowedTolerance * 0.4);
      return {
        stepIndex: index,
        actualAmount,
        wasCorrectOrder: true,
      };
    });

    // 3. Compute Actual Flavor Profile based on sweetness mod & precision
    const baseFlavor = targetRecipe.idealFlavorProfile;
    const sweetnessDelta =
      selectedSweetnessMod === 'less' ? -0.05 : selectedSweetnessMod === 'more' ? +0.1 : 0;
    const actualFlavor: FlavorProfile = {
      sweetness: Math.min(1, Math.max(0, baseFlavor.sweetness + sweetnessDelta)),
      bitterness: baseFlavor.bitterness,
      creaminess: baseFlavor.creaminess,
      aroma: baseFlavor.aroma,
      novelty: baseFlavor.novelty,
    };

    const effectiveWait = Math.max(1, targetTicket.waitSeconds - shopModifiers.speedBonusSeconds);
    const totalPrice = calculateTicketPrice(targetTicket);

    // 4. Run C# ported NPCSatisfactionCalculator.evaluateService
    const evalOutput = NPCSatisfactionCalculator.evaluateService(targetTicket.npc, {
      orderedRecipe: targetRecipe,
      playerStepLogs: logs,
      actualFlavorProfile: actualFlavor,
      actualWaitTimeSeconds: effectiveWait,
      sellingPriceVND: targetRecipe.sellingPriceVND,
      playerAttitudeScore01: shopModifiers.attitudeScore01,
      shopHygieneScore01: shopModifiers.hygieneScore01,
      shopAmbianceMatch01: shopModifiers.ambianceScore01,
    });

    // 5. Financial & Machine updates
    const cogs = calculateBaseIngredientCost(targetRecipe, ingredients);
    setCashVND((prev) => prev + totalPrice);
    setReputationScore((prev) =>
      Math.min(100, Math.max(0, Number((prev + evalOutput.reputationDelta).toFixed(1))))
    );
    setDailyMachineCycles((c) => c + 1);
    setMachineCondition01((cond) =>
      Math.max(0.25, Number((cond - Math.max(0.005, 0.018 - shopModifiers.maintenanceBonus * 0.03)).toFixed(3)))
    );

    setCurrentLedger((prev) => ({
      ...prev,
      cashRevenue: prev.cashRevenue + totalPrice,
      rawMaterialExpenses: prev.rawMaterialExpenses + cogs,
      ordersCompleted: prev.ordersCompleted + 1,
      totalSatisfactionSum: prev.totalSatisfactionSum + evalOutput.finalSatisfactionScore,
    }));

    // Sync POS sale directly into Brew & Dream City Business Ledger & Double-Entry Transaction Log
    const brewBiz = cityStateRef.current.businesses.biz_brew_dream;
    if (brewBiz) {
      brewBiz.dailyRevenueVND += totalPrice;
      brewBiz.dailyExpenseVND += cogs;
      brewBiz.customersServedToday += 1;
      brewBiz.cashVND = cashVND + totalPrice;
    }
    const matchingCitizen = Object.values(cityStateRef.current.citizens).find(
      (c) => c.name === targetTicket.npc.archetypeName
    );
    if (matchingCitizen) {
      if (matchingCitizen.walletVND >= totalPrice) {
        matchingCitizen.walletVND -= totalPrice;
      }
      recordBrewDreamVisit(
        cityStateRef.current,
        matchingCitizen.npcId,
        targetRecipe.drinkName,
        totalPrice,
        evalOutput.finalSatisfactionScore,
        'staff_chu_quan'
      );
      matchingCitizen.needs.hunger = Math.min(100, matchingCitizen.needs.hunger + 12);
      matchingCitizen.needs.social = Math.min(100, matchingCitizen.needs.social + 10);
    }
    const txSeq = cityStateRef.current.nextTransactionSeq;
    cityStateRef.current.nextTransactionSeq = txSeq + 1;
    cityStateRef.current.transactions.unshift({
      txId: `TX-${String(txSeq).padStart(4, '0')}`,
      day: cityStateRef.current.clock.day,
      minuteOfDay: Math.floor(cityStateRef.current.clock.minuteOfDay),
      fromEntityId: matchingCitizen?.npcId ?? 'city_visitor',
      toEntityId: 'biz_brew_dream',
      fromName: targetTicket.npc.archetypeName,
      toName: 'Brew & Dream Coffee Shop',
      category: 'retail',
      itemName: `${targetRecipe.drinkName} (${targetTicket.size})`,
      quantity: 1,
      amountVND: totalPrice,
    });
    if (cityStateRef.current.transactions.length > 80) {
      cityStateRef.current.transactions.length = 80;
    }

    // 6. Generate Review if triggered
    if (evalOutput.willWriteReview) {
      const reviewPost = BrewAndDreamReviewGenerator.generateReview(
        targetTicket.npc,
        targetRecipe.drinkName,
        evalOutput,
        currentDay
      );
      setReviews((prev) => [reviewPost, ...prev]);
    }

    setLastServedResult({
      ticketId: targetTicket.ticketId,
      archetypeId: targetTicket.npc.archetypeId,
      npcName: targetTicket.npc.archetypeName,
      drinkName: targetRecipe.drinkName,
      recipeId: targetRecipe.recipeId,
      evalOutput,
      revenue: totalPrice,
      cogs,
      servedAt: Date.now(),
    });

    // 7. Remove served ticket & replenish queue
    const servedId = targetTicket.ticketId;
    setOrderQueue((prev) => {
      const remaining = prev.filter((t) => t.ticketId !== servedId);
      if (remaining.length > 0) {
        setSelectedTicketId(remaining[0].ticketId);
      }
      return remaining;
    });

    if (orderQueue.length <= 2) {
      setTimeout(() => spawnRandomCustomerOrder(), 400);
    }
  };

  // Add item or upsell to current order ticket
  const handleAddDrinkToTicket = (recipeId: string) => {
    if (!selectedTicket) {
      spawnRandomCustomerOrder();
      return;
    }
    if (recipeId === 'recipe_croissant') {
      setOrderQueue((prev) =>
        prev.map((t) =>
          t.ticketId === selectedTicket.ticketId
            ? { ...t, extraItemIds: [...t.extraItemIds, 'recipe_croissant'] }
            : t
        )
      );
    } else {
      setOrderQueue((prev) =>
        prev.map((t) => (t.ticketId === selectedTicket.ticketId ? { ...t, recipeId } : t))
      );
    }
  };

  // Cancel current ticket
  const handleCancelCurrentOrder = () => {
    if (!selectedTicket) return;
    const cancelId = selectedTicket.ticketId;
    setReputationScore((r) => Math.max(0, Number((r - 1.0).toFixed(1))));
    setCurrentLedger((l) => ({ ...l, ordersFailed: l.ordersFailed + 1 }));
    setOrderQueue((prev) => {
      const remaining = prev.filter((t) => t.ticketId !== cancelId);
      if (remaining[0]) setSelectedTicketId(remaining[0].ticketId);
      return remaining;
    });
  };

  // Restock ingredient
  const handleRestockIngredient = (ingredientId: string, multiplier = 1) => {
    const ing = ingredients[ingredientId];
    if (!ing) return;
    const amountToAdd = ing.batchRestockAmount * multiplier;
    const cost = Math.round(amountToAdd * ing.unitCostVND);
    if (cashVND < cost) return;

    setCashVND((c) => c - cost);
    setIngredients((prev) => ({
      ...prev,
      [ingredientId]: {
        ...ing,
        remainingUnits: Math.min(ing.maxCapacity, ing.remainingUnits + amountToAdd),
      },
    }));
    setCurrentLedger((l) => ({
      ...l,
      rawMaterialExpenses: l.rawMaterialExpenses + cost,
    }));
  };

  // Purchase upgrade or hire staff
  const handlePurchaseUpgrade = (upgradeId: string) => {
    const target = upgrades.find((u) => u.id === upgradeId);
    if (!target || target.isPurchased || cashVND < target.costVND) return;

    setCashVND((c) => c - target.costVND);
    setUpgrades((prev) => prev.map((u) => (u.id === upgradeId ? { ...u, isPurchased: true } : u)));
    setCurrentLedger((l) => ({
      ...l,
      overheadExpenses: l.overheadExpenses + target.costVND,
    }));
  };

  // Trigger drama event
  const handleTriggerDramaEvent = () => {
    const shiftEvent =
      SCRIPTED_DRAMA_EVENTS.find((e) => e.applicableShift === currentShift) ??
      SCRIPTED_DRAMA_EVENTS[Math.floor(Math.random() * SCRIPTED_DRAMA_EVENTS.length)];
    setDramaOutcome(null);
    setActiveDrama(shiftEvent);
  };

  const handleSelectDramaChoice = (choice: DramaChoice) => {
    setDramaOutcome(choice);
    setReputationScore((r) => Math.min(100, Math.max(0, Number((r + choice.reputationImpact).toFixed(1)))));
    if (choice.costImpactVND !== 0) {
      setCashVND((c) => c + choice.costImpactVND);
      setCurrentLedger((l) => ({
        ...l,
        overheadExpenses: l.overheadExpenses + Math.abs(choice.costImpactVND),
      }));
    }
  };

  // Advance to next shift
  const handleAdvanceShift = () => {
    const meta = SHIFT_METADATA[currentShift];
    const nextShift = meta.next;
    const nextDay = nextShift === ShiftType.Morning ? currentDay + 1 : currentDay;
    const nextMeta = SHIFT_METADATA[nextShift];

    // Deduct fixed rent & staff salaries at shift close
    const shiftFixedOverhead =
      Math.round(startupConfig.dailyRentVND / 4) + shopModifiers.staffSalaryPerShift;

    const finalizedLedger: ShiftLedger = {
      ...currentLedger,
      overheadExpenses: currentLedger.overheadExpenses + shiftFixedOverhead,
    };

    setPastLedgers((prev) => [finalizedLedger, ...prev]);
    const newCash = cashVND - shiftFixedOverhead;
    setCashVND(newCash);
    setCurrentDay(nextDay);
    setCurrentShift(nextShift);
    setOccupiedTables(Math.floor(Math.random() * 5) + 4);

    setCurrentLedger({
      shiftName: `${nextMeta.label} (${nextMeta.timeRange})`,
      shiftType: nextShift,
      day: nextDay,
      openingCash: newCash,
      cashRevenue: 0,
      rawMaterialExpenses: 0,
      overheadExpenses: 0,
      ordersCompleted: 0,
      ordersFailed: 0,
      totalSatisfactionSum: 0,
    });

    // Keep CityClock aligned with manual shift change
    cityStateRef.current.clock.day = nextDay;
    cityStateRef.current.clock.shift = nextShift;
    cityStateRef.current.clock.minuteOfDay =
      nextShift === ShiftType.Morning
        ? 450
        : nextShift === ShiftType.NoonRush
        ? 700
        : nextShift === ShiftType.Afternoon
        ? 850
        : 1090;
    setCityState({ ...cityStateRef.current });

    // Spawn fresh customers for new shift
    spawnRandomCustomerOrder();
  };

  // Machine breakdown risk using C# MachineMaintenanceEngine
  const breakdownRiskPercent = useMemo(() => {
    const risk = MachineMaintenanceEngine.calculateBreakdownChance(
      dailyMachineCycles,
      45,
      machineCondition01
    );
    return Number((risk * 100).toFixed(1));
  }, [dailyMachineCycles, machineCondition01]);

  // Low stock alert ingredient
  const lowStockIngredient = useMemo(() => {
    const list = Object.values(ingredients);
    return list.sort((a, b) => a.remainingUnits / a.maxCapacity - b.remainingUnits / b.maxCapacity)[0];
  }, [ingredients]);

  // Average star rating across reviews
  const averageStarRating = useMemo(() => {
    if (reviews.length === 0) return 4.8;
    const sum = reviews.reduce((acc, r) => acc + r.starRating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  // Live crafting preview score in Barista Station
  const liveCraftingPreviewScore = useMemo(() => {
    if (!selectedRecipe) return 100;
    const logs: CraftedStepLog[] = selectedRecipe.craftingSteps.map((s, idx) => ({
      stepIndex: idx,
      actualAmount: stepAmounts[idx] ?? s.targetAmount,
      wasCorrectOrder: true,
    }));
    return Math.round(NPCSatisfactionCalculator.calculateCraftingExecution01(selectedRecipe, logs) * 100);
  }, [selectedRecipe, stepAmounts]);

  const filteredMenuRecipes = useMemo(() => {
    return recipes.filter((r) => {
      const matchesCat = menuCategoryFilter === 'all' || r.category === menuCategoryFilter;
      const matchesQuery =
        !menuSearchQuery.trim() ||
        r.drinkName.toLowerCase().includes(menuSearchQuery.toLowerCase()) ||
        r.description.toLowerCase().includes(menuSearchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [recipes, menuCategoryFilter, menuSearchQuery]);

  const filteredReviews = useMemo(() => {
    if (reviewFilter === '5star') return reviews.filter((r) => r.starRating === 5);
    if (reviewFilter === 'low') return reviews.filter((r) => r.starRating <= 3);
    return reviews;
  }, [reviews, reviewFilter]);

  const shiftMeta = SHIFT_METADATA[currentShift];

  return (
    <div className="min-h-screen bg-background text-on-surface font-vietnam select-none">
      {/* ================= TOP PINNED HEADER (Stitch Design System) ================= */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-surface/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(44,24,16,0.08)] z-50 flex items-center justify-between px-6 border-b border-outline-variant/40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-container flex items-center justify-center text-on-primary shadow-[0_3px_0_#311300]">
            <span className="material-symbols-outlined text-[24px]">local_cafe</span>
          </div>
          <div className="flex flex-col">
            <span className="font-quicksand text-[20px] font-bold text-primary leading-tight tracking-tight">
              Brew &amp; Dream
            </span>
            <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">
              {startupConfig.modelName} • {startupConfig.themeName}
            </span>
          </div>
        </div>

        {/* Center HUD Metrics */}
        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2 bg-surface-container px-3.5 py-1.5 rounded-xl shadow-[0_2px_4px_rgba(44,24,16,0.04)]">
            <span className="material-symbols-outlined text-amber-honey text-[20px]">
              {shiftMeta.weatherIcon}
            </span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-on-surface">{shiftMeta.timeRange}</span>
              <span className="text-[10px] font-semibold text-on-surface-variant">{shiftMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-surface-container px-3.5 py-1.5 rounded-xl shadow-[0_2px_4px_rgba(44,24,16,0.04)]">
            <span className="material-symbols-outlined text-secondary text-[20px]">calendar_today</span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-on-surface">Ngày {currentDay}</span>
              <span className="text-[10px] font-semibold text-on-surface-variant">
                Chương 1: Những ngày đầu
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-surface-container px-3.5 py-1.5 rounded-xl shadow-[0_2px_4px_rgba(44,24,16,0.04)]">
            <span className="material-symbols-outlined text-secondary text-[20px]">payments</span>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-secondary">{formatVND(cashVND)}</span>
              <span className="text-[10px] font-semibold text-on-surface-variant">Quỹ tiền mặt</span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-surface-container px-3.5 py-1.5 rounded-xl shadow-[0_2px_4px_rgba(44,24,16,0.04)]">
            <span className="material-symbols-outlined text-amber-honey text-[20px]">stars</span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-on-surface">
                Uy Tín: {averageStarRating}★ ({reputationScore}/100)
              </span>
              <span className="text-[10px] font-semibold text-on-surface-variant">
                {reviews.length} đánh giá
              </span>
            </div>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerDramaEvent}
            className="px-3 py-1.5 rounded-lg bg-tertiary-fixed hover:bg-amber-honey/30 text-on-tertiary-fixed-variant text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            title="Kích hoạt Sự kiện Drama ngẫu nhiên trong ca"
          >
            <span className="material-symbols-outlined text-[18px] text-danger-red">bolt</span>
            <span className="hidden sm:inline">Sự kiện bất ngờ</span>
          </button>

          <button
            onClick={() => setIsPaused((p) => !p)}
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors shadow-xs cursor-pointer ${
              isPaused
                ? 'bg-amber-honey text-espresso-dark font-bold'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
            }`}
            title={isPaused ? 'Tiếp tục thời gian' : 'Tạm dừng thời gian chờ'}
          >
            <span className="material-symbols-outlined text-[20px]">
              {isPaused ? 'play_arrow' : 'pause'}
            </span>
          </button>

          <button
            onClick={() => setShowStartupModal(true)}
            className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            title="Cấu hình Vốn, Mô hình & Chủ đề Khởi nghiệp"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span className="hidden xl:inline">Mô hình quán</span>
          </button>
        </div>
      </header>

      {/* ================= LEFT SIDEBAR NAVIGATION ================= */}
      <aside className="fixed left-0 top-16 bottom-0 w-64 bg-surface-container-low z-40 flex flex-col justify-between py-4 shadow-[0_4px_16px_rgba(44,24,16,0.05)] border-r border-outline-variant/40">
        <div className="flex flex-col px-2.5">
          <div className="px-3.5 py-2 mb-1">
            <span className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">
              Hệ Thống Vận Hành Quán
            </span>
          </div>

          <nav className="flex flex-col gap-1">
            {(
              [
                {
                  id: 'city-3d',
                  icon: 'location_city',
                  label: 'Thành Phố 3D',
                  badge: formatCityClock(cityState.clock.minuteOfDay),
                },
                {
                  id: 'city-hub',
                  icon: 'map',
                  label: 'Quản Lý Thành Phố',
                  badge: '6 khu',
                },
                {
                  id: 'pos-counter',
                  icon: 'point_of_sale',
                  label: 'Quầy Thu Ngân (POS)',
                  badge: `${orderQueue.length} đơn`,
                },
                {
                  id: 'cafe-3d',
                  icon: 'view_in_ar',
                  label: 'Không Gian Quán 3D',
                  badge: '8 NPC',
                },
                {
                  id: 'barista-station',
                  icon: 'coffee_maker',
                  label: 'Quầy Pha Chế (Barista)',
                  badge: `${liveCraftingPreviewScore}%`,
                },
                {
                  id: 'drink-recipes',
                  icon: 'menu_book',
                  label: 'Công Thức & Giá Bán',
                },
                {
                  id: 'inventory-storage',
                  icon: 'inventory_2',
                  label: 'Kho Nguyên Liệu',
                },
                {
                  id: 'shop-upgrades',
                  icon: 'storefront',
                  label: 'Nâng Cấp & Nhân Viên',
                },
                {
                  id: 'customer-reviews',
                  icon: 'rate_review',
                  label: 'Quán Quen Review',
                  badge: `${averageStarRating}★`,
                },
                {
                  id: 'shift-ledger',
                  icon: 'receipt_long',
                  label: 'Sổ Sách Thu Chi Ca',
                },
              ] as { id: NavTab; icon: string; label: string; badge?: string }[]
            ).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-primary-container text-on-primary font-semibold shadow-[0_3px_8px_rgba(107,66,38,0.25)]'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-medium'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[21px]">{item.icon}</span>
                    <span className="text-sm">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-surface text-primary'
                          : 'bg-surface-container-highest text-on-surface-variant'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Shift Status & Next Shift Trigger */}
        <div className="px-4 flex flex-col gap-2.5">
          <div className="bg-surface-container p-3 rounded-xl flex flex-col gap-2 border border-outline-variant/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">
                  nest_clock_farsight_analog
                </span>
                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold text-on-surface-variant">
                    Trạng thái ca hiện tại:
                  </span>
                  <span className="text-xs font-bold text-on-surface">
                    {isPaused ? 'Đang tạm dừng' : `${shiftMeta.label} • Đang mở cửa`}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-on-surface-variant flex justify-between border-t border-outline-variant/40 pt-1.5">
              <span>Đã phục vụ ca này:</span>
              <strong className="text-primary">{currentLedger.ordersCompleted} ly</strong>
            </div>

            <button
              onClick={handleAdvanceShift}
              className="w-full py-2 px-3 rounded-lg bg-[#D9824B] hover:bg-[#c6713b] text-milk-foam text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_3px_0_#8F4A21] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">skip_next</span>
              <span>Chốt Ca &amp; Sang Ca Tiếp</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ================= MAIN WORKSPACE AREA ================= */}
      <div className="pl-64">
        <main className="relative pt-16 min-h-screen bg-background w-full">
          <div
            className={`relative z-10 w-full flex flex-col max-w-[1680px] mx-auto ${
              activeTab === 'cafe-3d' || activeTab === 'city-3d' ? 'p-3 lg:p-4 gap-3' : 'p-5 lg:p-6 gap-5'
            }`}
          >
            {/* Live City Feedback Toast */}
            {cityToast && (
              <div className="bg-milk-foam border border-primary/40 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-xs">
                <span className="font-semibold text-primary">{cityToast}</span>
                <button
                  onClick={() => setCityToast(null)}
                  className="text-on-surface-variant hover:text-primary font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}

            {/* Top Context Banner (hidden on dedicated 3D viewports to maximize spatial canvas) */}
            {activeTab !== 'cafe-3d' && activeTab !== 'city-3d' && (
              <div className="flex flex-wrap items-center justify-between gap-4 bg-surface-container/90 backdrop-blur-md px-5 py-3 rounded-2xl shadow-[0_2px_8px_rgba(44,24,16,0.06)] border border-outline-variant/30">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-primary-container flex items-center justify-center text-on-primary shadow-sm">
                    <span className="material-symbols-outlined text-[24px]">
                      {activeTab === 'city-hub'
                        ? 'map'
                        : activeTab === 'pos-counter'
                        ? 'point_of_sale'
                        : activeTab === 'barista-station'
                        ? 'coffee_maker'
                        : activeTab === 'drink-recipes'
                        ? 'menu_book'
                        : activeTab === 'inventory-storage'
                        ? 'inventory_2'
                        : activeTab === 'shop-upgrades'
                        ? 'storefront'
                        : activeTab === 'customer-reviews'
                        ? 'rate_review'
                        : 'receipt_long'}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="font-quicksand text-xl font-bold text-primary">
                        {activeTab === 'city-hub' && 'Brew & Dream Town — Trung Tâm Điều Hành Thành Phố'}
                        {activeTab === 'pos-counter' && 'Quầy Order & Thu Ngân (In-Game POS)'}
                        {activeTab === 'barista-station' && 'Quầy Pha Chế Góc Nhìn Thứ Nhất (Barista Station)'}
                        {activeTab === 'drink-recipes' && 'Sổ Tay Công Thức & Định Giá Thực Đơn'}
                        {activeTab === 'inventory-storage' && 'Kho Nguyên Vật Liệu & Nhập Hàng'}
                        {activeTab === 'shop-upgrades' && 'Nâng Cấp Thiết Bị, Không Gian & Tuyển Nhân Sự'}
                        {activeTab === 'customer-reviews' && 'Ứng Dụng Đánh Giá: Quán Quen Review'}
                        {activeTab === 'shift-ledger' && 'Sổ Sách Thu Chi & Báo Cáo Tài Chính Ca'}
                      </h1>
                      <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold uppercase tracking-wider">
                        {shiftMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant">{shiftMeta.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5 bg-surface px-3 py-1.5 rounded-xl shadow-xs text-xs">
                    <span className="material-symbols-outlined text-amber-honey text-[18px]">
                      precision_manufacturing
                    </span>
                    <span>
                      Độ bền máy pha:{' '}
                      <strong className="text-primary">{Math.round(machineCondition01 * 100)}%</strong>{' '}
                      <span className="text-on-surface-variant text-[11px]">
                        (Rủi ro quá tải: {breakdownRiskPercent}%)
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-surface px-3 py-1.5 rounded-xl shadow-xs text-xs">
                    <span className="material-symbols-outlined text-secondary text-[18px]">verified</span>
                    <span>
                      Hài lòng TB ca:{' '}
                      <strong className="text-secondary">
                        {currentLedger.ordersCompleted > 0
                          ? `${Math.round(getLedgerAverageSatisfaction(currentLedger))}%`
                          : '95%'}
                      </strong>
                    </span>
                  </div>

                  <button
                    onClick={spawnRandomCustomerOrder}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-primary text-xs font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">person_add</span>
                    <span>Gọi khách mới vào quầy</span>
                  </button>
                </div>
              </div>
            )}

            {/* Recent Order Feedback Toast Banner */}
            {lastServedResult && activeTab !== 'cafe-3d' && activeTab !== 'city-3d' && (
              <div className="bg-milk-foam border-2 border-primary-container/30 rounded-2xl px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-quicksand font-bold text-base ${
                      lastServedResult.evalOutput.starRating >= 4
                        ? 'bg-secondary-container text-on-secondary-container'
                        : lastServedResult.evalOutput.starRating === 3
                        ? 'bg-amber-honey/25 text-on-tertiary-fixed'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {lastServedResult.evalOutput.starRating}★
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-primary">
                        Đã giao: {lastServedResult.drinkName} cho {lastServedResult.npcName}
                      </span>
                      <span className="text-xs font-semibold text-secondary">
                        +{formatVND(lastServedResult.revenue)} (Giá vốn: {formatVND(lastServedResult.cogs)})
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Điểm hài lòng NPC:{' '}
                      <strong>{lastServedResult.evalOutput.finalSatisfactionScore.toFixed(1)}/100</strong> •
                      Khen: <strong className="text-secondary">{lastServedResult.evalOutput.dominantPraiseCriterion}</strong> •
                      Điểm lưu ý: <strong className="text-danger-red">{lastServedResult.evalOutput.dominantComplaintCriterion}</strong> •
                      Uy tín:{' '}
                      <strong>
                        {lastServedResult.evalOutput.reputationDelta >= 0 ? '+' : ''}
                        {lastServedResult.evalOutput.reputationDelta}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setLastServedResult(null)}
                  className="text-xs text-on-surface-variant hover:text-primary font-semibold px-2 py-1 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}

            {/* ================= LIVING MINI CITY 3D WORLD ================= */}
            {activeTab === 'city-3d' && (
              <City3DViewport
                cityState={cityState}
                isPaused={isPaused}
                playerCashVND={cashVND}
                recipesCount={recipes.length}
                upgradesPurchasedIds={upgrades.filter((u) => u.isPurchased).map((u) => u.id)}
                onPlayerMove={(x, z, facingY, activeInteriorId) => {
                  cityStateRef.current.playerPosition = [x, z];
                  cityStateRef.current.playerFacingY = facingY;
                  cityStateRef.current.activeInteriorId = activeInteriorId;
                }}
                onCameraStateChange={(cameraMode, cameraStyle, activeOverlayLayers, qualityProfile) => {
                  cityStateRef.current.cameraMode = cameraMode;
                  cityStateRef.current.cameraStyle = cameraStyle;
                  cityStateRef.current.activeOverlayLayers = activeOverlayLayers;
                  cityStateRef.current.qualityProfile = qualityProfile;
                }}
                onEnterInterior={(buildingId, returnPos) => {
                  cityStateRef.current.activeInteriorId = buildingId;
                  cityStateRef.current.exteriorReturnPos = returnPos;
                  setCityState({ ...cityStateRef.current });
                }}
                onExitInterior={() => {
                  if (cityStateRef.current.exteriorReturnPos) {
                    cityStateRef.current.playerPosition = cityStateRef.current.exteriorReturnPos;
                  }
                  cityStateRef.current.activeInteriorId = null;
                  cityStateRef.current.exteriorReturnPos = null;
                  setCityState({ ...cityStateRef.current });
                }}
                onEnterBrewAndDream={() => setActiveTab('cafe-3d')}
                onOpenPosQueue={() => setActiveTab('pos-counter')}
                onOpenBaristaStation={() => setActiveTab('barista-station')}
                onOpenCityTab={(sub) => {
                  setCitySubView(sub);
                  setActiveTab('city-hub');
                }}
                onInteractBuildingAction={(bId) => handleInteractBuildingAction(bId)}
                onBuyPastryFromBakery={(itemId, isWholesale) =>
                  handleBuyFromCityBusiness('biz_bakery', itemId, isWholesale ? 2 : 1, isWholesale)
                }
                onTalkCitizen={(npcId) => {
                  const cit = cityStateRef.current.citizens[npcId];
                  if (cit) {
                    cit.needs.social = Math.min(100, cit.needs.social + 15);
                    showNotice(`${cit.name} (${cit.roleLabel}): “${cit.lastThought}”`);
                    setCityState({ ...cityStateRef.current });
                  }
                }}
                onTriggerSpawnAtCafe={(npcId) => {
                  spawnCitizenOrderAtCafe(npcId);
                  showNotice('Đã mời cư dân ghé Brew & Dream! Đơn mới đã vào hàng đợi POS.');
                }}
                onFollowCitizen={(npcId) => {
                  cityStateRef.current.followedNpcId = npcId;
                  setCityState({ ...cityStateRef.current });
                }}
                onConsumePendingFocus={() => {
                  cityStateRef.current.pendingFocusNpcId = null;
                  cityStateRef.current.pendingFocusBuildingId = null;
                  setCityState({ ...cityStateRef.current });
                }}
                onBuilderCashDelta={(deltaVND, noticeMsg) => {
                  if (deltaVND !== 0) {
                    setCashVND((c) => Math.max(0, c + deltaVND));
                  }
                  setCityState({ ...cityStateRef.current });
                  if (noticeMsg) showNotice(noticeMsg);
                }}
                onNotify={showNotice}
              />
            )}

            {/* ================= CITY HUB DASHBOARDS (MAP, BUILDINGS, CITIZENS, ECONOMY, SAVE) ================= */}
            {activeTab === 'city-hub' && (
              <CityPanels
                subView={citySubView}
                onChangeSubView={setCitySubView}
                cityState={cityState}
                playerCashVND={cashVND}
                onSetTimeScale={(scale) => {
                  cityStateRef.current.clock.timeScale = scale;
                  setCityState({ ...cityStateRef.current });
                }}
                onSetWeatherManual={(w) => {
                  cityStateRef.current.weather.current = w;
                  cityStateRef.current.weather.temperatureC =
                    w === 'Sunny' ? 30 : w === 'Cloudy' ? 25 : 21;
                  setCityState({ ...cityStateRef.current });
                }}
                onBuyFromBusiness={handleBuyFromCityBusiness}
                onDispatchWaste={handleDispatchWaste}
                onVisitClinic={handleVisitClinic}
                onRestInPark={handleRestInPark}
                onLaunchEvent={handleLaunchCityEvent}
                onInviteCitizenToCafe={(npcId) => {
                  spawnCitizenOrderAtCafe(npcId);
                  showNotice('Cư dân đã đặt món tại quầy POS của Brew & Dream!');
                }}
                onOpenBrewPos={() => setActiveTab('pos-counter')}
                onOpen3DCity={() => setActiveTab('city-3d')}
                onFollowNpcIn3D={(npcId) => {
                  cityStateRef.current.followedNpcId = npcId;
                  cityStateRef.current.pendingFocusNpcId = npcId;
                  setCityState({ ...cityStateRef.current });
                  setActiveTab('city-3d');
                }}
                onFocusBuildingIn3D={(buildingId) => {
                  cityStateRef.current.followedNpcId = null;
                  cityStateRef.current.pendingFocusBuildingId = buildingId;
                  setCityState({ ...cityStateRef.current });
                  setActiveTab('city-3d');
                }}
                onSaveNow={() => {
                  const ok = saveGameToLocalStorage(buildSaveEnvelope());
                  showNotice(ok ? 'Đã lưu toàn bộ trạng thái Thành Phố vào trình duyệt!' : 'Lỗi lưu dữ liệu.');
                }}
                onLoadSave={() => {
                  const loaded = loadGameFromLocalStorage();
                  if (!loaded) {
                    showNotice('Chưa có bản lưu Thành Phố nào.');
                    return;
                  }
                  cityStateRef.current = loaded.cityState;
                  setCityState({ ...loaded.cityState });
                  if (loaded.shopSnapshot) {
                    setCashVND(loaded.shopSnapshot.cashVND);
                    setReputationScore(loaded.shopSnapshot.reputationScore);
                    setCurrentDay(loaded.shopSnapshot.currentDay);
                    setCurrentShift(loaded.shopSnapshot.currentShift);
                  }
                  showNotice(`Đã khôi phục bản lưu Ngày ${loaded.cityState.clock.day}.`);
                }}
                onResetCity={() => {
                  const fresh = createInitialCityState(cashVND);
                  cityStateRef.current = fresh;
                  setCityState(fresh);
                  showNotice('Đã khởi tạo lại toàn bộ Brew & Dream Town về trạng thái ban đầu.');
                }}
                onExportJson={() => {
                  const dataStr = JSON.stringify(buildSaveEnvelope(), null, 2);
                  const blob = new Blob([dataStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `brew-and-dream-town-day-${cityState.clock.day}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  showNotice('Đã tải xuống tệp sao lưu JSON!');
                }}
                onImportJson={(jsonText) => {
                  try {
                    const parsed = migrateSavePayload(JSON.parse(jsonText));
                    if (!parsed) {
                      showNotice('Tệp JSON không hợp lệ.');
                      return;
                    }
                    cityStateRef.current = parsed.cityState;
                    setCityState({ ...parsed.cityState });
                    saveGameToLocalStorage(parsed);
                    showNotice('Đã nhập bản lưu JSON thành công!');
                  } catch {
                    showNotice('Không thể đọc tệp JSON.');
                  }
                }}
              />
            )}

            {/* ================= TAB 0: 3D CAFE FLOOR & INTERACTIVE CHARACTERS ================= */}
            {activeTab === 'cafe-3d' && (
              <Cafe3DScene
                orderQueue={orderQueue}
                selectedTicketId={selectedTicketId}
                recipes={recipes}
                lastServedResult={lastServedResult}
                currentShift={currentShift}
                upgrades={upgrades}
                startupConfig={startupConfig}
                isPaused={isPaused}
                onSelectTicket={(ticketId) => setSelectedTicketId(ticketId)}
                onServeQuick={(ticketId) => handleServeCurrentOrder('quick-pos', ticketId)}
                onOpenBarista={(ticketId) => {
                  setSelectedTicketId(ticketId);
                  setActiveTab('barista-station');
                }}
                onSpawnCustomer={spawnRandomCustomerOrder}
              />
            )}

            {/* ================= TAB 1: POS COUNTER (3-COLUMN STITCH DESIGN) ================= */}
            {activeTab === 'pos-counter' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: NPC Order Tickets Queue */}
                <section className="lg:col-span-3 flex flex-col gap-4">
                  <div className="flex items-center justify-between bg-surface-container-high/90 px-4 py-2.5 rounded-xl shadow-xs">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger-red opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-danger-red"></span>
                      </span>
                      <h2 className="text-sm font-bold text-primary">Hàng Đợi Khách Hàng</h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary text-xs font-bold shadow-2xs">
                      {orderQueue.length} khách
                    </span>
                  </div>

                  {orderQueue.length === 0 ? (
                    <div className="bg-milk-foam rounded-2xl p-6 text-center flex flex-col items-center gap-3 shadow-xs border border-outline-variant/40">
                      <span className="material-symbols-outlined text-4xl text-outline">coffee</span>
                      <p className="text-sm font-semibold text-primary">Hiện chưa có khách đứng quầy</p>
                      <button
                        onClick={spawnRandomCustomerOrder}
                        className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-xs cursor-pointer"
                      >
                        Đón vị khách tiếp theo
                      </button>
                    </div>
                  ) : (
                    orderQueue.map((ticket, index) => {
                      const isSelected = selectedTicket?.ticketId === ticket.ticketId;
                      const drink = recipes.find((r) => r.recipeId === ticket.recipeId);
                      const remainingSeconds = Math.max(
                        0,
                        ticket.npc.maxWaitTimeSeconds - ticket.waitSeconds
                      );
                      const patiencePct = Math.round(
                        (remainingSeconds / ticket.npc.maxWaitTimeSeconds) * 100
                      );
                      const barColor =
                        patiencePct >= 50
                          ? 'bg-secondary'
                          : patiencePct >= 20
                          ? 'bg-amber-honey'
                          : 'bg-danger-red';
                      const textColor =
                        patiencePct >= 50
                          ? 'text-secondary'
                          : patiencePct >= 20
                          ? 'text-amber-honey'
                          : 'text-danger-red';

                      return (
                        <article
                          key={ticket.ticketId}
                          onClick={() => setSelectedTicketId(ticket.ticketId)}
                          className={`relative rounded-2xl p-4 transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-milk-foam shadow-[0_6px_16px_rgba(44,24,16,0.14)] border-primary -translate-y-0.5'
                              : 'bg-milk-foam/80 hover:bg-milk-foam shadow-xs border-outline-variant/40'
                          }`}
                        >
                          {isSelected && (
                            <div className="absolute -left-1 top-4 bottom-4 w-2 bg-primary rounded-r-md" />
                          )}

                          <div className="flex items-center justify-between mb-2.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-quicksand text-xs font-bold ${
                                  isSelected
                                    ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                                    : 'bg-surface-container-high text-on-surface-variant'
                                }`}
                              >
                                #{index + 1}
                              </span>
                              <div>
                                <h3 className="text-sm font-bold text-primary leading-tight">
                                  {ticket.npc.archetypeName}
                                </h3>
                                <span className="text-[11px] text-on-surface-variant">
                                  {ticket.npc.roleLabel}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                ticket.npc.badgeColor === 'red'
                                  ? 'bg-error-container text-on-error-container'
                                  : ticket.npc.badgeColor === 'green'
                                  ? 'bg-secondary-container text-on-secondary-container'
                                  : 'bg-tertiary-fixed text-on-tertiary-fixed'
                              }`}
                            >
                              {ticket.npc.badgeText}
                            </span>
                          </div>

                          <div className="bg-surface-container-lowest/80 rounded-xl p-2.5 mb-2.5 border border-outline-variant/30 flex flex-col gap-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-on-surface">
                                1x {drink?.drinkName}
                              </span>
                              <span className="text-[11px] font-bold text-primary">
                                Size {ticket.size}
                              </span>
                            </div>
                            <div className="text-[11px] text-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[14px] text-amber-honey">
                                tune
                              </span>
                              <span>
                                {ticket.sugarNote} • {ticket.iceNote}
                              </span>
                            </div>
                            {ticket.extraItemIds.length > 0 && (
                              <div className="text-[11px] font-semibold text-secondary">
                                + {ticket.extraItemIds.length}x Bánh sừng bò phô mai
                              </div>
                            )}
                          </div>

                          <div className="bg-surface-container-low p-2 rounded-lg mb-2.5 flex items-start gap-1.5 text-on-surface-variant">
                            <span className="material-symbols-outlined text-[15px] text-primary shrink-0 mt-0.5">
                              chat_bubble
                            </span>
                            <p className="text-xs italic leading-snug">{ticket.npc.orderQuote}</p>
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="text-on-surface-variant font-medium">
                                Độ kiên nhẫn:
                              </span>
                              <span className={`font-bold ${textColor}`}>
                                {patiencePct}% • {remainingSeconds}s còn lại
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${patiencePct}%` }}
                              />
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}

                  {/* Seating Capacity Status Card */}
                  <div className="p-3.5 rounded-xl bg-surface-container/80 flex items-center justify-between text-on-surface-variant border border-outline-variant/40">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[20px] text-secondary">chair</span>
                      <span className="text-xs">
                        Bàn đang có khách:{' '}
                        <strong className="text-on-surface font-bold">
                          {occupiedTables} / {startupConfig.seatingCapacity}
                        </strong>
                      </span>
                    </div>
                    <span className="text-[11px] bg-surface px-2 py-1 rounded-md text-primary font-semibold">
                      {startupConfig.modelType === 'Cart' ? 'Mang đi' : 'Tại quán'}
                    </span>
                  </div>
                </section>

                {/* CENTER COLUMN: Drink & Recipe Grid */}
                <section className="lg:col-span-5 xl:col-span-6 flex flex-col gap-4">
                  <div className="flex flex-col gap-3 bg-surface-container-low p-4 rounded-2xl shadow-xs border border-outline-variant/40">
                    <div className="flex items-center gap-2.5">
                      <div className="relative flex-1">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                          search
                        </span>
                        <input
                          type="text"
                          value={menuSearchQuery}
                          onChange={(e) => setMenuSearchQuery(e.target.value)}
                          placeholder="Tìm tên món (vd: cà phê sữa, bạc xỉu, cà phê trứng, trà đào)..."
                          className="w-full pl-10 pr-4 py-2 bg-surface rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-outline-variant/40"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      {(
                        [
                          { id: 'all', label: 'Tất cả món', icon: 'apps' },
                          { id: 'coffee', label: 'Cà phê truyền thống', icon: 'coffee' },
                          { id: 'specialty', label: 'Đặc sản Phố Cổ', icon: 'egg' },
                          { id: 'tea', label: 'Trà & Trái cây', icon: 'nutrition' },
                          { id: 'bakery', label: 'Bánh ngọt', icon: 'bakery_dining' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => setMenuCategoryFilter(cat.id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                            menuCategoryFilter === cat.id
                              ? 'bg-primary-container text-on-primary shadow-[0_2px_6px_rgba(107,66,38,0.25)]'
                              : 'bg-surface text-on-surface-variant hover:bg-surface-container-high border border-outline-variant/30'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">{cat.icon}</span>
                          <span>{cat.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Recipe Cards Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredMenuRecipes.map((recipe) => {
                      const isOrderedByCurrent = selectedTicket?.recipeId === recipe.recipeId;
                      const cogs = calculateBaseIngredientCost(recipe, ingredients);

                      return (
                        <div
                          key={recipe.recipeId}
                          className={`group bg-milk-foam rounded-2xl p-4 transition-all flex flex-col justify-between relative overflow-hidden border ${
                            isOrderedByCurrent
                              ? 'border-2 border-primary shadow-[0_8px_20px_rgba(44,24,16,0.14)]'
                              : 'border-outline-variant/40 shadow-[0_3px_10px_rgba(44,24,16,0.06)] hover:shadow-[0_6px_16px_rgba(44,24,16,0.1)]'
                          }`}
                        >
                          {recipe.badge && (
                            <div className="absolute top-3 right-3">
                              <span className="px-2 py-0.5 rounded-md bg-amber-honey/25 text-on-tertiary-fixed-variant text-[10px] font-bold">
                                {recipe.badge}
                              </span>
                            </div>
                          )}

                          <div>
                            <div className="w-12 h-12 rounded-2xl bg-primary-container/10 flex items-center justify-center text-primary mb-3 group-hover:scale-105 transition-transform">
                              <span className="material-symbols-outlined text-[28px]">
                                {recipe.icon}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-primary leading-snug">
                              {recipe.drinkName}
                            </h4>
                            <p className="text-xs text-on-surface-variant line-clamp-2 mt-1">
                              {recipe.description}
                            </p>
                          </div>

                          <div className="mt-4 pt-2.5 border-t border-outline-variant/30 flex items-center justify-between">
                            <div>
                              <span className="text-[10px] text-on-surface-variant block">
                                Giá bán (Vốn: {formatVND(cogs)})
                              </span>
                              <p className="font-quicksand text-lg font-bold text-primary">
                                {formatVND(recipe.sellingPriceVND)}
                              </p>
                            </div>
                            <button
                              onClick={() => handleAddDrinkToTicket(recipe.recipeId)}
                              className="w-9 h-9 rounded-xl bg-tertiary-container hover:bg-primary text-on-tertiary flex items-center justify-center shadow-[0_3px_0_#432613] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
                              title="Chọn món này cho phiếu order đang mở"
                            >
                              <span className="material-symbols-outlined text-[20px]">add</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Barista Tip Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container p-4 rounded-xl border border-outline-variant/40">
                    <div className="flex items-center gap-2 text-on-surface-variant text-xs">
                      <span className="material-symbols-outlined text-[20px] text-amber-honey">
                        tips_and_updates
                      </span>
                      <span>
                        Mẹo vận hành: Bạn có thể bấm <strong>“Tự Tay Pha Chế Chuẩn Vị”</strong> để căn
                        chỉnh từng ml sữa đặc &amp; cà phê phin giúp đạt 5 sao tuyệt đối!
                      </span>
                    </div>
                    <button
                      onClick={() => setActiveTab('barista-station')}
                      className="px-3.5 py-1.5 bg-primary text-on-primary text-xs rounded-lg hover:bg-primary-container transition-colors font-semibold shadow-xs cursor-pointer"
                    >
                      Mở Quầy Pha Chế →
                    </button>
                  </div>
                </section>

                {/* RIGHT COLUMN: Paper Craft Receipt Chit & Checkout */}
                <section className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
                  <div className="relative bg-milk-foam rounded-2xl p-5 shadow-[0_8px_24px_rgba(44,24,16,0.12)] border border-outline-variant/50 flex flex-col justify-between overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-primary-container/20 via-transparent to-primary-container/20" />

                    {selectedTicket && selectedRecipe ? (
                      <>
                        <div>
                          <div className="flex items-center justify-between border-b border-dashed border-outline-variant pb-3 mb-4">
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">
                                PHIẾU ORDER PHÒNG PHA CHẾ
                              </span>
                              <h3 className="font-quicksand text-xl text-primary font-bold">
                                {selectedTicket.orderNumber}
                              </h3>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] text-on-surface-variant">Khách hàng:</span>
                              <p className="text-sm text-primary font-bold">
                                {selectedTicket.npc.archetypeName}
                              </p>
                            </div>
                          </div>

                          {/* Itemized Receipt List */}
                          <div className="flex flex-col gap-2.5 mb-4">
                            <div className="flex flex-col gap-1 bg-surface-container-low p-3 rounded-xl border border-outline-variant/30">
                              <div className="flex items-start justify-between">
                                <div className="flex-1 pr-2">
                                  <span className="text-sm text-on-surface font-bold">
                                    1x {selectedRecipe.drinkName}
                                  </span>
                                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                    <button
                                      onClick={() =>
                                        setOrderQueue((prev) =>
                                          prev.map((t) =>
                                            t.ticketId === selectedTicket.ticketId
                                              ? { ...t, size: t.size === 'M' ? 'L' : 'M' }
                                              : t
                                          )
                                        )
                                      }
                                      className="px-2 py-0.5 bg-surface text-primary rounded text-[11px] font-semibold border border-outline-variant/50 cursor-pointer"
                                    >
                                      Size {selectedTicket.size}{' '}
                                      {selectedTicket.size === 'L' ? '(+5k)' : '(Chuẩn)'}
                                    </button>
                                    <span className="text-outline text-xs">•</span>
                                    <span className="text-on-surface-variant text-xs">
                                      {selectedTicket.sugarNote}
                                    </span>
                                  </div>
                                  <div className="text-on-surface-variant italic text-[11px] mt-1">
                                    {selectedTicket.iceNote}
                                  </div>
                                </div>
                                <span className="text-sm text-primary font-bold whitespace-nowrap">
                                  {formatVND(
                                    selectedRecipe.sellingPriceVND +
                                      (selectedTicket.size === 'L' ? 5000 : 0)
                                  )}
                                </span>
                              </div>
                            </div>

                            {selectedTicket.extraItemIds.map((extraId, i) => {
                              const extra = recipes.find((r) => r.recipeId === extraId);
                              if (!extra) return null;
                              return (
                                <div
                                  key={`${extraId}_${i}`}
                                  className="flex items-center justify-between bg-surface-container-low px-3 py-2 rounded-xl text-xs"
                                >
                                  <span className="font-semibold text-on-surface">
                                    + 1x {extra.drinkName}
                                  </span>
                                  <span className="font-bold text-primary">
                                    {formatVND(extra.sellingPriceVND)}
                                  </span>
                                </div>
                              );
                            })}

                            {/* Up-sell Croissant button */}
                            {!selectedTicket.extraItemIds.includes('recipe_croissant') && (
                              <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface/60 border border-dashed border-outline-variant text-on-surface-variant">
                                <span className="text-xs">+ Gợi ý kèm: Bánh sừng bò (25k)</span>
                                <button
                                  onClick={() => handleAddDrinkToTicket('recipe_croissant')}
                                  className="text-xs text-secondary font-bold hover:underline cursor-pointer"
                                >
                                  + Mời khách
                                </button>
                              </div>
                            )}
                          </div>

                          {/* NPC Priority Hint */}
                          <div className="flex items-center justify-between text-on-surface-variant text-xs py-1">
                            <span className="flex items-center gap-1">
                              <span className="material-symbols-outlined text-[16px] text-secondary">
                                psychology
                              </span>
                              Ngân sách kỳ vọng khách:
                            </span>
                            <span className="text-primary font-semibold">
                              {formatVND(selectedTicket.npc.expectedBudgetVND)}
                            </span>
                          </div>

                          {/* Total Breakdown */}
                          <div className="flex flex-col gap-1 py-3 border-t border-dashed border-outline-variant mt-2">
                            <div className="flex justify-between text-xs text-on-surface-variant">
                              <span>Giá vốn nguyên liệu (COGS):</span>
                              <span>
                                {formatVND(
                                  calculateBaseIngredientCost(selectedRecipe, ingredients)
                                )}
                              </span>
                            </div>
                            <div className="flex justify-between items-baseline pt-2 mt-1 border-t border-outline-variant/40">
                              <span className="text-sm text-primary font-bold">
                                Tổng thanh toán:
                              </span>
                              <span className="font-quicksand text-2xl text-primary font-bold">
                                {formatVND(calculateTicketPrice(selectedTicket))}
                              </span>
                            </div>
                          </div>

                          {/* Payment Method Toggle */}
                          <div className="mt-3 flex flex-col gap-1.5">
                            <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">
                              Phương thức nhận tiền:
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setPaymentMethod('cash')}
                                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                  paymentMethod === 'cash'
                                    ? 'bg-primary text-on-primary shadow-xs'
                                    : 'bg-surface hover:bg-surface-container text-on-surface border border-outline-variant/40'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[17px]">
                                  payments
                                </span>
                                <span>Tiền mặt</span>
                              </button>
                              <button
                                onClick={() => setPaymentMethod('vietqr')}
                                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                  paymentMethod === 'vietqr'
                                    ? 'bg-primary text-on-primary shadow-xs'
                                    : 'bg-surface hover:bg-surface-container text-on-surface border border-outline-variant/40'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[17px] text-secondary">
                                  qr_code_2
                                </span>
                                <span>VietQR</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Action CTAs */}
                        <div className="mt-5 flex flex-col gap-2.5">
                          <button
                            onClick={() => handleServeCurrentOrder('quick-pos')}
                            className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/90 text-on-secondary text-sm font-bold flex items-center justify-center gap-2 shadow-[0_4px_0_#215025] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[22px]">
                              check_circle
                            </span>
                            <span>Thanh Toán &amp; Phục Vụ Ngay</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setActiveTab('barista-station')}
                              className="flex-1 py-2 px-3 rounded-xl bg-[#D9824B] hover:bg-[#c5703a] text-milk-foam text-xs font-bold transition-colors text-center shadow-[0_3px_0_#8F4A21] cursor-pointer"
                            >
                              Tự Tay Pha Chế Chuẩn Vị
                            </button>
                            <button
                              onClick={handleCancelCurrentOrder}
                              className="py-2 px-3 rounded-xl bg-error-container hover:bg-danger-red hover:text-on-error text-danger-red text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">cancel</span>
                              <span>Hủy</span>
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="py-10 text-center text-on-surface-variant text-sm">
                        Chọn một phiếu order bên trái để thanh toán &amp; pha chế.
                      </div>
                    )}
                  </div>

                  {/* Low Inventory Quick Alert Widget */}
                  {lowStockIngredient && (
                    <div className="bg-surface-container-high/90 rounded-2xl p-3.5 flex items-center gap-3 shadow-xs border border-outline-variant/40">
                      <div className="w-10 h-10 rounded-xl bg-amber-honey/20 text-on-tertiary-fixed-variant flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[22px]">inventory</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-primary font-bold truncate">
                          {lowStockIngredient.displayName}: còn{' '}
                          {Math.round(lowStockIngredient.remainingUnits)} {lowStockIngredient.unit}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          Hạn dùng: {lowStockIngredient.shelfLifeDays} ngày • Bấm để nhập thêm
                        </p>
                      </div>
                      <button
                        onClick={() => setActiveTab('inventory-storage')}
                        className="px-3 py-1.5 rounded-lg bg-surface text-primary text-xs font-bold hover:bg-surface-container shadow-2xs whitespace-nowrap cursor-pointer"
                      >
                        Nhập kho
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ================= TAB 2: FIRST-PERSON BARISTA CRAFTING STATION ================= */}
            {activeTab === 'barista-station' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Customer & Order Ticket Spec */}
                <div className="lg:col-span-4 bg-milk-foam rounded-2xl p-5 shadow-md border border-outline-variant/50 flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-dashed border-outline-variant pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                        ĐƠN ĐANG ĐỨNG QUẦY PHA CHẾ
                      </span>
                      <h2 className="font-quicksand text-xl font-bold text-primary">
                        {selectedRecipe?.drinkName}
                      </h2>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary text-xs font-bold">
                      {selectedTicket ? selectedTicket.orderNumber : '#FREE-BREW'}
                    </span>
                  </div>

                  {selectedTicket && (
                    <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant/40 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">
                          Khách: {selectedTicket.npc.archetypeName} ({selectedTicket.npc.roleLabel})
                        </span>
                        <span className="text-xs font-bold text-secondary">
                          Đã chờ: {selectedTicket.waitSeconds}s / {selectedTicket.npc.maxWaitTimeSeconds}s
                        </span>
                      </div>
                      <p className="text-xs italic text-on-surface-variant">
                        {selectedTicket.npc.orderQuote}
                      </p>
                      <div className="text-xs text-primary font-semibold">
                        Yêu cầu: Size {selectedTicket.size} • {selectedTicket.sugarNote} •{' '}
                        {selectedTicket.iceNote}
                      </div>
                    </div>
                  )}

                  {/* Flavor Profile Target Comparison */}
                  <div className="bg-surface p-4 rounded-xl border border-outline-variant/40 flex flex-col gap-2.5">
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">
                      Hồ sơ hương vị mục tiêu (5 chiều)
                    </span>
                    {(
                      [
                        { key: 'sweetness', label: 'Độ ngọt (Sweetness)' },
                        { key: 'bitterness', label: 'Độ đắng (Bitterness)' },
                        { key: 'creaminess', label: 'Độ béo ngậy (Creaminess)' },
                        { key: 'aroma', label: 'Hương thơm (Aroma)' },
                        { key: 'novelty', label: 'Độ độc đáo (Novelty)' },
                      ] as const
                    ).map((dim) => {
                      const val = selectedRecipe?.idealFlavorProfile[dim.key] ?? 0.5;
                      return (
                        <div key={dim.key} className="flex flex-col gap-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-on-surface-variant">{dim.label}</span>
                            <span className="font-bold text-primary">{Math.round(val * 100)}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                            <div
                              className="h-full bg-primary-container rounded-full"
                              style={{ width: `${val * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Interactive Step-by-Step Barista Workbench */}
                <div className="lg:col-span-8 bg-milk-foam rounded-2xl p-6 shadow-md border border-outline-variant/50 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-4">
                    <div>
                      <h3 className="font-quicksand text-xl font-bold text-primary">
                        Thao Tác Định Lượng Từng Bước (Crafting Execution Engine)
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        Căn chỉnh chính xác định lượng nằm trong vùng sai số cho phép để đạt 100% điểm kỹ thuật pha chế.
                      </p>
                    </div>
                    <div className="bg-secondary-container px-4 py-2 rounded-xl text-on-secondary-container flex items-center gap-2">
                      <span className="material-symbols-outlined text-[20px]">workspace_premium</span>
                      <span className="text-sm font-bold">
                        Độ chuẩn kỹ thuật: {liveCraftingPreviewScore}%
                      </span>
                    </div>
                  </div>

                  {/* Step Sliders */}
                  <div className="flex flex-col gap-4">
                    {selectedRecipe?.craftingSteps.map((step, idx) => {
                      const currentVal = stepAmounts[idx] ?? step.targetAmount;
                      const absError = Math.abs(currentVal - step.targetAmount);
                      const isPerfect = absError <= step.allowedTolerance;
                      const isFailed = absError >= step.maxErrorThreshold;
                      const minSlider = Math.max(0, Math.round(step.targetAmount - step.maxErrorThreshold * 1.2));
                      const maxSlider = Math.round(step.targetAmount + step.maxErrorThreshold * 1.2);

                      return (
                        <div
                          key={idx}
                          className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/50 flex flex-col gap-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                                B{idx + 1}
                              </span>
                              <div>
                                <h4 className="text-sm font-bold text-primary">
                                  {step.stepDescription}
                                </h4>
                                <span className="text-[11px] text-on-surface-variant">
                                  Chuẩn: <strong>{step.targetAmount} {step.unitLabel}</strong> (Sai số cho phép ±{step.allowedTolerance} {step.unitLabel})
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                  isPerfect
                                    ? 'bg-secondary-container text-on-secondary-container'
                                    : isFailed
                                    ? 'bg-error-container text-on-error-container'
                                    : 'bg-amber-honey/25 text-on-tertiary-fixed'
                                }`}
                              >
                                Đang đong: {currentVal} {step.unitLabel} •{' '}
                                {isPerfect ? 'Chuẩn Vàng' : isFailed ? 'Lệch Nặng' : 'Tạm Ổn'}
                              </span>
                              <button
                                onClick={() =>
                                  setStepAmounts((prev) => ({ ...prev, [idx]: step.targetAmount }))
                                }
                                className="px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-container-high text-primary text-xs font-semibold border border-outline-variant/50 cursor-pointer"
                              >
                                Đong chuẩn
                              </button>
                            </div>
                          </div>

                          <input
                            type="range"
                            min={minSlider}
                            max={maxSlider}
                            step={1}
                            value={currentVal}
                            onChange={(e) =>
                              setStepAmounts((prev) => ({
                                ...prev,
                                [idx]: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-primary cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Sweetness Adjustment & Finish CTA */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-outline-variant/40">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-primary">Chỉnh gu ngọt theo khách:</span>
                      {(
                        [
                          { id: 'less', label: 'Ít ngọt (50%)' },
                          { id: 'normal', label: 'Ngọt chuẩn (100%)' },
                          { id: 'more', label: 'Thêm ngọt (120%)' },
                        ] as const
                      ).map((mod) => (
                        <button
                          key={mod.id}
                          onClick={() => setSelectedSweetnessMod(mod.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            selectedSweetnessMod === mod.id
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface text-on-surface-variant border border-outline-variant/40'
                          }`}
                        >
                          {mod.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setActiveTab('pos-counter')}
                        className="px-4 py-2.5 rounded-xl bg-surface hover:bg-surface-container-high text-primary text-xs font-bold border border-outline-variant cursor-pointer"
                      >
                        Quay lại POS
                      </button>
                      <button
                        onClick={() => {
                          handleServeCurrentOrder('precision-barista');
                          setActiveTab('pos-counter');
                        }}
                        className="px-6 py-3 rounded-xl bg-[#D9824B] hover:bg-[#c5703a] text-milk-foam text-sm font-bold flex items-center gap-2 shadow-[0_4px_0_#8F4A21] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">local_cafe</span>
                        <span>Hoàn Tất Pha Chế &amp; Giao Khách</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 3: DRINK RECIPES & PRICING ================= */}
            {activeTab === 'drink-recipes' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {recipes.map((recipe) => {
                  const cogs = calculateBaseIngredientCost(recipe, ingredients);
                  const marginPct = Math.round(
                    ((recipe.sellingPriceVND - cogs) / Math.max(1, recipe.sellingPriceVND)) * 100
                  );

                  return (
                    <div
                      key={recipe.recipeId}
                      className="bg-milk-foam rounded-2xl p-5 shadow-sm border border-outline-variant/50 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-primary-container/10 text-primary flex items-center justify-center">
                              <span className="material-symbols-outlined text-[28px]">
                                {recipe.icon}
                              </span>
                            </div>
                            <div>
                              <h3 className="font-quicksand text-lg font-bold text-primary">
                                {recipe.drinkName}
                              </h3>
                              <span className="text-xs text-on-surface-variant">
                                Giá thị trường tham chiếu: {formatVND(recipe.referenceMarketPriceVND)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-on-surface-variant mb-3">{recipe.description}</p>

                        <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-1.5 mb-3">
                          <span className="text-[11px] font-bold text-primary uppercase">
                            Quy trình định lượng chuẩn:
                          </span>
                          {recipe.craftingSteps.map((step, i) => (
                            <div key={i} className="text-xs text-on-surface flex justify-between">
                              <span>
                                {i + 1}. {step.stepDescription}
                              </span>
                              <strong className="text-primary">
                                {step.targetAmount} {step.unitLabel}
                              </strong>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-outline-variant/40 pt-3 flex flex-col gap-2.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-on-surface-variant">Giá vốn nguyên liệu (COGS):</span>
                          <strong className="text-on-surface">{formatVND(cogs)}</strong>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-on-surface-variant">Biên lợi nhuận gộp:</span>
                          <strong className="text-secondary">{marginPct}%</strong>
                        </div>

                        <div className="flex items-center justify-between bg-surface p-2.5 rounded-xl border border-outline-variant/40">
                          <span className="text-xs font-bold text-primary">Giá bán tại quán:</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                setRecipes((prev) =>
                                  prev.map((r) =>
                                    r.recipeId === recipe.recipeId
                                      ? {
                                          ...r,
                                          sellingPriceVND: Math.max(10000, r.sellingPriceVND - 2000),
                                        }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-surface-container-high text-primary font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-quicksand font-bold text-base text-primary min-w-[80px] text-center">
                              {formatVND(recipe.sellingPriceVND)}
                            </span>
                            <button
                              onClick={() =>
                                setRecipes((prev) =>
                                  prev.map((r) =>
                                    r.recipeId === recipe.recipeId
                                      ? { ...r, sellingPriceVND: r.sellingPriceVND + 2000 }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-surface-container-high text-primary font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ================= TAB 4: INVENTORY WAREHOUSE ================= */}
            {activeTab === 'inventory-storage' && (
              <div className="bg-milk-foam rounded-2xl p-6 shadow-sm border border-outline-variant/50 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/40 pb-4">
                  <div>
                    <h2 className="font-quicksand text-xl font-bold text-primary">
                      Bảng Kiểm Kê Tồn Kho &amp; Đặt Hàng Nhà Cung Cấp
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      Theo dõi lượng tồn kho thực tế và hạn sử dụng để không bị đứt hàng giờ cao điểm.
                    </p>
                  </div>
                  <div className="bg-surface-container px-4 py-2 rounded-xl text-xs font-semibold text-primary">
                    Tiền mặt khả dụng: <strong className="text-secondary">{formatVND(cashVND)}</strong>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant/50 text-[11px] uppercase text-on-surface-variant">
                        <th className="py-3 px-4">Nguyên liệu</th>
                        <th className="py-3 px-4">Mức tồn kho</th>
                        <th className="py-3 px-4">Đơn giá vốn</th>
                        <th className="py-3 px-4">Hạn bảo quản</th>
                        <th className="py-3 px-4 text-right">Nhập thêm hàng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/30 text-sm">
                      {Object.values(ingredients).map((ing) => {
                        const pct = Math.round((ing.remainingUnits / ing.maxCapacity) * 100);
                        const batchCost = Math.round(ing.batchRestockAmount * ing.unitCostVND);
                        const barColor =
                          pct >= 50
                            ? 'bg-secondary'
                            : pct >= 25
                            ? 'bg-amber-honey'
                            : 'bg-danger-red';

                        return (
                          <tr key={ing.ingredientId} className="hover:bg-surface-container-low/70">
                            <td className="py-3.5 px-4 font-bold text-primary">{ing.displayName}</td>
                            <td className="py-3.5 px-4 min-w-[220px]">
                              <div className="flex justify-between text-xs mb-1">
                                <span className="font-semibold">
                                  {Math.round(ing.remainingUnits)} / {ing.maxCapacity} {ing.unit}
                                </span>
                                <span className="text-on-surface-variant">{pct}%</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${barColor}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-on-surface-variant">
                              {formatVND(ing.unitCostVND)} / {ing.unit}
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                                  ing.shelfLifeDays <= 3
                                    ? 'bg-amber-honey/25 text-on-tertiary-fixed'
                                    : 'bg-secondary-container text-on-secondary-container'
                                }`}
                              >
                                {ing.shelfLifeDays} ngày
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => handleRestockIngredient(ing.ingredientId, 1)}
                                disabled={
                                  cashVND < batchCost || ing.remainingUnits >= ing.maxCapacity
                                }
                                className="px-3.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary/90 disabled:opacity-40 text-on-secondary text-xs font-bold shadow-[0_2px_0_#215025] cursor-pointer"
                              >
                                + Nhập {ing.batchRestockAmount} {ing.unit} ({formatVND(batchCost)})
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 5: SHOP UPGRADES & STAFF HIRING ================= */}
            {activeTab === 'shop-upgrades' && (
              <div className="flex flex-col gap-5">
                {/* Summary KPI Bar of Shop Attributes */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="bg-milk-foam p-4 rounded-2xl border border-outline-variant/40 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Điểm Vệ sinh quán</span>
                    <p className="font-quicksand text-2xl font-bold text-secondary">
                      {Math.round(shopModifiers.hygieneScore01 * 100)} / 100
                    </p>
                  </div>
                  <div className="bg-milk-foam p-4 rounded-2xl border border-outline-variant/40 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Điểm Không gian &amp; Nhạc</span>
                    <p className="font-quicksand text-2xl font-bold text-primary">
                      {Math.round(shopModifiers.ambianceScore01 * 100)} / 100
                    </p>
                  </div>
                  <div className="bg-milk-foam p-4 rounded-2xl border border-outline-variant/40 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Điểm Thái độ phục vụ</span>
                    <p className="font-quicksand text-2xl font-bold text-primary">
                      {Math.round(shopModifiers.attitudeScore01 * 100)} / 100
                    </p>
                  </div>
                  <div className="bg-milk-foam p-4 rounded-2xl border border-outline-variant/40 shadow-xs flex items-center justify-between">
                    <div>
                      <span className="text-xs text-on-surface-variant">Bảo dưỡng máy pha</span>
                      <p className="font-quicksand text-xl font-bold text-amber-honey">
                        {Math.round(machineCondition01 * 100)}%
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (cashVND >= 150000 && machineCondition01 < 1) {
                          setCashVND((c) => c - 150000);
                          setMachineCondition01(1.0);
                          setDailyMachineCycles(0);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
                    >
                      Bảo trì (150k)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {upgrades.map((upg) => (
                    <div
                      key={upg.id}
                      className={`bg-milk-foam rounded-2xl p-5 border flex flex-col justify-between gap-4 ${
                        upg.isPurchased
                          ? 'border-secondary bg-secondary-container/15'
                          : 'border-outline-variant/50 shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-12 h-12 rounded-2xl bg-primary-container/10 text-primary flex items-center justify-center">
                            <span className="material-symbols-outlined text-[26px]">
                              {upg.icon}
                            </span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[10px] font-bold uppercase">
                            {upg.category === 'CoffeeMachine'
                              ? 'Thiết bị pha chế'
                              : upg.category === 'Interior'
                              ? 'Nội thất & Tiện ích'
                              : 'Tuyển Nhân viên'}
                          </span>
                        </div>

                        <h3 className="font-quicksand text-lg font-bold text-primary">
                          {upg.title}
                        </h3>
                        <p className="text-xs text-on-surface-variant mt-1">{upg.description}</p>
                        <div className="mt-3 inline-block px-2.5 py-1 rounded-lg bg-surface-container text-secondary text-xs font-bold">
                          {upg.effectSummary}
                        </div>
                      </div>

                      <div className="border-t border-outline-variant/40 pt-3 flex items-center justify-between">
                        <span className="font-quicksand text-lg font-bold text-primary">
                          {formatVND(upg.costVND)}
                        </span>
                        {upg.isPurchased ? (
                          <span className="px-3.5 py-1.5 rounded-xl bg-secondary text-on-secondary text-xs font-bold flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">check</span>
                            Đã trang bị
                          </span>
                        ) : (
                          <button
                            onClick={() => handlePurchaseUpgrade(upg.id)}
                            disabled={cashVND < upg.costVND}
                            className="px-4 py-2 rounded-xl bg-[#D9824B] hover:bg-[#c5703a] disabled:opacity-40 text-milk-foam text-xs font-bold shadow-[0_3px_0_#8F4A21] cursor-pointer"
                          >
                            {upg.category === 'StaffHiring' ? 'Tuyển dụng ngay' : 'Nâng cấp ngay'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 6: CUSTOMER REVIEW APP ("QUÁN QUEN REVIEW") ================= */}
            {activeTab === 'customer-reviews' && (
              <div className="max-w-4xl mx-auto w-full bg-espresso-dark p-4 rounded-[28px] shadow-2xl border-4 border-[#6B4226]">
                <div className="bg-surface rounded-[22px] p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-milk-foam p-5 rounded-2xl border border-outline-variant/40">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-amber-honey/20 text-amber-honey flex flex-col items-center justify-center font-quicksand font-bold">
                        <span className="text-2xl leading-none">{averageStarRating}★</span>
                        <span className="text-[10px] text-primary mt-0.5">{reviews.length} bài</span>
                      </div>
                      <div>
                        <h2 className="font-quicksand text-xl font-bold text-primary">
                          Quán Quen Review – Cộng Đồng Cà Phê Việt
                        </h2>
                        <p className="text-xs text-on-surface-variant">
                          Chỉ số danh tiếng khu vực: <strong>{reputationScore}/100</strong> • Tự động
                          sinh từ công thức hài lòng của từng vị khách NPC.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-surface-container p-1 rounded-full">
                      {(
                        [
                          { id: 'all', label: `Tất cả (${reviews.length})` },
                          { id: '5star', label: '5 sao tuyệt đối' },
                          { id: 'low', label: 'Cần khắc phục (≤3★)' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setReviewFilter(tab.id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            reviewFilter === tab.id
                              ? 'bg-primary-container text-on-primary shadow-xs'
                              : 'text-on-surface-variant hover:text-primary'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3.5">
                    {filteredReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-milk-foam p-4 rounded-2xl border border-outline-variant/40 shadow-2xs flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary font-quicksand font-bold text-sm flex items-center justify-center">
                              {rev.authorName.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-primary">
                                  {rev.authorName}
                                </span>
                                <span className="text-[11px] text-on-surface-variant">
                                  • {rev.roleLabel}
                                </span>
                                {rev.isRegular && (
                                  <span className="px-2 py-0.2 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                                    Khách quen
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-on-surface-variant">
                                Món đã gọi: <strong>{rev.drinkName}</strong> • {rev.timestamp}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5 text-amber-honey font-bold text-sm">
                            {'★'.repeat(rev.starRating)}
                            <span className="text-outline-variant">
                              {'★'.repeat(5 - rev.starRating)}
                            </span>
                          </div>
                        </div>

                        <p className="text-sm text-on-surface leading-relaxed">{rev.content}</p>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {rev.tags.map((tag, i) => (
                              <span
                                key={i}
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  tag.positive
                                    ? 'bg-secondary-container/40 text-secondary border-secondary/40'
                                    : 'bg-error-container/50 text-danger-red border-danger-red/40'
                                }`}
                              >
                                {tag.label}
                              </span>
                            ))}
                          </div>
                          <span className="text-xs text-on-surface-variant flex items-center gap-1">
                            <span className="material-symbols-outlined text-[15px] text-danger-red">
                              favorite
                            </span>
                            {rev.socialLikesCount} lượt thích
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 7: SHIFT LEDGER & FINANCIAL REPORT ================= */}
            {activeTab === 'shift-ledger' && (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-milk-foam p-5 rounded-2xl border border-outline-variant/50 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Doanh thu bán hàng ca này</span>
                    <p className="font-quicksand text-2xl font-bold text-secondary mt-1">
                      +{formatVND(currentLedger.cashRevenue)}
                    </p>
                  </div>
                  <div className="bg-milk-foam p-5 rounded-2xl border border-outline-variant/50 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Chi phí nguyên liệu (COGS)</span>
                    <p className="font-quicksand text-2xl font-bold text-danger-red mt-1">
                      -{formatVND(currentLedger.rawMaterialExpenses)}
                    </p>
                  </div>
                  <div className="bg-milk-foam p-5 rounded-2xl border border-outline-variant/50 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Chi phí vận hành &amp; Sự cố</span>
                    <p className="font-quicksand text-2xl font-bold text-danger-red mt-1">
                      -{formatVND(currentLedger.overheadExpenses)}
                    </p>
                  </div>
                  <div className="bg-milk-foam p-5 rounded-2xl border border-outline-variant/50 shadow-xs">
                    <span className="text-xs text-on-surface-variant">Lợi nhuận ròng trong ca</span>
                    <p
                      className={`font-quicksand text-2xl font-bold mt-1 ${
                        getLedgerNetProfit(currentLedger) >= 0 ? 'text-secondary' : 'text-danger-red'
                      }`}
                    >
                      {formatVND(getLedgerNetProfit(currentLedger))}
                    </p>
                  </div>
                </div>

                <div className="bg-milk-foam rounded-2xl p-6 border border-outline-variant/50 shadow-xs flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-quicksand text-lg font-bold text-primary">
                      Lịch Sử Sổ Sách Các Ca Đã Chốt
                    </h3>
                    <button
                      onClick={handleAdvanceShift}
                      className="px-4 py-2 rounded-xl bg-[#D9824B] text-milk-foam text-xs font-bold shadow-[0_3px_0_#8F4A21] cursor-pointer"
                    >
                      Chốt Ca Hiện Tại &amp; Sang Ca Mới
                    </button>
                  </div>

                  {pastLedgers.length === 0 ? (
                    <p className="text-xs text-on-surface-variant py-4">
                      Chưa có ca nào được chốt. Hãy phục vụ khách và bấm “Chốt Ca &amp; Sang Ca Tiếp” để
                      lưu sổ sách.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-outline-variant/50 text-on-surface-variant uppercase">
                            <th className="py-2.5 px-3">Ngày &amp; Ca</th>
                            <th className="py-2.5 px-3">Số đơn hoàn thành</th>
                            <th className="py-2.5 px-3">Doanh thu</th>
                            <th className="py-2.5 px-3">Chi phí (COGS + Vận hành)</th>
                            <th className="py-2.5 px-3">Lợi nhuận ròng</th>
                            <th className="py-2.5 px-3">Số dư cuối ca</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/30">
                          {pastLedgers.map((led, idx) => (
                            <tr key={idx}>
                              <td className="py-3 px-3 font-bold text-primary">
                                Ngày {led.day} • {led.shiftName}
                              </td>
                              <td className="py-3 px-3">
                                {led.ordersCompleted} đơn (Hài lòng TB:{' '}
                                {Math.round(getLedgerAverageSatisfaction(led))}%)
                              </td>
                              <td className="py-3 px-3 text-secondary font-bold">
                                +{formatVND(led.cashRevenue)}
                              </td>
                              <td className="py-3 px-3 text-danger-red">
                                -{formatVND(led.rawMaterialExpenses + led.overheadExpenses)}
                              </td>
                              <td className="py-3 px-3 font-bold">
                                {formatVND(getLedgerNetProfit(led))}
                              </td>
                              <td className="py-3 px-3 font-bold text-primary">
                                {formatVND(getLedgerClosingCash(led))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ================= MODAL 1: DRAMA EVENT DIALOG (A / B / C Choices) ================= */}
      {activeDrama && (
        <div className="fixed inset-0 bg-[#2C1810]/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-milk-foam max-w-2xl w-full rounded-3xl p-6 shadow-2xl border-2 border-[#6B4226] flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-error-container text-danger-red flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[28px]">warning</span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-danger-red">
                  TÌNH HUỐNG KHẨN CẤP TRONG CA
                </span>
                <h3 className="font-quicksand text-xl font-bold text-primary">
                  {activeDrama.title}
                </h3>
              </div>
            </div>

            <p className="text-sm text-on-surface bg-surface-container-low p-4 rounded-2xl border border-outline-variant/40 leading-relaxed">
              {activeDrama.description}
            </p>

            {!dramaOutcome ? (
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-bold text-primary">
                  Chọn phương án xử lý của chủ quán:
                </span>
                {[activeDrama.choiceA, activeDrama.choiceB, activeDrama.choiceC].map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => handleSelectDramaChoice(ch)}
                    className="w-full text-left p-3.5 rounded-2xl bg-surface hover:bg-surface-container-high border border-outline-variant/60 transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-xs font-bold text-primary">{ch.choiceText}</span>
                    <span className="text-[11px] font-semibold text-on-surface-variant whitespace-nowrap">
                      Uy tín: {ch.reputationImpact >= 0 ? `+${ch.reputationImpact}` : ch.reputationImpact} •{' '}
                      {ch.costImpactVND === 0 ? '0 đ' : formatVND(ch.costImpactVND)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="bg-secondary-container/30 border border-secondary p-4 rounded-2xl flex flex-col gap-3">
                <div className="text-xs font-bold text-primary">
                  Kết quả lựa chọn ({dramaOutcome.id}):
                </div>
                <p className="text-sm text-on-surface">{dramaOutcome.outcomeDescription}</p>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-bold text-secondary">
                    Thay đổi uy tín:{' '}
                    {dramaOutcome.reputationImpact >= 0
                      ? `+${dramaOutcome.reputationImpact}`
                      : dramaOutcome.reputationImpact}{' '}
                    | Chi phí: {formatVND(dramaOutcome.costImpactVND)}
                  </span>
                  <button
                    onClick={() => {
                      setActiveDrama(null);
                      setDramaOutcome(null);
                    }}
                    className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
                  >
                    Tiếp tục vận hành quán
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL 2: STARTUP CAPITAL, MODEL & THEME CONFIG ================= */}
      {showStartupModal && (
        <div className="fixed inset-0 bg-[#2C1810]/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-milk-foam max-w-3xl w-full rounded-3xl p-6 shadow-2xl border-2 border-[#6B4226] flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  KHỞI NGHIỆP QUÁN NƯỚC • CHỌN VỐN, MÔ HÌNH &amp; CHỦ ĐỀ
                </span>
                <h2 className="font-quicksand text-2xl font-bold text-primary">
                  Thiết Lập Hành Trình Brew &amp; Dream
                </h2>
              </div>
              <button
                onClick={() => setShowStartupModal(false)}
                className="text-xs font-bold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>

            {/* 1. Capital Choice */}
            <div>
              <h4 className="text-xs font-bold text-primary uppercase mb-2">
                1. Chọn mức vốn tự cấp ban đầu:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    {
                      id: 'Hard30M',
                      title: '30 Triệu – Khó',
                      cap: 30000000,
                      mult: 2.0,
                      desc: 'Vốn mỏng, cần xoay vòng nguyên liệu khéo léo. Điểm thưởng x2.0',
                    },
                    {
                      id: 'Medium100M',
                      title: '100 Triệu – Vừa',
                      cap: 100000000,
                      mult: 1.5,
                      desc: 'Cân bằng giữa thuê mặt bằng và nâng cấp máy. Điểm thưởng x1.5',
                    },
                    {
                      id: 'Easy300M',
                      title: '300 Triệu – Dễ',
                      cap: 300000000,
                      mult: 1.0,
                      desc: 'Dư dả đầu tư máy Espresso Ý & thuê nhân sự sớm. Điểm thưởng x1.0',
                    },
                  ] as const
                ).map((tier) => (
                  <button
                    key={tier.id}
                    onClick={() => {
                      setStartupConfig((prev) => ({
                        ...prev,
                        capitalTier: tier.id,
                        capitalVND: tier.cap,
                        scoreMultiplier: tier.mult,
                      }));
                      setCashVND(tier.cap);
                    }}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer ${
                      startupConfig.capitalTier === tier.id
                        ? 'border-2 border-primary bg-surface-container-low shadow-sm'
                        : 'border-outline-variant/50 bg-surface'
                    }`}
                  >
                    <div className="font-quicksand font-bold text-sm text-primary">
                      {tier.title}
                    </div>
                    <p className="text-[11px] text-on-surface-variant mt-1">{tier.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Shop Model Choice */}
            <div>
              <h4 className="text-xs font-bold text-primary uppercase mb-2">
                2. Chọn mô hình mặt bằng kinh doanh:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() =>
                    setStartupConfig((prev) => ({
                      ...prev,
                      modelType: 'Cart',
                      modelName: 'Xe Cà Phê Vỉa Hè Phố Cổ',
                      dailyRentVND: 60000,
                      seatingCapacity: 4,
                    }))
                  }
                  className={`p-4 rounded-2xl text-left border cursor-pointer ${
                    startupConfig.modelType === 'Cart'
                      ? 'border-2 border-primary bg-surface-container-low'
                      : 'border-outline-variant/50 bg-surface'
                  }`}
                >
                  <div className="font-quicksand font-bold text-sm text-primary">
                    Xe Nước Lưu Động (Chi phí cố định thấp: 60k/ngày)
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Chủ yếu bán mang đi cho dân văn phòng &amp; tài xế, ít ghế ngồi lại.
                  </p>
                </button>

                <button
                  onClick={() =>
                    setStartupConfig((prev) => ({
                      ...prev,
                      modelType: 'SmallCafe',
                      modelName: 'Tiệm Cà Phê Phố Cổ',
                      dailyRentVND: 250000,
                      seatingCapacity: 12,
                    }))
                  }
                  className={`p-4 rounded-2xl text-left border cursor-pointer ${
                    startupConfig.modelType === 'SmallCafe'
                      ? 'border-2 border-primary bg-surface-container-low'
                      : 'border-outline-variant/50 bg-surface'
                  }`}
                >
                  <div className="font-quicksand font-bold text-sm text-primary">
                    Quán Nhỏ Trong Hẻm (Thuê mặt bằng: 250k/ngày • 12 bàn)
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Có không gian ấm cúng cho sinh viên, cặp đôi, khách quen ngồi thưởng thức.
                  </p>
                </button>
              </div>
            </div>

            {/* 3. Theme Selection */}
            <div>
              <h4 className="text-xs font-bold text-primary uppercase mb-2">
                3. Chọn chủ đề phong cách quán:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SHOP_THEMES.map((th) => (
                  <button
                    key={th.id}
                    onClick={() =>
                      setStartupConfig((prev) => ({
                        ...prev,
                        themeId: th.id,
                        themeName: th.name,
                      }))
                    }
                    className={`p-3.5 rounded-2xl text-left border cursor-pointer ${
                      startupConfig.themeId === th.id
                        ? 'border-2 border-primary bg-surface-container-low'
                        : 'border-outline-variant/50 bg-surface'
                    }`}
                  >
                    <div className="font-quicksand font-bold text-sm text-primary">{th.name}</div>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">{th.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowStartupModal(false)}
                className="px-6 py-2.5 rounded-xl bg-[#D9824B] text-milk-foam text-sm font-bold shadow-[0_3px_0_#8F4A21] cursor-pointer"
              >
                Áp Dụng &amp; Bắt Đầu Kinh Doanh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default App;
