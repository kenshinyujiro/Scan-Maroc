import type { DocumentAnalysisResult, AnalyzeDocumentRequest } from '../types/document';
import type {
  AnalysisResult,
  GeocodeResult,
  Language,
  Pass1Response,
  PrecisionMode,
  ReferenceMatchClass,
  ReferencePointInput,
  SatelliteConstellationId,
} from '../types/geospatial';

export interface AuthUser {
  email: string;
  role: 'operator';
  displayNameFr: string;
  displayNameAr: string;
  issuedAt: number;
  expiresAt: number;
}

export interface SessionStateResponse {
  authenticated: boolean;
  token?: string;
  user: AuthUser | null;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

let inMemoryBearerToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiBearerToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipUnauthorizedNotify?: boolean } = {},
): Promise<T> {
  const { skipUnauthorizedNotify, ...fetchOpts } = options;
  const headers = new Headers(fetchOpts.headers);
  headers.set('X-Requested-With', 'AtlasSat');
  if (!headers.has('Content-Type') && fetchOpts.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOpts,
    credentials: 'include',
    headers,
  });

  if (res.status === 401 && !skipUnauthorizedNotify && unauthorizedHandler) {
    inMemoryBearerToken = null;
    unauthorizedHandler();
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (payload && (payload.detail || payload.message)) ||
      `HTTP ${res.status}`;
    throw new Error(String(msg));
  }
  return payload as T;
}

export const authApi = {
  getSession: () =>
    apiRequest<SessionStateResponse>('/api/auth/session', {
      method: 'GET',
      skipUnauthorizedNotify: true,
    }),

  login: async (email: string, password: string): Promise<SessionStateResponse> => {
    const data = await apiRequest<SessionStateResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipUnauthorizedNotify: true,
    });
    if (data.token) {
      setApiBearerToken(data.token);
    }
    return data;
  },

  logout: async (): Promise<void> => {
    try {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        skipUnauthorizedNotify: true,
      });
    } finally {
      setApiBearerToken(null);
    }
  },
};

export const geocodeApi = {
  search: (query: string, lang: Language) =>
    apiRequest<{ results: GeocodeResult[] }>(
      `/api/geocode?q=${encodeURIComponent(query)}&lang=${lang}`,
      { method: 'GET' },
    ),
};

export const scanApi = {
  runPass1: (payload: {
    bbox: number[];
    start_date: string;
    end_date: string;
    max_cloud_cover: number;
    precision_mode: PrecisionMode;
    scene_id?: string;
    reference_points?: ReferencePointInput[];
    reference_match_class?: ReferenceMatchClass;
    satellites?: SatelliteConstellationId[];
  }) =>
    apiRequest<Pass1Response>('/api/analyze/pass1', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runPass2: (payload: { scan_id: string; precision_mode: PrecisionMode }) =>
    apiRequest<AnalysisResult>('/api/analyze/pass2', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface CopernicusLiveStatus {
  configured: boolean;
  connected: boolean;
  provider: 'cdse' | 'sentinel-hub';
  sentinel2Live: boolean;
  sentinel1Live: boolean;
  sentinel2Bytes: number;
  sentinel1Bytes: number;
}

export const copernicusApi = {
  getStatus: () =>
    apiRequest<CopernicusLiveStatus>('/api/copernicus/status', {
      method: 'GET',
      skipUnauthorizedNotify: true,
    }),
};

export const documentApi = {
  analyze: (payload: AnalyzeDocumentRequest) =>
    apiRequest<DocumentAnalysisResult>('/api/analyze-document', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface AwsAnalyserDirectResponse {
  ok: boolean;
  aws_analyser: import('../types/geospatial').AwsAnalyserTelemetry;
  data: unknown;
}

export const awsAnalyserApi = {
  analyze: (payload: Record<string, unknown>) =>
    apiRequest<AwsAnalyserDirectResponse>('/api/analyser', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const aiReviewApi = {
  reviewTarget: (payload: Record<string, unknown>) =>
    apiRequest<import('../types/geospatial').MultiAiCrossReviewResult>('/api/ai/multi-review', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const spotApi = {
  inspect1m: (payload: { lat: number; lon: number; scan_id?: string; deep_verify?: boolean }) =>
    apiRequest<import('../types/geospatial').SpotInspection1mResult>('/api/inspect-spot', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const openSourceArchiveApi = {
  search: (payload: import('../types/openSourceArchive').OpenSourceArchiveSearchRequest) =>
    apiRequest<import('../types/openSourceArchive').OpenSourceArchiveSearchResult>(
      '/api/opensource-archives/search',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
};
