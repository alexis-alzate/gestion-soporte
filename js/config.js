// Reemplaza estos valores con los de tu proyecto en Supabase:
// Settings → API → Project URL y anon public key
const SUPABASE_URL = 'https://vkwryuqvlfomkoasquah.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_kms3q8rTFF-JbRUdu86lxQ_S-vyrsjO';

const { createClient } = window.supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
