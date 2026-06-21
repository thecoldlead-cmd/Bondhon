# 🪢 বন্ধন — Setup ও Deploy গাইড

এটা একটা পূর্ণ social media app (React + Vite + Supabase)। নিচের ধাপগুলো এক এক করে করলেই তোমার নিজের website হিসেবে চালু হয়ে যাবে।

---

## ✅ যা লাগবে
- একটা কম্পিউটার + **Node.js 18+** ইনস্টল করা ([nodejs.org](https://nodejs.org))
- একটা **Supabase** অ্যাকাউন্ট (ফ্রি)
- (deploy-এর জন্য) Vercel/Netlify অথবা তোমার Hostinger VPS

---

## ধাপ ১ — Supabase project খোলো
1. [supabase.com](https://supabase.com) → **Sign in** → **New project**
2. একটা নাম দাও (যেমন `bondhon`), একটা শক্ত database password দাও, region-এ Singapore বেছে নাও (বাংলাদেশের কাছে)।
3. project তৈরি হতে ১-২ মিনিট লাগবে।

## ধাপ ২ — Database টেবিল তৈরি করো
1. বাম পাশে **SQL Editor** → **New query**।
2. `supabase/schema.sql` ফাইলের **পুরো লেখাটা** কপি করে ওখানে পেস্ট করো।
3. **Run** চাপো। "Success" দেখালে সব টেবিল, security rule, storage bucket তৈরি হয়ে গেছে।

> যদি storage bucket নিয়ে এরর দেয়, Dashboard > **Storage** > **New bucket** → নাম `post-images`, **Public** চালু করে দাও। তারপর schema.sql-এর শুধু `create policy "images ..."` লাইনগুলো আবার Run করো।

## ধাপ ৩ — API key নাও
1. Dashboard > **Project Settings** (গিয়ার আইকন) > **API**।
2. দুটো জিনিস কপি করো:
   - **Project URL** (যেমন `https://abcd.supabase.co`)
   - **anon public** key (লম্বা একটা key)

## ধাপ ৪ — কোড চালু করো (লোকালি)
টার্মিনালে এই project ফোল্ডারে গিয়ে:

```bash
npm install
cp .env.example .env
```

এবার `.env` ফাইল খুলে তোমার দুটো মান বসাও:

```
VITE_SUPABASE_URL=https://abcd.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...তোমার key
```

তারপর:

```bash
npm run dev
```

ব্রাউজারে `http://localhost:5173` খুললে **বন্ধন** চলবে। অ্যাকাউন্ট খুলে, পোস্ট করে পরীক্ষা করো।

> **ইমেইল confirmation:** Supabase ডিফল্টে signup-এ ইমেইল ভেরিফাই চায়। টেস্টের সময় বন্ধ করতে: Dashboard > **Authentication** > **Providers** > Email → **Confirm email** অফ করে দাও। (পরে চালু করে দিও।)

## ধাপ ৫ — Deploy (অনলাইনে নেওয়া)

### সহজ উপায় — Vercel (ফ্রি)
1. কোডটা GitHub-এ push করো।
2. [vercel.com](https://vercel.com) → **Import** তোমার repo।
3. **Environment Variables**-এ `VITE_SUPABASE_URL` আর `VITE_SUPABASE_ANON_KEY` যোগ করো।
4. Deploy চাপো — কয়েক সেকেন্ডে লাইভ লিংক পাবে। নিজের domain যোগ করতে পারবে Settings থেকে।

### তোমার Hostinger VPS-এ
```bash
npm run build        # dist/ ফোল্ডার তৈরি হবে
```
`dist/` ফোল্ডারের সব ফাইল VPS-এর web root-এ (যেমন nginx-এর `/var/www/bondhon`) আপলোড করো।
nginx config-এ single-page app fallback যোগ করো:

```
location / {
  try_files $uri $uri/ /index.html;
}
```

---

## 🔐 নিরাপত্তা নিয়ে জরুরি কথা
- **anon key** ফ্রন্টএন্ডে থাকা স্বাভাবিক — এটা public, ভয়ের কিছু নেই। আসল সুরক্ষা দেয় **RLS policy** (schema.sql-এ যেগুলো আছে)।
- কখনো **service_role** key ফ্রন্টএন্ডে বা GitHub-এ রাখবে না।

## 🚀 পরে যা যোগ করা যায়
ভিডিও আপলোড, friend/follow সিস্টেম, notification, real-time chat, profile ছবি — সব এই কাঠামোর উপরেই বানানো যাবে।

প্রশ্ন থাকলে আমাকে বলো, এক এক করে যোগ করে দেব।
