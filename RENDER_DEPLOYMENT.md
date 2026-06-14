# نشر SeaFlow AI على Render

يحتوي المشروع على ملف `render.yaml` جاهز للنشر:
1. **seaflow-api** (Web Service - `apps/api`):
   - Build: `pnpm install && pnpm db:generate && pnpm build`
   - Start: `pnpm start:prod`
   - Health Check: `/api/v1/health`
2. **seaflow-web** (Web Service - `apps/web`):
   - Build: `pnpm install && pnpm build`
   - Start: `pnpm start`
   - Env: `NEXT_PUBLIC_API_URL=https://<your-api-service>.onrender.com/api/v1`

تأكد من ضبط `APP_URL` في خدمة الـ API ليشير إلى رابط الواجهة على Render لتفعيل CORS بشكل صحيح.
