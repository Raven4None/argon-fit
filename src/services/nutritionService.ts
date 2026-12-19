import {
  CORE_FOODS_DATABASE,
  CoreFoodReference,
  findBestCoreFoodMatch,
  normalizeFoodText,
  searchCoreFoods,
} from '../data/coreFoodsDatabase';

export type NutritionSourceBadge =
  | 'local_staple'
  | 'usda_verified'
  | 'openfoodfacts'
  | 'unmatched';

export interface ParsedFoodItem {
  name: string;
  portionDesc: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  kcalPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
  sourceBadge: NutritionSourceBadge;
  sourceLabel: string;
  unmatchedQuery?: string;
  barcode?: string;
}

export interface QuickAccessFood {
  id: string;
  name: string;
  unitLabel: string;
  gramsPerUnit: number;
  caloriesPerUnit: number;
  proteinPerUnit: number;
  carbsPerUnit: number;
  fatPerUnit: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

const PRIMARY_GEMINI_MODEL =
  (process.env.EXPO_PUBLIC_GEMINI_MODEL || '').trim() || 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-flash-lite-latest';
const USDA_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';

const usdaCache = new Map<string, UsdaFoodPer100g | null>();

interface UsdaFoodPer100g {
  description: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  dataType?: string;
}

interface GeminiRawIngredient {
  nameEs: string;
  usdaQueryEn: string;
  grams: number;
  portionDesc: string;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function scaleFromPer100g(
  per100: {
    kcalPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
  },
  grams: number
) {
  const safeGrams = Math.max(0, grams);
  const ratio = safeGrams / 100;
  return {
    calories: Math.round(per100.kcalPer100g * ratio),
    proteinG: Math.round(per100.proteinPer100g * ratio),
    carbsG: Math.round(per100.carbsPer100g * ratio),
    fatG: Math.round(per100.fatPer100g * ratio),
  };
}

function mapCoreFoodToParsed(
  food: CoreFoodReference,
  grams: number,
  sourceLabel: string,
  portionDesc?: string
): ParsedFoodItem {
  const safeGrams = Math.max(1, Math.round(grams));
  const scaled = scaleFromPer100g(food, safeGrams);
  return {
    name: food.name,
    portionDesc: portionDesc || `${safeGrams}g`,
    grams: safeGrams,
    ...scaled,
    kcalPer100g: food.kcalPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatPer100g: food.fatPer100g,
    sourceBadge: 'local_staple',
    sourceLabel,
  };
}

/**
 * Alimentos de acceso rápido (1 toque) derivados de la base real verificada.
 */
export const QUICK_ACCESS_FOODS: QuickAccessFood[] = CORE_FOODS_DATABASE.filter(
  (f) => f.quickAccess
).map((f) => {
  const ratio = f.defaultUnitGrams / 100;
  return {
    id: f.id,
    name: f.name,
    unitLabel: f.defaultUnitLabel,
    gramsPerUnit: f.defaultUnitGrams,
    caloriesPerUnit: Math.round(f.kcalPer100g * ratio),
    proteinPerUnit: round1(f.proteinPer100g * ratio),
    carbsPerUnit: round1(f.carbsPer100g * ratio),
    fatPerUnit: round1(f.fatPer100g * ratio),
    kcalPer100g: f.kcalPer100g,
    proteinPer100g: f.proteinPer100g,
    carbsPer100g: f.carbsPer100g,
    fatPer100g: f.fatPer100g,
  };
});

// Alias de compatibilidad hacia atrás para cualquier consumidor previo
export const LOCAL_FOOD_DATABASE = QUICK_ACCESS_FOODS;

/**
 * Recalcula calorías y macros en vivo al editar los gramos en la vista previa.
 */
export function recalculateItemForGrams(item: ParsedFoodItem, newGrams: number): ParsedFoodItem {
  const safeGrams = Math.max(0, Math.round(newGrams));
  if (
    item.sourceBadge === 'unmatched' ||
    typeof item.kcalPer100g !== 'number' ||
    item.kcalPer100g < 0
  ) {
    return {
      ...item,
      grams: safeGrams,
      portionDesc: `${safeGrams}g`,
    };
  }

  const scaled = scaleFromPer100g(
    {
      kcalPer100g: item.kcalPer100g,
      proteinPer100g: item.proteinPer100g || 0,
      carbsPer100g: item.carbsPer100g || 0,
      fatPer100g: item.fatPer100g || 0,
    },
    safeGrams
  );

  return {
    ...item,
    grams: safeGrams,
    portionDesc: `${safeGrams}g`,
    ...scaled,
  };
}

function getEffectiveUsdaApiKey(usdaApiKey?: string): string {
  return (
    usdaApiKey?.trim() ||
    (process.env.EXPO_PUBLIC_USDA_API_KEY || '').trim() ||
    'DEMO_KEY'
  );
}

function extractUsdaNutrient(nutrients: any[], nutrientIds: number[], fallbackNames: string[]): number {
  if (!Array.isArray(nutrients)) return 0;

  // Priorizar kcal (1008) sobre kJ (1062)
  for (const id of nutrientIds) {
    const found = nutrients.find((n) => n?.nutrientId === id);
    if (found && typeof found.value === 'number' && !Number.isNaN(found.value)) {
      return found.value;
    }
  }

  for (const name of fallbackNames) {
    const found = nutrients.find((n) => {
      const nName = String(n?.nutrientName || '').toLowerCase();
      const unit = String(n?.unitName || '').toUpperCase();
      if (name === 'energy' && unit === 'KJ') return false;
      return nName.includes(name);
    });
    if (found && typeof found.value === 'number' && !Number.isNaN(found.value)) {
      return found.value;
    }
  }

  return 0;
}

function parseUsdaFoodRecord(rawFood: any): UsdaFoodPer100g | null {
  if (!rawFood || !rawFood.description) return null;
  const nutrients = rawFood.foodNutrients || [];

  let kcal = extractUsdaNutrient(nutrients, [1008, 2047, 2048], ['energy']);
  // Si no hay kcal directa, intentar convertir desde kJ (1062)
  if (!kcal || kcal <= 0) {
    const kj = extractUsdaNutrient(nutrients, [1062], []);
    if (kj > 0) kcal = kj / 4.184;
  }

  const protein = extractUsdaNutrient(nutrients, [1003], ['protein']);
  const carbs = extractUsdaNutrient(nutrients, [1005], ['carbohydrate']);
  const fat = extractUsdaNutrient(nutrients, [1004], ['total lipid']);

  if (!kcal || kcal <= 0) return null;

  return {
    description: String(rawFood.description),
    kcalPer100g: round1(kcal),
    proteinPer100g: round1(protein),
    carbsPer100g: round1(carbs),
    fatPer100g: round1(fat),
    dataType: rawFood.dataType ? String(rawFood.dataType) : undefined,
  };
}

/**
 * Consulta un alimento en USDA FoodData Central (Foundation / SR Legacy / Survey).
 * Usa caché en memoria para minimizar peticiones durante la sesión.
 */
export async function lookupUsdaFood(
  query: string,
  usdaApiKey?: string
): Promise<UsdaFoodPer100g | null> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return null;

  const cacheKey = normalizeFoodText(cleanQuery);
  if (usdaCache.has(cacheKey)) {
    return usdaCache.get(cacheKey) || null;
  }

  try {
    const key = getEffectiveUsdaApiKey(usdaApiKey);
    const params = new URLSearchParams({
      query: cleanQuery,
      dataType: 'Foundation,SR Legacy,Survey (FNDDS)',
      pageSize: '5',
      api_key: key,
    });
    const res = await fetch(`${USDA_SEARCH_URL}?${params.toString()}`);
    if (!res.ok) {
      usdaCache.set(cacheKey, null);
      return null;
    }

    const data = await res.json();
    const foods = Array.isArray(data?.foods) ? data.foods : [];
    for (const candidate of foods) {
      const parsed = parseUsdaFoodRecord(candidate);
      if (parsed) {
        usdaCache.set(cacheKey, parsed);
        return parsed;
      }
    }

    usdaCache.set(cacheKey, null);
    return null;
  } catch {
    return null;
  }
}

/**
 * Busca varios alimentos reales en USDA FoodData Central (para la pestaña Buscador).
 */
export async function searchUsdaFoods(
  query: string,
  usdaApiKey?: string
): Promise<ParsedFoodItem[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  try {
    const key = getEffectiveUsdaApiKey(usdaApiKey);
    const params = new URLSearchParams({
      query: cleanQuery,
      dataType: 'Foundation,SR Legacy,Survey (FNDDS)',
      pageSize: '6',
      api_key: key,
    });
    const res = await fetch(`${USDA_SEARCH_URL}?${params.toString()}`);
    if (!res.ok) return [];

    const data = await res.json();
    const foods = Array.isArray(data?.foods) ? data.foods : [];
    const results: ParsedFoodItem[] = [];

    for (const raw of foods) {
      const parsed = parseUsdaFoodRecord(raw);
      if (!parsed) continue;
      const scaled = scaleFromPer100g(parsed, 100);
      results.push({
        name: parsed.description,
        portionDesc: '100g',
        grams: 100,
        ...scaled,
        kcalPer100g: parsed.kcalPer100g,
        proteinPer100g: parsed.proteinPer100g,
        carbsPer100g: parsed.carbsPer100g,
        fatPer100g: parsed.fatPer100g,
        sourceBadge: 'usda_verified',
        sourceLabel: 'USDA FDC',
      });
    }

    return results;
  } catch {
    return [];
  }
}

async function fetchGeminiModel(
  model: string,
  apiKey: string,
  parts: any[]
): Promise<{ status: number; rawText?: string; errorText?: string }> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    return { status: response.status, errorText };
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return { status: response.status, rawText };
}

function parseGeminiIngredientArray(rawText: string): GeminiRawIngredient[] | null {
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return null;

  const parsed = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  return parsed.map((item) => {
    const rawGrams = Number(item.grams);
    const hasValidGrams = Number.isFinite(rawGrams) && rawGrams > 0;
    const grams = hasValidGrams ? Math.round(rawGrams) : 100;
    return {
      nameEs: String(item.nameEs || item.name || 'Alimento'),
      usdaQueryEn: String(item.usdaQueryEn || item.nameEs || item.name || ''),
      grams,
      portionDesc: String(
        item.portionDesc || (hasValidGrams ? `${grams}g` : '100g (ajustar peso)')
      ),
    };
  });
}

/**
 * Invoca Gemini 3.5 Flash-Lite con salida JSON estructurada.
 * Si el modelo fijado devuelve 404 o error de deprecación, reintenta una vez con gemini-flash-lite-latest.
 */
async function callGeminiStructured(
  apiKey: string,
  parts: any[]
): Promise<GeminiRawIngredient[] | null> {
  const cleanKey = apiKey.trim();
  if (cleanKey.length <= 10) return null;

  try {
    let result = await fetchGeminiModel(PRIMARY_GEMINI_MODEL, cleanKey, parts);
    const shouldFallback =
      result.status === 404 ||
      (result.status === 400 &&
        /not found|deprecated|no longer available|model/i.test(result.errorText || ''));

    if (shouldFallback && PRIMARY_GEMINI_MODEL !== FALLBACK_GEMINI_MODEL) {
      result = await fetchGeminiModel(FALLBACK_GEMINI_MODEL, cleanKey, parts);
    }

    if (!result.rawText) return null;
    return parseGeminiIngredientArray(result.rawText);
  } catch {
    return null;
  }
}

/**
 * Corrobora cada ingrediente extraído por Gemini 3.5 ESTRICTAMENTE contra bases reales:
 * 1) Base local verificada (0ms, $0)
 * 2) USDA FoodData Central (datos reales de laboratorio)
 * 3) OpenFoodFacts (productos reales)
 * Si ninguna fuente real coincide, devuelve 'unmatched' (0 kcal). JAMÁS se inventan valores.
 */
async function corroborateIngredient(
  item: GeminiRawIngredient,
  usdaApiKey?: string
): Promise<ParsedFoodItem> {
  const grams = Math.max(1, Math.round(item.grams || 100));

  // 1. Corroboración local instantánea
  const localMatch =
    findBestCoreFoodMatch(item.nameEs) || findBestCoreFoodMatch(item.usdaQueryEn);
  if (localMatch) {
    return mapCoreFoodToParsed(
      localMatch,
      grams,
      'Gemini 3.5 + Base verificada',
      item.portionDesc || `${grams}g`
    );
  }

  // 2. Corroboración remota con USDA FoodData Central
  const usdaQuery = item.usdaQueryEn.trim() || item.nameEs.trim();
  const usdaMatch = await lookupUsdaFood(usdaQuery, usdaApiKey);
  if (usdaMatch) {
    const scaled = scaleFromPer100g(usdaMatch, grams);
    return {
      name: item.nameEs,
      portionDesc: item.portionDesc || `${grams}g`,
      grams,
      ...scaled,
      kcalPer100g: usdaMatch.kcalPer100g,
      proteinPer100g: usdaMatch.proteinPer100g,
      carbsPer100g: usdaMatch.carbsPer100g,
      fatPer100g: usdaMatch.fatPer100g,
      sourceBadge: 'usda_verified',
      sourceLabel: 'Gemini 3.5 + USDA',
    };
  }

  // 3. Corroboración remota con OpenFoodFacts
  const offMatch = await lookupSingleOpenFoodFacts(item.nameEs);
  if (offMatch) {
    const scaled = scaleFromPer100g(offMatch, grams);
    return {
      name: offMatch.name,
      portionDesc: item.portionDesc || `${grams}g`,
      grams,
      ...scaled,
      kcalPer100g: offMatch.kcalPer100g,
      proteinPer100g: offMatch.proteinPer100g,
      carbsPer100g: offMatch.carbsPer100g,
      fatPer100g: offMatch.fatPer100g,
      sourceBadge: 'openfoodfacts',
      sourceLabel: 'Gemini 3.5 + OpenFoodFacts',
      barcode: offMatch.barcode,
    };
  }

  // 4. Sin datos verificados: preferimos no dar respuesta antes que inventar calorías
  return {
    name: item.nameEs,
    portionDesc: item.portionDesc || `${grams}g`,
    grams,
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    sourceBadge: 'unmatched',
    sourceLabel: 'Sin datos verificados',
    unmatchedQuery: item.nameEs,
  };
}

interface ParsedSegment {
  cleanedName: string;
  explicitGrams?: number;
  unitKind?: 'tablespoon' | 'teaspoon' | 'cup' | 'slice';
  multiplier: number;
}

const WORD_NUMBERS: Record<string, number> = {
  media: 0.5,
  medio: 0.5,
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
};

function parseNaturalSegment(segment: string): ParsedSegment {
  const norm = normalizeFoodText(segment);
  let working = norm;
  let explicitGrams: number | undefined;
  let unitKind: ParsedSegment['unitKind'];
  let multiplier = 1;

  // 1. Gramos / kilos / mililitros explícitos (ej: "200gr de tomate", "1.5 kg de papa", "250ml de leche")
  const weightMatch = working.match(/\b(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gr|grs|gramo|gramos|ml|cc)\b/);
  if (weightMatch) {
    const qty = parseFloat(weightMatch[1]);
    const unit = weightMatch[2];
    explicitGrams = unit === 'kg' || unit === 'kilo' || unit === 'kilos' ? qty * 1000 : qty;
    working = working.replace(weightMatch[0], ' ');
  } else {
    // Detectar decimal con coma en segmento original (ej. "1,5 kg")
    const commaMatch = segment.toLowerCase().match(/\b(\d+,\d+)\s*(kg|kilo|kilos|g|gr|grs|gramo|gramos|ml|cc)\b/);
    if (commaMatch) {
      const qty = parseFloat(commaMatch[1].replace(',', '.'));
      const unit = commaMatch[2];
      explicitGrams = unit === 'kg' || unit === 'kilo' || unit === 'kilos' ? qty * 1000 : qty;
      working = working.replace(normalizeFoodText(commaMatch[0]), ' ');
    }
  }

  // 2. Medidas caseras (cucharadas, cucharaditas, tazas, rebanadas/fetas)
  const householdMatch = working.match(
    /\b(\d+(?:\.\d+)?|media|medio|un|una|uno|dos|tres|cuatro|cinco|seis)?\s*(cucharadas|cucharada|cdas|cda|cucharaditas|cucharadita|cditas|cdita|tazas|taza|rebanadas|rebanada|fetas|feta)\b/
  );
  if (householdMatch && !explicitGrams) {
    const rawQty = householdMatch[1];
    if (rawQty) {
      multiplier = WORD_NUMBERS[rawQty] ?? (parseFloat(rawQty) || 1);
    }
    const unitWord = householdMatch[2];
    if (unitWord.startsWith('cucharadit') || unitWord.startsWith('cdit')) {
      unitKind = 'teaspoon';
    } else if (unitWord.startsWith('cucharad') || unitWord.startsWith('cda')) {
      unitKind = 'tablespoon';
    } else if (unitWord.startsWith('taza')) {
      unitKind = 'cup';
    } else if (unitWord.startsWith('rebanada') || unitWord.startsWith('feta')) {
      unitKind = 'slice';
    }
    working = working.replace(householdMatch[0], ' ');
  } else if (!explicitGrams) {
    // 3. Multiplicador numérico o en palabras al inicio ("2 huevos", "media palta")
    const leadingQty = working.match(/^(media|medio|un|una|uno|dos|tres|cuatro|cinco|seis|\d+(?:\.\d+)?)\b/);
    if (leadingQty) {
      const token = leadingQty[1];
      multiplier = WORD_NUMBERS[token] ?? (parseFloat(token) || 1);
      working = working.replace(leadingQty[0], ' ');
    }
  }

  // Limpiar preposiciones sobrantes ("de tomate" -> "tomate")
  const cleanedName = working
    .replace(/^(?:de|del|la|el|los|las|al)\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    cleanedName: cleanedName || norm,
    explicitGrams,
    unitKind,
    multiplier,
  };
}

function resolveSegmentGrams(
  parsed: ParsedSegment,
  food?: CoreFoodReference
): number {
  if (parsed.explicitGrams && parsed.explicitGrams > 0) {
    return Math.round(parsed.explicitGrams);
  }
  if (parsed.unitKind === 'tablespoon') return Math.round(14 * parsed.multiplier);
  if (parsed.unitKind === 'teaspoon') return Math.round(5 * parsed.multiplier);
  if (parsed.unitKind === 'cup') return Math.round(200 * parsed.multiplier);
  if (parsed.unitKind === 'slice') {
    return Math.round((food?.defaultUnitGrams || 30) * parsed.multiplier);
  }
  if (food) {
    return Math.round(food.defaultUnitGrams * parsed.multiplier);
  }
  return 100;
}

/**
 * Busca el mejor producto remoto individual en OpenFoodFacts para un texto corto.
 */
async function lookupSingleOpenFoodFacts(query: string): Promise<{
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  barcode?: string;
} | null> {
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      query
    )}&search_simple=1&action=process&json=1&page_size=3`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const products = Array.isArray(data?.products) ? data.products : [];

    for (const p of products) {
      if (!p?.product_name && !p?.product_name_es) continue;
      const n = p.nutriments || {};
      const kcal = Number(
        n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)
      );
      if (!kcal || kcal <= 0) continue;

      return {
        name: `${p.product_name_es || p.product_name}${
          p.brands ? ` (${String(p.brands).split(',')[0].trim()})` : ''
        }`,
        kcalPer100g: round1(kcal),
        proteinPer100g: round1(Number(n.proteins_100g) || 0),
        carbsPer100g: round1(Number(n.carbohydrates_100g) || 0),
        fatPer100g: round1(Number(n.fat_100g) || 0),
        barcode: p.code ? String(p.code) : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Analiza texto natural como "200g de tomate, 150g de pechuga de pollo y 1 cucharada de aceite de oliva".
 * - Con Gemini API Key: Gemini 3.5 Flash-Lite desglosa ingredientes y luego se corroboran con Base local / USDA.
 * - Sin Gemini API Key: Base local verificada -> USDA FoodData Central -> OpenFoodFacts -> unmatched (sin inventar 220 kcal).
 */
export async function analyzeFoodByText(
  naturalText: string,
  geminiApiKey?: string,
  usdaApiKey?: string
): Promise<ParsedFoodItem[]> {
  const cleanText = naturalText.trim();
  if (!cleanText) return [];

  if (geminiApiKey && geminiApiKey.trim().length > 10) {
    const prompt = `Eres un extractor de ingredientes para una app de nutrición basada en datos reales. Analiza la comida descrita por el usuario: "${cleanText}".
Separa cada ingrediente individual y devuelve ÚNICAMENTE un arreglo JSON válido con estas claves exactas:
[{"nameEs": string, "usdaQueryEn": string, "grams": number, "portionDesc": string}]
Reglas:
- NO inventes ni estimes calorías ni macronutrientes (los valores nutricionales se obtienen únicamente de bases verificadas).
- "usdaQueryEn" debe ser el término simple y preciso en inglés para buscar en USDA FoodData Central (ej: "raw red tomato", "cooked chicken breast", "olive oil").
- "grams" debe ser el peso numérico en gramos.
- Si el usuario especifica gramos o medidas caseras, respétalas exactamente.`;

    const geminiItems = await callGeminiStructured(geminiApiKey, [{ text: prompt }]);
    if (geminiItems && geminiItems.length > 0) {
      return Promise.all(geminiItems.map((item) => corroborateIngredient(item, usdaApiKey)));
    }
  }

  // Separación natural sin romper ingredientes compuestos como "cafe con leche" o "pan con..."
  const segments = cleanText
    .split(/,|\by\b|\+|\be\b/i)
    .flatMap((part) => {
      const lower = normalizeFoodText(part);
      // Solo dividir por " con " si no es un término conocido entero (ej. "cafe con leche", "jamon y queso")
      if (lower.includes(' con ') && !findBestCoreFoodMatch(lower)) {
        return part.split(/\s+con\s+/i);
      }
      return [part];
    })
    .map((s) => s.trim())
    .filter(Boolean);

  const results = await Promise.all(
    segments.map(async (seg): Promise<ParsedFoodItem> => {
      const parsed = parseNaturalSegment(seg);
      const localMatch = findBestCoreFoodMatch(parsed.cleanedName);

      if (localMatch) {
        const grams = resolveSegmentGrams(parsed, localMatch);
        const portionDesc =
          parsed.explicitGrams || parsed.unitKind
            ? `${grams}g`
            : `${parsed.multiplier} × ${localMatch.defaultUnitLabel}`;
        return mapCoreFoodToParsed(localMatch, grams, 'Base verificada', portionDesc);
      }

      const fallbackGrams = resolveSegmentGrams(parsed);

      // 2. Intentar USDA FoodData Central
      const usdaMatch = await lookupUsdaFood(parsed.cleanedName, usdaApiKey);
      if (usdaMatch) {
        const scaled = scaleFromPer100g(usdaMatch, fallbackGrams);
        return {
          name: usdaMatch.description,
          portionDesc: `${fallbackGrams}g`,
          grams: fallbackGrams,
          ...scaled,
          kcalPer100g: usdaMatch.kcalPer100g,
          proteinPer100g: usdaMatch.proteinPer100g,
          carbsPer100g: usdaMatch.carbsPer100g,
          fatPer100g: usdaMatch.fatPer100g,
          sourceBadge: 'usda_verified',
          sourceLabel: 'USDA FDC',
        };
      }

      // 3. Intentar mejor coincidencia en OpenFoodFacts
      const offMatch = await lookupSingleOpenFoodFacts(parsed.cleanedName);
      if (offMatch) {
        const scaled = scaleFromPer100g(offMatch, fallbackGrams);
        return {
          name: offMatch.name,
          portionDesc: `${fallbackGrams}g`,
          grams: fallbackGrams,
          ...scaled,
          kcalPer100g: offMatch.kcalPer100g,
          proteinPer100g: offMatch.proteinPer100g,
          carbsPer100g: offMatch.carbsPer100g,
          fatPer100g: offMatch.fatPer100g,
          sourceBadge: 'openfoodfacts',
          sourceLabel: 'OpenFoodFacts',
          barcode: offMatch.barcode,
        };
      }

      // 4. CERO mockups: no inventar 220 kcal. Marcar explícitamente como no encontrado.
      const displayName =
        parsed.cleanedName.charAt(0).toUpperCase() + parsed.cleanedName.slice(1);
      return {
        name: displayName,
        portionDesc: `${fallbackGrams}g`,
        grams: fallbackGrams,
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        sourceBadge: 'unmatched',
        sourceLabel: 'No encontrado',
        unmatchedQuery: parsed.cleanedName,
      };
    })
  );

  return results;
}

/**
 * Analiza una foto de comida con Gemini 3.5 Flash-Lite Vision y corrobora cada ingrediente
 * detectado contra la base local verificada y USDA FoodData Central.
 */
export async function analyzeFoodByPhoto(
  base64Image: string | undefined,
  hintText: string,
  geminiApiKey?: string,
  usdaApiKey?: string
): Promise<ParsedFoodItem[]> {
  if (geminiApiKey && geminiApiKey.trim().length > 10 && base64Image) {
    const prompt = `Analiza esta foto de comida${hintText ? ` (contexto del usuario: "${hintText}")` : ''}.
Identifica cada ingrediente visible y su peso aproximado en gramos. Devuelve ÚNICAMENTE un arreglo JSON válido con estas claves exactas:
[{"nameEs": string, "usdaQueryEn": string, "grams": number, "portionDesc": string}]
Regla estricta: NO inventes ni devuelvas calorías ni macronutrientes; solo identifica los ingredientes para corroborarlos contra bases nutricionales reales.`;

    const geminiItems = await callGeminiStructured(geminiApiKey, [
      { text: prompt },
      {
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Image,
        },
      },
    ]);

    if (geminiItems && geminiItems.length > 0) {
      return Promise.all(geminiItems.map((item) => corroborateIngredient(item, usdaApiKey)));
    }
  }

  if (hintText && hintText.trim()) {
    return analyzeFoodByText(hintText, undefined, usdaApiKey);
  }

  throw new Error('MISSING_GEMINI_KEY');
}

/**
 * Consulta un producto por Código de Barras en la API oficial de OpenFoodFacts.
 * Si faltan calorías reales, devuelve null en lugar de inventar un valor.
 */
export async function lookupBarcodeOpenFoodFacts(barcode: string): Promise<ParsedFoodItem | null> {
  const cleanCode = barcode.trim();
  if (!cleanCode) return null;

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;

    const p = data.product;
    const n = p.nutriments || {};
    const productName =
      p.product_name_es || p.product_name || p.generic_name || `Producto (${cleanCode})`;
    const brand = p.brands ? ` - ${String(p.brands).split(',')[0].trim()}` : '';

    const kcalPer100g = Number(
      n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)
    );
    const hasServing = typeof n['energy-kcal_serving'] === 'number' && n['energy-kcal_serving'] > 0;
    const servingGramsMatch = String(p.serving_size || '').match(/(\d+(?:[.,]\d+)?)\s*(?:g|ml)/i);
    const parsedServingGrams = servingGramsMatch
      ? Math.max(1, Math.round(parseFloat(servingGramsMatch[1].replace(',', '.'))))
      : undefined;

    if ((!kcalPer100g || kcalPer100g <= 0) && !hasServing) {
      return null;
    }

    // Caso 1: Tenemos valores reales por 100g
    if (kcalPer100g > 0) {
      const effectiveKcalPer100g = round1(kcalPer100g);
      const effectiveProteinPer100g = round1(Number(n.proteins_100g) || 0);
      const effectiveCarbsPer100g = round1(Number(n.carbohydrates_100g) || 0);
      const effectiveFatPer100g = round1(Number(n.fat_100g) || 0);
      const grams = hasServing && parsedServingGrams ? parsedServingGrams : 100;
      const scaled = scaleFromPer100g(
        {
          kcalPer100g: effectiveKcalPer100g,
          proteinPer100g: effectiveProteinPer100g,
          carbsPer100g: effectiveCarbsPer100g,
          fatPer100g: effectiveFatPer100g,
        },
        grams
      );

      return {
        name: `${productName}${brand}`,
        portionDesc:
          hasServing && parsedServingGrams
            ? `1 porción (${p.serving_size || `${grams}g`})`
            : '100g',
        grams,
        ...scaled,
        kcalPer100g: effectiveKcalPer100g,
        proteinPer100g: effectiveProteinPer100g,
        carbsPer100g: effectiveCarbsPer100g,
        fatPer100g: effectiveFatPer100g,
        sourceBadge: 'openfoodfacts',
        sourceLabel: 'OpenFoodFacts',
        barcode: cleanCode,
      };
    }

    // Caso 2: Solo hay valores por porción y SÍ conocemos los gramos de la porción
    if (parsedServingGrams) {
      const effectiveKcalPer100g = round1((n['energy-kcal_serving'] * 100) / parsedServingGrams);
      const effectiveProteinPer100g = round1(
        ((Number(n.proteins_serving) || 0) * 100) / parsedServingGrams
      );
      const effectiveCarbsPer100g = round1(
        ((Number(n.carbohydrates_serving) || 0) * 100) / parsedServingGrams
      );
      const effectiveFatPer100g = round1(
        ((Number(n.fat_serving) || 0) * 100) / parsedServingGrams
      );
      return {
        name: `${productName}${brand}`,
        portionDesc: `1 porción (${p.serving_size || `${parsedServingGrams}g`})`,
        grams: parsedServingGrams,
        calories: Math.round(n['energy-kcal_serving']),
        proteinG: Math.round(Number(n.proteins_serving) || 0),
        carbsG: Math.round(Number(n.carbohydrates_serving) || 0),
        fatG: Math.round(Number(n.fat_serving) || 0),
        kcalPer100g: effectiveKcalPer100g,
        proteinPer100g: effectiveProteinPer100g,
        carbsPer100g: effectiveCarbsPer100g,
        fatPer100g: effectiveFatPer100g,
        sourceBadge: 'openfoodfacts',
        sourceLabel: 'OpenFoodFacts',
        barcode: cleanCode,
      };
    }

    // Caso 3: Solo hay valores por porción en la etiqueta, SIN peso en gramos conocido.
    // No inventamos gramos ni tasa por 100g.
    return {
      name: `${productName}${brand}`,
      portionDesc: p.serving_size ? String(p.serving_size) : '1 porción (etiqueta)',
      grams: 0,
      calories: Math.round(n['energy-kcal_serving']),
      proteinG: Math.round(Number(n.proteins_serving) || 0),
      carbsG: Math.round(Number(n.carbohydrates_serving) || 0),
      fatG: Math.round(Number(n.fat_serving) || 0),
      sourceBadge: 'openfoodfacts',
      sourceLabel: 'OpenFoodFacts',
      barcode: cleanCode,
    };
  } catch {
    return null;
  }
}

/**
 * Búsqueda híbrida unificada: Base local verificada + USDA FoodData Central + OpenFoodFacts.
 */
export async function searchFoodsHybrid(
  query: string,
  usdaApiKey?: string
): Promise<ParsedFoodItem[]> {
  const q = query.trim();
  if (!q) return [];

  // 1. Resultados locales instantáneos
  const localMatches: ParsedFoodItem[] = searchCoreFoods(q, 8).map((food) =>
    mapCoreFoodToParsed(food, food.defaultUnitGrams, 'Base verificada', food.defaultUnitLabel)
  );

  // 2. Consultas remotas en paralelo: USDA FDC + OpenFoodFacts
  const [usdaMatches, offMatches] = await Promise.all([
    searchUsdaFoods(q, usdaApiKey),
    (async (): Promise<ParsedFoodItem[]> => {
      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          q
        )}&search_simple=1&action=process&json=1&page_size=6`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();
        const products = Array.isArray(data?.products) ? data.products : [];

        return products
          .filter((p: any) => p?.product_name || p?.product_name_es)
          .map((p: any): ParsedFoodItem | null => {
            const n = p.nutriments || {};
            const kcalPer100g = Number(
              n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)
            );
            if (!kcalPer100g || kcalPer100g <= 0) return null;

            const proteinPer100g = round1(Number(n.proteins_100g) || 0);
            const carbsPer100g = round1(Number(n.carbohydrates_100g) || 0);
            const fatPer100g = round1(Number(n.fat_100g) || 0);
            const scaled = scaleFromPer100g(
              { kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g },
              100
            );

            return {
              name: `${p.product_name_es || p.product_name}${
                p.brands ? ` (${String(p.brands).split(',')[0].trim()})` : ''
              }`,
              portionDesc: p.serving_size ? `100g (Porción: ${p.serving_size})` : '100g',
              grams: 100,
              ...scaled,
              kcalPer100g: round1(kcalPer100g),
              proteinPer100g,
              carbsPer100g,
              fatPer100g,
              sourceBadge: 'openfoodfacts',
              sourceLabel: 'OpenFoodFacts',
              barcode: p.code ? String(p.code) : undefined,
            };
          })
          .filter((item: ParsedFoodItem | null): item is ParsedFoodItem => item !== null);
      } catch {
        return [];
      }
    })(),
  ]);

  // Deduplicar por nombre normalizado manteniendo prioridad: Base local -> USDA -> OpenFoodFacts
  const seen = new Set<string>();
  const combined: ParsedFoodItem[] = [];

  for (const item of [...localMatches, ...usdaMatches, ...offMatches]) {
    const key = normalizeFoodText(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    combined.push(item);
  }

  return combined;
}

/**
 * Alias de compatibilidad hacia la búsqueda híbrida.
 */
export async function searchOpenFoodFacts(
  query: string,
  usdaApiKey?: string
): Promise<ParsedFoodItem[]> {
  return searchFoodsHybrid(query, usdaApiKey);
}
