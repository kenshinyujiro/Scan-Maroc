import type { Request, Response } from 'express';
import { analyzeDocumentWithGemini } from '../documentAnalyzer';

export async function handleAnalyzeDocument(req: Request, res: Response): Promise<void> {
  try {
    const result = await analyzeDocumentWithGemini(req.body ?? {});
    res.json(result);
  } catch (err) {
    const status =
      typeof (err as { statusCode?: number }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'Erreur lors de l’analyse documentaire.';
    console.error('[AtlasSat Document Analyzer Error]', err);
    res.status(status).json({ detail: message });
  }
}
