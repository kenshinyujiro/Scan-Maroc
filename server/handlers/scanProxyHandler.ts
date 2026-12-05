import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import type { Request, Response } from 'express';
import type { ServerConfig } from '../config';

export class PythonEngineManager {
  private pythonProc: ChildProcess | null = null;

  constructor(private readonly config: ServerConfig) {}

  start(): void {
    if (this.pythonProc) return;
    const pythonBin = fs.existsSync(this.config.venvPython)
      ? this.config.venvPython
      : 'python3';
    console.log(
      `[AtlasSat] Démarrage du backend géospatial Python (${pythonBin}) sur le port ${this.config.pythonPort}...`,
    );

    this.pythonProc = spawn(
      pythonBin,
      [
        '-m',
        'uvicorn',
        'backend.main:app',
        '--host',
        '127.0.0.1',
        '--port',
        String(this.config.pythonPort),
      ],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PYTHON_PORT: String(this.config.pythonPort),
          MPLBACKEND: 'Agg',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    this.pythonProc.stdout?.on('data', (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) console.log(`[Python] ${line}`);
    });

    this.pythonProc.stderr?.on('data', (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) console.error(`[Python] ${line}`);
    });

    this.pythonProc.on('exit', (code, signal) => {
      console.warn(
        `[AtlasSat] Processus Python arrêté (code=${code}, signal=${signal})`,
      );
      this.pythonProc = null;
    });
  }

  stop(): void {
    if (this.pythonProc) {
      this.pythonProc.kill('SIGTERM');
      this.pythonProc = null;
    }
  }

  async waitForReady(timeoutMs = 15000): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${this.config.pythonOrigin}/api/health`);
        if (res.ok) return true;
      } catch {
        // Worker still starting up
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    return false;
  }

  createProxyHandler() {
    return async (req: Request, res: Response): Promise<void> => {
      if (!this.pythonProc) {
        this.start();
        await this.waitForReady(10000);
      }

      const targetUrl = `${this.config.pythonOrigin}${req.originalUrl}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90000);

      try {
        const headers: Record<string, string> = {};
        if (req.headers['content-type']) {
          headers['content-type'] = String(req.headers['content-type']);
        }

        const fetchOptions: RequestInit = {
          method: req.method,
          headers,
          signal: controller.signal,
        };

        if (req.method !== 'GET' && req.method !== 'HEAD') {
          fetchOptions.body = JSON.stringify(req.body ?? {});
        }

        let upstream: globalThis.Response | null = null;
        let lastErr: unknown = null;
        for (let attempt = 0; attempt < 15; attempt++) {
          try {
            upstream = await fetch(targetUrl, fetchOptions);
            break;
          } catch (err) {
            lastErr = err;
            await new Promise((r) => setTimeout(r, 400));
          }
        }

        if (!upstream) {
          throw lastErr instanceof Error ? lastErr : new Error('Connexion refusée');
        }

        const text = await upstream.text();
        res.status(upstream.status);
        res.setHeader(
          'Content-Type',
          upstream.headers.get('content-type') || 'application/json',
        );
        res.send(text);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur inconnue';
        res.status(502).json({
          detail: `Le moteur géospatial Python est indisponible : ${message}`,
        });
      } finally {
        clearTimeout(timer);
      }
    };
  }
}
