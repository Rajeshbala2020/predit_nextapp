import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/utils/supabase/server";
import { isValidSymbol, normalizeSymbol } from "@/lib/symbol";

export async function GET() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const uid = user.id;
  const { data, error } = await supabase
    .from("watchlist")
    .select("id, symbol, created_at")
    .eq("user_id", uid)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = data ?? [];
  const symbols = [...new Set(rows.map((r) => r.symbol))];
  if (symbols.length === 0) return NextResponse.json([]);

  const { data: stockRows, error: stockErr } = await supabase
    .from("indian_stocks")
    .select("symbol, exchange, company_name")
    .in("symbol", symbols);

  if (stockErr) return NextResponse.json({ error: stockErr.message }, { status: 500 });

  const best = new Map<string, { company_name: string; exchange: string }>();
  for (const s of stockRows ?? []) {
    const prev = best.get(s.symbol);
    if (!prev || s.exchange === "NSE") {
      best.set(s.symbol, { company_name: s.company_name, exchange: s.exchange });
    }
  }

  const enriched = rows.map((r) => {
    const meta = best.get(r.symbol);
    return {
      ...r,
      company_name: meta?.company_name ?? null,
      exchange: meta?.exchange ?? null,
    };
  });

  return NextResponse.json(enriched);
}

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { symbol?: string };
  const symbol = normalizeSymbol(body.symbol ?? "");
  if (!symbol || !isValidSymbol(symbol)) {
    return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
  }

  const { count, error: countError } = await supabase
    .from("indian_stocks")
    .select("id", { count: "exact", head: true })
    .eq("symbol", symbol);

  if (countError) return NextResponse.json({ error: countError.message }, { status: 500 });
  if (!count) {
    return NextResponse.json({ error: "Symbol not found in Indian listings" }, { status: 404 });
  }

  const { data: existing } = await supabase
    .from("watchlist")
    .select("id, symbol, created_at")
    .eq("user_id", user.id)
    .eq("symbol", symbol)
    .maybeSingle();
  if (existing) return NextResponse.json(existing);

  const { data, error } = await supabase
    .from("watchlist")
    .insert({ user_id: user.id, symbol })
    .select("id, symbol, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const symbol = normalizeSymbol(req.nextUrl.searchParams.get("symbol") ?? "");
  if (!symbol) {
    return NextResponse.json({ error: "symbol query required" }, { status: 400 });
  }

  const { error } = await supabase.from("watchlist").delete().eq("user_id", user.id).eq("symbol", symbol);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
