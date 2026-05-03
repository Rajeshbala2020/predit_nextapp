import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { importIndianStocksFromWeb } from "@/lib/import-indian-stocks-from-web";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const importSecret = process.env.IMPORT_INDIAN_STOCKS_SECRET;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * POST /api/import-indian-stocks
 * Headers: x-import-secret: <IMPORT_INDIAN_STOCKS_SECRET>
 * Query: dryRun=1 (optional) — parse only, no DB writes
 *
 * Fetches NSE + BSE listing CSVs from public mirrors and upserts into `indian_stocks`.
 * Prefer `SUPABASE_SERVICE_ROLE_KEY` in env for large bulk upserts (bypasses RLS).
 */
export async function POST(req: NextRequest) {
  if (!importSecret) {
    return NextResponse.json(
      { error: "Set IMPORT_INDIAN_STOCKS_SECRET in the server environment to enable import." },
      { status: 503 },
    );
  }
  const headerSecret = req.headers.get("x-import-secret");
  if (headerSecret !== importSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!supabaseUrl) {
    return NextResponse.json({ error: "Missing NEXT_PUBLIC_SUPABASE_URL" }, { status: 500 });
  }

  const key = serviceKey ?? publishableKey;
  if (!key) {
    return NextResponse.json({ error: "Missing Supabase key (service or publishable/anon)" }, { status: 500 });
  }

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  const nseUrl = process.env.IMPORT_NSE_CSV_URL;
  const bseUrl = process.env.IMPORT_BSE_CSV_URL;

  const supabase = createClient(supabaseUrl, key);

  const result = await importIndianStocksFromWeb({
    nseUrls: nseUrl ? [nseUrl] : [],
    bseUrls: bseUrl ? [bseUrl] : [],
    dryRun,
    upsertBatch: async (rows) => {
      const { error } = await supabase.from("indian_stocks").upsert(rows, { onConflict: "exchange,symbol" });
      return { error: error?.message };
    },
  });

  return NextResponse.json(result);
}
