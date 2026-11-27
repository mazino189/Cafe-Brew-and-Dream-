export enum NPCArchetype {
  BusyOfficeWorker = 'BusyOfficeWorker',
  StudentNeedWifi = 'StudentNeedWifi',
  StrictAuntie = 'StrictAuntie',
  CoffeeCritic = 'CoffeeCritic',
  DatingCouple = 'DatingCouple',
  BloggerTikToker = 'BloggerTikToker',
  FriendlyRegular = 'FriendlyRegular',
  TechDriver = 'TechDriver',
  BookishTeacher = 'BookishTeacher',
  Troublemaker = 'Troublemaker',
}

export enum CraftingActionType {
  PourLiquid = 'PourLiquid',
  BrewMachineOrPhin = 'BrewMachineOrPhin',
  AddSolidOrPowder = 'AddSolidOrPowder',
  StirOrShake = 'StirOrShake',
}

export enum ShiftType {
  Morning = 'Morning',
  NoonRush = 'NoonRush',
  Afternoon = 'Afternoon',
  AfternoonEvening = 'AfternoonEvening',
}

export interface FlavorProfile {
  sweetness: number; // 0..1
  bitterness: number; // 0..1
  creaminess: number; // 0..1
  aroma: number; // 0..1
  novelty: number; // 0..1
}

export interface EvaluationWeights {
  speedWeight: number;
  qualityWeight: number;
  attitudeWeight: number;
  hygieneWeight: number;
  ambianceWeight: number;
  priceWeight: number;
}

export interface IngredientModel {
  ingredientId: string;
  displayName: string;
  unit: string;
  unitCostVND: number;
  shelfLifeDays: number;
  remainingUnits: number;
  maxCapacity: number;
  batchRestockAmount: number;
}

export interface RecipeStep {
  stepDescription: string;
  actionType: CraftingActionType;
  requiredIngredientId: string;
  unitLabel: string;
  targetAmount: number;
  allowedTolerance: number;
  maxErrorThreshold: number;
  stepImportance: number;
  requireStrictOrder: boolean;
}

export interface DrinkRecipeModel {
  recipeId: string;
  drinkName: string;
  category: 'coffee' | 'tea' | 'specialty' | 'bakery';
  badge?: string;
  icon: string;
  description: string;
  referenceMarketPriceVND: number;
  sellingPriceVND: number;
  unlockedFromStart: boolean;
  idealFlavorProfile: FlavorProfile;
  craftingSteps: RecipeStep[];
}

export interface NPCPersonalityModel {
  archetypeId: string;
  archetypeName: string;
  roleLabel: string;
  badgeText: string;
  badgeColor: 'red' | 'green' | 'amber' | 'brown';
  archetypeType: NPCArchetype;
  personalityDescription: string;
  idealWaitTimeSeconds: number;
  maxWaitTimeSeconds: number;
  waitDecayExponent: number;
  strictnessAlpha: number;
  satisfactionThreshold: number;
  preferredFlavor: FlavorProfile;
  tasteTolerance: number;
  favoriteRecipeIds: string[];
  expectedBudgetVND: number;
  priceSensitivityBeta: number;
  weights: EvaluationWeights;
  baseReviewProbability: number;
  reputationImpactMultiplier: number;
  orderQuote: string;
  happyQuote: string;
  angryQuote: string;
}

export interface CraftedStepLog {
  stepIndex: number;
  actualAmount: number;
  wasCorrectOrder: boolean;
}

export interface ServiceEvaluationContext {
  orderedRecipe: DrinkRecipeModel;
  playerStepLogs: CraftedStepLog[];
  actualFlavorProfile: FlavorProfile;
  actualWaitTimeSeconds: number;
  sellingPriceVND: number;
  playerAttitudeScore01: number;
  shopHygieneScore01: number;
  shopAmbianceMatch01: number;
}

export interface EvaluationOutput {
  finalSatisfactionScore: number; // 0..100
  starRating: number; // 1..5
  willReturn: boolean;
  willWriteReview: boolean;
  reputationDelta: number;
  dominantPraiseCriterion: string;
  dominantComplaintCriterion: string;
  craftingScore01: number;
  tasteMatch01: number;
  speedScore01: number;
}

export interface ShiftLedger {
  shiftName: string;
  shiftType: ShiftType;
  day: number;
  openingCash: number;
  cashRevenue: number;
  rawMaterialExpenses: number;
  overheadExpenses: number;
  ordersCompleted: number;
  ordersFailed: number;
  totalSatisfactionSum: number;
}

export function getLedgerClosingCash(ledger: ShiftLedger): number {
  return ledger.openingCash + ledger.cashRevenue - ledger.rawMaterialExpenses - ledger.overheadExpenses;
}

export function getLedgerNetProfit(ledger: ShiftLedger): number {
  return ledger.cashRevenue - ledger.rawMaterialExpenses - ledger.overheadExpenses;
}

export function getLedgerAverageSatisfaction(ledger: ShiftLedger): number {
  return ledger.ordersCompleted > 0 ? ledger.totalSatisfactionSum / ledger.ordersCompleted : 0;
}

export function calculateBaseIngredientCost(
  recipe: DrinkRecipeModel,
  ingredients: Record<string, IngredientModel>
): number {
  let totalCost = 0;
  for (const step of recipe.craftingSteps) {
    if (step.requiredIngredientId && ingredients[step.requiredIngredientId]) {
      totalCost += ingredients[step.requiredIngredientId].unitCostVND * step.targetAmount;
    }
  }
  return Math.round(totalCost);
}

/**
 * Port 1:1 từ Assets/Scripts/BrewAndDream.Core/Engines/NPCSatisfactionCalculator.cs
 */
export class NPCSatisfactionCalculator {
  static calculateCraftingExecution01(recipe: DrinkRecipeModel, logs: CraftedStepLog[]): number {
    if (!recipe || recipe.craftingSteps.length === 0) return 1;
    if (!logs || logs.length === 0) return 0;

    let weightedScoreSum = 0;
    let totalImportance = 0;

    for (let i = 0; i < recipe.craftingSteps.length; i++) {
      const step = recipe.craftingSteps[i];
      totalImportance += step.stepImportance;

      const log = logs.find((l) => l.stepIndex === i);
      if (!log) continue;

      const absError = Math.abs(log.actualAmount - step.targetAmount);
      let stepAccuracy: number;

      if (absError <= step.allowedTolerance) {
        stepAccuracy = 1;
      } else if (absError >= step.maxErrorThreshold) {
        stepAccuracy = 0;
      } else {
        const range = Math.max(0.0001, step.maxErrorThreshold - step.allowedTolerance);
        stepAccuracy = 1 - (absError - step.allowedTolerance) / range;
      }

      if (step.requireStrictOrder && !log.wasCorrectOrder) {
        stepAccuracy *= 0.7;
      }

      weightedScoreSum += stepAccuracy * step.stepImportance;
    }

    return Math.min(1, Math.max(0, weightedScoreSum / Math.max(0.0001, totalImportance)));
  }

  static calculateTasteMatch01(actual: FlavorProfile, preferred: FlavorProfile, tolerance: number): number {
    const dSweet = actual.sweetness - preferred.sweetness;
    const dBitter = actual.bitterness - preferred.bitterness;
    const dCream = actual.creaminess - preferred.creaminess;
    const dAroma = actual.aroma - preferred.aroma;
    const dNovelty = actual.novelty - preferred.novelty;

    const distance = Math.sqrt(
      (dSweet * dSweet + dBitter * dBitter + dCream * dCream + dAroma * dAroma + dNovelty * dNovelty) / 5.0
    );

    if (distance <= tolerance * 0.5) return 1;
    const normalizedDiff = (distance - tolerance * 0.5) / Math.max(0.05, 1 - tolerance * 0.5);
    return Math.min(1, Math.max(0, 1 - normalizedDiff));
  }

  static evaluateService(npc: NPCPersonalityModel, ctx: ServiceEvaluationContext): EvaluationOutput {
    // 1. Tốc độ phục vụ
    let sSpeed: number;
    if (ctx.actualWaitTimeSeconds <= npc.idealWaitTimeSeconds) {
      sSpeed = 1;
    } else if (ctx.actualWaitTimeSeconds >= npc.maxWaitTimeSeconds) {
      sSpeed = 0;
    } else {
      const ratio =
        (ctx.actualWaitTimeSeconds - npc.idealWaitTimeSeconds) /
        Math.max(1, npc.maxWaitTimeSeconds - npc.idealWaitTimeSeconds);
      sSpeed = Math.min(1, Math.max(0, 1 - Math.pow(ratio, npc.waitDecayExponent)));
    }

    // 2. Chất lượng đồ uống
    const eCraft = this.calculateCraftingExecution01(ctx.orderedRecipe, ctx.playerStepLogs);
    const mTaste = this.calculateTasteMatch01(ctx.actualFlavorProfile, npc.preferredFlavor, npc.tasteTolerance);
    const sQuality = Math.min(1, Math.max(0, 0.7 * eCraft + 0.3 * mTaste));

    // 3. Thái độ, Vệ sinh, Không gian
    const sAttitude = Math.min(1, Math.max(0, ctx.playerAttitudeScore01));
    const sHygiene = Math.min(1, Math.max(0, ctx.shopHygieneScore01));
    const sAmbiance = Math.min(1, Math.max(0, ctx.shopAmbianceMatch01));

    // 4. Giá bán
    const priceRatio = (ctx.sellingPriceVND - npc.expectedBudgetVND) / Math.max(1000, npc.expectedBudgetVND);
    let sPrice: number;
    if (priceRatio <= 0) {
      sPrice = 1;
    } else {
      sPrice = Math.min(1, Math.max(0, Math.exp(-npc.priceSensitivityBeta * priceRatio)));
    }

    // 5. Trọng số & Strictness
    const w = npc.weights;
    const wSum = Math.max(
      0.0001,
      w.speedWeight + w.qualityWeight + w.attitudeWeight + w.hygieneWeight + w.ambianceWeight + w.priceWeight
    );

    const cSpeed = Math.pow(sSpeed, npc.strictnessAlpha);
    const cQuality = Math.pow(sQuality, npc.strictnessAlpha);
    const cAttitude = Math.pow(sAttitude, npc.strictnessAlpha);
    const cHygiene = Math.pow(sHygiene, npc.strictnessAlpha);
    const cAmbiance = Math.pow(sAmbiance, npc.strictnessAlpha);
    const cPrice = Math.pow(sPrice, npc.strictnessAlpha);

    const weightedRaw =
      (w.speedWeight * cSpeed +
        w.qualityWeight * cQuality +
        w.attitudeWeight * cAttitude +
        w.hygieneWeight * cHygiene +
        w.ambianceWeight * cAmbiance +
        w.priceWeight * cPrice) /
      wSum;

    // Critical Veto: đồ uống quá tệ (<0.2) hoặc chờ quá lâu (<=0.01)
    const criticalMultiplier = sQuality < 0.2 || sSpeed <= 0.01 ? 0.45 : 1.0;
    const finalScore100 = Math.min(100, Math.max(0, weightedRaw * criticalMultiplier * 100));

    const stars = Math.min(5, Math.max(1, Math.ceil(finalScore100 / 20.0)));
    const willReturn = finalScore100 >= npc.satisfactionThreshold;

    const extremityBoost = Math.abs(finalScore100 - 50) / 50;
    const reviewProb = Math.min(1, Math.max(0, npc.baseReviewProbability * (0.6 + 0.8 * extremityBoost)));
    const willReview = Math.random() <= reviewProb || stars === 5 || stars <= 2;

    const repDelta = ((finalScore100 - npc.satisfactionThreshold) / 10) * npc.reputationImpactMultiplier;

    const { praise, complaint } = this.findDominantCriteria(
      cSpeed,
      cQuality,
      cAttitude,
      cHygiene,
      cAmbiance,
      cPrice
    );

    return {
      finalSatisfactionScore: finalScore100,
      starRating: stars,
      willReturn,
      willWriteReview: willReview,
      reputationDelta: Number(repDelta.toFixed(2)),
      dominantPraiseCriterion: praise,
      dominantComplaintCriterion: complaint,
      craftingScore01: eCraft,
      tasteMatch01: mTaste,
      speedScore01: sSpeed,
    };
  }

  private static findDominantCriteria(
    speed: number,
    quality: number,
    attitude: number,
    hygiene: number,
    ambiance: number,
    price: number
  ): { praise: string; complaint: string } {
    const items = [
      { name: 'Tốc độ phục vụ', val: speed },
      { name: 'Chất lượng đồ uống', val: quality },
      { name: 'Thái độ phục vụ', val: attitude },
      { name: 'Vệ sinh quán', val: hygiene },
      { name: 'Không gian & Âm nhạc', val: ambiance },
      { name: 'Giá cả hợp lý', val: price },
    ];

    let best = items[0].name;
    let maxVal = items[0].val;
    let worst = items[0].name;
    let minVal = items[0].val;

    for (let i = 1; i < items.length; i++) {
      if (items[i].val > maxVal) {
        maxVal = items[i].val;
        best = items[i].name;
      }
      if (items[i].val < minVal) {
        minVal = items[i].val;
        worst = items[i].name;
      }
    }

    return { praise: best, complaint: worst };
  }
}

/**
 * Port 1:1 từ Assets/Scripts/BrewAndDream.Core/Engines/FinancialAndMachineEngines.cs
 */
export class MachineMaintenanceEngine {
  static calculateBreakdownChance(
    dailyCycles: number,
    maxSafeCycles: number,
    maintenanceCondition01: number
  ): number {
    const baseRate = 0.02;
    const usageFactor = dailyCycles / Math.max(1, maxSafeCycles);
    const wear = Math.pow(usageFactor, 2.0);
    const maintenanceEffect = Math.min(1, Math.max(0, 1 - maintenanceCondition01));
    return Math.min(1, Math.max(0, baseRate + wear * 0.4 * maintenanceEffect));
  }
}

export interface ReviewPostData {
  id: string;
  authorName: string;
  roleLabel: string;
  drinkName: string;
  starRating: number;
  content: string;
  timestamp: string;
  socialLikesCount: number;
  tags: { label: string; positive: boolean }[];
  isRegular: boolean;
}

/**
 * Port 1:1 từ Assets/_Project/Scripts/Core/BrewAndDreamReviewGenerator.cs
 */
export class BrewAndDreamReviewGenerator {
  private static fiveStarTemplates = [
    'Quán pha cực ngon! Đặc biệt ấn tượng với {praise}. {quote}',
    'Hương vị chuẩn gu, không gian ấm cúng. Điểm 10 cho {praise}!',
    '10/10 không có nhưng! {quote} Chắc chắn sẽ dẫn bạn bè ghé lại quán.',
  ];

  private static fourStarTemplates = [
    'Khá ổn áp, đồ uống vừa miệng, {praise} rất tốt. Sẽ quay lại.',
    'Nước ngon, phục vụ ổn, chỉ cần chú ý {complaint} một chút là hoàn hảo.',
  ];

  private static threeStarTemplates = [
    'Tạm được, trải nghiệm ở mức trung bình. Điểm cộng là {praise}.',
    'Uống cũng được nhưng {complaint} cần cải thiện hơn.',
  ];

  private static lowStarTemplates = [
    'Khá thất vọng, {complaint} tệ quá! {quote}',
    'Không hợp gu chút nào, chờ lâu mà {complaint} lại không ưng ý.',
    'Rất tệ, {complaint} làm mình mất hứng hoàn toàn. Sẽ không ghé lại!',
  ];

  static generateReview(
    npc: NPCPersonalityModel,
    drinkName: string,
    evalOutput: EvaluationOutput,
    day: number
  ): ReviewPostData {
    const pool =
      evalOutput.starRating === 5
        ? this.fiveStarTemplates
        : evalOutput.starRating === 4
        ? this.fourStarTemplates
        : evalOutput.starRating === 3
        ? this.threeStarTemplates
        : this.lowStarTemplates;

    const template = pool[Math.floor(Math.random() * pool.length)];
    const quote = evalOutput.starRating >= 4 ? npc.happyQuote : evalOutput.starRating <= 2 ? npc.angryQuote : '';

    const content = template
      .replace('{praise}', evalOutput.dominantPraiseCriterion.toLowerCase())
      .replace('{complaint}', evalOutput.dominantComplaintCriterion.toLowerCase())
      .replace('{quote}', quote)
      .trim();

    const tags: { label: string; positive: boolean }[] = [];
    if (evalOutput.craftingScore01 >= 0.85) tags.push({ label: 'Chuẩn vị', positive: true });
    if (evalOutput.speedScore01 >= 0.8) tags.push({ label: 'Nhanh', positive: true });
    if (evalOutput.starRating >= 4) tags.push({ label: 'Sạch sẽ', positive: true });
    if (evalOutput.speedScore01 < 0.5) tags.push({ label: 'Chờ lâu', positive: false });
    if (evalOutput.craftingScore01 < 0.65) tags.push({ label: 'Lệch vị', positive: false });

    return {
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorName: npc.archetypeName,
      roleLabel: npc.roleLabel,
      drinkName,
      starRating: evalOutput.starRating,
      content,
      timestamp: `Ngày ${day} • Vừa xong`,
      socialLikesCount: Math.floor(Math.random() * 38) + 3,
      tags: tags.length > 0 ? tags : [{ label: evalOutput.dominantPraiseCriterion, positive: evalOutput.starRating >= 3 }],
      isRegular: npc.archetypeType === NPCArchetype.FriendlyRegular || npc.archetypeType === NPCArchetype.StudentNeedWifi,
    };
  }
}
