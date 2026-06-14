import { describe, it, expect, vi, afterEach } from 'vitest';
import { N8nService } from '../src/modules/integrations/n8n.service';

describe('N8nService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('uses backend fallback when N8N_BASE_URL or N8N_WEBHOOK_SECRET is missing', async () => {
    delete process.env.N8N_BASE_URL;
    delete process.env.N8N_WEBHOOK_SECRET;

    const service = new N8nService();
    expect(service.isConfigured()).toBe(false);

    const res = await service.triggerWebhook('procurement-full-flow', { test: true }, 'idem-1');
    expect(res.triggered).toBe(false);
    expect(res.fallback).toBe(true);
  });

  it('sends authenticated webhook headers and idempotency key when configured', async () => {
    process.env.N8N_BASE_URL = 'https://seaflow-n8n.onrender.com';
    process.env.N8N_WEBHOOK_SECRET = 'test-secret-123';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const service = new N8nService();
    expect(service.isConfigured()).toBe(true);

    const res = await service.triggerWebhook('procurement-full-flow', { prId: '123' }, 'idem-2');
    expect(res.triggered).toBe(true);
    expect(res.fallback).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://seaflow-n8n.onrender.com/webhook/procurement-full-flow',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'X-N8N-Webhook-Secret': 'test-secret-123',
          'X-Idempotency-Key': 'idem-2',
        }),
      }),
    );
  });

  it('retries once on 5xx and falls back cleanly if still failing', async () => {
    process.env.N8N_BASE_URL = 'https://seaflow-n8n.onrender.com';
    process.env.N8N_WEBHOOK_SECRET = 'test-secret-123';

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Server Error', { status: 502 }))
      .mockResolvedValueOnce(new Response('Server Error', { status: 502 }));

    const service = new N8nService();
    const res = await service.triggerWebhook('procurement-full-flow', { prId: '123' }, 'idem-3');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.triggered).toBe(false);
    expect(res.fallback).toBe(true);
  });
});
