import { useEffect, useMemo, useState } from 'react';
import { getTaxQuoteAction, TaxCategoryKey, TaxQuote } from '../services/V1/actions';

export interface TaxLine {
  category: TaxCategoryKey;
  amount: number;
}

const round2 = (n: number) =>
  Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function useTaxQuote(
  facilityId: number | undefined,
  lines: TaxLine[],
) {
  const linesKey = JSON.stringify(
    lines
      .map(l => ({ category: l.category, amount: round2(l.amount) }))
      .filter(l => l.amount > 0),
  );
  const [quote, setQuote] = useState<TaxQuote | null>(null);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const requestKey = `${facilityId ?? ''}:${linesKey}`;

  useEffect(() => {
    const cleaned: TaxLine[] = JSON.parse(linesKey);
    if (!facilityId || cleaned.length === 0) {
      setQuote(null);
      setSettledKey(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const result = await getTaxQuoteAction(
        facilityId,
        cleaned,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setQuote(result);
        setSettledKey(requestKey);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [facilityId, linesKey, requestKey]);

  const isLoading =
    !!facilityId && linesKey !== '[]' && settledKey !== requestKey;

  return useMemo(() => {
    const taxAmount = quote?.taxAmount ?? 0;
    const included = !!quote?.included && taxAmount > 0;
    return {
      quote,
      isLoading,
      taxAmount,
      included,
      addedTax: included ? 0 : taxAmount,
      includedTax: included ? taxAmount : 0,
    };
  }, [quote, isLoading]);
}
