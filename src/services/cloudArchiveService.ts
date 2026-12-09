import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  AnalysisResult,
  BBox,
  PrecisionMode,
  ReferenceMatchClass,
  ReferencePointInput,
} from '../types/geospatial';
import { db, firebaseAuth, handleFirestoreError, OperationType } from './firebase';

export interface CompactSavedTarget {
  id: string;
  kind: 'cavity' | 'cache';
  lat: number;
  lon: number;
  label: string;
  confidencePct: number;
  depthLabel: string;
  goldScorePct?: number;
  silverScorePct?: number;
}

export interface CloudScanArchive {
  id: string;
  ownerId: string;
  siteName: string;
  regionLabel: string;
  centerLat: number;
  centerLon: number;
  bbox: BBox;
  precisionMode: PrecisionMode;
  cavitiesCount: number;
  cachesCount: number;
  topGoldScorePct: number;
  topSilverScorePct: number;
  coregResidualM: number;
  convergenceGrade: 'A+' | 'A' | 'B';
  notes: string;
  status: 'active' | 'verified_field' | 'archived';
  targets: CompactSavedTarget[];
  createdAtIso: string;
  updatedAtIso: string;
  source: 'cloud' | 'offline_local';
}

export interface CloudSignatureLibrary {
  id: string;
  ownerId: string;
  name: string;
  matchClass: ReferenceMatchClass;
  points: Array<{ lat: number; lon: number; label: string }>;
  createdAtIso: string;
  updatedAtIso: string;
  source: 'cloud' | 'offline_local';
}

const LOCAL_ARCHIVES_KEY = 'atlassat_offline_archives_v1';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
  return cleaned.length > 0 ? cleaned : `arc_${Date.now()}`;
}

function clampNum(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function buildCompactTargetsFromResult(result: AnalysisResult): CompactSavedTarget[] {
  const targets: CompactSavedTarget[] = [];
  for (const c of result.cavities.targets.slice(0, 10)) {
    targets.push({
      id: c.id.slice(0, 24),
      kind: 'cavity',
      lat: Number(c.lat.toFixed(6)),
      lon: Number(c.lon.toFixed(6)),
      label: (c.subtype_ar || c.subtype_fr).slice(0, 80),
      confidencePct: Math.round(clampNum(c.confidence_pct, 0, 100)),
      depthLabel: c.morphology
        ? `${c.morphology.est_depth_min_m.toFixed(1)}-${c.morphology.est_depth_max_m.toFixed(1)}m`
        : '1.5-3.0m',
    });
  }
  for (const t of result.caches.targets.slice(0, 10)) {
    targets.push({
      id: t.id.slice(0, 24),
      kind: 'cache',
      lat: Number(t.lat.toFixed(6)),
      lon: Number(t.lon.toFixed(6)),
      label: (t.precious_metals?.label_ar || t.subtype_ar || t.subtype_fr).slice(0, 80),
      confidencePct: Math.round(clampNum(t.anomaly_strength_pct, 0, 100)),
      depthLabel: t.morphology
        ? `${t.morphology.est_depth_min_m.toFixed(1)}-${t.morphology.est_depth_max_m.toFixed(1)}m`
        : '1.4-2.8m',
      goldScorePct: t.precious_metals?.gold_score_pct,
      silverScorePct: t.precious_metals?.silver_score_pct,
    });
  }
  return targets.slice(0, 20);
}

export function loadOfflineArchives(): CloudScanArchive[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ARCHIVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CloudScanArchive[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineArchive(entry: CloudScanArchive): CloudScanArchive[] {
  const existing = loadOfflineArchives().filter((a) => a.id !== entry.id);
  const next = [entry, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(LOCAL_ARCHIVES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteOfflineArchive(id: string): CloudScanArchive[] {
  const next = loadOfflineArchives().filter((a) => a.id !== id);
  try {
    window.localStorage.setItem(LOCAL_ARCHIVES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function listCloudScanArchives(): Promise<CloudScanArchive[]> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return [];
  const path = 'scanArchives';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || user.uid),
        siteName: String(data.siteName || 'Site Maroc'),
        regionLabel: String(data.regionLabel || 'Maroc'),
        centerLat: Number(data.centerLat || 31.21),
        centerLon: Number(data.centerLon || -7.87),
        bbox: Array.isArray(data.bbox) && data.bbox.length === 4 ? (data.bbox as BBox) : [-7.88, 31.2, -7.86, 31.22],
        precisionMode: (data.precisionMode || 'ultra_forensic') as PrecisionMode,
        cavitiesCount: Number(data.cavitiesCount || 0),
        cachesCount: Number(data.cachesCount || 0),
        topGoldScorePct: Number(data.topGoldScorePct || 0),
        topSilverScorePct: Number(data.topSilverScorePct || 0),
        coregResidualM: Number(data.coregResidualM || 0.45),
        convergenceGrade: (data.convergenceGrade || 'A') as 'A+' | 'A' | 'B',
        notes: String(data.notes || ''),
        status: (data.status || 'active') as 'active' | 'verified_field' | 'archived',
        targets: Array.isArray(data.targets) ? (data.targets as CompactSavedTarget[]) : [],
        createdAtIso: timestampToIso(data.createdAt),
        updatedAtIso: timestampToIso(data.updatedAt),
        source: 'cloud',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveScanArchiveToCloud(params: {
  siteName: string;
  notes: string;
  result: AnalysisResult;
}): Promise<CloudScanArchive> {
  const { result } = params;
  const centerLat = Number(((result.bbox[1] + result.bbox[3]) / 2).toFixed(6));
  const centerLon = Number(((result.bbox[0] + result.bbox[2]) / 2).toFixed(6));
  const regionLabel = (
    result.caches.historical_context?.region_name_ar ||
    result.caches.historical_context?.region_name_fr ||
    'المغرب'
  ).trim().slice(0, 120);
  const siteName = (params.siteName.trim() || regionLabel).slice(0, 120);
  const notes = params.notes.trim().slice(0, 1200);
  const topGold = result.caches.targets.reduce(
    (mx, t) => Math.max(mx, t.precious_metals?.gold_score_pct ?? 0),
    0,
  );
  const topSilver = result.caches.targets.reduce(
    (mx, t) => Math.max(mx, t.precious_metals?.silver_score_pct ?? 0),
    0,
  );
  const coregResidualM = Number(
    clampNum(result.filtering.coregistration?.residual_shift_m ?? 0.45, 0, 50).toFixed(2),
  );
  const topGrade =
    result.caches.targets[0]?.field_brief?.multispectral_metrics?.convergence_5?.grade ||
    result.cavities.targets[0]?.field_brief?.multispectral_metrics?.convergence_5?.grade ||
    'A';
  const targets = buildCompactTargetsFromResult(result);
  const archiveId = sanitizeId(`scan_${Date.now()}`);
  const nowIso = new Date().toISOString();

  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !navigator.onLine) {
    const localEntry: CloudScanArchive = {
      id: archiveId,
      ownerId: user?.uid || 'local_operator',
      siteName,
      regionLabel,
      centerLat,
      centerLon,
      bbox: result.bbox,
      precisionMode: result.precision_mode,
      cavitiesCount: result.cavities.targets.length,
      cachesCount: result.caches.targets.length,
      topGoldScorePct: Math.round(clampNum(topGold, 0, 100)),
      topSilverScorePct: Math.round(clampNum(topSilver, 0, 100)),
      coregResidualM,
      convergenceGrade: topGrade,
      notes,
      status: 'active',
      targets,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      source: 'offline_local',
    };
    saveOfflineArchive(localEntry);
    return localEntry;
  }

  const docPath = `scanArchives/${archiveId}`;
  try {
    await setDoc(doc(db, 'scanArchives', archiveId), {
      ownerId: user.uid,
      siteName,
      regionLabel,
      centerLat: clampNum(centerLat, -90, 90),
      centerLon: clampNum(centerLon, -180, 180),
      bbox: [
        Number(result.bbox[0]),
        Number(result.bbox[1]),
        Number(result.bbox[2]),
        Number(result.bbox[3]),
      ],
      precisionMode: result.precision_mode,
      cavitiesCount: clampNum(result.cavities.targets.length, 0, 500),
      cachesCount: clampNum(result.caches.targets.length, 0, 500),
      topGoldScorePct: Math.round(clampNum(topGold, 0, 100)),
      topSilverScorePct: Math.round(clampNum(topSilver, 0, 100)),
      coregResidualM,
      convergenceGrade: topGrade,
      notes,
      status: 'active',
      targets,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const saved: CloudScanArchive = {
      id: archiveId,
      ownerId: user.uid,
      siteName,
      regionLabel,
      centerLat,
      centerLon,
      bbox: result.bbox,
      precisionMode: result.precision_mode,
      cavitiesCount: result.cavities.targets.length,
      cachesCount: result.caches.targets.length,
      topGoldScorePct: Math.round(clampNum(topGold, 0, 100)),
      topSilverScorePct: Math.round(clampNum(topSilver, 0, 100)),
      coregResidualM,
      convergenceGrade: topGrade,
      notes,
      status: 'active',
      targets,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      source: 'cloud',
    };
    saveOfflineArchive(saved);
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateArchiveFieldStatus(
  archiveId: string,
  status: 'active' | 'verified_field' | 'archived',
  notes: string,
): Promise<void> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return;
  const docPath = `scanArchives/${archiveId}`;
  try {
    await updateDoc(doc(db, 'scanArchives', archiveId), {
      status,
      notes: notes.trim().slice(0, 1200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudScanArchive(archiveId: string): Promise<void> {
  deleteOfflineArchive(archiveId);
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return;
  const docPath = `scanArchives/${archiveId}`;
  try {
    await deleteDoc(doc(db, 'scanArchives', archiveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function listCloudSignatureLibraries(): Promise<CloudSignatureLibrary[]> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return [];
  const path = 'signatureLibraries';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || user.uid),
        name: String(data.name || 'Bibliothèque'),
        matchClass: (data.matchClass || 'all') as ReferenceMatchClass,
        points: Array.isArray(data.points)
          ? (data.points as Array<{ lat: number; lon: number; label: string }>)
          : [],
        createdAtIso: timestampToIso(data.createdAt),
        updatedAtIso: timestampToIso(data.updatedAt),
        source: 'cloud',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSignatureLibraryToCloud(params: {
  name: string;
  matchClass: ReferenceMatchClass;
  points: ReferencePointInput[];
}): Promise<CloudSignatureLibrary | null> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || params.points.length === 0) return null;

  const libraryId = sanitizeId(`sig_${Date.now()}`);
  const cleanName = (params.name.trim() || 'مرجع بصمة').slice(0, 100);
  const cleanPoints = params.points.slice(0, 40).map((p, idx) => ({
    lat: Number(clampNum(p.lat, -90, 90).toFixed(6)),
    lon: Number(clampNum(p.lon, -180, 180).toFixed(6)),
    label: (p.label || `REF-${idx + 1}`).slice(0, 40),
  }));
  const docPath = `signatureLibraries/${libraryId}`;

  try {
    await setDoc(doc(db, 'signatureLibraries', libraryId), {
      ownerId: user.uid,
      name: cleanName,
      matchClass: params.matchClass,
      points: cleanPoints,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowIso = new Date().toISOString();
    return {
      id: libraryId,
      ownerId: user.uid,
      name: cleanName,
      matchClass: params.matchClass,
      points: cleanPoints,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
