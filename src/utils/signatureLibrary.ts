import { DEFAULT_REFERENCE_POINTS_TEXT, parseMultiGpsCoordinates } from './geo.ts';

export interface SavedSignaturePreset {
  id: string;
  name: string;
  notes?: string;
  pointsText: string;
  pointsCount: number;
  createdAt: string;
  builtIn?: boolean;
}

const STORAGE_KEY = 'atlassat.signature_library.v1';

export const BUILTIN_SIGNATURE_PRESETS: SavedSignaturePreset[] = [
  {
    id: 'builtin-doukkala-7pt',
    name: 'مرجع دكالة الميداني (7 نقاط)',
    notes: 'Doukkala / Abda · 7 points terrain vérifiés',
    pointsText: DEFAULT_REFERENCE_POINTS_TEXT,
    pointsCount: 7,
    createdAt: '2026-01-15T00:00:00Z',
    builtIn: true,
  },
  {
    id: 'builtin-atlas-matmoura',
    name: 'مطامير وتجاويف الأطلس (3 نقاط)',
    notes: 'Haouz / Ourika · Signature cavités & chaux sèche',
    pointsText: [
      '31.21045, -7.86910',
      '31.20962, -7.87125',
      '31.21118, -7.87042',
    ].join('\n'),
    pointsCount: 3,
    createdAt: '2026-02-01T00:00:00Z',
    builtIn: true,
  },
  {
    id: 'builtin-volubilis-masonry',
    name: 'جدران وملاط كلسي قديم · وليلي (3 نقاط)',
    notes: 'Volubilis / Saïss · Signature maçonnerie & remblai SWIR',
    pointsText: [
      '34.07285, -5.55420',
      '34.07210, -5.55515',
      '34.07312, -5.55485',
    ].join('\n'),
    pointsCount: 3,
    createdAt: '2026-02-10T00:00:00Z',
    builtIn: true,
  },
];

function getStorage(customStorage?: Pick<Storage, 'getItem' | 'setItem'>): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (customStorage) return customStorage;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

export function loadSignatureLibrary(
  customStorage?: Pick<Storage, 'getItem' | 'setItem'>,
): SavedSignaturePreset[] {
  const storage = getStorage(customStorage);
  let custom: SavedSignaturePreset[] = [];
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          custom = parsed
            .filter(
              (item): item is SavedSignaturePreset =>
                item &&
                typeof item.id === 'string' &&
                typeof item.name === 'string' &&
                typeof item.pointsText === 'string' &&
                item.pointsText.trim().length > 0 &&
                !item.builtIn,
            )
            .map((item) => ({
              ...item,
              pointsCount: parseMultiGpsCoordinates(item.pointsText).length,
              builtIn: false,
            }))
            .filter((item) => item.pointsCount > 0);
        }
      }
    } catch {
      custom = [];
    }
  }
  return [...custom, ...BUILTIN_SIGNATURE_PRESETS];
}

export function saveSignaturePreset(
  name: string,
  pointsText: string,
  notes?: string,
  customStorage?: Pick<Storage, 'getItem' | 'setItem'>,
): { preset: SavedSignaturePreset | null; library: SavedSignaturePreset[] } {
  const cleanName = name.trim().slice(0, 64);
  const parsed = parseMultiGpsCoordinates(pointsText);
  if (!cleanName || parsed.length === 0) {
    return { preset: null, library: loadSignatureLibrary(customStorage) };
  }

  const preset: SavedSignaturePreset = {
    id: `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    notes: notes?.trim().slice(0, 120) || undefined,
    pointsText: pointsText.trim(),
    pointsCount: parsed.length,
    createdAt: new Date().toISOString(),
    builtIn: false,
  };

  const existingCustom = loadSignatureLibrary(customStorage).filter((p) => !p.builtIn);
  const nextCustom = [preset, ...existingCustom].slice(0, 25);
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(nextCustom));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  return {
    preset,
    library: [...nextCustom, ...BUILTIN_SIGNATURE_PRESETS],
  };
}

export function deleteSignaturePreset(
  id: string,
  customStorage?: Pick<Storage, 'getItem' | 'setItem'>,
): SavedSignaturePreset[] {
  const existingCustom = loadSignatureLibrary(customStorage).filter(
    (p) => !p.builtIn && p.id !== id,
  );
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(existingCustom));
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return [...existingCustom, ...BUILTIN_SIGNATURE_PRESETS];
}
