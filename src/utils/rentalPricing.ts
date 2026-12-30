import type { TFunction } from 'i18next';

export interface RentalPriceTier {
  maxHours: number;
  price: number;
}

export const parseRentalPriceTiers = (raw: any): RentalPriceTier[] => {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .map(x => ({ maxHours: Number(x?.maxHours), price: Number(x?.price) }))
    .filter(
      x =>
        Number.isFinite(x.maxHours) &&
        x.maxHours > 0 &&
        Number.isFinite(x.price) &&
        x.price >= 0,
    )
    .sort((a, b) => a.maxHours - b.maxHours);
};

const fmtHours = (h: number) => Number(h.toFixed(2)).toString();

export const rentalTierLabels = (tiers: RentalPriceTier[], t: TFunction) =>
  tiers.map((tier, i) => {
    const unit = t(tier.maxHours === 1 ? 'rental_unit_hour' : 'rental_unit_hours');
    const upTo = t('rental_tier_up_to', { hours: fmtHours(tier.maxHours), unit });
    if (i === 0) return upTo;
    const from = tiers[i - 1].maxHours + 0.5;
    if (from >= tier.maxHours) return upTo;
    return t('rental_tier_between', {
      from: fmtHours(from),
      to: fmtHours(tier.maxHours),
      unit,
    });
  });

export const findRentalTierPrice = (priceTiers: any, hours: number): number | null => {
  if (!(hours > 0)) return null;
  const tier = parseRentalPriceTiers(priceTiers).find(x => hours <= x.maxHours + 1e-9);
  return tier ? tier.price : null;
};

export const hourlyItemCost = (resource: any, hours: number): number => {
  const tierPrice = findRentalTierPrice(resource?.priceTiers, hours);
  if (tierPrice !== null) return tierPrice;
  return (parseFloat(resource?.cost) || 0) * hours;
};

const fmtMoney = (n: number) => `$${Number(n.toFixed(2))}`;

export const rentalPriceRange = (resource: any): string => {
  const tiers = parseRentalPriceTiers(resource?.priceTiers);
  if (tiers.length === 0) return fmtMoney(parseFloat(resource?.cost) || 0);
  const prices = tiers.map(x => x.price);
  const hourly = parseFloat(resource?.cost);
  if (hourly > 0) prices.push(hourly);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? fmtMoney(min) : `${fmtMoney(min)} - ${fmtMoney(max)}`;
};

export const rentalPriceLabel = (resource: any, hours: number): string => {
  if (parseRentalPriceTiers(resource?.priceTiers).length === 0) {
    return `$${(parseFloat(resource?.cost) || 0).toFixed(2)}/h`;
  }
  if (hours > 0) {
    return `$${hourlyItemCost(resource, hours).toFixed(2)} for ${Number(hours.toFixed(2))}h`;
  }
  return rentalPriceRange(resource);
};
