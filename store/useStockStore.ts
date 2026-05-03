"use client";

import { create } from "zustand";

interface StockStore {
  symbol: string;
  setSymbol: (symbol: string) => void;
  toastMessage: string | null;
  setToastMessage: (msg: string | null) => void;
}

export const useStockStore = create<StockStore>((set) => ({
  symbol: "GOLDBEES",
  setSymbol: (symbol) => set({ symbol: symbol.toUpperCase() }),
  toastMessage: null,
  setToastMessage: (msg) => set({ toastMessage: msg }),
}));
