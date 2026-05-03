import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function GET(req: NextRequest) {
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Missing Supabase env variables" }, { status: 500 });
  }

  const rawQ = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const q = rawQ.replace(/[%_]/g, "").replace(/\s+/g, " ").slice(0, 80) || undefined;
  const exchange = (req.nextUrl.searchParams.get("exchange") ?? "NSE").toUpperCase();
  const searchBoth = exchange === "ALL";
  if (!searchBoth && exchange !== "NSE" && exchange !== "BSE") {
    return NextResponse.json({ error: "exchange must be NSE, BSE, or ALL" }, { status: 400 });
  }
  const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "50");
  const offsetParam = Number(req.nextUrl.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 500) : 50;
  const offset = Number.isFinite(offsetParam) ? Math.max(offsetParam, 0) : 0;

  const supabase = createClient(supabaseUrl, supabaseKey);
  let query = supabase
    .from("indian_stocks")
    .select(
      "id, exchange, symbol, company_name, series, date_of_listing, paid_up_value, market_lot, isin_number, face_value, yf_symbol",
    )
    .order("symbol", { ascending: true })
    .range(offset, offset + limit - 1);

  if (!searchBoth) {
    query = query.eq("exchange", exchange);
  }

  if (q) {
    query = query.or(`symbol.ilike.%${q}%,company_name.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}
