import type { Request, Response } from 'express';

interface CacheEntry {
  ts: number;
  data: unknown;
}

export function createGeocodeHandler() {
  const geocodeCache = new Map<string, CacheEntry>();

  return async (req: Request, res: Response): Promise<void> => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (rawQuery.length < 2) {
      res.json({ results: [] });
      return;
    }

    const lang = req.query.lang === 'ar' ? 'ar' : 'fr';
    const cacheKey = `${lang}:${rawQuery.toLowerCase()}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
      res.json({ results: cached.data });
      return;
    }

    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('q', rawQuery);
      url.searchParams.set('limit', '6');
      url.searchParams.set('accept-language', lang);

      const upstream = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'AtlasSatMaroc/3.0 (geospatial-analysis)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) {
        throw new Error(`HTTP ${upstream.status}`);
      }
      const items = (await upstream.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
        type?: string;
        addresstype?: string;
      }>;
      const results = items.map((item) => ({
        place_id: item.place_id,
        display_name: item.display_name,
        lat: Number.parseFloat(item.lat),
        lon: Number.parseFloat(item.lon),
        type: item.addresstype || item.type || 'lieu',
      }));
      geocodeCache.set(cacheKey, { ts: Date.now(), data: results });
      res.json({ results });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur inconnue';
      res.status(502).json({
        detail: `Impossible de contacter le service de géocodage Nominatim : ${msg}`,
      });
    }
  };
}
