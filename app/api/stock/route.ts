import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isValidSymbol, normalizeSymbol } from "@/lib/symbol";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function GET(req: NextRequest) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ error: "Missing Supabase env variables" }, { status: 500 });
  }

  const rawSymbol = req.nextUrl.searchParams.get("symbol");
  const symbol = rawSymbol ? normalizeSymbol(rawSymbol) : undefined;
  if (symbol && !isValidSymbol(symbol)) {
    return NextResponse.json({ error: "Invalid symbol format" }, { status: 400 });
  }

  const parsedLimit = Number(req.nextUrl.searchParams.get("limit") ?? "30");
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 30;

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  let query = supabase.from("predictions").select("*").order("created_at", { ascending: false }).limit(limit);
  if (symbol) query = query.eq("symbol", symbol);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}
