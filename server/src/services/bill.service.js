import mongoose from 'mongoose';
import Bill from '../models/Bill.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { consumeBatchesFifo } from './inventory.service.js';
import { unitCost } from '../utils/stockValuation.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const roundMoney = (value) => Number((Number(value) || 0).toFixed(2));

const getPeriodStartDate = (period) => {
  const now = new Date();
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (period === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - 6);
    return start;
  }
  if (period === 'month') {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return null;
};

const generateBillNumber = async (ownerId) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `KP-${y}${m}${d}-`;

  const latestToday = await Bill.findOne({
    owner: ownerId,
    billNumber: { $regex: `^${prefix}` },
  })
    .sort({ billNumber: -1 })
    .select('billNumber')
    .lean();

  let nextSeq = 1;
  if (latestToday?.billNumber) {
    const suffix = Number.parseInt(latestToday.billNumber.slice(prefix.length), 10);
    if (Number.isFinite(suffix) && suffix > 0) {
      nextSeq = suffix + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
};

const buildSalesSummary = (bills) => {
  const todayStart = getPeriodStartDate('today').getTime();

  let totalRevenue = 0;
  let totalProfit = 0;
  let billCount = 0;
  let voidedCount = 0;
  let itemsSold = 0;
  let todayRevenue = 0;
  let todayBills = 0;

  for (const bill of bills) {
    if (bill.status === 'voided') {
      voidedCount += 1;
      continue;
    }

    billCount += 1;
    const billTotal = Number(bill.total) || 0;
    const billProfit = Number(bill.profit) || 0;
    totalRevenue += billTotal;
    totalProfit += billProfit;

    for (const item of bill.items || []) {
      itemsSold += Number(item.qty) || 0;
    }

    const createdMs = new Date(bill.createdAt).getTime();
    if (createdMs >= todayStart) {
      todayRevenue += billTotal;
      todayBills += 1;
    }
  }

  return {
    totalRevenue: roundMoney(totalRevenue),
    totalProfit: roundMoney(totalProfit),
    billCount,
    voidedCount,
    itemsSold: Number(itemsSold.toFixed(3)),
    todayRevenue: roundMoney(todayRevenue),
    todayBills,
  };
};

export const createBill = async (ownerId, payload) => {
  const rawItems = payload.items || [];

  // Resolve matching inventory products so we can snapshot costPrice & deduct stock
  const productIds = rawItems
    .map((i) => i.productId || i.product)
    .filter((id) => id && mongoose.Types.ObjectId.isValid(id));
  const barcodes = rawItems
    .map((i) => (i.barcode ? String(i.barcode).trim() : ''))
    .filter(Boolean);

  const lookupOr = [];
  if (productIds.length > 0) lookupOr.push({ _id: { $in: productIds } });
  if (barcodes.length > 0) lookupOr.push({ barcode: { $in: barcodes } });

  const matchedProducts =
    lookupOr.length > 0
      ? await Product.find({ owner: ownerId, isActive: true, $or: lookupOr })
      : [];

  const productById = new Map(matchedProducts.map((p) => [p._id.toString(), p]));
  const productByBarcode = new Map(
    matchedProducts.filter((p) => p.barcode).map((p) => [p.barcode, p])
  );

  const stockDeductions = new Map();
  let subtotal = 0;
  let totalCost = 0;

  const normalizedItems = rawItems.map((item) => {
    const qty = Number(item.qty);
    const unitPrice = roundMoney(item.unitPrice);
    const barcode = item.barcode ? String(item.barcode).trim() : '';
    const refId = item.productId || item.product;

    const matched =
      (refId && productById.get(String(refId))) ||
      (barcode && productByBarcode.get(barcode)) ||
      null;

    const costPrice = matched
      ? unitCost(matched.costPrice, matched.packSize)
      : roundMoney(item.costPrice || 0);
    const lineTotal = roundMoney(qty * unitPrice);

    subtotal += lineTotal;
    totalCost += roundMoney(qty * costPrice);

    if (matched) {
      const key = matched._id.toString();
      stockDeductions.set(key, (stockDeductions.get(key) || 0) + qty);
    }

    return {
      product: matched ? matched._id : null,
      barcode,
      name: item.name.trim(),
      unit: item.unit?.trim() || matched?.unit || 'pcs',
      qty,
      unitPrice,
      costPrice,
      lineTotal,
    };
  });

  subtotal = roundMoney(subtotal);
  totalCost = roundMoney(totalCost);

  const discount = Math.min(subtotal, roundMoney(payload.discount || 0));
  const total = roundMoney(Math.max(0, subtotal - discount));
  const profit = roundMoney(total - totalCost);

  const paymentMethod = String(payload.paymentMethod || 'cash').toLowerCase();
  const cashReceived =
    paymentMethod === 'cash'
      ? roundMoney(
          payload.cashReceived !== undefined && payload.cashReceived !== ''
            ? payload.cashReceived
            : total
        )
      : total;
  const changeAmount =
    paymentMethod === 'cash' ? roundMoney(Math.max(0, cashReceived - total)) : 0;

  const billNumber = await generateBillNumber(ownerId);

  const bill = await Bill.create({
    owner: ownerId,
    billNumber,
    items: normalizedItems,
    subtotal,
    discount,
    total,
    totalCost,
    profit,
    paymentMethod,
    cashReceived,
    changeAmount,
    customerName: payload.customerName?.trim() || '',
    customerPhone: payload.customerPhone?.trim() || '',
    note: payload.note?.trim() || '',
    status: 'completed',
  });

  // Deduct stock & FIFO batches for linked inventory items (clamped at 0 so checkout never fails)
  if (stockDeductions.size > 0) {
    await Promise.all(
      Array.from(stockDeductions.entries()).map(async ([prodId, deductQty]) => {
        const product = productById.get(prodId);
        if (!product) return;
        await consumeBatchesFifo(ownerId, product, deductQty);
        const nextStock = Math.max(
          0,
          Number((Number(product.stock || 0) - deductQty).toFixed(3))
        );
        await Product.updateOne(
          { _id: prodId, owner: ownerId },
          { $set: { stock: nextStock } }
        );
      })
    );
  }

  return bill;
};

export const listBills = async (
  ownerId,
  { search, period = 'all', paymentMethod = 'all', status = 'all', limit = 100 } = {}
) => {
  const periodQuery = { owner: ownerId };
  const startDate = getPeriodStartDate(period);
  if (startDate) {
    periodQuery.createdAt = { $gte: startDate };
  }

  const periodBills = await Bill.find(periodQuery).lean();
  const summary = buildSalesSummary(periodBills);

  const query = { ...periodQuery };

  if (paymentMethod && paymentMethod !== 'all') {
    query.paymentMethod = String(paymentMethod).toLowerCase();
  }

  if (status && status !== 'all') {
    query.status = String(status).toLowerCase();
  }

  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    query.$or = [
      { billNumber: regex },
      { customerName: regex },
      { customerPhone: regex },
      { 'items.name': regex },
      { 'items.barcode': regex },
    ];
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 250);

  const bills = await Bill.find(query)
    .sort({ createdAt: -1 })
    .limit(safeLimit);

  return {
    bills,
    summary,
  };
};

export const getBillById = async (ownerId, billId) => {
  const bill = await Bill.findOne({ _id: billId, owner: ownerId });
  if (!bill) {
    throw new ApiError(404, 'This bill could not be found.');
  }
  return bill;
};

const restoreBillStock = async (ownerId, bill) => {
  const restorations = new Map();
  for (const item of bill.items || []) {
    if (item.product) {
      const key = item.product.toString();
      restorations.set(key, (restorations.get(key) || 0) + Number(item.qty || 0));
    }
  }

  if (restorations.size === 0) return;

  await Promise.all(
    Array.from(restorations.entries()).map(([prodId, qty]) =>
      Product.updateOne(
        { _id: prodId, owner: ownerId },
        { $inc: { stock: qty } }
      )
    )
  );
};

export const voidBill = async (ownerId, billId) => {
  const bill = await Bill.findOne({ _id: billId, owner: ownerId });
  if (!bill) {
    throw new ApiError(404, 'This bill could not be found.');
  }

  if (bill.status === 'voided') {
    throw new ApiError(400, 'This bill has already been cancelled.');
  }

  bill.status = 'voided';
  bill.voidedAt = new Date();
  await bill.save();

  await restoreBillStock(ownerId, bill);

  return bill;
};

export const deleteBill = async (ownerId, billId) => {
  const bill = await Bill.findOne({ _id: billId, owner: ownerId });
  if (!bill) {
    throw new ApiError(404, 'This bill could not be found.');
  }

  if (bill.status !== 'voided') {
    await restoreBillStock(ownerId, bill);
  }

  await Bill.deleteOne({ _id: bill._id, owner: ownerId });
  return bill;
};
