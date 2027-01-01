// Fill these in from Supabase → Project Settings → API.
// The anon key is safe to ship in the browser; row-level security protects the data.
// Denver Supabase project.
export const SUPABASE_URL = 'https://demo.invalid';  // written by scripts/make-config.js on deploy
export const SUPABASE_ANON_KEY = 'demo';  // written by scripts/make-config.js on deploy

export const GYM_NAME = 'Übergrippen';
export const COMP_NAME = 'Jüggerknots';
// Time zone used to show score-entry open/close times (should match the season setting in Supabase).
export const GYM_TIMEZONE = 'America/Denver';
// Families sign in with their Übergrippen account (My Apps). There's no separate Jüggerknots login.
// Default country code for 10-digit phone numbers.
export const DEFAULT_COUNTRY_CODE = '1';
// Denver school ranking: a school's points = its top N climber scores in each category, added up.
// Shows as a "Schools" tab on each comp's results. Set to 0 to hide it.
export const SCHOOL_TOP_N = 3;
