// - costPrice (buyPrice) = cost per purchased pack of size `packSize`
// - sellingPrice (MRP)   = retail price per 1 sellable base unit
// - stock (quantity)     = total sellable base units

export const roundMoney = (value) => Number((Number(value) || 0).toFixed(2));

export const effectivePackSize = (packSize) => {
  const parsed = Number.parseInt(packSize, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

export const toSellableUnits = (packQuantity, packSize = 1) => {
  const qty = Number(packQuantity) || 0;
  return Number((qty * effectivePackSize(packSize)).toFixed(3));
};

export const unitCost = (costPrice, packSize = 1) => {
  const safeCost = Math.max(0, Number(costPrice) || 0);
  return roundMoney(safeCost / effectivePackSize(packSize));
};

export const stockBuyValue = (costPrice, stockUnits, packSize = 1) => {
  const safeCost = Math.max(0, Number(costPrice) || 0);
  const safeUnits = Math.max(0, Number(stockUnits) || 0);
  return roundMoney((safeCost * safeUnits) / effectivePackSize(packSize));
};

export const stockRetailValue = (sellingPrice, stockUnits) => {
  const safeSell = Math.max(0, Number(sellingPrice) || 0);
  const safeUnits = Math.max(0, Number(stockUnits) || 0);
  return roundMoney(safeSell * safeUnits);
};

export const stockMarginPotential = (
  costPrice,
  sellingPrice,
  stockUnits,
  packSize = 1
) =>
  roundMoney(
    stockRetailValue(sellingPrice, stockUnits) -
    stockBuyValue(costPrice, stockUnits, packSize)
  );

export const unitProfitMargin = (costPrice, sellingPrice, packSize = 1) =>
  roundMoney((Number(sellingPrice) || 0) - unitCost(costPrice, packSize));

export const purchaseLineSubTotal = (
  costPrice,
  purchasedBilledQty,
  discountPercent = 0
) => {
  const safeCost = Math.max(0, Number(costPrice) || 0);
  const safeQty = Math.max(0, Number(purchasedBilledQty) || 0);
  const clampedDiscount = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const multiplier = (100 - clampedDiscount) / 100;
  return roundMoney(safeCost * safeQty * multiplier);
};

export const formatStockBreakdown = (stockUnits, packSize = 1) => {
  const units = Number(stockUnits) || 0;
  const perPack = effectivePackSize(packSize);
  if (perPack <= 1 || units <= 0) {
    return `${units} units`;
  }
  const fullPacks = Math.floor(units / perPack);
  const looseUnits = Number((units - fullPacks * perPack).toFixed(3));
  const packWord = fullPacks === 1 ? 'pack' : 'packs';
  if (looseUnits <= 0) {
    return `${units} units (${fullPacks} ${packWord})`;
  }
  return `${units} units (${fullPacks} ${packWord} + ${looseUnits})`;
};
