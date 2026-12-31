// Fill these in from Supabase → Project Settings → API.
// The anon key is safe to ship in the browser; row-level security protects the data.
// Denver Supabase project.
export const SUPABASE_URL = 'https://demo.invalid';  // written by scripts/make-config.js on deploy
export const SUPABASE_ANON_KEY = 'demo';  // written by scripts/make-config.js on deploy

export const GYM_NAME = 'Übergrippen';
export const COMP_NAME = 'Jüggerknots';
// Time zone used to show score-entry open/close times (should match the season setting in Supabase).
export const GYM_TIMEZONE = 'America/Denver';
// Login style:
//   'email_phone'  staff create accounts in Supabase ahead of time; families log in with
//                  their email + phone number (phone = password, 10 digits). No emails sent.
//   'code'         families sign themselves up with a code (settings below).
export const LOGIN_MODE = 'email_phone';
// Let families create their own account (email + phone) as well as using ones staff made.
// Needs "Allow new users to sign up" ON in Supabase (see README).
export const ALLOW_SIGNUP = true;
// Code login settings (only used when LOGIN_MODE = 'code'):
//   ['email']           6-digit code sent by email (free with Resend; see README)
//   ['email', 'phone']  let families choose email or text message (texts need Twilio)
//   ['phone']           text message code only
export const LOGIN_METHODS = ['email'];
// Optional "Continue with Google" button. Off. (Needs Google set up in Supabase first.)
export const GOOGLE_LOGIN = false;
// Code length; must match Supabase → Authentication → Providers (Email OTP length).
export const OTP_LENGTH = 6;
// Default country code added to 10-digit phone numbers (text login only).
export const DEFAULT_COUNTRY_CODE = '1';
// Denver school ranking: a school's points = its top N climber scores in each category, added up.
// Shows as a "Schools" tab on each comp's results. Set to 0 to hide it.
export const SCHOOL_TOP_N = 3;
