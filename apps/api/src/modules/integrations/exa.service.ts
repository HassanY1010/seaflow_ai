import { Injectable, Logger } from '@nestjs/common';

export interface NormalizedSearchResult {
  title: string;
  url: string;
  content: string;
  publishedDate?: string;
  score?: number;
}

interface ExaApiResult {
  title?: string | null;
  url?: string;
  text?: string | null;
  publishedDate?: string | null;
  score?: number;
}

@Injectable()
export class ExaService {
  private readonly logger = new Logger(ExaService.name);

  isConfigured(): boolean {
    return Boolean(process.env.EXA_API_KEY && process.env.EXA_API_KEY.trim().length > 0);
  }

  async searchSuppliers(
    query: string,
    maxResults = 5,
  ): Promise<{ results: NormalizedSearchResult[]; isDemo: boolean }> {
    if (!this.isConfigured()) {
      this.logger.warn('EXA_API_KEY not configured; returning clearly labeled demo search results.');
      return {
        isDemo: true,
        results: [
          {
            title: 'Demo Result: Cochin Marine Exporters - Frozen Shrimp India',
            url: 'https://example.com/cochin-marine-demo',
            content: 'Exporter of IQF Vannamei frozen shrimp from Kochi, India. HACCP certified.',
            publishedDate: new Date().toISOString(),
          },
          {
            title: 'Demo Result: Vinh Hoan Seafoods - Vietnam Shrimp Supplier',
            url: 'https://example.com/vinh-hoan-demo',
            content: 'International frozen seafood processor in Vietnam supplying HLSO shrimp.',
            publishedDate: new Date().toISOString(),
          },
        ],
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch('https://api.exa.ai/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.EXA_API_KEY!.trim(),
        },
        signal: controller.signal,
        body: JSON.stringify({
          query,
          numResults: maxResults,
          contents: {
            text: { maxCharacters: 1200 },
          },
        }),
      });

      if (response.status === 429) {
        throw new Error('Exa API rate limit exceeded (429)');
      }

      if (!response.ok) {
        throw new Error(`Exa API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { results?: ExaApiResult[] };
      if (!data || !Array.isArray(data.results)) {
        return { results: [], isDemo: false };
      }

      const normalized: NormalizedSearchResult[] = data.results
        .filter((item) => Boolean(item && item.url))
        .map((item) => ({
          title: item.title || item.url || 'Untitled Source',
          url: item.url!,
          content: item.text || '',
          publishedDate: item.publishedDate || undefined,
          score: item.score,
        }));

      return { results: normalized, isDemo: false };
    } finally {
      clearTimeout(timeout);
    }
  }
}
