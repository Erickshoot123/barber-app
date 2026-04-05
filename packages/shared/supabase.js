import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
	process.env.SUPABASE_URL ||
	process.env.VITE_SUPABASE_URL ||
	process.env.EXPO_PUBLIC_SUPABASE_URL;

const SUPABASE_ANON_KEY =
	process.env.SUPABASE_ANON_KEY ||
	process.env.VITE_SUPABASE_ANON_KEY ||
	process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
	console.warn(
		"Supabase no esta configurado. Define SUPABASE_URL y SUPABASE_ANON_KEY en tu .env"
	);
}

export const supabase =
	SUPABASE_URL && SUPABASE_ANON_KEY
		? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
		: null;
