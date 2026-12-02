const SUPABASE_URL = "https://mhmlyqxmydjclkazggfl.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7hPZbWz6qxPEZS8mPjfZ6w_82ggxtIb";

window.vivaSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
