import { describe, it, expect, vi, afterEach } from 'vitest';
import { ExaService } from '../src/modules/integrations/exa.service';

describe('ExaService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('returns Demo Mode results when EXA_API_KEY is missing', async () => {
    delete process.env.EXA_API_KEY;
    const service = new ExaService();
    expect(service.isConfigured()).toBe(false);

    const res = await service.searchSuppliers('Frozen Shrimp India');
    expect(res.isDemo).toBe(true);
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].url).toContain('https://');
  });

  it('calls Exa /search with x-api-key and normalizes response', async () => {
    process.env.EXA_API_KEY = 'exa-test-key';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              title: 'India Shrimp Exporter',
              url: 'https://shrimp-india.example',
              text: 'IQF Vannamei exporter',
              publishedDate: '2026-01-10T00:00:00Z',
              score: 0.92,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const service = new ExaService();
    expect(service.isConfigured()).toBe(true);

    const res = await service.searchSuppliers('Frozen Shrimp India', 3);
    expect(res.isDemo).toBe(false);
    expect(res.results).toHaveLength(1);
    expect(res.results[0]).toEqual({
      title: 'India Shrimp Exporter',
      url: 'https://shrimp-india.example',
      content: 'IQF Vannamei exporter',
      publishedDate: '2026-01-10T00:00:00Z',
      score: 0.92,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.exa.ai/search',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-api-key': 'exa-test-key',
        }),
      }),
    );
  });

  it('handles rate limit (429) and malformed responses safely', async () => {
    process.env.EXA_API_KEY = 'exa-test-key';

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }));
    const service = new ExaService();
    await expect(service.searchSuppliers('Frozen Shrimp')).rejects.toThrow('429');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    const emptyRes = await service.searchSuppliers('Frozen Shrimp');
    expect(emptyRes.results).toEqual([]);
    expect(emptyRes.isDemo).toBe(false);
  });
});
