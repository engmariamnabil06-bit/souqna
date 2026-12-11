# سوقنا

ماركت بليس عربي فيه متاجر متعددة، بائع ومشتري ومندوب توصيل وإدارة. الواجهة عربية RTL وفيها اختيار السوق والعملة، والطلب بيكمل من متجر واحد وداخل دولة واحدة.

بنيت الواجهة بـ Next.js وReact وTailwind، والبيانات على Prisma.

## تشغيله عندك

محتاجة Node 22، أو 20.9 على الأقل.

```bash
npm install
cp .env.example .env
npm run db:setup
npm run dev
```

وبعدها افتحي `http://localhost:3000`.

في `.env` لازم تحطي `SESSION_SECRET` و`PAYOUT_ENCRYPTION_KEY`، كل واحد 32 حرف عشوائي على الأقل. من غيرهم الدخول مش هيشتغل.

`npm run db:setup` بيعمل قاعدة SQLite محلية وبيحط فيها بيانات تبدأ بيها: خمس متاجر و22 منتج وخمس أقسام، وكمان حسابات جاهزة تقدر تدخلي بيها، إيميلاتها وباسورداتها في `OPEN-ME-AR.txt`.

## أوامر بتستعملها

- `npm run dev` تشغيل
- `npm run build` بناء نسخة الإنتاج
- `npm run typecheck` فحص TypeScript
- `npm run db:seed` إعادة تعبئة البيانات
- `npm run db:studio` فتح قاعدة البيانات في المتصفح
- `npm run admin:promote -- finance@example.com` ترقية حساب لإدارة

## على Vercel

الريبو متوصل بـ Vercel، وأي push على main بينزل نسخة جديدة.

قاعدة البيانات SQLite، وVercel ملفاته للقراءة فقط، فالكود بينسخ `prisma/catalog.db` على `/tmp` ويشتغل عليه. يعني المنتجات والأقسام بتظهر عادي، لكن أي حاجة تتكتب، حساب جديد أو منتج جديد أو طلب، بتروح لما النسخة تتقفل. لو عايزة البيانات تفضل، اعملي قاعدة Postgres مجانية على Neon أو Supabase، وبدّلي `prisma/schema.prisma` بـ `prisma/schema.postgresql.prisma`، وحطي `DATABASE_URL` و`SESSION_SECRET` في إعدادات Vercel.

## الدفع

الدفع عند الاستلام والتحويل اليدوي شغالين من غير أي مفاتيح. MyFatoorah وPayTabs محتاجين حساب تاجر ومفاتيح API فعلية، ومن غيرهم بيظهروا كخيارات مش متاحة.

## تعديل البيانات اللي بتظهر

البيانات كلها من `prisma/seed.ts`. بعد أي تعديل:

```bash
DATABASE_URL="file:./catalog.db" npx prisma db push --schema=prisma/schema.prisma
DATABASE_URL="file:./catalog.db" npx tsx prisma/seed.ts
```
