# إعداد أتمتة n8n

- يتواصل الخادم الخلفي (`apps/api`) مع n8n عبر Webhooks موثقة باستخدام ترويسة `X-N8N-Webhook-Secret` و `X-Idempotency-Key`.
- في حال عدم توفر `N8N_BASE_URL` أو `N8N_WEBHOOK_SECRET`، يعمل النظام تلقائياً عبر **Backend Fallback** موثق ويسجل التنفيذات في جدول `WorkflowExecution`.
