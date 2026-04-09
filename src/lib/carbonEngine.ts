/**
 * Vayu Suraksha — Carbon Footprint Calculation Engine
 *
 * IMPORTANT: All values are *estimated* carbon figures based on commonly used
 * emission factors. They are not scientifically precise. Factors are kept in
 * configurable constants so they can be updated per region in future versions.
 *
 * Primary references:
 *  - IPCC AR6 (transport)
 *  - CEA India Grid Emission Factor 2022 (electricity: 0.82 kg CO₂/kWh)
 *  - Our World in Data food emissions
 *  - EPA Shopping/Product lifecycle estimates
 */

// ─────────────────────────────────────────────────────────────────────────────
// EMISSION FACTOR CONSTANTS  (all in kg CO₂ per unit unless stated)
// ─────────────────────────────────────────────────────────────────────────────

/** kg CO₂ per km per mode of transport */
export const TRANSPORT_FACTORS: Record<string, number> = {
  walk: 0,
  bicycle: 0,
  metro: 0.041,
  bus: 0.089,
  train: 0.041,
  bike: 0.103,       // petrol two-wheeler
  auto: 0.131,       // auto-rickshaw
  car: 0.192,        // average petrol car
  flight: 0.255,     // short-haul per passenger-km
};

/** kg CO₂ per kWh — India grid average (CEA 2022) */
export const ELECTRICITY_FACTOR = 0.82;

/** Default wattage for common appliances */
export const APPLIANCE_WATTS: Record<string, number> = {
  ac: 1500,
  fan: 75,
  light: 15,
  tv: 120,
  laptop: 65,
  refrigerator: 180,
  washing_machine: 500,
  heater: 2000,
  microwave: 900,
  water_heater: 2000,
};

/** kg CO₂ per meal by diet type */
export const FOOD_FACTORS: Record<string, number> = {
  vegan: 0.7,
  vegetarian: 1.1,
  egg_based: 1.4,
  chicken: 2.5,
  dairy_heavy: 2.8,
  mutton_beef: 5.0,
};

/** kg CO₂ per item by shopping category */
export const SHOPPING_FACTORS: Record<string, number> = {
  clothing: 6.0,
  electronics: 25.0,
  plastic_item: 2.5,
  reusable_item: 1.0,
  local_product: 1.5,
  packaged_product: 3.0,
};

/** kg CO₂ per km for longer-distance travel modes */
export const TRAVEL_FACTORS: Record<string, number> = {
  bus: 0.089,
  train: 0.041,
  car: 0.192,
  flight_domestic: 0.255,
  flight_international: 0.195,
};

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVITY RECORD STRUCTURE
// ─────────────────────────────────────────────────────────────────────────────

export interface ActivityInputData {
  // Transport / Travel
  mode?: string;
  distanceKm?: number;
  baselineMode?: string;       // for reduction comparison
  // Energy
  appliance?: string;
  hours?: number;
  customWatts?: number;
  isSolarOrOff?: boolean;
  // Food
  mealType?: string;
  meals?: number;
  baselineMealType?: string;
  // Shopping
  itemCategory?: string;
  quantity?: number;
  baselineCategory?: string;
  // Misc
  notes?: string;
}

export interface ActivityResult {
  category: string;
  subType: string;
  inputData: ActivityInputData;
  carbonEmission: number;      // kg CO₂ emitted
  carbonSaved: number;         // kg CO₂ saved vs baseline
  netImpact: number;           // carbonEmission - carbonSaved
  isReduction: boolean;
  timestamp: string;
  label: string;               // human-readable description
}

// ─────────────────────────────────────────────────────────────────────────────
// CORE CALCULATION FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/** Round to 2 decimal places */
const r2 = (n: number) => +n.toFixed(2);

/**
 * Transport carbon: distance × emission factor.
 * @returns kg CO₂
 */
export function calculateTransportCarbon(mode: string, distanceKm: number): number {
  const factor = TRANSPORT_FACTORS[mode] ?? 0;
  return r2(distanceKm * factor);
}

/**
 * Transport saving: baseline mode vs actual mode over same distance.
 * e.g. "bus instead of car"
 */
export function calculateTransportSaving(
  currentMode: string,
  baselineMode: string,
  distanceKm: number
): number {
  const baseCO2 = calculateTransportCarbon(baselineMode, distanceKm);
  const actualCO2 = calculateTransportCarbon(currentMode, distanceKm);
  return r2(Math.max(baseCO2 - actualCO2, 0));
}

/**
 * Energy carbon: (watts × hours / 1000) × grid factor.
 * @param appliance key from APPLIANCE_WATTS
 * @param hours usage duration
 * @param customWatts override wattage (optional)
 * @returns kg CO₂
 */
export function calculateEnergyCarbon(
  appliance: string,
  hours: number,
  customWatts?: number
): number {
  const watts = customWatts ?? APPLIANCE_WATTS[appliance] ?? 0;
  const energyKwh = (watts * hours) / 1000;
  return r2(energyKwh * ELECTRICITY_FACTOR);
}

/**
 * Energy saving: turning off an appliance for N hours vs running it.
 * isSolarOrOff = true means zero actual consumption.
 */
export function calculateEnergySaving(
  appliance: string,
  hours: number,
  customWatts?: number
): number {
  // saved = what would have been used if ON
  return calculateEnergyCarbon(appliance, hours, customWatts);
}

/**
 * Food carbon: meals × emission factor.
 */
export function calculateFoodCarbon(mealType: string, meals: number): number {
  const factor = FOOD_FACTORS[mealType] ?? 0;
  return r2(meals * factor);
}

/**
 * Food saving: choosing lower-emission meal vs baseline.
 * e.g. "vegetarian instead of chicken"
 */
export function calculateFoodSaving(
  currentMealType: string,
  baselineMealType: string,
  meals: number
): number {
  const baseCO2 = calculateFoodCarbon(baselineMealType, meals);
  const actualCO2 = calculateFoodCarbon(currentMealType, meals);
  return r2(Math.max(baseCO2 - actualCO2, 0));
}

/**
 * Shopping carbon: quantity × item factor.
 */
export function calculateShoppingCarbon(itemCategory: string, quantity: number): number {
  const factor = SHOPPING_FACTORS[itemCategory] ?? 0;
  return r2(quantity * factor);
}

/**
 * Shopping saving: buying eco alternative vs baseline.
 */
export function calculateShoppingSaving(
  currentCategory: string,
  baselineCategory: string,
  quantity: number
): number {
  const baseCO2 = calculateShoppingCarbon(baselineCategory, quantity);
  const actualCO2 = calculateShoppingCarbon(currentCategory, quantity);
  return r2(Math.max(baseCO2 - actualCO2, 0));
}

/**
 * Travel (long-distance) carbon: distance × factor.
 */
export function calculateTravelCarbon(mode: string, distanceKm: number): number {
  const factor = TRAVEL_FACTORS[mode] ?? 0;
  return r2(distanceKm * factor);
}

/**
 * Generic: saved = max(baseline - actual, 0).
 */
export function calculateSavedCarbon(baseline: number, actual: number): number {
  return r2(Math.max(baseline - actual, 0));
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVITY BUILDER — constructs the complete record
// ─────────────────────────────────────────────────────────────────────────────

interface BuildActivityParams {
  category: string;
  subType: string;
  inputData: ActivityInputData;
  carbonEmission: number;
  carbonSaved: number;
  isReduction: boolean;
  label: string;
}

export function buildActivityResult(params: BuildActivityParams): ActivityResult {
  const { carbonEmission, carbonSaved } = params;
  return {
    ...params,
    carbonEmission: r2(carbonEmission),
    carbonSaved: r2(carbonSaved),
    netImpact: r2(carbonEmission - carbonSaved),
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// HIGH-LEVEL BUILDERS — one call per category, returns ActivityResult
// ─────────────────────────────────────────────────────────────────────────────

/** Build a transport activity (emission or reduction) */
export function buildTransportActivity(
  mode: string,
  distanceKm: number,
  isReduction: boolean,
  baselineMode?: string
): ActivityResult {
  const emission = calculateTransportCarbon(mode, distanceKm);
  const saved = isReduction && baselineMode
    ? calculateTransportSaving(mode, baselineMode, distanceKm)
    : 0;

  const modeLabel = mode.charAt(0).toUpperCase() + mode.slice(1).replace('_', ' ');
  const baseLabel = baselineMode
    ? ` (instead of ${baselineMode})`
    : '';
  const label = `${distanceKm} km by ${modeLabel}${baseLabel}`;

  return buildActivityResult({
    category: 'transport',
    subType: mode,
    inputData: { mode, distanceKm, baselineMode },
    carbonEmission: isReduction ? 0 : emission,
    carbonSaved: saved,
    isReduction,
    label,
  });
}

/** Build an energy activity (usage or saving) */
export function buildEnergyActivity(
  appliance: string,
  hours: number,
  isSaving: boolean,
  customWatts?: number
): ActivityResult {
  const applianceLabel = appliance.replace('_', ' ');

  if (isSaving) {
    // User turned off / used solar
    const saved = calculateEnergySaving(appliance, hours, customWatts);
    return buildActivityResult({
      category: 'energy',
      subType: `${appliance}_off`,
      inputData: { appliance, hours, customWatts, isSolarOrOff: true },
      carbonEmission: 0,
      carbonSaved: saved,
      isReduction: true,
      label: `Turned off ${applianceLabel} for ${hours}h`,
    });
  }

  const emission = calculateEnergyCarbon(appliance, hours, customWatts);
  return buildActivityResult({
    category: 'energy',
    subType: appliance,
    inputData: { appliance, hours, customWatts },
    carbonEmission: emission,
    carbonSaved: 0,
    isReduction: false,
    label: `${applianceLabel} used for ${hours}h`,
  });
}

/** Build a food activity (emission or green swap) */
export function buildFoodActivity(
  mealType: string,
  meals: number,
  isReduction: boolean,
  baselineMealType?: string
): ActivityResult {
  const emission = calculateFoodCarbon(mealType, meals);
  const saved = isReduction && baselineMealType
    ? calculateFoodSaving(mealType, baselineMealType, meals)
    : 0;

  const mealLabel = mealType.replace('_', ' ');
  const baseLabel = baselineMealType ? ` (instead of ${baselineMealType.replace('_', ' ')})` : '';
  const label = `${meals} ${mealLabel} meal${meals > 1 ? 's' : ''}${baseLabel}`;

  return buildActivityResult({
    category: 'food',
    subType: mealType,
    inputData: { mealType, meals, baselineMealType },
    carbonEmission: isReduction ? 0 : emission,
    carbonSaved: saved,
    isReduction,
    label,
  });
}

/** Build a shopping activity */
export function buildShoppingActivity(
  itemCategory: string,
  quantity: number,
  isReduction: boolean,
  baselineCategory?: string
): ActivityResult {
  const emission = calculateShoppingCarbon(itemCategory, quantity);
  const saved = isReduction && baselineCategory
    ? calculateShoppingSaving(itemCategory, baselineCategory, quantity)
    : 0;

  const itemLabel = itemCategory.replace('_', ' ');
  const label = `${quantity} × ${itemLabel}`;

  return buildActivityResult({
    category: 'shopping',
    subType: itemCategory,
    inputData: { itemCategory, quantity, baselineCategory },
    carbonEmission: isReduction ? 0 : emission,
    carbonSaved: saved,
    isReduction,
    label,
  });
}

/** Build a long-distance travel activity */
export function buildTravelActivity(mode: string, distanceKm: number): ActivityResult {
  const emission = calculateTravelCarbon(mode, distanceKm);
  const modeLabel = mode.replace('_', ' ');
  return buildActivityResult({
    category: 'travel',
    subType: mode,
    inputData: { mode, distanceKm },
    carbonEmission: emission,
    carbonSaved: 0,
    isReduction: false,
    label: `${distanceKm} km by ${modeLabel}`,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD SUMMARY HELPERS
// ─────────────────────────────────────────────────────────────────────────────

export interface CarbonSummary {
  totalEmissions: number;
  totalSaved: number;
  netCarbon: number;
  byCategory: Record<string, { emission: number; saved: number }>;
  biggestEmissionCategory: string | null;
  biggestSavingCategory: string | null;
}

/** Compute full summary from an array of activities. */
export function computeCarbonSummary(activities: ActivityResult[]): CarbonSummary {
  const byCategory: Record<string, { emission: number; saved: number }> = {};

  let totalEmissions = 0;
  let totalSaved = 0;

  for (const a of activities) {
    totalEmissions += a.carbonEmission;
    totalSaved += a.carbonSaved;

    if (!byCategory[a.category]) {
      byCategory[a.category] = { emission: 0, saved: 0 };
    }
    byCategory[a.category].emission += a.carbonEmission;
    byCategory[a.category].saved += a.carbonSaved;
  }

  const emissionEntries = Object.entries(byCategory);
  const biggestEmissionCategory = emissionEntries.length
    ? emissionEntries.reduce((a, b) => (a[1].emission >= b[1].emission ? a : b))[0]
    : null;
  const biggestSavingCategory = emissionEntries.length
    ? emissionEntries.reduce((a, b) => (a[1].saved >= b[1].saved ? a : b))[0]
    : null;

  return {
    totalEmissions: r2(totalEmissions),
    totalSaved: r2(totalSaved),
    netCarbon: r2(totalEmissions - totalSaved),
    byCategory,
    biggestEmissionCategory,
    biggestSavingCategory,
  };
}

/** Weekly budget status */
export interface BudgetStatus {
  weeklyBudget: number;
  used: number;
  remaining: number;
  percentUsed: number;
  status: 'safe' | 'warning' | 'over_budget';
}

export function computeBudgetStatus(
  activities: ActivityResult[],
  weeklyBudget = 20
): BudgetStatus {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const thisWeek = activities.filter(
    (a) => new Date(a.timestamp) >= weekAgo
  );

  const { totalEmissions, totalSaved } = computeCarbonSummary(thisWeek);
  const used = r2(totalEmissions - totalSaved);
  const remaining = r2(weeklyBudget - used);
  const percentUsed = r2((used / weeklyBudget) * 100);

  return {
    weeklyBudget,
    used,
    remaining,
    percentUsed,
    status:
      percentUsed < 70 ? 'safe' : percentUsed < 100 ? 'warning' : 'over_budget',
  };
}

/** Weekly trend: net carbon this week vs last week */
export interface WeeklyTrend {
  thisWeekNet: number;
  lastWeekNet: number;
  changeKg: number;
  changePercent: number;
  improved: boolean;
}

export function computeWeeklyTrend(activities: ActivityResult[]): WeeklyTrend {
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(now.getDate() - 14);

  const thisWeek = activities.filter(
    (a) => new Date(a.timestamp) >= weekAgo
  );
  const lastWeek = activities.filter(
    (a) => new Date(a.timestamp) >= twoWeeksAgo && new Date(a.timestamp) < weekAgo
  );

  const { netCarbon: thisWeekNet } = computeCarbonSummary(thisWeek);
  const { netCarbon: lastWeekNet } = computeCarbonSummary(lastWeek);

  const changeKg = r2(thisWeekNet - lastWeekNet);
  const changePercent = lastWeekNet > 0
    ? r2(((thisWeekNet - lastWeekNet) / lastWeekNet) * 100)
    : 0;

  return {
    thisWeekNet,
    lastWeekNet,
    changeKg,
    changePercent,
    improved: changeKg <= 0,
  };
}

/** Get last 7 days daily net carbon — useful for trend charts */
export interface DailyCarbon {
  date: string;      // "Mon", "Tue" etc.
  fullDate: string;  // ISO date string
  emission: number;
  saved: number;
  net: number;
}

export function getDailyBreakdown(activities: ActivityResult[]): DailyCarbon[] {
  const days: DailyCarbon[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const dEnd = new Date(d);
    dEnd.setDate(d.getDate() + 1);

    const dayActivities = activities.filter((a) => {
      const t = new Date(a.timestamp);
      return t >= d && t < dEnd;
    });

    let emission = 0;
    let saved = 0;
    for (const a of dayActivities) {
      emission += a.carbonEmission;
      saved += a.carbonSaved;
    }

    days.push({
      date: dayNames[d.getDay()],
      fullDate: d.toISOString(),
      emission: r2(emission),
      saved: r2(saved),
      net: r2(emission - saved),
    });
  }

  return days;
}

/** Generate insight messages based on summary */
export function generateInsights(
  summary: CarbonSummary,
  trend: WeeklyTrend
): string[] {
  const insights: string[] = [];
  const catLabels: Record<string, string> = {
    transport: 'Transport',
    energy: 'Energy',
    food: 'Food',
    shopping: 'Shopping',
    travel: 'Travel',
  };

  if (summary.biggestEmissionCategory) {
    const cat = catLabels[summary.biggestEmissionCategory] ?? summary.biggestEmissionCategory;
    insights.push(`Most of your emissions come from ${cat}.`);

    // Suggest improvement
    if (summary.biggestEmissionCategory === 'transport') {
      insights.push('Try switching to public transport or cycling for short trips.');
    } else if (summary.biggestEmissionCategory === 'energy') {
      insights.push('Reducing AC usage or switching to solar can cut your energy footprint.');
    } else if (summary.biggestEmissionCategory === 'food') {
      insights.push('Choosing vegetarian meals more often can significantly lower food emissions.');
    }
  }

  if (trend.improved && trend.changePercent !== 0) {
    insights.push(
      `You saved ${Math.abs(trend.changePercent)}% more carbon this week than last week. Keep it up!`
    );
  } else if (!trend.improved && trend.changePercent !== 0) {
    insights.push(
      `Your carbon footprint is up by ${Math.abs(trend.changePercent)}% this week. Time to act!`
    );
  }

  if (summary.biggestSavingCategory) {
    const cat = catLabels[summary.biggestSavingCategory] ?? summary.biggestSavingCategory;
    insights.push(`Your biggest green habit is in ${cat}. Great job!`);
  }

  return insights;
}
