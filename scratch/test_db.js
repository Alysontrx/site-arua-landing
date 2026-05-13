const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://prioqxjtsprdgwzzlpll.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Ukrv2hG8GP8iy1gU_pVlRg_keNnYDne';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function test() {
    console.log("Testing connection...");
    const { data, error } = await supabase.from('Branch').select('*');
    if (error) {
        console.error("Connection Error:", error);
    } else {
        console.log("Branches found:", data);
    }
}

test();
