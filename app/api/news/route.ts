import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const symbol = (req.nextUrl.searchParams.get("symbol") ?? "GOLDBEES").toUpperCase();
  const now = new Date().toISOString();

  const payload = [
    {
      title: `${symbol}: Analysts discuss short-term trend`,
      summary: `Market participants are closely watching ${symbol} after recent volatility and momentum shifts.`,
      url: `https://finance.yahoo.com/quote/${symbol}`,
      publishedAt: now,
    },
    {
      title: `${symbol}: Trading volume and sentiment update`,
      summary: `Latest commentary highlights volume patterns and potential support/resistance zones.`,
      url: `https://www.google.com/finance/quote/${symbol}:NASDAQ`,
      publishedAt: now,
    },
  ];

  return NextResponse.json(payload);
}
