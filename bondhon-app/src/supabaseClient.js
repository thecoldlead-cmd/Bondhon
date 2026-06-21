import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.warn("Supabase env ভেরিয়েবল সেট করা নেই। .env ফাইল ঠিক করো।");
}

export const supabase = createClient(url, anon);
