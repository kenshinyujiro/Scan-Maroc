import type { Request, Response } from 'express';
import type { ServerConfig } from '../config.ts';
import { analyzeDocumentWithGemini } from '../documentAnalyzer.ts';
import {
  isFullDocumentResponse,
  postToAwsAnalyser,
} from '../services/awsAnalyserClient.ts';

export function createDocumentAnalyzeHandler(config: ServerConfig) {
  return async (req: Request, res: Response): Promise<void> => {
    const body = (req.body ?? {}) as Record<string, unknown>;

    // Always POST analysis requests to the configured AWS /analyser endpoint
    const awsPromise = postToAwsAnalyser({
      url: config.awsAnalyserUrl,
      apiKey: config.awsAnalyserApiKey,
      action: 'analyze_document',
      payload: {
        title: typeof body.title === 'string' ? body.title : undefined,
        text: typeof body.text === 'string' ? body.text : undefined,
        language: typeof body.language === 'string' ? body.language : undefined,
        regionHint: typeof body.regionHint === 'string' ? body.regionHint : undefined,
        uiLang: typeof body.uiLang === 'string' ? body.uiLang : undefined,
        hasImage: Boolean(body.imageBase64),
      },
    });

    try {
      const [awsDispatch, localResult] = await Promise.all([
        awsPromise,
        analyzeDocumentWithGemini(body),
      ]);

      res.setHeader(
        'X-AtlasSat-AWS-Analyser',
        awsDispatch.meta.connected ? 'connected' : 'fallback',
      );
      if (awsDispatch.meta.request_id) {
        res.setHeader('X-AtlasSat-AWS-Request-Id', awsDispatch.meta.request_id);
      }

      if (awsDispatch.meta.connected && isFullDocumentResponse(awsDispatch.parsedBody)) {
        res.json({
          ...awsDispatch.parsedBody,
          aws_analyser: {
            ...awsDispatch.meta,
            mode: 'aws_full_response',
          },
        });
        return;
      }

      res.json({
        ...localResult,
        aws_analyser: awsDispatch.meta,
      });
    } catch (err) {
      // If Gemini fails (e.g. missing key) but AWS returned a full document analysis, still serve AWS!
      const awsDispatch = await awsPromise.catch(() => null);
      if (
        awsDispatch &&
        awsDispatch.meta.connected &&
        isFullDocumentResponse(awsDispatch.parsedBody)
      ) {
        res.json({
          ...awsDispatch.parsedBody,
          aws_analyser: {
            ...awsDispatch.meta,
            mode: 'aws_full_response',
          },
        });
        return;
      }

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
  };
}
