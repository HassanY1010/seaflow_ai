# إعداد Supabase لـ SeaFlow AI

1. أنشئ مشروعاً جديداً على [Supabase](https://supabase.com).
2. من **Settings → Database** انسخ:
   - `DATABASE_URL` (Transaction pooler - port `6543` مع `?pgbouncer=true`).
   - `DIRECT_URL` (Session/Direct connection - port `5432` لترحيلات Prisma).
3. نفّذ الترحيلات والبذر من مجلد `apps/api`:
   ```bash
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   ```
4. **تنبيه أمني:** لا تعرض `SUPABASE_SECRET_KEY` أبداً في المتصفح أو في `apps/web`.
