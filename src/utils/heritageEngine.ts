export type AbjadSystem = 'maghribi' | 'mashriqi';
export type ElementKey = 'fire' | 'earth' | 'air' | 'water';
export type HeritageWeekday =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday';

export interface JafrLetterBreakdown {
  originalChar: string;
  normalizedChar: string;
  value: number;
  element: ElementKey;
  isLatinApprox: boolean;
}

export interface JafrAnalysisResult {
  input: string;
  system: AbjadSystem;
  letters: JafrLetterBreakdown[];
  totalJumal: number;
  digitalRoot: number;
  dominantElement: ElementKey;
  elementCounts: Record<ElementKey, number>;
  hasLatinApprox: boolean;
}

export interface WafqGrid {
  order: 3 | 4 | 5;
  cells: number[][];
  targetSum: number;
  rowSums: number[];
  colSums: number[];
  diagonalSums: [number, number];
  remainderApplied: number;
  miftah: number;
  mughlaq: number;
  adl: number;
  qutb: number | null;
}

export interface FieldComparisonProtocol {
  id: 'sarf_ammar' | 'tarbi_angles' | 'tathbit_site';
  titleAr: string;
  titleFr: string;
  manuscriptReadingAr: string;
  manuscriptReadingFr: string;
  fieldProtocolAr: string;
  fieldProtocolFr: string;
}

export interface ClassicalManuscriptProfile {
  smallJumal: number;
  luminousCount: number;
  darkCount: number;
  luminousRatioPct: number;
  lunarMansionIndex: number;
  lunarMansionAr: string;
  lunarMansionFr: string;
  lunarNatureAr: string;
  lunarNatureFr: string;
  /** Classical Abjad letter-extraction code from Jumal decomposition (strictly philological) */
  symbolicRootCodeAr: string;
  symbolicRootExplainAr: string;
  symbolicRootExplainFr: string;
  recommendedOrder: 3 | 4 | 5;
  recommendedKeyAr: string;
  recommendedKeyFr: string;
  canonicalWirdAr: string;
  canonicalWirdFr: string;
  protocols: FieldComparisonProtocol[];
}

export interface DailyHeritageEntry {
  day: HeritageWeekday;
  dayAr: string;
  dayFr: string;
  attributionAr: string;
  attributionFr: string;
  awradTitleAr: string;
  awradTitleFr: string;
  awradTextAr: string;
  awradTranslitFr: string;
  recommendedRecitationCount: number;
  tarbiConceptAr: string;
  tarbiConceptFr: string;
  rasdNoteAr: string;
  rasdNoteFr: string;
  defaultWafqSeed: number;
}

export interface HeritageMethodSection {
  id: string;
  titleAr: string;
  titleFr: string;
  scholarlyRefAr: string;
  scholarlyRefFr: string;
  bodyAr: string;
  bodyFr: string;
  keyPointsAr: string[];
  keyPointsFr: string[];
}

const ABJAD_MASHRIQI: Record<string, number> = {
  ا: 1,
  ب: 2,
  ج: 3,
  د: 4,
  ه: 5,
  و: 6,
  ز: 7,
  ح: 8,
  ط: 9,
  ي: 10,
  ك: 20,
  ل: 30,
  م: 40,
  ن: 50,
  س: 60,
  ع: 70,
  ف: 80,
  ص: 90,
  ق: 100,
  ر: 200,
  ش: 300,
  ت: 400,
  ث: 500,
  خ: 600,
  ذ: 700,
  ض: 800,
  ظ: 900,
  غ: 1000,
};

// Traditional Moroccan / Maghrebi Abjad order (ص=60, ض=90, س=300, ش=1000, ظ=800, غ=900)
const ABJAD_MAGHRIBI: Record<string, number> = {
  ...ABJAD_MASHRIQI,
  ص: 60,
  ض: 90,
  س: 300,
  ظ: 800,
  غ: 900,
  ش: 1000,
};

const ARABIC_CHAR_NORMALIZE: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ء: 'ا',
  ى: 'ي',
  ئ: 'ي',
  ؤ: 'و',
  ة: 'ه',
  ک: 'ك',
  ی: 'ي',
  ڤ: 'ف',
  ڨ: 'ق',
  گ: 'ك',
};

const LATIN_ABJAD_VALUES: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 80,
  G: 3,
  H: 8,
  I: 10,
  J: 3,
  K: 20,
  L: 30,
  M: 40,
  N: 50,
  O: 70,
  P: 2,
  Q: 100,
  R: 200,
  S: 60,
  T: 400,
  U: 6,
  V: 6,
  W: 6,
  X: 600,
  Y: 10,
  Z: 7,
};

// Classical letter elemental mapping (Abjad group mod 4 pattern: Fire, Earth, Air, Water)
const ELEMENT_BY_LETTER_ORDER: Record<string, ElementKey> = {
  ا: 'fire',
  ه: 'fire',
  ط: 'fire',
  م: 'fire',
  ف: 'fire',
  ش: 'fire',
  ذ: 'fire',
  ب: 'earth',
  و: 'earth',
  ي: 'earth',
  ن: 'earth',
  ص: 'earth',
  ض: 'earth',
  ت: 'earth',
  ج: 'air',
  ز: 'air',
  ك: 'air',
  س: 'air',
  ق: 'air',
  ث: 'air',
  ظ: 'air',
  د: 'water',
  ح: 'water',
  ل: 'water',
  ع: 'water',
  ر: 'water',
  خ: 'water',
  غ: 'water',
};

export function elementFromValue(n: number): ElementKey {
  const mod = ((Math.abs(Math.round(n)) % 4) + 4) % 4;
  if (mod === 1) return 'fire';
  if (mod === 2) return 'earth';
  if (mod === 3) return 'air';
  return 'water';
}

export function computeDigitalRoot(num: number): number {
  let n = Math.abs(Math.trunc(num));
  if (n === 0) return 0;
  while (n >= 10) {
    let sum = 0;
    for (const ch of String(n)) {
      sum += Number(ch);
    }
    n = sum;
  }
  return n;
}

export function analyzeJafrText(
  rawInput: string,
  system: AbjadSystem = 'maghribi',
): JafrAnalysisResult {
  const cleaned = rawInput.replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  const table = system === 'maghribi' ? ABJAD_MAGHRIBI : ABJAD_MASHRIQI;
  const letters: JafrLetterBreakdown[] = [];
  const elementCounts: Record<ElementKey, number> = {
    fire: 0,
    earth: 0,
    air: 0,
    water: 0,
  };
  let hasLatinApprox = false;

  for (const ch of cleaned) {
    const normAr = ARABIC_CHAR_NORMALIZE[ch] ?? ch;
    if (table[normAr] !== undefined) {
      const value = table[normAr];
      const element = ELEMENT_BY_LETTER_ORDER[normAr] ?? elementFromValue(value);
      letters.push({
        originalChar: ch,
        normalizedChar: normAr,
        value,
        element,
        isLatinApprox: false,
      });
      elementCounts[element] += 1;
      continue;
    }

    const upperLatin = ch.toUpperCase();
    if (LATIN_ABJAD_VALUES[upperLatin] !== undefined) {
      const value = LATIN_ABJAD_VALUES[upperLatin];
      const element = elementFromValue(value);
      hasLatinApprox = true;
      letters.push({
        originalChar: ch,
        normalizedChar: upperLatin,
        value,
        element,
        isLatinApprox: true,
      });
      elementCounts[element] += 1;
    }
  }

  const totalJumal = letters.reduce((acc, item) => acc + item.value, 0);
  const digitalRoot = computeDigitalRoot(totalJumal);
  const dominantElement: ElementKey =
    totalJumal > 0 ? elementFromValue(totalJumal) : 'earth';

  return {
    input: rawInput,
    system,
    letters,
    totalJumal,
    digitalRoot,
    dominantElement,
    elementCounts,
    hasLatinApprox,
  };
}

/**
 * Builds the classical 3x3 Muthallath (Al-Ghazali / Buduh) grid anchored to `targetSum`.
 * Uses classical Maghrebi/Eastern key subtraction: floor((targetSum - 12) / 3) with jabir remainder on cell 7..9.
 */
export function buildWafq3x3(seedSum: number): WafqGrid {
  const targetSum = Math.max(15, Math.round(seedSum));
  const baseSum = targetSum - 12;
  const q = Math.floor(baseSum / 3);
  const rem = baseSum - q * 3;

  // Standard Lo-Shu / Muthallath arrangement:
  // [4, 9, 2]
  // [3, 5, 7]
  // [8, 1, 6]
  // Adding (q - 1) to all cells shifts sum by 3*(q - 1); plus `rem` on cells >= 7 preserves row/col balance cleanly if rem===0
  const shift = q - 1;
  const cells = [
    [4 + shift, 9 + shift + (rem > 0 ? 1 : 0), 2 + shift],
    [3 + shift, 5 + shift, 7 + shift + (rem > 0 ? 1 : 0)],
    [8 + shift + (rem > 0 ? 1 : 0), 1 + shift, 6 + shift],
  ];

  // If rem === 2, distribute +1 on secondary diagonal [2, 5, 8] -> [4,9+1,2+1]? Keep exact classical Jabir step on 7,8,9:
  if (rem === 2) {
    cells[0][1] = 9 + shift + 2;
    cells[1][2] = 7 + shift + 2;
    cells[2][0] = 8 + shift + 2;
    // Subtract 1 from middle step to keep true base
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells[r][c] -= 0;
      }
    }
    // Reset cleanly: standard Jabir adds `rem` to {7, 8, 9} where row0 has 9, row1 has 7, row2 has 8
    cells[0][1] = 9 + shift + rem;
    cells[1][2] = 7 + shift + rem;
    cells[2][0] = 8 + shift + rem;
  }

  const rowSums = cells.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = [0, 1, 2].map((c) => cells[0][c] + cells[1][c] + cells[2][c]);
  const d1 = cells[0][0] + cells[1][1] + cells[2][2];
  const d2 = cells[0][2] + cells[1][1] + cells[2][0];

  const flat = cells.flat();
  const miftah = Math.min(...flat);
  const mughlaq = Math.max(...flat);

  return {
    order: 3,
    cells,
    targetSum,
    rowSums,
    colSums,
    diagonalSums: [d1, d2],
    remainderApplied: rem,
    miftah,
    mughlaq,
    adl: miftah + mughlaq,
    qutb: cells[1][1],
  };
}

/**
 * Builds the classical 4x4 Murabba' grid anchored to `targetSum`.
 */
export function buildWafq4x4(seedSum: number): WafqGrid {
  const targetSum = Math.max(34, Math.round(seedSum));
  const base = targetSum - 30;
  const q = Math.floor(base / 4);
  const rem = base - q * 4;
  const shift = q - 1;

  // Classical Durer/Arabic 4x4 Murabba' layout
  const template = [
    [16, 2, 3, 13],
    [5, 11, 10, 8],
    [9, 7, 6, 12],
    [4, 14, 15, 1],
  ];

  // Cells >= 13 (one in each row and column: 16, 13? Wait: (0,0)=16, (0,3)=13 share row 0.
  // Use exact transversal [16, 11, 6, 1]? Wait: 13,14,15,16 are at (0,0)=16,(1,2)=10...
  // Let's use the exact transversal positions [13..16] or [(0,3)=13, (1,1)=11, (2,2)=6, (3,0)=4] wait:
  // Classic Jabir cells in Murabba': (0,0)=16? Let's place rem at a disjoint permutation (0,3),(1,2),(2,0),(3,1) -> wait:
  // Check sums in template: row 0 = 16+2+3+13 = 34; row 1 = 5+11+10+8 = 34; row 2 = 9+7+6+12 = 34; row 3 = 4+14+15+1 = 34.
  // Transversal (0,3),(1,1),(2,0),(3,2) -> wait cols: 3,1,0,2 (all distinct rows and cols!):
  const jabirCoords = new Set(['0,3', '1,1', '2,0', '3,2']);
  const cells = template.map((row, r) =>
    row.map((val, c) => val + shift + (jabirCoords.has(`${r},${c}`) ? rem : 0)),
  );

  const rowSums = cells.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = [0, 1, 2, 3].map(
    (c) => cells[0][c] + cells[1][c] + cells[2][c] + cells[3][c],
  );
  const d1 = cells[0][0] + cells[1][1] + cells[2][2] + cells[3][3];
  const d2 = cells[0][3] + cells[1][2] + cells[2][1] + cells[3][0];

  const flat = cells.flat();
  const miftah = Math.min(...flat);
  const mughlaq = Math.max(...flat);

  return {
    order: 4,
    cells,
    targetSum,
    rowSums,
    colSums,
    diagonalSums: [d1, d2],
    remainderApplied: rem,
    miftah,
    mughlaq,
    adl: miftah + mughlaq,
    qutb: null,
  };
}

/**
 * Builds the classical 5x5 Mukhammas (المخمس العامر) magic square anchored to `targetSum`.
 * Base 5x5 magic constant = 65; shift = floor((targetSum - 60) / 5) - 1;
 * remainder `rem` is distributed on a disjoint 5-transversal so every row and column sums exactly to targetSum.
 */
export function buildWafq5x5(seedSum: number): WafqGrid {
  const targetSum = Math.max(65, Math.round(seedSum));
  const base = targetSum - 60;
  const q = Math.floor(base / 5);
  const rem = base - q * 5;
  const shift = q - 1;

  // Standard 5x5 Siamese magic square (all rows, cols, diagonals sum to 65)
  const template = [
    [17, 24, 1, 8, 15],
    [23, 5, 7, 14, 16],
    [4, 6, 13, 20, 22],
    [10, 12, 19, 21, 3],
    [11, 18, 25, 2, 9],
  ];

  // Disjoint transversal hitting every row 0..4 and every column 0..4 (cells 21..25):
  // (0,1)=24, (1,0)=23, (2,4)=22, (3,3)=21, (4,2)=25 -> cols {1,0,4,3,2} all distinct!
  const jabirCoords = new Set(['0,1', '1,0', '2,4', '3,3', '4,2']);
  const cells = template.map((row, r) =>
    row.map((val, c) => val + shift + (jabirCoords.has(`${r},${c}`) ? rem : 0)),
  );

  const rowSums = cells.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = [0, 1, 2, 3, 4].map(
    (c) => cells[0][c] + cells[1][c] + cells[2][c] + cells[3][c] + cells[4][c],
  );
  const d1 = cells[0][0] + cells[1][1] + cells[2][2] + cells[3][3] + cells[4][4];
  const d2 = cells[0][4] + cells[1][3] + cells[2][2] + cells[3][1] + cells[4][0];
  const flat = cells.flat();
  const miftah = Math.min(...flat);
  const mughlaq = Math.max(...flat);

  return {
    order: 5,
    cells,
    targetSum,
    rowSums,
    colSums,
    diagonalSums: [d1, d2],
    remainderApplied: rem,
    miftah,
    mughlaq,
    adl: miftah + mughlaq,
    qutb: cells[2][2],
  };
}

// Classical 14 Luminous letters (الحروف النورانية: نص حكيم قاطع له سر)
const LUMINOUS_LETTERS = new Set([
  'ا',
  'ل',
  'م',
  'ص',
  'ر',
  'ك',
  'ه',
  'ي',
  'ع',
  'ط',
  'س',
  'ح',
  'ق',
  'ن',
]);

const LUNAR_MANSIONS_28: Array<{
  ar: string;
  fr: string;
  natureAr: string;
  natureFr: string;
}> = [
  { ar: 'الشرطين', fr: 'Al-Sharatayn', natureAr: 'ناري · بداية الاستهلال والضبط', natureFr: 'Igné · Ouverture et repérage' },
  { ar: 'البطين', fr: 'Al-Butayn', natureAr: 'ترابي · مرتبط بالتجاويف والأرضيات', natureFr: 'Tellurique · Sols et cavités' },
  { ar: 'الثريا', fr: 'Al-Thurayya', natureAr: 'مائي · وضح المعالم وتجمع النقاط', natureFr: 'Aqueux · Convergence des repères' },
  { ar: 'الدبران', fr: 'Al-Dabaran', natureAr: 'ترابي · صخور صلبة ومرتفعات', natureFr: 'Tellurique · Affleurements denses' },
  { ar: 'الهقعة', fr: 'Al-Haq‘a', natureAr: 'هوائي · اتجاهات الرياح والهضاب', natureFr: 'Aérien · Plateaux ventilés' },
  { ar: 'الهنعة', fr: 'Al-Han‘a', natureAr: 'مائي · أودية ومسارب مائية قديمة', natureFr: 'Aqueux · Oueds et anciens chenaux' },
  { ar: 'الذراع', fr: 'Al-Dhira‘', natureAr: 'هوائي · مقاييس الأذرع والخطوات', natureFr: 'Aérien · Mesures de coudées et pas' },
  { ar: 'النثرة', fr: 'Al-Nathra', natureAr: 'ناري · وضوح التباين الحراري', natureFr: 'Igné · Contraste thermique net' },
  { ar: 'الطرف', fr: 'Al-Tarf', natureAr: 'ترابي · أطراف المعالم والحدود', natureFr: 'Tellurique · Bordures et limites' },
  { ar: 'الجبهة', fr: 'Al-Jabha', natureAr: 'ناري · واجهات الجبال والقصبات', natureFr: 'Igné · Versants et kasbahs' },
  { ar: 'الزبرة', fr: 'Al-Zubra', natureAr: 'ترابي · الردم القديم والطبقات', natureFr: 'Tellurique · Remblais anciens' },
  { ar: 'الصرفة', fr: 'Al-Sarfa', natureAr: 'هوائي · التحول والتمييز بين الشواهد', natureFr: 'Aérien · Tri et discernement' },
  { ar: 'العواء', fr: 'Al-‘Awwa', natureAr: 'هوائي · التواء الممرات والوديان', natureFr: 'Aérien · Méandres et vallons' },
  { ar: 'السماك', fr: 'Al-Simak', natureAr: 'مائي · توازن واستواء هندسي', natureFr: 'Aqueux · Équilibre géométrique' },
  { ar: 'الغفر', fr: 'Al-Ghafr', natureAr: 'ترابي · التغطية الترابية والتمويه', natureFr: 'Tellurique · Couverture sédimentaire' },
  { ar: 'الزبانى', fr: 'Al-Zubana', natureAr: 'هوائي · الميزان والقياس المقارن', natureFr: 'Aérien · Mesure comparative' },
  { ar: 'الإكليل', fr: 'Al-Iklil', natureAr: 'ترابي · قمم التلال والمدافن العالية', natureFr: 'Tellurique · Crêtes et tertres' },
  { ar: 'القلب', fr: 'Al-Qalb', natureAr: 'ناري · مركز الدائرة وموضع القطب', natureFr: 'Igné · Centre et axe focal' },
  { ar: 'الشولة', fr: 'Al-Shawla', natureAr: 'مائي · المنعطفات والعيون الجافة', natureFr: 'Aqueux · Coudures et sources taries' },
  { ar: 'النعائم', fr: 'Al-Na‘a’im', natureAr: 'ترابي · السهول والممرات القافلية', natureFr: 'Tellurique · Plaines et pistes' },
  { ar: 'البلدة', fr: 'Al-Balda', natureAr: 'ترابي · آثار الاستيطان والقرى المندثرة', natureFr: 'Tellurique · Anciens habitats' },
  { ar: 'سعد الذابح', fr: 'Sa‘d al-Dhabih', natureAr: 'هوائي · حسم القراءة وتنقية النص', natureFr: 'Aérien · Filtration critique' },
  { ar: 'سعد بلع', fr: 'Sa‘d Bula‘', natureAr: 'مائي · الفجوات والمطامير العميقة', natureFr: 'Aqueux · Cavités et silos profonds' },
  { ar: 'سعد السعود', fr: 'Sa‘d al-Su‘ud', natureAr: 'هوائي · صفاء الرؤية والتوفيق العلمي', natureFr: 'Aérien · Clarté d’analyse' },
  { ar: 'سعد الأخبية', fr: 'Sa‘d al-Akhbiya', natureAr: 'ترابي · المخابئ الصخرية والخنادق', natureFr: 'Tellurique · Abris et tranchées' },
  { ar: 'الفرغ المقدم', fr: 'Al-Fargh al-Muqaddam', natureAr: 'مائي · المسارب ومجاري الأمطار', natureFr: 'Aqueux · Ruissellements anciens' },
  { ar: 'الفرغ المؤخر', fr: 'Al-Fargh al-Mu’akhkhar', natureAr: 'مائي · تجمعات الطمي والرطوبة', natureFr: 'Aqueux · Dépôts alluviaux' },
  { ar: 'بطن الحوت (الرشاء)', fr: 'Batn al-Hut (Al-Risha’)', natureAr: 'مائي · الختام والربط الشامل', natureFr: 'Aqueux · Synthèse et clôture' },
];

/**
 * Deterministic Arabic Abjad decomposition of a positive integer into its classical letter string
 * (الاستنطاق الحرفي التراثي) — strictly philological / codicological notation.
 */
function extractAbjadLetters(num: number, system: AbjadSystem): string {
  const n = Math.max(1, Math.trunc(Math.abs(num)));
  const pairs: Array<[number, string]> =
    system === 'maghribi'
      ? [
          [1000, 'ش'],
          [900, 'غ'],
          [800, 'ظ'],
          [700, 'ذ'],
          [600, 'خ'],
          [500, 'ث'],
          [400, 'ت'],
          [300, 'س'],
          [200, 'ر'],
          [100, 'ق'],
          [90, 'ض'],
          [80, 'ف'],
          [70, 'ع'],
          [60, 'ص'],
          [50, 'ن'],
          [40, 'م'],
          [30, 'ل'],
          [20, 'ك'],
          [10, 'ي'],
          [9, 'ط'],
          [8, 'ح'],
          [7, 'ز'],
          [6, 'و'],
          [5, 'ه'],
          [4, 'د'],
          [3, 'ج'],
          [2, 'ب'],
          [1, 'ا'],
        ]
      : [
          [1000, 'غ'],
          [900, 'ظ'],
          [800, 'ض'],
          [700, 'ذ'],
          [600, 'خ'],
          [500, 'ث'],
          [400, 'ت'],
          [300, 'ش'],
          [200, 'ر'],
          [100, 'ق'],
          [90, 'ص'],
          [80, 'ف'],
          [70, 'ع'],
          [60, 'س'],
          [50, 'ن'],
          [40, 'م'],
          [30, 'ل'],
          [20, 'ك'],
          [10, 'ي'],
          [9, 'ط'],
          [8, 'ح'],
          [7, 'ز'],
          [6, 'و'],
          [5, 'ه'],
          [4, 'د'],
          [3, 'ج'],
          [2, 'ب'],
          [1, 'ا'],
        ];

  let rem = n % 4000 || 1;
  const out: string[] = [];
  for (const [val, ch] of pairs) {
    while (rem >= val) {
      out.push(ch);
      rem -= val;
    }
  }
  return out.join('·');
}

export function computeClassicalManuscriptProfile(
  jafr: JafrAnalysisResult,
  dayEntry: DailyHeritageEntry,
): ClassicalManuscriptProfile {
  const effectiveSum = Math.max(15, jafr.totalJumal || dayEntry.defaultWafqSeed);
  const smallJumal = jafr.letters.reduce((acc, l) => {
    const r = l.value % 9;
    return acc + (r === 0 ? 9 : r);
  }, 0);

  let luminousCount = 0;
  let darkCount = 0;
  for (const l of jafr.letters) {
    if (LUMINOUS_LETTERS.has(l.normalizedChar)) {
      luminousCount += 1;
    } else {
      darkCount += 1;
    }
  }
  const totalL = Math.max(1, luminousCount + darkCount);
  const luminousRatioPct = Math.round((luminousCount / totalL) * 100);

  const lunarMansionIndex = ((effectiveSum - 1) % 28) + 1;
  const mansion = LUNAR_MANSIONS_28[lunarMansionIndex - 1] ?? LUNAR_MANSIONS_28[0];

  const symbolicRootCodeAr = extractAbjadLetters(effectiveSum, jafr.system);

  // Recommend Wafq order strictly by mathematical divisibility & classical attribution
  let recommendedOrder: 3 | 4 | 5 = 3;
  if (effectiveSum >= 65 && (effectiveSum - 60) % 5 === 0) {
    recommendedOrder = 5;
  } else if (effectiveSum >= 34 && (effectiveSum - 30) % 4 === 0) {
    recommendedOrder = 4;
  } else if (effectiveSum >= 65 && jafr.dominantElement === 'earth') {
    recommendedOrder = 5;
  } else if (effectiveSum >= 34 && jafr.dominantElement === 'water') {
    recommendedOrder = 4;
  }

  const previewWafq =
    recommendedOrder === 5
      ? buildWafq5x5(effectiveSum)
      : recommendedOrder === 4
        ? buildWafq4x4(effectiveSum)
        : buildWafq3x3(effectiveSum);

  const recommendedKeyAr = `الوفق ${recommendedOrder === 3 ? 'المثلث (3×3)' : recommendedOrder === 4 ? 'المربع (4×4)' : 'المخمس (5×5)'} · المفتاح: ${previewWafq.miftah} · المغلاق: ${previewWafq.mughlaq} · العدل: ${previewWafq.adl}`;
  const recommendedKeyFr = `Wafq ${recommendedOrder}×${recommendedOrder} · Clé (Miftah) : ${previewWafq.miftah} · Clôture (Mughlaq) : ${previewWafq.mughlaq} · Équilibre (‘Adl) : ${previewWafq.adl}`;

  const symbolicRootExplainAr = `الاستنطاق الحرفي التراثي للعدد (${effectiveSum}) وفق ${jafr.system === 'maghribi' ? 'الأبجدية المغربية' : 'الأبجدية المشرقية'} يعطي السلسلة الحرفية «${symbolicRootCodeAr}». في علم المخطوطات القديمة استُعمل هذا الاستنطاق كترميز أدبي وفهرسة للرصد والمواضع في الكراريس دون أن يثبت وجوداً مادياً خارج القياس الجيوفيزيائي.`;
  const symbolicRootExplainFr = `La décomposition abjadique classique de ${effectiveSum} (${jafr.system === 'maghribi' ? 'ordre maghrébin' : 'ordre oriental'}) donne la séquence « ${symbolicRootCodeAr} ». En codicologie traditionnelle, ce procédé servait d’index symbolique dans les manuscrits anciens et relève strictement de l’histoire culturelle, distincte des mesures satellitaires.`;

  const canonicalWirdAr = `التحصين الشرعي المأثور ليوم ${dayEntry.dayAr}: ${dayEntry.awradTextAr} (قراءة هادئة متدبرة بعيداً عن الطلاسم المجهولة المعنى، التزاماً بضوابط العلم والشرع).`;
  const canonicalWirdFr = `Adhkar canoniques du ${dayEntry.dayFr} : ${dayEntry.awradTranslitFr} (récitation sereine conforme aux sources authentiques, à l’écart des formules obscures).`;

  const protocols: FieldComparisonProtocol[] = [
    {
      id: 'sarf_ammar',
      titleAr: 'صرف العمار والتهيئة الميدانية',
      titleFr: '« Sarf al-‘Ammar » & Sécurité Terrain',
      manuscriptReadingAr:
        'في الموروث المخطوط يُقصد به الاستئذان الهادئ وقراءة الفاتحة وآية الكرسي وسورة الزلزلة مع ضبط النفس وترك الصخب عند دخول الأماكن المهجورة.',
      manuscriptReadingFr:
        'Dans les cahiers anciens, désigne l’attitude de recueillement (Al-Fatiha, Ayat al-Kursi) et le calme avant d’aborder un lieu inhabité.',
      fieldProtocolAr:
        'علمياً وميدانياً: فحص تهوية التجاويف والغازات الخانقة (CO₂/H₂S)، التأكد من استقرار السقف الصخري وخلو المكان من الزواحف، والحصول على التصريح القانوني قبل الدخول.',
      fieldProtocolFr:
        'Protocole terrain réel : contrôle de ventilation/gaz (CO₂/H₂S), stabilité des voûtes rocheuses, vigilance faune locale et autorisation légale préalable.',
    },
    {
      id: 'tarbi_angles',
      titleAr: 'التربيع وضبط الزوايا الأربع',
      titleFr: '« Tarbi‘ » & Bornage Quadrangulaire',
      manuscriptReadingAr:
        'تذكر التقييدات المغربية تثبيت أربعة أركان حول العلامة المركزية وفق جهات الشمال والشرق والقبلة مع مطابقة المفتاح والمغلاق في الوفق.',
      manuscriptReadingFr:
        'Les taqyids marocains décrivent l’implantation de 4 piquets orientés autour du repère central pour encadrer la zone d’étude.',
      fieldProtocolAr:
        'علمياً وميدانياً: إسقاط مربع مساحي دقيق عبر إحداثيات GPS والبوصلة (Azimut °)، وربط الزوايا الأربع مباشرة بنطاق المسح الفضائي (BBox) في أطلس سات.',
      fieldProtocolFr:
        'Protocole terrain réel : piquetage d’un quadrat GPS calibré à la boussole (azimut °) aligné directement sur la zone BBox scannée dans AtlasSat.',
    },
    {
      id: 'tathbit_site',
      titleAr: 'تثبيت المعلم وتفادي الالتباس المكاني',
      titleFr: 'Stabilisation du Repère (« Tathbit »)',
      manuscriptReadingAr:
        'ارتبط «تثبيت الدفينة» في الحكايات الشعبية بالخشية من زوال الأثر أو تغير معالم التربة، وعُبّر عنه بأوراد الثبات واليقين والكتمان.',
      manuscriptReadingFr:
        'Le motif populaire du « tathbit » traduisait la crainte de perdre le repère ou de confondre les couches de sol perturbées.',
      fieldProtocolAr:
        'علمياً وميدانياً: الأهداف الأثرية لا تتحرك فيزيائياً؛ «التثبيت» الحقيقي يكون بتوثيق الإحداثيات الستينية، رصد استقرار التربة، وإجراء مسح راداري أرضي (GPR) وفق القانون 22.80.',
      fieldProtocolFr:
        'Protocole terrain réel : aucun objet enfoui ne se déplace physiquement ; la stabilisation consiste à géoréférencer le repère, contrôler la stratigraphie au GPR et respecter la Loi 22-80.',
    },
  ];

  return {
    smallJumal,
    luminousCount,
    darkCount,
    luminousRatioPct,
    lunarMansionIndex,
    lunarMansionAr: mansion.ar,
    lunarMansionFr: mansion.fr,
    lunarNatureAr: mansion.natureAr,
    lunarNatureFr: mansion.natureFr,
    symbolicRootCodeAr,
    symbolicRootExplainAr,
    symbolicRootExplainFr,
    recommendedOrder,
    recommendedKeyAr,
    recommendedKeyFr,
    canonicalWirdAr,
    canonicalWirdFr,
    protocols,
  };
}

export const DAILY_HERITAGE_SCHEDULE: DailyHeritageEntry[] = [
  {
    day: 'sunday',
    dayAr: 'الأحد',
    dayFr: 'Dimanche',
    attributionAr: 'بداية الأسبوع · الإسناد التقليدي في المخطوطات: النور والوضوح (الشمس)',
    attributionFr: 'Ouverture de semaine · Attribution manuscrite classique : Clarté solaire',
    awradTitleAr: 'ورد التيسير والتحصين النهاري',
    awradTitleFr: 'Wird de clarté et de préservation diurne',
    awradTextAr: 'سورة الفاتحة · آية الكرسي · «يا حي يا قيوم برحمتك أستغيث، أصلح لي شأني كله» · الإكثار من التسبيح والنية السليمة.',
    awradTranslitFr: 'Al-Fatiha · Ayat al-Kursi · « Ya Hayyu Ya Qayyum bi-rahmatika astaghith » · Dhikr d’ouverture et sérénité.',
    recommendedRecitationCount: 66,
    tarbiConceptAr: 'في كتب التراث المغربية يُشار إلى تربيع الأحد بضبط الجهات الأربع (الشرق والمطلع أولاً) وتحديد زوايا المعلم على ورق قياسي.',
    tarbiConceptFr: 'Dans les cahiers traditionnels, le tarbi‘ du dimanche commence par l’orientation vers le levant et le relevé géométrique des quatre repères.',
    rasdNoteAr: 'التراث الشعبي يربط «الرصد» بالوهم أو التلبيس المكاني؛ والمنهج العلمي الرصين يعتمد التحصين بالأذكار الشرعية والملاحظة الهادئة.',
    rasdNoteFr: 'Le motif populaire du « rasd » désigne les obstacles ou illusions du lieu ; la tradition érudite privilégie les adhkar canoniques et le calme d’observation.',
    defaultWafqSeed: 66,
  },
  {
    day: 'monday',
    dayAr: 'الإثنين',
    dayFr: 'Lundi',
    attributionAr: 'يوم الهدوء والسفر في العرف التراثي (القمر)',
    attributionFr: 'Jour de déplacement et de recueillement dans la tradition (Lune)',
    awradTitleAr: 'ورد السكينة وفتح البصيرة',
    awradTitleFr: 'Wird de quiétude et de discernement',
    awradTextAr: 'سورة الإخلاص والمعوذتان ثلاثاً · «لا حول ولا قوة إلا بالله العلي العظيم» · الصلاة على النبي ﷺ.',
    awradTranslitFr: 'Al-Ikhlas et Al-Mu‘awwidhat (×3) · « La hawla wa la quwwata illa billah » · Salawat.',
    recommendedRecitationCount: 99,
    tarbiConceptAr: 'يرتبط في التقييدات القديمة بمراقبة الرطوبة والمياه (العيون والآبار) وتحديد حدود المطامير القديمة عند الفجر.',
    tarbiConceptFr: 'Associé dans les notes anciennes au repérage des points d’eau (sources, puits) et des anciennes matmouras à l’aube.',
    rasdNoteAr: 'الربط بين الطمأنينة القلبية ودقة التمييز بين الظواهر الطبيعية (تصدعات الصخر) والشواهد البشرية القديمة.',
    rasdNoteFr: 'Relie la sérénité intérieure au discernement objectif entre phénomènes géologiques naturels et traces anthropiques.',
    defaultWafqSeed: 129,
  },
  {
    day: 'tuesday',
    dayAr: 'الثلاثاء',
    dayFr: 'Mardi',
    attributionAr: 'يوم الحزم والضبط في الأدبيات القديمة (المريخ)',
    attributionFr: 'Jour de rigueur et de maîtrise dans la littérature classique (Mars)',
    awradTitleAr: 'ورد التحصين والسلامة الميدانية',
    awradTitleFr: 'Wird de protection et de prudence sur le terrain',
    awradTextAr: '«بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم» (3 مرات) · سورة البروج أو آيات الحفظ.',
    awradTranslitFr: '« Bismillahi alladhi la yadurru ma‘a ismihi shay’un fil-ardi wa la fis-sama’ » (×3) · Versets de préservation.',
    recommendedRecitationCount: 45,
    tarbiConceptAr: 'يذكر التراث فحص المعالم الصخرية والحدود المعدنية والالتزام بقواعد السلامة في المغارات والخنادق.',
    tarbiConceptFr: 'Évoque l’examen des affleurements rocheux et rappelle la prudence physique stricte aux abords des cavités.',
    rasdNoteAr: 'يتطلب فحص التجاويف أولاً من مخاطر الغازات والانهيارات قبل أي قراءة ثقافية أو رمزية.',
    rasdNoteFr: 'Toute cavité exige avant tout un contrôle de sécurité (gaz, stabilité rocheuse) bien avant toute lecture symbolique.',
    defaultWafqSeed: 90,
  },
  {
    day: 'wednesday',
    dayAr: 'الأربعاء',
    dayFr: 'Mercredi',
    attributionAr: 'يوم الكتابة والحساب والتقييدات (عطارد)',
    attributionFr: 'Jour des manuscrits, du calcul et des taqyids (Mercure)',
    awradTitleAr: 'ورد الفهم وتصحيح القراءة',
    awradTitleFr: 'Wird de compréhension et de lecture fidèle',
    awradTextAr: '«رب اشرح لي صدري ويسر لي أمري واحلل عقدة من لساني» · «رب زدني علماً» · مراجعة التقييدات بعقل نقدي.',
    awradTranslitFr: '« Rabbi shrah li sadri wa yassir li amri » · « Rabbi zidni ‘ilman » · Relecture critique des manuscrits.',
    recommendedRecitationCount: 78,
    tarbiConceptAr: 'أنسب يوم في التراث لمقارنة الأعداد الأبجدية (الجفر)، مراجعة المسافات بالخطوات والأذرع، وتدقيق رسم الأوفاق.',
    tarbiConceptFr: 'Jour privilégié dans la tradition pour confronter les sommes abjadiques, vérifier les conversions de pas/coudées et tracer les grilles wafq.',
    rasdNoteAr: 'تحذر المراجع المحققة من الأوهام العددية أو إسقاط التواريخ المتأخرة على نصوص غير موثقة السند.',
    rasdNoteFr: 'Les études critiques mettent en garde contre les surinterprétations numériques de manuscrits sans chaîne de transmission.',
    defaultWafqSeed: 150,
  },
  {
    day: 'thursday',
    dayAr: 'الخميس',
    dayFr: 'Jeudi',
    attributionAr: 'يوم الحكمة والبركة والقبول (المشتري)',
    attributionFr: 'Jour de sagesse et d’équilibre dans l’héritage soufi (Jupiter)',
    awradTitleAr: 'ورد الإخلاص ومناهج التزكية',
    awradTitleFr: 'Wird de sincérité et d’éthique intérieure',
    awradTextAr: 'سورة يس أو الملك · الاستغفار مائة مرة · «اللهم إني أسألك علماً نافعاً ورزقاً طيباً وعملاً متقبلاً».',
    awradTranslitFr: 'Sourate Al-Mulk · Istighfar · « Allahumma inni as’aluka ‘ilman nafi‘an wa rizqan tayyiban ».',
    recommendedRecitationCount: 100,
    tarbiConceptAr: 'يرتبط بأوفاق المثلث (مثلث الغزالي) والجمع بين الترتيب الرياضي المتوازن وصفاء المقصد.',
    tarbiConceptFr: 'Associé au carré 3×3 (Muthallath al-Ghazali) illustrant l’harmonie mathématique et la rectitude d’intention.',
    rasdNoteAr: 'يؤكد التراث الأصيل أن التوفيق مرتبط بالأمانة العلمية وصون الآثار والتاريخ الوطني.',
    rasdNoteFr: 'La tradition authentique lie l’équilibre intérieur au respect du patrimoine historique et à l’honnêteté intellectuelle.',
    defaultWafqSeed: 45,
  },
  {
    day: 'friday',
    dayAr: 'الجمعة',
    dayFr: 'Vendredi',
    attributionAr: 'سيد الأيام · يوم النور والذكر والسكينة',
    attributionFr: 'Jour majeur de recueillement, de lumière et de dhikr',
    awradTitleAr: 'ورد الجمعة والصلاة الإبراهيمية',
    awradTitleFr: 'Wird du vendredi et prières sur le Prophète',
    awradTextAr: 'سورة الكهف · الإكثار من الصلاة على النبي ﷺ · الدعاء في ساعة الإجابة والبعد عن الهوى.',
    awradTranslitFr: 'Sourate Al-Kahf · Salawat abondantes · Invocations de recueillement et détachement des illusions matérielles.',
    recommendedRecitationCount: 111,
    tarbiConceptAr: 'يوم راحة ومراجعة تأملية للتراث المخطوط دون أعمال حفر، مع ترتيب التوثيق والربط الجغرافي.',
    tarbiConceptFr: 'Jour de réflexion, d’archivage documentaire et de synthèse entre sources historiques et observations cartographiques.',
    rasdNoteAr: 'تذكر نصوص الغزالي أن «الكشف» الحق ثمرة الصفاء والورع وليس تسخير أوهام أو طقوس متكلفة.',
    rasdNoteFr: 'Les textes d’Al-Ghazali rappellent que le vrai kachf relève de la clarté éthique et spirituelle, jamais de rituels artificiels.',
    defaultWafqSeed: 111,
  },
  {
    day: 'saturday',
    dayAr: 'السبت',
    dayFr: 'Samedi',
    attributionAr: 'يوم التثبت والرصانة الأرضية (زحل)',
    attributionFr: 'Jour de stabilité tellurique et de vérification (Saturne)',
    awradTitleAr: 'ورد الثبات والتدبر',
    awradTitleFr: 'Wird de constance et de discernement',
    awradTextAr: 'خواتيم سورة البقرة · «حسبنا الله ونعم الوكيل» · الموازنة بين النقل التراثي والقياس الميداني.',
    awradTranslitFr: 'Derniers versets d’Al-Baqarah · « Hasbunallahu wa ni‘ma al-wakil » · Équilibre entre archive et mesure réelle.',
    recommendedRecitationCount: 68,
    tarbiConceptAr: 'يركز في الموروث على الجدران القديمة، الأساسات الحجرية، والتربة المضغوطة ومطابقتها مع الطبقات الحرارية والرادارية.',
    tarbiConceptFr: 'Orienté vers l’observation des fondations en pierre et sols tassés, en croisant les couches radar et thermiques.',
    rasdNoteAr: 'يمثل التمهل والصبر وعدم الجزم إلا بعد التحقق الجيوفيزيائي والرسمي المرخص.',
    rasdNoteFr: 'Incarne la patience analytique : ne rien affirmer avant le contrôle géophysique et les autorisations légales.',
    defaultWafqSeed: 136,
  },
];

export const HERITAGE_METHODS_LIBRARY: HeritageMethodSection[] = [
  {
    id: 'ghazali_kachf',
    titleAr: 'مفهوم الكشف عند الإمام أبي حامد الغزالي (التحقيق العلمي)',
    titleFr: 'Le concept de « Kachf » chez l’Imam Al-Ghazali (Mise au point)',
    scholarlyRefAr: 'إحياء علوم الدين · المنقذ من الضلال · مشكاة الأنوار',
    scholarlyRefFr: 'Ihya’ Ulum al-Din · Al-Munqidh min al-Dalal · Mishkat al-Anwar',
    bodyAr:
      'يعرّف الإمام الغزالي «الكشف» في كتبه الأصيلة بأنه انكشاف الحقائق المعرفية والقلبية بالعلم والعمل والصفاء الأخلاقي، وليس استكشافاً مادياً للدفائن. أما النصوص المتأخرة المنسوبة إلى أوفاق مثل «مثلث الغزالي» فهي تقاليد عددية ورمزية في المخطوطات الشعبية تُدرَس كجزء من تاريخ الثقافة المخطوطة.',
    bodyFr:
      'Dans son œuvre authentique, l’Imam Al-Ghazali définit le « kachf » comme un dévoilement intellectuel et spirituel issu de la rigueur morale et de la connaissance, nullement comme une détection matérielle de trésors. Les grilles numériques dites « Muthallath al-Ghazali » relèvent de la tradition tardive des manuscrits d’awfaq étudiée en histoire culturelle.',
    keyPointsAr: [
      'التمييز بين كتب الغزالي الموثقة والتقييدات الشعبية المتأخرة.',
      'حفظ التوازن الرياضي في «مثلث الغزالي» (مجموع كل صف وعمود وقطر = 15 في صورته البسيطة).',
      'التأكيد على أن القيمة التراثية لا تحل محل أجهزة الرادار الأرضي (GPR) أو الاستشعار الفضائي.',
    ],
    keyPointsFr: [
      'Distinguer les traités authentiques d’Al-Ghazali des cahiers populaires postérieurs.',
      'Propriété mathématique du carré 3×3 classique (constante magique = 15 dans sa forme de base).',
      'Rappel strict : cette lecture patrimoniale ne remplace jamais la géophysique (GPR) ni l’imagerie satellitaire.',
    ],
  },
  {
    id: 'rasd_tarbi_heritage',
    titleAr: 'مفاهيم «الرصد» و«التربيع» و«الأوفاق» في التراث المغربي',
    titleFr: 'Notions de « Rasd », « Tarbi‘ » et « Awfaq » dans le patrimoine marocain',
    scholarlyRefAr: 'الذاكرة الشفهية والتقييدات الأندلسية والمغاربية',
    scholarlyRefFr: 'Mémoire orale et manuscrits maghrébins-andalous',
    bodyAr:
      'تتكرر في التقييدات القديمة بالمغرب مصطلحات مثل «التربيع» و«الرصد». جغرافياً وتاريخياً، غالباً ما كان التربيع يشير إلى تحديد أربع زوايا هندسية حول علامة أرضية، بينما استُخدم مصطلح الرصد في الحكايات الشعبية لتعليل صعوبة الوصول أو وجود مخاطر طبيعية كالغازات والانهيارات أو الالتباس التضاريسي.',
    bodyFr:
      'Les notes anciennes au Maroc emploient fréquemment les termes « tarbi‘ » et « rasd ». Sur le plan topographique, le tarbi‘ renvoie souvent au bornage quadrangulaire autour d’un repère, tandis que le rasd exprime dans le folklore les difficultés d’accès, les risques naturels (gaz, effondrements) ou les confusions de terrain.',
    keyPointsAr: [
      'التربيع الهندسي: إسقاط الزوايا الأربع للموقع وربطها بإحداثيات الخريطة.',
      'قراءة الرصد: التعامل معه كمفهوم تراثي وثقافي مع إعطاء الأولوية القصوى للسلامة الميدانية.',
      'احترام الإطار القانوني المغربي الخاص بحماية التراث الأثري (القانون رقم 22.80).',
    ],
    keyPointsFr: [
      'Tarbi‘ géométrique : relever les quatre angles d’un secteur et les reporter sur carte GPS.',
      'Lecture du rasd : approche anthropologique et patrimoniale doublée d’une vigilance sécurité stricte.',
      'Respect impératif de la législation marocaine sur la protection du patrimoine (Loi n° 22-80).',
    ],
  },
  {
    id: 'field_bridge_protocol',
    titleAr: 'منهجية الربط العملي بين الوثيقة والاستشعار الفضائي',
    titleFr: 'Protocole pratique : relier l’étude textuelle à l’observation satellitaire',
    scholarlyRefAr: 'منهجية أطلس سات المغرب · التحقق متعدد المصادر',
    scholarlyRefFr: 'Méthodologie AtlasSat Maroc · Vérification multi-sources',
    bodyAr:
      'للاشتغال بمنهجية رصينة، يُستحسن حصر القيمة التراثية في إطارها الثقافي واللغوي، ثم استخلاص المعالم الطبيعية المذكورة في التقييد ومطابقتها مع صور Sentinel-2 ورادار PALSAR والتضاريس ثلاثية الأبعاد قبل أي معاينة ميدانية مرخصة.',
    bodyFr:
      'Pour mener une étude rigoureuse, il convient de situer les calculs d’abjad et d’awrad dans leur cadre culturel, puis d’utiliser les repères topographiques concrets extraits du texte pour les confronter aux indices Sentinel-2, PALSAR, thermiques et au relief Surfer 3D avant toute prospection autorisée.',
    keyPointsAr: [
      'حساب الجفر للاسم الجغرافي للمقارنة اللغوية والرمزية فقط.',
      'استخراج المعالم والمقاييس الفعلية من النص عبر قسم «تقييدات ووثائق الكنوز».',
      'فحص تطابق الشذوذات في قسم «المسح والتصوير ثلاثي الأبعاد» وتنزيل التقرير العلمي.',
    ],
    keyPointsFr: [
      'Étudier le toponyme via l’Abjad à titre purement philologique et patrimonial.',
      'Extraire les repères et unités métriques via l’onglet « Textes & Recherche Maroc ».',
      'Contrôler les anomalies multispectrales/3D dans l’onglet « Scan & 3D Surfer » et exporter les relevés.',
    ],
  },
];

export interface ClassicalManuscriptTableEntry {
  day: HeritageWeekday;
  dayAr: string;
  dayFr: string;
  planetAr: string;
  planetFr: string;
  sawakitLetter: string;
  sawakitNameAr: string;
  sawakitNameFr: string;
  divineNameAr: string;
  divineNameFr: string;
  elementAr: string;
  elementFr: string;
  wafqOrder: 3 | 4 | 5;
  manuscriptSealCode: string;
  fieldPrepAr: string;
  fieldPrepFr: string;
}

/**
 * Classical 7-Day Codicological Correspondence Table from the Maghrebi & Shams al-Ma'arif
 * manuscript tradition (Al-Buni's "Sawakit al-Fatiha" — the 7 Arabic letters not occurring in
 * Surat al-Fatiha: ف ج ش ث ظ خ ز — paired with their traditional weekday & Wafq attributions).
 */
export const SHAMS_AL_MAARIF_SEVEN_DAY_TABLE: ClassicalManuscriptTableEntry[] = [
  {
    day: 'sunday',
    dayAr: 'الأحد',
    dayFr: 'Dimanche',
    planetAr: 'الشمس',
    planetFr: 'Soleil',
    sawakitLetter: 'ف',
    sawakitNameAr: 'الفاء (فرد)',
    sawakitNameFr: 'Fa (Fard)',
    divineNameAr: 'يا فرد',
    divineNameFr: 'Ya Fard',
    elementAr: 'ناري',
    elementFr: 'Feu',
    wafqOrder: 3,
    manuscriptSealCode: 'ف · ٨٠ · ١٥ (مثلث)',
    fieldPrepAr: 'يُضبط التربيع من جهة الشرق (مطلع الشمس) وتُوثّق الزوايا الأربع قبل الفحص الميداني.',
    fieldPrepFr: 'Orienter le bornage depuis l’Est (levant) et relever les 4 angles GPS avant prospection.',
  },
  {
    day: 'monday',
    dayAr: 'الإثنين',
    dayFr: 'Lundi',
    planetAr: 'القمر',
    planetFr: 'Lune',
    sawakitLetter: 'ج',
    sawakitNameAr: 'الجيم (جبار)',
    sawakitNameFr: 'Jim (Jabbar)',
    divineNameAr: 'يا جبار',
    divineNameFr: 'Ya Jabbar',
    elementAr: 'مائي',
    elementFr: 'Eau',
    wafqOrder: 4,
    manuscriptSealCode: 'ج · ٣ · ٣٤ (مربع)',
    fieldPrepAr: 'مناسب في التقييدات لمراجعة الآبار والعيون الجافة وفحص الرطوبة التحت-سطحية عند الفجر.',
    fieldPrepFr: 'Adapté dans les cahiers à l’étude des puits, sources taries et contrastes d’humidité à l’aube.',
  },
  {
    day: 'tuesday',
    dayAr: 'الثلاثاء',
    dayFr: 'Mardi',
    planetAr: 'المريخ',
    planetFr: 'Mars',
    sawakitLetter: 'ش',
    sawakitNameAr: 'الشين (شكور)',
    sawakitNameFr: 'Shin (Shakur)',
    divineNameAr: 'يا شكور',
    divineNameFr: 'Ya Shakur',
    elementAr: 'ناري',
    elementFr: 'Feu',
    wafqOrder: 5,
    manuscriptSealCode: 'ش · ١٠٠٠ · ٦٥ (مخمس)',
    fieldPrepAr: 'فحص الصخور الحديدية والانحدارات الوعرة مع الالتزام التام بإجراءات السلامة والتهوية.',
    fieldPrepFr: 'Examen des affleurements ferrugineux et pentes fortes avec protocole strict de sécurité/gaz.',
  },
  {
    day: 'wednesday',
    dayAr: 'الأربعاء',
    dayFr: 'Mercredi',
    planetAr: 'عطارد',
    planetFr: 'Mercure',
    sawakitLetter: 'ث',
    sawakitNameAr: 'الثاء (ثابت)',
    sawakitNameFr: 'Tha (Thabit)',
    divineNameAr: 'يا ثابت',
    divineNameFr: 'Ya Thabit',
    elementAr: 'هوائي',
    elementFr: 'Air',
    wafqOrder: 4,
    manuscriptSealCode: 'ث · ٥٠٠ · ٣٤ (مربع)',
    fieldPrepAr: 'مراجعة الحساب الأبجدي المغربي ومطابقة الخطوات والأذرع في التقييد مع مقياس الخريطة.',
    fieldPrepFr: 'Vérification abjadique maghrébine et conversion exacte des pas/coudées sur la carte.',
  },
  {
    day: 'thursday',
    dayAr: 'الخميس',
    dayFr: 'Jeudi',
    planetAr: 'المشتري',
    planetFr: 'Jupiter',
    sawakitLetter: 'ظ',
    sawakitNameAr: 'الظاء (ظهير)',
    sawakitNameFr: 'Dha (Dhahir)',
    divineNameAr: 'يا ظهير',
    divineNameFr: 'Ya Dhahir',
    elementAr: 'هوائي',
    elementFr: 'Air',
    wafqOrder: 3,
    manuscriptSealCode: 'ظ · ٨٠٠ · ١٥ (مثلث)',
    fieldPrepAr: 'ترتيب الوفق المثلث (مثلث الغزالي) وقراءة الأوراد المأثورة بهدوء وتدقيق المداخل المحتملة.',
    fieldPrepFr: 'Établissement du carré 3×3 (Muthallath) et contrôle posé des accès potentiels.',
  },
  {
    day: 'friday',
    dayAr: 'الجمعة',
    dayFr: 'Vendredi',
    planetAr: 'الزهرة',
    planetFr: 'Vénus',
    sawakitLetter: 'خ',
    sawakitNameAr: 'الخاء (خبير)',
    sawakitNameFr: 'Kha (Khabir)',
    divineNameAr: 'يا خبير',
    divineNameFr: 'Ya Khabir',
    elementAr: 'مائي',
    elementFr: 'Eau',
    wafqOrder: 5,
    manuscriptSealCode: 'خ · ٦٠٠ · ٦٥ (مخمس)',
    fieldPrepAr: 'توثيق خرائط الموقع وتجميع نتائج الأقمار الاصطناعية دون استعجال ميداني.',
    fieldPrepFr: 'Archivage cartographique et synthèse multi-satellites sans précipitation sur le terrain.',
  },
  {
    day: 'saturday',
    dayAr: 'السبت',
    dayFr: 'Samedi',
    planetAr: 'زحل',
    planetFr: 'Saturne',
    sawakitLetter: 'ز',
    sawakitNameAr: 'الزاي (زكي)',
    sawakitNameFr: 'Zay (Zaki)',
    divineNameAr: 'يا زكي',
    divineNameFr: 'Ya Zaki',
    elementAr: 'ترابي',
    elementFr: 'Terre',
    wafqOrder: 3,
    manuscriptSealCode: 'ز · ٧ · ١٥ (مثلث زحل)',
    fieldPrepAr: 'مراقبة الأساسات الحجرية والتربة المضغوطة والمطامير العميقة ومقاطعتها بالرادار الأرضي.',
    fieldPrepFr: 'Contrôle des fondations lithiques, sols tassés et silos profonds couplé au GPR.',
  },
];

export interface FieldHeritagePlate {
  placeName: string;
  abjadSystem: AbjadSystem;
  totalJumal: number;
  digitalRoot: number;
  tableEntry: ClassicalManuscriptTableEntry;
  wafq: WafqGrid;
  copyTextAr: string;
  copyTextFr: string;
}

export function buildFieldHeritagePlate(
  placeName: string,
  abjadSystem: AbjadSystem,
  day: HeritageWeekday,
  order?: 3 | 4 | 5,
): FieldHeritagePlate {
  const safePlace = placeName.trim() || 'أغمات';
  const jafr = analyzeJafrText(safePlace, abjadSystem);
  const tableEntry =
    SHAMS_AL_MAARIF_SEVEN_DAY_TABLE.find((e) => e.day === day) ??
    SHAMS_AL_MAARIF_SEVEN_DAY_TABLE[0];
  const chosenOrder = order ?? tableEntry.wafqOrder;
  const seed = Math.max(chosenOrder === 5 ? 65 : chosenOrder === 4 ? 34 : 15, jafr.totalJumal || 66);
  const wafq =
    chosenOrder === 5
      ? buildWafq5x5(seed)
      : chosenOrder === 4
        ? buildWafq4x4(seed)
        : buildWafq3x3(seed);

  const gridLines = wafq.cells
    .map((row) => `| ${row.map((v) => String(v).padStart(4, ' ')).join(' | ')} |`)
    .join('\n');

  const copyTextAr = [
    `=== لوحة الوفق والجدول التراثي للموقع (${safePlace}) ===`,
    `اليوم: ${tableEntry.dayAr} (${tableEntry.planetAr}) · الحرف الساقط: ${tableEntry.sawakitNameAr} · الذكر: ${tableEntry.divineNameAr}`,
    `الحساب (${abjadSystem === 'maghribi' ? 'أبجد مغربي' : 'أبجد مشرقي'}): الجمل = ${jafr.totalJumal} · الجذر = ${jafr.digitalRoot}`,
    `الوفق ${wafq.order}×${wafq.order} (المفتاح: ${wafq.miftah} · المغلاق: ${wafq.mughlaq} · الضلع: ${wafq.rowSums[0]})`,
    gridLines,
    `توجيه الميدان: ${tableEntry.fieldPrepAr}`,
  ].join('\n');

  const copyTextFr = [
    `=== Planche Wafq & Table Classique (${safePlace}) ===`,
    `Jour: ${tableEntry.dayFr} (${tableEntry.planetFr}) · Lettre Sawakit: ${tableEntry.sawakitNameFr} · Invoc.: ${tableEntry.divineNameFr}`,
    `Calcul (${abjadSystem === 'maghribi' ? 'Abjad Maghrébin' : 'Abjad Oriental'}): Jumal = ${jafr.totalJumal} · Racine = ${jafr.digitalRoot}`,
    `Wafq ${wafq.order}×${wafq.order} (Miftah: ${wafq.miftah} · Mughlaq: ${wafq.mughlaq} · Somme: ${wafq.rowSums[0]})`,
    gridLines,
    `Protocole terrain: ${tableEntry.fieldPrepFr}`,
  ].join('\n');

  return {
    placeName: safePlace,
    abjadSystem,
    totalJumal: jafr.totalJumal,
    digitalRoot: jafr.digitalRoot,
    tableEntry,
    wafq,
    copyTextAr,
    copyTextFr,
  };
}

export function getTodayHeritageWeekday(date = new Date()): HeritageWeekday {
  const order: HeritageWeekday[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ];
  return order[date.getDay()] ?? 'friday';
}

// ============================================================================
// Mathematical Integrity Audit, Geo-Astronomical Place Jafr,
// Authentic Ruqyah & Literary Name Study, and Ghazalian A-to-Z Tazkiyah Planner
// ============================================================================

export interface WafqIntegrityReport {
  isRowsExact: boolean;
  isColsExact: boolean;
  isDiagonalsExact: boolean;
  isPerfectMagic: boolean;
  expectedSum: number;
  remainderApplied: number;
  summaryAr: string;
  summaryFr: string;
}

/**
 * Strictly audits every row, column, and diagonal of a Wafq grid so zero arithmetic errors can pass.
 */
export function verifyWafqIntegrity(grid: WafqGrid): WafqIntegrityReport {
  const expectedSum = grid.targetSum;
  const isRowsExact = grid.rowSums.every((s) => s === expectedSum);
  const isColsExact = grid.colSums.every((s) => s === expectedSum);
  const isDiagonalsExact =
    grid.diagonalSums[0] === expectedSum && grid.diagonalSums[1] === expectedSum;
  const isPerfectMagic = isRowsExact && isColsExact && isDiagonalsExact;

  const summaryAr = isPerfectMagic
    ? `تم التحقق الحسابي 100%: جميع الصفوف والأعمدة والقطرين تساوي بدقة (${expectedSum}) دون أي كسر أو خطأ.`
    : isRowsExact && isColsExact
      ? `تم التحقق الحسابي للصفوف والأعمدة (كل ضلع = ${expectedSum}) مع تطبيق بيت الكسر (الباقي = ${grid.remainderApplied}) وفق قاعدة الجبر الكلاسيكية.`
      : `تباين حسابي مرصود — يرجى مراجعة قيمة البذرة (${expectedSum}).`;

  const summaryFr = isPerfectMagic
    ? `Vérification mathématique 100 % exacte : chaque ligne, colonne et diagonale vaut exactement ${expectedSum} (sans reste).`
    : isRowsExact && isColsExact
      ? `Lignes et colonnes vérifiées (somme = ${expectedSum}) avec répartition classique du reste Jabir (${grid.remainderApplied}).`
      : `Écart arithmétique détecté sur la graine ${expectedSum}.`;

  return {
    isRowsExact,
    isColsExact,
    isDiagonalsExact,
    isPerfectMagic,
    expectedSum,
    remainderApplied: grid.remainderApplied,
    summaryAr,
    summaryFr,
  };
}

export interface GeoAstronomicalJafrResult {
  placeName: string;
  lat: number;
  lon: number;
  placeAbjad: number;
  coordChecksum: number;
  dayPlanetAbjad: number;
  hourPlanetAbjad: number;
  mansionIndex: number;
  zodiacIndex: number;
  combinedSum: number;
  alignedExactSum: number;
  digitalRoot: number;
  dominantElement: ElementKey;
  symbolicCodeAr: string;
  wafq: WafqGrid;
  integrity: WafqIntegrityReport;
  synthesisAr: string;
  synthesisFr: string;
  copyPlateAr: string;
  copyPlateFr: string;
}

/**
 * Combines Place Name Abjad + GPS coordinate DMS integer signature + Real Astronomical Date/Hour
 * (Weekday planet + Active Planetary Hour + Real Lunar Mansion + Zodiac) into a zero-error
 * mathematical Wafq plate (exact magic constant aligned cleanly to the chosen order).
 */
export function computeGeoAstronomicalJafr(params: {
  placeName: string;
  abjadSystem: AbjadSystem;
  lat: number;
  lon: number;
  weekdayAr: string;
  weekdayFr: string;
  hourPlanetAr: string;
  hourPlanetFr: string;
  hourPlanetAbjad: number;
  dayPlanetAbjad: number;
  mansionIndex: number;
  mansionAr: string;
  mansionFr: string;
  zodiacIndex: number;
  zodiacAr: string;
  zodiacFr: string;
  order: 3 | 4 | 5;
  alignToExactZeroRemainder?: boolean;
}): GeoAstronomicalJafrResult {
  const safePlace = params.placeName.trim() || 'أغمات';
  const jafr = analyzeJafrText(safePlace, params.abjadSystem);
  const placeAbjad = Math.max(1, jafr.totalJumal);

  // Deterministic DMS integer checksum of GPS coordinates
  const latDeg = Math.floor(Math.abs(params.lat));
  const latMin = Math.floor((Math.abs(params.lat) - latDeg) * 60);
  const lonDeg = Math.floor(Math.abs(params.lon));
  const lonMin = Math.floor((Math.abs(params.lon) - lonDeg) * 60);
  const coordChecksum = latDeg + latMin + lonDeg + lonMin;

  const combinedSum =
    placeAbjad +
    coordChecksum +
    params.dayPlanetAbjad +
    params.hourPlanetAbjad +
    params.mansionIndex +
    params.zodiacIndex;

  // Optionally snap to nearest exact multiple for zero-remainder perfect magic square
  let alignedExactSum = combinedSum;
  if (params.alignToExactZeroRemainder !== false) {
    const baseSub = params.order === 3 ? 12 : params.order === 4 ? 30 : 60;
    const minFloor = params.order === 3 ? 15 : params.order === 4 ? 34 : 65;
    const clamped = Math.max(minFloor, combinedSum);
    const rem = (clamped - baseSub) % params.order;
    alignedExactSum = rem === 0 ? clamped : clamped + (params.order - rem);
  }

  const wafq =
    params.order === 5
      ? buildWafq5x5(alignedExactSum)
      : params.order === 4
        ? buildWafq4x4(alignedExactSum)
        : buildWafq3x3(alignedExactSum);
  const integrity = verifyWafqIntegrity(wafq);
  const digitalRoot = computeDigitalRoot(combinedSum);
  const dominantElement = elementFromValue(combinedSum);
  const symbolicCodeAr = extractAbjadLetters(combinedSum, params.abjadSystem);

  const synthesisAr = `جُمعت قيمة اسم المكان «${safePlace}» (${placeAbjad}) + بصمة الإحداثيات (${coordChecksum}) + كوكب اليوم (${params.dayPlanetAbjad}) + الساعة الفلكية «${params.hourPlanetAr}» (${params.hourPlanetAbjad}) + المنزلة القمرية #${params.mansionIndex} (${params.mansionAr}) + البرج #${params.zodiacIndex} (${params.zodiacAr}) = ${combinedSum}. ضُبط الوفق ${wafq.order}×${wafq.order} على الضلع (${wafq.targetSum}) بدقة حسابية 100% كجدول كوديكولوجي وفلكي للتوثيق التراثي (منفصل عن القياسات الجيوفيزيائية).`;
  const synthesisFr = `Somme combinée : toponyme « ${safePlace} » (${placeAbjad}) + signature GPS (${coordChecksum}) + astre du jour (${params.dayPlanetAbjad}) + heure planétaire « ${params.hourPlanetFr} » (${params.hourPlanetAbjad}) + mansion #${params.mansionIndex} (${params.mansionFr}) + signe #${params.zodiacIndex} (${params.zodiacFr}) = ${combinedSum}. Carré ${wafq.order}×${wafq.order} calibré sur Σ=${wafq.targetSum} (table codicologique et astronomique, distincte des mesures satellitaires).`;

  const gridLines = wafq.cells
    .map((row) => `| ${row.map((v) => String(v).padStart(4, ' ')).join(' | ')} |`)
    .join('\n');

  const copyPlateAr = [
    `=== الجدول الفلكي والوفق الرياضي المحقق — ${safePlace} ===`,
    `الإحداثيات: ${params.lat.toFixed(5)}, ${params.lon.toFixed(5)} (بصمة: ${coordChecksum})`,
    `اليوم: ${params.weekdayAr} · الساعة الفلكية: ${params.hourPlanetAr} · المنزلة: ${params.mansionAr} · البرج: ${params.zodiacAr}`,
    `المجموع المركّب: ${combinedSum} · الضلع المضبوط: ${wafq.targetSum} · الاستنطاق التراثي: ${symbolicCodeAr}`,
    `المفتاح: ${wafq.miftah} · المغلاق: ${wafq.mughlaq} · العدل: ${wafq.adl}${wafq.qutb !== null ? ` · القطب: ${wafq.qutb}` : ''}`,
    gridLines,
    integrity.summaryAr,
  ].join('\n');

  const copyPlateFr = [
    `=== Table Astronomique & Wafq Vérifié — ${safePlace} ===`,
    `GPS : ${params.lat.toFixed(5)}, ${params.lon.toFixed(5)} (checksum : ${coordChecksum})`,
    `Jour : ${params.weekdayFr} · Heure : ${params.hourPlanetFr} · Mansion : ${params.mansionFr} · Signe : ${params.zodiacFr}`,
    `Somme combinée : ${combinedSum} · Constante Σ : ${wafq.targetSum} · Code Abjad : ${symbolicCodeAr}`,
    `Miftah : ${wafq.miftah} · Mughlaq : ${wafq.mughlaq} · ‘Adl : ${wafq.adl}${wafq.qutb !== null ? ` · Qutb : ${wafq.qutb}` : ''}`,
    gridLines,
    integrity.summaryFr,
  ].join('\n');

  return {
    placeName: safePlace,
    lat: params.lat,
    lon: params.lon,
    placeAbjad,
    coordChecksum,
    dayPlanetAbjad: params.dayPlanetAbjad,
    hourPlanetAbjad: params.hourPlanetAbjad,
    mansionIndex: params.mansionIndex,
    zodiacIndex: params.zodiacIndex,
    combinedSum,
    alignedExactSum,
    digitalRoot,
    dominantElement,
    symbolicCodeAr,
    wafq,
    integrity,
    synthesisAr,
    synthesisFr,
    copyPlateAr,
    copyPlateFr,
  };
}

export interface WellnessAndNameProfile {
  personName: string;
  motherName: string;
  system: AbjadSystem;
  personJumal: number;
  motherJumal: number;
  combinedJumal: number;
  smallJumal: number;
  digitalRoot: number;
  literaryTemperament: ElementKey;
  temperamentTitleAr: string;
  temperamentTitleFr: string;
  temperamentNoteAr: string;
  temperamentNoteFr: string;
  ghazaliWafq3x3: WafqGrid;
  wafqIntegrity: WafqIntegrityReport;
  medicalNoticeAr: string;
  medicalNoticeFr: string;
  ruqyahTexts: Array<{
    titleAr: string;
    titleFr: string;
    textAr: string;
    noteFr: string;
    sourceAr: string;
  }>;
  evidenceBasedWellbeingAr: string[];
  evidenceBasedWellbeingFr: string[];
}

/**
 * Builds a responsible, reality-grounded Authentic Ruqyah Shar'iyyah + Evidence-Based Well-Being
 * + Classical Literary Abjad Name Profile.
 * Explicitly NEVER diagnoses medical/psychological illnesses from numerology or prescribes talismans as cures.
 */
export function buildWellnessAndNameProfile(params: {
  personName: string;
  motherName?: string;
  system: AbjadSystem;
}): WellnessAndNameProfile {
  const safePerson = params.personName.trim() || 'عبد الله';
  const safeMother = (params.motherName ?? '').trim();
  const pJafr = analyzeJafrText(safePerson, params.system);
  const mJafr = safeMother ? analyzeJafrText(safeMother, params.system) : null;
  const personJumal = Math.max(1, pJafr.totalJumal);
  const motherJumal = mJafr ? mJafr.totalJumal : 0;
  const combinedJumal = personJumal + motherJumal;

  const allLetters = [...pJafr.letters, ...(mJafr?.letters ?? [])];
  const smallJumal = allLetters.reduce((acc, l) => {
    const r = l.value % 9;
    return acc + (r === 0 ? 9 : r);
  }, 0);
  const digitalRoot = computeDigitalRoot(combinedJumal);
  const literaryTemperament = elementFromValue(combinedJumal);

  // Align Ghazali 3x3 exactly to multiple of 3 (zero-remainder perfect mathematical square)
  const rawSeed = Math.max(15, combinedJumal);
  const rem3 = (rawSeed - 12) % 3;
  const exactSeed = rem3 === 0 ? rawSeed : rawSeed + (3 - rem3);
  const ghazaliWafq3x3 = buildWafq3x3(exactSeed);
  const wafqIntegrity = verifyWafqIntegrity(ghazaliWafq3x3);

  const tempDescriptions: Record<
    ElementKey,
    { titleAr: string; titleFr: string; noteAr: string; noteFr: string }
  > = {
    fire: {
      titleAr: 'الطبع التراثي الأدبي: ناري (التصنيف الكلاسيكي للطبائع)',
      titleFr: 'Typologie littéraire classique : Feu (héritage galénique)',
      noteAr:
        'في كتب التراث القديمة يُرمز للطبع الناري بالحيوية وسرعة الانفعال؛ وهو تصنيف أدبي وتاريخي فقط لا يمثل تشخيصاً طبياً. يُنصح عملياً بالهدوء وتنظيم النوم والابتعاد عن التوتر.',
      noteFr:
        'Dans les traités anciens, la catégorie « feu » symbolisait l’énergie et la vivacité ; il s’agit d’une lecture culturelle et non d’un diagnostic médical. Privilégiez l’apaisement et un sommeil régulier.',
    },
    earth: {
      titleAr: 'الطبع التراثي الأدبي: ترابي (التصنيف الكلاسيكي للطبائع)',
      titleFr: 'Typologie littéraire classique : Terre (héritage galénique)',
      noteAr:
        'في التصنيف الكلاسيكي يُرمز للطبع التراثي الترابي بالصبر والثبات؛ وهو قراءة ثقافية لغوية لا تكشف عن أمراض عضوية أو نفسية. يُنصح بالنشاط البدني المعتدل والمراجعة الطبية الدورية.',
      noteFr:
        'Symbole traditionnel de constance dans les manuscrits classiques (lecture purement culturelle, non médicale). Maintenez une activité physique régulière et un suivi médical si besoin.',
    },
    air: {
      titleAr: 'الطبع التراثي الأدبي: هوائي (التصنيف الكلاسيكي للطبائع)',
      titleFr: 'Typologie littéraire classique : Air (héritage galénique)',
      noteAr:
        'في الموروث اللغوي يُشار للطبع الهوائي بكثرة التأمل والتفكير؛ وهو توصيف أدبي فقط لا يشخّص أي علة. يُنصح بتمارين التنفس العميق والذكر الهادئ وتقليل الضغط الذهني.',
      noteFr:
        'Associé dans la tradition littéraire à la réflexion et à la sensibilité mentale (sans valeur diagnostique médicale). Favorisez la respiration calme, le recueillement et le repos.',
    },
    water: {
      titleAr: 'الطبع التراثي الأدبي: مائي (التصنيف الكلاسيكي للطبائع)',
      titleFr: 'Typologie littéraire classique : Eau (héritage galénique)',
      noteAr:
        'في التراث الأدبي يرمز الطبع المائي للسكينة والمرونة؛ وهو تصنيف رمزي بحت لا يغني عن الفحص الطبي. يُنصح بشرب الماء الكافي، التغذية المتوازنة، ومراجعة المختص عند أي عرض صحي.',
      noteFr:
        'Symbole littéraire de calme et d’adaptabilité (strictement culturel, jamais médical). Veillez à une bonne hydratation, au repos et à consulter un médecin en cas de symptôme.',
    },
  };

  const tMeta = tempDescriptions[literaryTemperament];

  return {
    personName: safePerson,
    motherName: safeMother,
    system: params.system,
    personJumal,
    motherJumal,
    combinedJumal,
    smallJumal,
    digitalRoot,
    literaryTemperament,
    temperamentTitleAr: tMeta.titleAr,
    temperamentTitleFr: tMeta.titleFr,
    temperamentNoteAr: tMeta.noteAr,
    temperamentNoteFr: tMeta.noteFr,
    ghazaliWafq3x3,
    wafqIntegrity,
    medicalNoticeAr:
      'تنبيه علمي وطبي صارم: حساب الجمل أو الأسماء أو الأوفاق لا يمكنه تشخيص أي مرض عضوي أو نفسي أو مشكلة شخصية ولا يُعدّ علاجاً بديلاً. للشفاء والعلاج الفعلي يجب استشارة طبيب مختص أو معالج نفسي معتمد، مع الاستئناس بالرقية الشرعية المأثورة للسكينة والطمأنينة القلبية.',
    medicalNoticeFr:
      'Avertissement médical strict : aucun calcul abjadique, numérologique ou wafq ne peut diagnostiquer une maladie physique ou psychologique ni remplacer un traitement médical. Consultez impérativement un médecin ou un spécialiste de santé pour tout trouble, en complément des invocations canoniques pour la sérénité.',
    ruqyahTexts: [
      {
        titleAr: 'سورة الفاتحة (أم الكتاب والشفاء المعنوي)',
        titleFr: 'Sourate Al-Fatiha',
        textAr: 'قراءة سورة الفاتحة بتدبر وهدوء (سبع مرات أو ما تيسر) بنية السكينة والانشراح.',
        noteFr: 'Récitation posée et méditée de la Fatiha pour la paix intérieure.',
        sourceAr: 'متفق عليه في صحيح البخاري ومسلم',
      },
      {
        titleAr: 'آية الكرسي وخواتيم سورة البقرة',
        titleFr: 'Ayat al-Kursi & fin de Sourate Al-Baqarah',
        textAr: 'آية الكرسي (البقرة: 255) والآيتان الأخيرتان من سورة البقرة (285–286) صباحاً ومساءً وعند النوم.',
        noteFr: 'Verset du Trône (2:255) et deux derniers versets d’Al-Baqarah (2:285-286) matin, soir et coucher.',
        sourceAr: 'صحيح البخاري ومسلم',
      },
      {
        titleAr: 'المعوذات الثلاث (الإخلاص · الفلق · الناس)',
        titleFr: 'Les Trois Protectrices (Al-Ikhlas, Al-Falaq, Al-Nas)',
        textAr: 'قراءة سورة الإخلاص والفلق والناس ثلاث مرات صباحاً ومساءً وقبل النوم مع النفث اللطيف في الكفين.',
        noteFr: 'Récitation ×3 matin, soir et avant le sommeil selon la pratique prophétique authentique.',
        sourceAr: 'صحيح البخاري',
      },
      {
        titleAr: 'الدعاء النبوي المأثور للشفاء والطمأنينة',
        titleFr: 'Invocation prophétique authentique de guérison',
        textAr: '«اللهم رب الناس، أذهب البأس، اشفِ أنت الشافي، لا شفاء إلا شفاؤك، شفاءً لا يغادر سقماً» · «بسم الله أرقيك من كل شيء يؤذيك…»',
        noteFr: '« Allahumma Rabb al-nas, adhhib al-ba’s, ishfi anta al-Shafi… » — invocation canonique pour l’apaisement.',
        sourceAr: 'صحيح البخاري ومسلم',
      },
    ],
    evidenceBasedWellbeingAr: [
      'إجراء فحص طبي شامل (تحاليل دم، فيتامين D، الغدة الدرقية، ضغط الدم) عند الشعور بإرهاق أو أعراض مستمرة.',
      'تنظيم ساعات النوم (7–8 ساعات ليلاً) وتجنّب الشاشات قبل النوم بساعة لتخفيف القلق والأرق.',
      'عند وجود ضيق نفسي أو اكتئاب أو توتر مزمن، التحدث مع طبيب أو أخصائي نفسي معتمد خطوة عملية ومثبتة.',
      'تجنّب الطلاسم المجهولة أو الوصفات غير الطبية أو الخلطات مجهولة المصدر التي قد تضر بالصحة.',
    ],
    evidenceBasedWellbeingFr: [
      'Réaliser un bilan médical complet (analyses sanguines, vitamine D, thyroïde, tension) en cas de fatigue ou symptôme persistant.',
      'Régulariser le rythme de sommeil (7–8 h) et limiter les écrans avant le coucher pour réduire le stress.',
      'En cas d’anxiété prolongée ou de détresse psychologique, consulter un médecin ou un psychologue diplômé.',
      'Éviter toute formule obscure, pratique non médicale ou préparation non contrôlée pouvant nuire à la santé.',
    ],
  };
}

export interface GhazaliTazkiyahStage {
  step: number;
  titleAr: string;
  titleFr: string;
  practiceAr: string;
  practiceFr: string;
  ghazaliRefAr: string;
  ghazaliRefFr: string;
}

export interface GhazaliDailyWirdSlot {
  windowAr: string;
  windowFr: string;
  exactTime: string;
  wirdAr: string;
  wirdFr: string;
  countLabel: string;
}

export interface GhazaliTazkiyahPlan {
  practitionerName: string;
  focusGoal: 'serenity' | 'knowledge' | 'steadfastness' | 'sincerity';
  personalJumal: number;
  personalKeyWafq: WafqGrid;
  wafqIntegrity: WafqIntegrityReport;
  stages: GhazaliTazkiyahStage[];
  dailySchedule: GhazaliDailyWirdSlot[];
  historicalMandalCritiqueAr: string;
  historicalMandalCritiqueFr: string;
}

/**
 * Generates an authentic A-to-Z Tazkiyah & Spiritual Self-Development plan grounded strictly
 * in Imam Abu Hamid al-Ghazali's verified treatises (Ihya' Ulum al-Din, Bidayat al-Hidaya,
 * Al-Munqidh min al-Dalal), paired with real astronomical prayer/reflection times and a
 * transparent scholarly note rejecting occult Mandal / Istinzal spirit-summoning claims.
 */
export function buildGhazaliTazkiyahPlan(params: {
  practitionerName: string;
  system: AbjadSystem;
  focusGoal: 'serenity' | 'knowledge' | 'steadfastness' | 'sincerity';
  times: {
    fajr: string;
    sunrise: string;
    noon: string;
    sunset: string;
    isha: string;
    lastThirdNight: string;
  };
}): GhazaliTazkiyahPlan {
  const safeName = params.practitionerName.trim() || 'السالك';
  const jafr = analyzeJafrText(safeName, params.system);
  const personalJumal = Math.max(15, jafr.totalJumal || 66);
  const rem3 = (personalJumal - 12) % 3;
  const exactSeed = rem3 === 0 ? personalJumal : personalJumal + (3 - rem3);
  const personalKeyWafq = buildWafq3x3(exactSeed);
  const wafqIntegrity = verifyWafqIntegrity(personalKeyWafq);

  const goalWird: Record<
    GhazaliTazkiyahPlan['focusGoal'],
    { ar: string; fr: string; count: string }
  > = {
    serenity: {
      ar: '«لا إله إلا أنت سبحانك إني كنت من الظالمين» + سورة الشرح بتدبر هادئ',
      fr: '« La ilaha illa Anta subhanaka inni kuntu min al-zalimin » + Sourate Al-Sharh',
      count: '×33 / ×100',
    },
    knowledge: {
      ar: '«رب زدني علماً وارزقني فهماً» + قراءة صفحتين من القرآن مع التفسير الميسر',
      fr: '« Rabbi zidni ‘ilman » + lecture méditée et étude rigoureuse quotidienne',
      count: '×33',
    },
    steadfastness: {
      ar: '«يا مقلب القلوب ثبت قلبي على دينك» + «حسبنا الله ونعم الوكيل»',
      fr: '« Ya Muqallib al-qulub thabbit qalbi » + Dhikr de constance',
      count: '×33 / ×70',
    },
    sincerity: {
      ar: 'الاستغفار الصادق «أستغفر الله العظيم وأتوب إليه» + الصلاة الإبراهيمية',
      fr: 'Istighfar sincère + Salawat Ibrahimiyyah en recueillement calme',
      count: '×100',
    },
  };

  const chosenGoalWird = goalWird[params.focusGoal];

  const stages: GhazaliTazkiyahStage[] = [
    {
      step: 1,
      titleAr: 'المرحلة 1 (أ): تصحيح النية والتوبة الصادقة',
      titleFr: 'Étape 1 : Rectification de l’intention (Niyyah) & Repentir',
      practiceAr: 'تجديد النية لله وحده، وترك طلب الخوارق أو الكرامات، لأن المقصود من التزكية استقامة القلب والخلق.',
      practiceFr: 'Purifier l’intention sans rechercher de prodiges ni de pouvoirs surnaturels : le but est la rectitude du cœur.',
      ghazaliRefAr: 'إحياء علوم الدين — كتاب التوبة وكتاب النية والإخلاص',
      ghazaliRefFr: 'Ihya’ Ulum al-Din — Livre du Repentir et de la Sincérité',
    },
    {
      step: 2,
      titleAr: 'المرحلة 2: ضبط الجوارح السبع (البصر واللسان والسمع)',
      titleFr: 'Étape 2 : Discipline des sens et de la parole',
      practiceAr: 'حفظ اللسان من الغيبة واللغو، وخفض الصوت، وتقليل الفضول في الكلام والطعام والنظر.',
      practiceFr: 'Préserver la langue de la médisance, cultiver la sobriété, la mesure et la clarté d’esprit.',
      ghazaliRefAr: 'بداية الهداية — آداب حفظ الجوارح',
      ghazaliRefFr: 'Bidayat al-Hidaya — Discipline des facultés',
    },
    {
      step: 3,
      titleAr: 'المرحلة 3: ترتيب الأوقات والأوراد السبعة اليومية',
      titleFr: 'Étape 3 : Structuration des temps quotidiens (Awrad)',
      practiceAr: 'الالتزام بالصلوات الخمس في وقتها وتخصيص أوقات ثابتة للذكر الهادئ والقرآن (الفجر، بعد العصر، قبل النوم).',
      practiceFr: 'Régularité stricte aux horaires quotidiens (aube, après-midi, soir) avec constance plutôt qu’excès.',
      ghazaliRefAr: 'إحياء علوم الدين — كتاب ترتيب الأوراد وتفصيل إحياء الليل',
      ghazaliRefFr: 'Ihya’ Ulum al-Din — Ordre des Awrad quotidiens',
    },
    {
      step: 4,
      titleAr: 'المرحلة 4: تدبر القرآن والذكر الحاضر (حضور القلب)',
      titleFr: 'Étape 4 : Méditation consciente & Dhikr apaisé',
      practiceAr: 'القراءة البطيئة مع فهم المعاني والبعد التام عن الأسماء السريانية المجهولة أو العزائم غير المفهومة.',
      practiceFr: 'Récitation réfléchie de textes compréhensibles et authentiques, à l’exclusion de toute formule obscure.',
      ghazaliRefAr: 'إحياء علوم الدين — كتاب الأذكار والدعوات',
      ghazaliRefFr: 'Ihya’ Ulum al-Din — Livre des Invocations',
    },
    {
      step: 5,
      titleAr: 'المرحلة 5: المراقبة والمحاسبة اليومية قبل النوم',
      titleFr: 'Étape 5 : Auto-examen quotidien (Muhasabah)',
      practiceAr: 'تخصيص 10 دقائق قبل النوم لمراجعة الأقوال والأفعال وتصحيح الأخطاء بهدوء وصدق.',
      practiceFr: 'Consacrer 10 minutes chaque soir à un bilan lucide et bienveillant de ses actes et paroles.',
      ghazaliRefAr: 'إحياء علوم الدين — كتاب المراقبة والمحاسبة',
      ghazaliRefFr: 'Ihya’ Ulum al-Din — Livre de la Vigilance et de l’Examen',
    },
    {
      step: 6,
      titleAr: 'المرحلة 6: صفاء الفكر والتفكر العقلي المنضبط',
      titleFr: 'Étape 6 : Clarté intellectuelle & Tafakkur',
      practiceAr: 'التأمل في آيات الكون والنظام العلمي الدقيق مع التمييز الصارم بين الحقائق الموضوعية والخواطر النفسية.',
      practiceFr: 'Contemplation rationnelle en distinguant rigoureusement les faits objectifs des impressions subjectives.',
      ghazaliRefAr: 'إحياء علوم الدين — كتاب التفكر · المنقذ من الضلال',
      ghazaliRefFr: 'Ihya’ — Livre de la Méditation · Al-Munqidh min al-Dalal',
    },
    {
      step: 7,
      titleAr: 'المرحلة 7 (ي): الثبات والاستقامة ونفع الناس',
      titleFr: 'Étape 7 : Constance éthique & Service utile',
      practiceAr: 'ترجمة الصفاء الداخلي إلى أخلاق عملية، صدق في المعاملة، رحمة بالناس، والتزام بالعلم النافع.',
      practiceFr: 'Traduire la sérénité intérieure en droiture morale, bienveillance et engagement concret au quotidien.',
      ghazaliRefAr: 'منهاج العابدين — خاتمة الاستقامة',
      ghazaliRefFr: 'Minhaj al-‘Abidin — Constance et éthique appliquée',
    },
  ];

  const dailySchedule: GhazaliDailyWirdSlot[] = [
    {
      windowAr: 'الثلث الأخير من الليل (السحر والهدوء التام)',
      windowFr: 'Dernier tiers de la nuit (calme et recueillement)',
      exactTime: params.times.lastThirdNight,
      wirdAr: 'ركعتان هادئتان + استغفار بالأسحار + دعاء خالص بصفاء القلب والتوفيق.',
      wirdFr: 'Recueillement silencieux, Istighfar et invocation sincère pour la clarté.',
      countLabel: '15–20 min',
    },
    {
      windowAr: 'وقت الفجر إلى الشروق (أذكار الصباح)',
      windowFr: 'Aube jusqu’au lever du soleil (Adhkar du matin)',
      exactTime: `${params.times.fajr} → ${params.times.sunrise}`,
      wirdAr: `آية الكرسي + المعوذات (×3) + ${chosenGoalWird.ar}.`,
      wirdFr: `Ayat al-Kursi + Mu‘awwidhat (×3) + ${chosenGoalWird.fr}.`,
      countLabel: chosenGoalWird.count,
    },
    {
      windowAr: 'منتصف النهار (الزوال والظهر)',
      windowFr: 'Zénith solaire (midi)',
      exactTime: params.times.noon,
      wirdAr: 'تسبيح وتحميد وتكبير بعد الصلاة (33·33·33) مع لحظة هدوء وفصل عن الضوضاء.',
      wirdFr: 'Tasbih canonique (33·33·33) et pause de recentrage calme.',
      countLabel: '×99',
    },
    {
      windowAr: 'قبيل الغروب (أذكار المساء)',
      windowFr: 'Avant le coucher du soleil (Adhkar du soir)',
      exactTime: params.times.sunset,
      wirdAr: '«بسم الله الذي لا يضر مع اسمه شيء…» (×3) + سيد الاستغفار + الصلاة على النبي ﷺ.',
      wirdFr: 'Adhkar du soir authentiques, Sayyid al-Istighfar et Salawat.',
      countLabel: '×33',
    },
    {
      windowAr: 'بعد العشاء وقبل النوم (المحاسبة)',
      windowFr: 'Soirée & avant le sommeil (Muhasabah)',
      exactTime: params.times.isha,
      wirdAr: 'سورة الملك + خواتيم البقرة + 10 دقائق محاسبة نفس وتخطيط لليوم الموالي.',
      wirdFr: 'Sourate Al-Mulk, derniers versets d’Al-Baqarah et bilan de journée.',
      countLabel: '10 min',
    },
  ];

  return {
    practitionerName: safeName,
    focusGoal: params.focusGoal,
    personalJumal,
    personalKeyWafq,
    wafqIntegrity,
    stages,
    dailySchedule,
    historicalMandalCritiqueAr:
      'توضيح منهجي وتاريخي حول «المندل والاستنزال»: وردت في بعض الكراريس الشعبية القديمة ممارسات كالنظر في الحبر أو الماء أو الكتابة على الكف والجبهة بدعوى «استنزال الأرواح أو الكشف الغيبي». غير أن الإمام الغزالي وجمهور العلماء المحققين يقررون أن «الكشف» الصحيح ثمرة التزكية والعلم والورع فقط، وأن طقوس المندل والاستنزال لا تثبت علمياً ولا شرعياً ولا تمنح علماً بالغيب. لذلك يقتصر هذا القسم على التزكية الأصيلة، والأوراد الشرعية المأثورة، والتقويم الفلكي الدقيق، والرياضيات التراثية للأوفاق دون تقديم طقوس استحضار أو كتابات على الأجساد.',
    historicalMandalCritiqueFr:
      'Mise au point historique sur le « Mandal » et l’« Istinzal » : certains cahiers populaires anciens décrivaient des rituels de divination sur encre/eau ou d’inscriptions sur la main ou le front en promettant une vision surnaturelle. Or l’Imam Al-Ghazali et l’érudition classique rappellent que le véritable kachf relève uniquement de l’éthique intérieure et de la connaissance, et qu’aucun rituel ne garantit de vision occulte. Cette section se concentre donc exclusivement sur la Tazkiyah authentique, les adhkar canoniques, le calendrier astronomique exact et l’arithmétique patrimoniale des carrés magiques, sans aucun rituel d’invocation occulte ni inscription corporelle.',
  };
}

