# SeaFlow AI — منصة المشتريات البحرية الذكية واستخبارات الموردين

منصة SaaS متكاملة لإدارة المشتريات البحرية الدولية واكتشاف الموردين وتحليل عروض الأسعار باستخدام وكلاء الذكاء الاصطناعي (LangChain JS + Tavily + n8n).

## البنية التقنية
- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS, `next-intl` (العربية RTL افتراضياً + الإنجليزية LTR), TanStack Query, Recharts.
- **Backend:** NestJS 11, Prisma ORM, PostgreSQL (Supabase), Swagger (`/api/docs`), Pino Logger.
- **AI Agents:** LangChain JS (`@langchain/openai`, `@langchain/google-genai`), Zod structured outputs, Tavily Search API.
- **Automation:** n8n authenticated webhooks مع Backend Fallback.

## التشغيل المحلي
1. انسخ `.env.example` إلى `.env` وأدخل بيانات قاعدة البيانات.
2. ثبّت الحزم: `pnpm install`
3. ولّد عميل Prisma ونفّذ الترحيل والبذر:
   - `pnpm db:generate`
   - `pnpm db:migrate`
   - `pnpm db:seed`
4. شغّل الخادم والواجهة:
   - `pnpm dev:api` (يعمل على `http://localhost:4000`)
   - `pnpm dev:web` (يعمل على `http://localhost:3000`)

## حساب الدخول التجريبي
- **البريد:** `admin@seaflow.ai`
- **كلمة المرور:** `SeaFlow2026!`
