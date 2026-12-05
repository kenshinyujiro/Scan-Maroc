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
  order: 3 | 4;
  cells: number[][];
  targetSum: number;
  rowSums: number[];
  colSums: number[];
  diagonalSums: [number, number];
  remainderApplied: number;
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

  return {
    order: 3,
    cells,
    targetSum,
    rowSums,
    colSums,
    diagonalSums: [d1, d2],
    remainderApplied: rem,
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

  return {
    order: 4,
    cells,
    targetSum,
    rowSums,
    colSums,
    diagonalSums: [d1, d2],
    remainderApplied: rem,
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
