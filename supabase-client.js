// Supabase configuration
const SUPABASE_URL = 'https://prioqxjtsprdgwzzlpll.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Ukrv2hG8GP8iy1gU_pVlRg_keNnYDne';

// Initialize the Supabase client
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export default supabase;
