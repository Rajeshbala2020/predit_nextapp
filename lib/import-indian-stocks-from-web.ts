import { BSE_SCRIP_YF_OVERRIDES } from "@/lib/bse-yahoo-aliases";

/** Fetch NSE/BSE listing CSVs from public mirrors and upsert into `indian_stocks`. */

export type IndianStockUpsertRow = {
  exchange: "NSE" | "BSE";
  symbol: string;
  company_name: string;
  yf_symbol: string;
  series?: string | null;
  date_of_listing?: string | null;
  paid_up_value?: number | null;
  market_lot?: number | null;
  isin_number?: string | null;
  face_value?: number | null;
};

export type ImportIndianStocksResult = {
  nseFetched: boolean;
  bseFetched: boolean;
  nseParsed: number;
  bseParsed: number;
  upserted: number;
  errors: string[];
};

const DEFAULT_NSE_URLS = [
  "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv",
  "https://raw.githubusercontent.com/feroze/YFinance-stock-history/master/EQUITY_L.csv",
];

const DEFAULT_BSE_URLS = [
  "https://raw.githubusercontent.com/kanwalpreet18/canslimTechnical/master/DATA/bseSymbols.csv",
];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      field = "";
      if (row.length > 1 || (row.length === 1 && row[0].trim() !== "")) rows.push(row);
      row = [];
    } else if (c === "\r") {
      /* ignore */
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.length > 1 || (row.length === 1 && row[0].trim() !== "")) rows.push(row);
  return rows;
}

function headerIndex(headerRow: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  headerRow.forEach((h, i) => {
    const key = h.replace(/^\uFEFF/, "").replace(/^"+|"+$/g, "").trim().toLowerCase();
    map[key] = i;
  });
  return map;
}

function numOrNull(v: string): number | null {
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

function cleanStr(v: string): string {
  return v.replace(/^"+|"+$/g, "").trim();
}

export function parseNseEquityCsv(text: string): IndianStockUpsertRow[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const h = headerIndex(rows[0]);
  const symI = h["symbol"];
  const nameI = h["name of company"];
  const seriesI = h["series"] ?? h[" series"];
  const listI = h["date of listing"] ?? h[" date of listing"];
  const paidI = h["paid up value"] ?? h[" paid up value"];
  const lotI = h["market lot"] ?? h[" market lot"];
  const isinI = h["isin number"] ?? h[" isin number"];
  const faceI = h["face value"] ?? h[" face value"];
  if (symI === undefined || nameI === undefined) return [];

  const out: IndianStockUpsertRow[] = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    if (cols.length < Math.max(symI, nameI) + 1) continue;
    const symbol = cleanStr(cols[symI] ?? "").toUpperCase();
    if (!symbol) continue;
    const series = seriesI !== undefined ? cleanStr(cols[seriesI] ?? "") : "EQ";
    if (series && series !== "EQ" && series !== "BE") continue;
    const company = cleanStr(cols[nameI] ?? "");
    if (!company) continue;
    out.push({
      exchange: "NSE",
      symbol,
      company_name: company,
      yf_symbol: `${symbol}.NS`,
      series: series || "EQ",
      date_of_listing: listI !== undefined ? cleanStr(cols[listI] ?? "") || null : null,
      paid_up_value: paidI !== undefined ? numOrNull(cols[paidI] ?? "") : null,
      market_lot: lotI !== undefined ? numOrNull(cols[lotI] ?? "") : null,
      isin_number: isinI !== undefined ? cleanStr(cols[isinI] ?? "") || null : null,
      face_value: faceI !== undefined ? numOrNull(cols[faceI] ?? "") : null,
    });
  }
  return out;
}

export function parseBseSymbolsCsv(text: string): IndianStockUpsertRow[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const h = headerIndex(rows[0]);
  const codeI = h["security code"];
  const idI = h["security id"];
  const nameI = h["security name"];
  const statusI = h["status"];
  const groupI = h["group"];
  const faceI = h["face value"];
  const isinI = h["isin no"] ?? h["isin no."] ?? h["isin"];
  if (codeI === undefined || idI === undefined || nameI === undefined) return [];

  const out: IndianStockUpsertRow[] = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    if (cols.length < Math.max(codeI, nameI, idI) + 1) continue;
    const status = statusI !== undefined ? cleanStr(cols[statusI] ?? "") : "Active";
    if (status && status.toLowerCase() !== "active") continue;
    const code = cleanStr(cols[codeI] ?? "");
    const secId = cleanStr(cols[idI] ?? "").toUpperCase();
    const company = cleanStr(cols[nameI] ?? "");
    if (!code || !secId || !company) continue;
    const instrument = h["instrument"] !== undefined ? cleanStr(cols[h["instrument"]] ?? "") : "Equity";
    if (instrument && instrument.toLowerCase() !== "equity") continue;

    const yf_symbol = BSE_SCRIP_YF_OVERRIDES[code] ?? `${code}.BO`;
    out.push({
      exchange: "BSE",
      symbol: secId,
      company_name: company,
      yf_symbol,
      series: groupI !== undefined ? cleanStr(cols[groupI] ?? "") || null : null,
      face_value: faceI !== undefined ? numOrNull(cols[faceI] ?? "") : null,
      isin_number: isinI !== undefined ? cleanStr(cols[isinI] ?? "") || null : null,
    });
    out.push({
      exchange: "BSE",
      symbol: code,
      company_name: company,
      yf_symbol,
      series: groupI !== undefined ? cleanStr(cols[groupI] ?? "") || null : null,
      face_value: faceI !== undefined ? numOrNull(cols[faceI] ?? "") : null,
      isin_number: isinI !== undefined ? cleanStr(cols[isinI] ?? "") || null : null,
    });
  }
  return out;
}

async function fetchFirstOk(urls: string[], errors: string[]): Promise<string | null> {
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/csv,text/plain,*/*",
        },
      });
      if (!res.ok) {
        errors.push(`${url} -> ${res.status}`);
        continue;
      }
      return await res.text();
    } catch (e) {
      errors.push(`${url} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return null;
}

export async function importIndianStocksFromWeb(input: {
  nseUrls?: string[];
  bseUrls?: string[];
  dryRun?: boolean;
  upsertBatch: (rows: IndianStockUpsertRow[]) => Promise<{ error?: string }>;
}): Promise<ImportIndianStocksResult> {
  const errors: string[] = [];
  const nseUrls = [...(input.nseUrls ?? []), ...DEFAULT_NSE_URLS];
  const bseUrls = [...(input.bseUrls ?? []), ...DEFAULT_BSE_URLS];

  const nseText = await fetchFirstOk(nseUrls, errors);
  const bseText = await fetchFirstOk(bseUrls, errors);

  const nseRows = nseText ? parseNseEquityCsv(nseText) : [];
  const bseRows = bseText ? parseBseSymbolsCsv(bseText) : [];

  const merged = new Map<string, IndianStockUpsertRow>();
  for (const row of [...nseRows, ...bseRows]) {
    const key = `${row.exchange}:${row.symbol}`;
    merged.set(key, row);
  }
  const all = Array.from(merged.values());

  let upserted = 0;
  if (!input.dryRun && all.length > 0) {
    const chunk = 400;
    for (let i = 0; i < all.length; i += chunk) {
      const slice = all.slice(i, i + chunk);
      const { error } = await input.upsertBatch(slice);
      if (error) {
        errors.push(`Upsert batch ${i}-${i + slice.length}: ${error}`);
        break;
      }
      upserted += slice.length;
    }
  }

  return {
    nseFetched: Boolean(nseText),
    bseFetched: Boolean(bseText),
    nseParsed: nseRows.length,
    bseParsed: bseRows.length,
    upserted: input.dryRun ? 0 : upserted,
    errors,
  };
}
