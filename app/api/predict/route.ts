import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { BSE_SCRIP_YF_OVERRIDES } from "@/lib/bse-yahoo-aliases";
import { resolveIndianStockBySymbol, tryPersistResolvedIndianStock } from "@/lib/resolve-indian-stock";
import { isValidSymbol, normalizeSymbol } from "@/lib/symbol";
import { createServiceRoleClient } from "@/lib/supabase-service";
import { createClient } from "@/utils/supabase/server";
import { createClient as createAnonClient } from "@supabase/supabase-js";

const ML_SERVICE_URL = process.env.ML_SERVICE_URL ?? "http://localhost:8000";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function getAnonSupabase() {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return createAnonClient(supabaseUrl, supabaseAnonKey);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { symbol?: string };
    const symbol = normalizeSymbol(body.symbol ?? "");

    if (!symbol) {
      return NextResponse.json({ error: "symbol is required" }, { status: 400 });
    }
    if (!isValidSymbol(symbol)) {
      return NextResponse.json({ error: "Invalid symbol format" }, { status: 400 });
    }
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: "Missing Supabase env variables" }, { status: 500 });
    }

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    const isNumericBse = /^\d{5,7}$/.test(symbol);
    let stockRow = null as { yf_symbol: string | null } | null;
    if (isNumericBse) {
      const r = await supabase.from("indian_stocks").select("yf_symbol").eq("symbol", symbol).eq("exchange", "BSE").maybeSingle();
      stockRow = r.data;
    } else {
      const nse = await supabase.from("indian_stocks").select("yf_symbol").eq("symbol", symbol).eq("exchange", "NSE").maybeSingle();
      stockRow = nse.data;
      if (!stockRow) {
        const bse = await supabase.from("indian_stocks").select("yf_symbol").eq("symbol", symbol).eq("exchange", "BSE").maybeSingle();
        stockRow = bse.data;
      }
    }
    const bseYfOverride = isNumericBse ? BSE_SCRIP_YF_OVERRIDES[symbol] : undefined;
    let mlSymbol =
      bseYfOverride ?? stockRow?.yf_symbol ?? (isNumericBse ? `${symbol}.BO` : `${symbol}.NS`);
    if (!stockRow?.yf_symbol && !bseYfOverride) {
      const resolved = await resolveIndianStockBySymbol(symbol);
      if (resolved) {
        mlSymbol = resolved.yf_symbol;
        void tryPersistResolvedIndianStock(supabase, resolved);
      }
    }

    let predictionRes: Response | null = null;
    try {
      predictionRes = await fetch(`${ML_SERVICE_URL}/predict-and-store`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: mlSymbol }),
        cache: "no-store",
      });
    } catch {
      predictionRes = null;
    }

    if (!predictionRes || predictionRes.status === 503 || predictionRes.status === 404) {
      try {
        predictionRes = await fetch(`${ML_SERVICE_URL}/predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol: mlSymbol }),
          cache: "no-store",
        });
      } catch {
        return NextResponse.json(
          { error: `ML service unreachable at ${ML_SERVICE_URL}. Start the ml-service first.` },
          { status: 502 },
        );
      }
    }

    if (!predictionRes.ok) {
      const text = await predictionRes.text();
      let message = text;
      try {
        const parsed = JSON.parse(text) as { detail?: unknown };
        if (typeof parsed.detail === "string") message = parsed.detail;
        else if (Array.isArray(parsed.detail))
          message = parsed.detail.map((d) => (typeof d === "object" && d && "msg" in d ? String((d as { msg: string }).msg) : String(d))).join("; ");
      } catch {
        /* keep raw text */
      }
      const status = predictionRes.status === 422 ? 422 : 502;
      return NextResponse.json({ error: status === 422 ? message : `ML service failed: ${message}` }, { status });
    }

    const prediction = (await predictionRes.json()) as {
      symbol: string;
      prediction: "UP" | "DOWN";
      confidence: number;
    };
    let finalPrediction = prediction.prediction;
    let finalConfidence = prediction.confidence;

    try {
      const insightsRes = await fetch(
        `${req.nextUrl.origin}/api/indian-stock-insights?symbol=${encodeURIComponent(symbol)}`,
        { cache: "no-store" },
      );
      if (insightsRes.ok) {
        const insights = (await insightsRes.json()) as {
          nextDayDirection?: "UP" | "DOWN";
          confidence?: number;
          newsSentimentScore?: number;
          trendScore?: number;
          newsQualityLabel?: "LOW" | "MEDIUM" | "HIGH";
        };
        const ensemble = blendMlAndNewsTrend({
          mlPrediction: prediction.prediction,
          mlConfidence: prediction.confidence,
          newsTrendPrediction: insights.nextDayDirection,
          newsTrendConfidence: insights.confidence,
          newsSentimentScore: insights.newsSentimentScore,
          trendScore: insights.trendScore,
          newsQualityLabel: insights.newsQualityLabel,
        });
        finalPrediction = ensemble.prediction;
        finalConfidence = ensemble.confidence;
      }
    } catch {
      // Keep ML-only output if insights are temporarily unavailable.
    }

    let predictionRow: Record<string, unknown> | null = null;
    const insertResult = await supabase
      .from("predictions")
      .insert({
        symbol,
        prediction: finalPrediction,
        confidence: finalConfidence,
      })
      .select("*")
      .single();

    if (insertResult.error) {
      const anon = getAnonSupabase();
      if (!anon) {
        return NextResponse.json({ error: insertResult.error.message }, { status: 500 });
      }
      const retry = await anon
        .from("predictions")
        .insert({
          symbol,
          prediction: finalPrediction,
          confidence: finalConfidence,
        })
        .select("*")
        .single();
      if (retry.error) {
        return NextResponse.json({ error: retry.error.message }, { status: 500 });
      }
      predictionRow = retry.data as Record<string, unknown>;
    } else {
      predictionRow = insertResult.data as Record<string, unknown>;
    }

    const { data: lastTwo } = await supabase
      .from("predictions")
      .select("prediction, confidence")
      .eq("symbol", symbol)
      .order("created_at", { ascending: false })
      .limit(2);

    const previous = lastTwo?.[1];
    const previousPrediction = previous?.prediction as string | undefined;
    const previousConfidence = typeof previous?.confidence === "number" ? previous.confidence : undefined;

    const highChance = finalConfidence >= 80;
    const lowChance = finalConfidence <= 60;
    const directionFlip =
      typeof previousPrediction === "string" && previousPrediction !== finalPrediction;
    const confidenceSwing =
      previousConfidence !== undefined && Math.abs(finalConfidence - previousConfidence) >= 10;

    const shouldNotifyWatchers = directionFlip || highChance || lowChance || confidenceSwing;

    if (shouldNotifyWatchers) {
      const message = `${symbol} forecast ${finalPrediction} at ${finalConfidence.toFixed(1)}%${
        directionFlip ? " (direction changed)" : highChance ? " (high conviction)" : lowChance ? " (lower conviction)" : ""
      }`;

      const service = createServiceRoleClient();
      if (service) {
        const { data: rows } = await service.from("watchlist").select("user_id").eq("symbol", symbol);
        const userIds = [...new Set((rows ?? []).map((r) => r.user_id as string))];
        if (userIds.length > 0) {
          const payload = userIds.map((user_id) => ({
            user_id,
            symbol,
            message,
            is_read: false,
          }));
          await service.from("notifications").insert(payload);
        }
      }
    }

    return NextResponse.json(predictionRow);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function blendMlAndNewsTrend(input: {
  mlPrediction: "UP" | "DOWN";
  mlConfidence: number;
  newsTrendPrediction?: "UP" | "DOWN";
  newsTrendConfidence?: number;
  newsSentimentScore?: number;
  trendScore?: number;
  newsQualityLabel?: "LOW" | "MEDIUM" | "HIGH";
}): { prediction: "UP" | "DOWN"; confidence: number } {
  const sentiment = input.newsSentimentScore ?? 0;
  const trend = input.trendScore ?? 0;
  const qualityWeight =
    input.newsQualityLabel === "HIGH" ? 1 : input.newsQualityLabel === "MEDIUM" ? 0.7 : 0.35;
  const signalStrength = Math.min(1, Math.abs(sentiment + trend) / 8) * qualityWeight;

  if (!input.newsTrendPrediction || !input.newsTrendConfidence) {
    return { prediction: input.mlPrediction, confidence: roundConf(input.mlConfidence) };
  }

  if (input.mlPrediction === input.newsTrendPrediction) {
    return {
      prediction: input.mlPrediction,
      confidence: roundConf(input.mlConfidence + 4 + signalStrength * 4),
    };
  }

  const mlScore = input.mlConfidence;
  const newsScore = input.newsTrendConfidence * qualityWeight + signalStrength * 6;
  if (newsScore > mlScore + 5) {
    return { prediction: input.newsTrendPrediction, confidence: roundConf((newsScore + mlScore) / 2) };
  }
  const cautiousPenalty = input.newsQualityLabel === "LOW" ? 3 : input.newsQualityLabel === "MEDIUM" ? 1.5 : 0.5;
  return { prediction: input.mlPrediction, confidence: roundConf(mlScore - cautiousPenalty + signalStrength * 2) };
}

function roundConf(value: number): number {
  return Number(Math.min(95, Math.max(50, value)).toFixed(2));
}
