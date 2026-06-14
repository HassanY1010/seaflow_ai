import { Injectable, Logger } from '@nestjs/common';

export interface TavilySearchResultItem {
  title: string;
  url: string;
  content: string;
  publishedDate?: string;
  score?: number;
}

@Injectable()
export class TavilyService {
  private readonly logger = new Logger(TavilyService.name);

  isConfigured(): boolean {
    return Boolean(process.env.TAVILY_API_KEY && process.env.TAVILY_API_KEY.trim().length > 0);
  }

  async searchSuppliers(query: string, maxResults = 5): Promise<{ results: TavilySearchResultItem[]; isDemo: boolean }> {
    if (!this.isConfigured()) {
      this.logger.warn('TAVILY_API_KEY not configured; returning clearly labeled demo search results.');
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
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query,
          search_depth: 'basic',
          max_results: maxResults,
          include_answer: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`Tavily API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { results?: TavilySearchResultItem[] };
      return { results: data.results || [], isDemo: false };
    } finally {
      clearTimeout(timeout);
    }
  }
}
