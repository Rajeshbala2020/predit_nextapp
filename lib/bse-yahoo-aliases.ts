/**
 * BSE numeric security codes where Yahoo has no usable `${code}.BO` series but the same
 * company trades under another symbol (usually NSE `.NS`).
 */
export const BSE_SCRIP_YF_OVERRIDES: Readonly<Record<string, string>> = {
  "532939": "RPOWER.NS", // Reliance Power Ltd
};
