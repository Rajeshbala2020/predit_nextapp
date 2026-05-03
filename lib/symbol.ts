const SYMBOL_REGEX = /^[A-Z0-9.-]{1,10}$/;

export function normalizeSymbol(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidSymbol(symbol: string): boolean {
  return SYMBOL_REGEX.test(symbol);
}

export function sanitizeSymbolInput(input: string): string {
  return normalizeSymbol(input).replace(/[^A-Z0-9.-]/g, "").slice(0, 10);
}

/** For Indian stock search: allow company names (spaces, punctuation). Strips ilike wildcards. */
export function sanitizeIndianStockSearchQuery(input: string): string {
  return input
    .trim()
    .replace(/[%_]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 80);
}
