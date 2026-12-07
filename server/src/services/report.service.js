import Bill from '../models/Bill.js';
import Product from '../models/Product.js';
import { stockBuyValue, stockRetailValue } from '../utils/stockValuation.js';

const roundMoney = (value) => Number((Number(value) || 0).toFixed(2));

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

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
  if (period === 'year') {
    return new Date(now.getFullYear(), 0, 1);
  }
  return null;
};

const formatLocalDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const buildTrendBuckets = (period, completedBills) => {
  const now = new Date();
  const buckets = [];
  const bucketMap = new Map();

  if (period === 'today') {
    // 6 clean 4-hour blocks across the day (00..23)
    const slots = [
      { key: '0', label: '12a-4a', start: 0, end: 3 },
      { key: '1', label: '4a-8a', start: 4, end: 7 },
      { key: '2', label: '8a-12p', start: 8, end: 11 },
      { key: '3', label: '12p-4p', start: 12, end: 15 },
      { key: '4', label: '4p-8p', start: 16, end: 19 },
      { key: '5', label: '8p-12a', start: 20, end: 23 },
    ];
    for (const s of slots) {
      const b = { key: s.key, label: s.label, revenue: 0, profit: 0, bills: 0 };
      buckets.push(b);
      bucketMap.set(s.key, b);
    }

    for (const bill of completedBills) {
      const h = new Date(bill.createdAt).getHours();
      const idx = String(Math.floor(h / 4));
      const b = bucketMap.get(idx);
      if (b) {
        b.revenue += Number(bill.total) || 0;
        b.profit += Number(bill.profit) || 0;
        b.bills += 1;
      }
    }
  } else if (period === 'week') {
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = formatLocalDateKey(d);
      const b = {
        key,
        label: DAY_LABELS[d.getDay()],
        revenue: 0,
        profit: 0,
        bills: 0,
      };
      buckets.push(b);
      bucketMap.set(key, b);
    }

    for (const bill of completedBills) {
      const key = formatLocalDateKey(new Date(bill.createdAt));
      const b = bucketMap.get(key);
      if (b) {
        b.revenue += Number(bill.total) || 0;
        b.profit += Number(bill.profit) || 0;
        b.bills += 1;
      }
    }
  } else if (period === 'month') {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const weekCount = Math.ceil(daysInMonth / 7);
    for (let w = 1; w <= weekCount; w += 1) {
      const key = `W${w}`;
      const b = { key, label: key, revenue: 0, profit: 0, bills: 0 };
      buckets.push(b);
      bucketMap.set(key, b);
    }

    for (const bill of completedBills) {
      const dayOfMonth = new Date(bill.createdAt).getDate();
      const w = Math.min(weekCount, Math.ceil(dayOfMonth / 7));
      const b = bucketMap.get(`W${w}`);
      if (b) {
        b.revenue += Number(bill.total) || 0;
        b.profit += Number(bill.profit) || 0;
        b.bills += 1;
      }
    }
  } else {
    // 'year' or 'all': last 6 calendar months up to current month
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const b = {
        key,
        label: MONTH_LABELS[d.getMonth()],
        revenue: 0,
        profit: 0,
        bills: 0,
      };
      buckets.push(b);
      bucketMap.set(key, b);
    }

    for (const bill of completedBills) {
      const d = new Date(bill.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const b = bucketMap.get(key);
      if (b) {
        b.revenue += Number(bill.total) || 0;
        b.profit += Number(bill.profit) || 0;
        b.bills += 1;
      }
    }
  }

  return buckets.map((b) => ({
    ...b,
    revenue: roundMoney(b.revenue),
    profit: roundMoney(b.profit),
  }));
};

const aggregateTopProducts = (completedBills, limit = 5) => {
  const map = new Map();

  for (const bill of completedBills) {
    for (const item of bill.items || []) {
      const key = item.product
        ? String(item.product)
        : item.barcode
        ? `bc:${item.barcode}`
        : `name:${String(item.name || '').toLowerCase()}`;

      const existing = map.get(key) || {
        key,
        name: item.name || 'Unnamed Item',
        barcode: item.barcode || '',
        unit: item.unit || 'pcs',
        qtySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };

      const qty = Number(item.qty) || 0;
      const lineRev = Number(item.lineTotal) || qty * (Number(item.unitPrice) || 0);
      const lineCost = qty * (Number(item.costPrice) || 0);

      existing.qtySold += qty;
      existing.revenue += lineRev;
      existing.cost += lineCost;
      existing.profit += lineRev - lineCost;

      map.set(key, existing);
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.revenue - a.revenue || b.qtySold - a.qtySold)
    .slice(0, limit)
    .map((p) => ({
      name: p.name,
      barcode: p.barcode,
      unit: p.unit,
      qtySold: Number(p.qtySold.toFixed(3)),
      revenue: roundMoney(p.revenue),
      profit: roundMoney(p.profit),
    }));
};

const computeInventoryHealth = async (ownerId) => {
  const products = await Product.find({ owner: ownerId, isActive: true }).lean();

  let totalStockUnits = 0;
  let retailValue = 0;
  let costValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  const alerts = [];

  for (const p of products) {
    const qty = Number(p.stock) || 0;
    const sell = Number(p.sellingPrice) || 0;
    const cost = Number(p.costPrice) || 0;
    const threshold = Number(p.lowStockThreshold ?? 5);

    totalStockUnits += qty;
    retailValue += stockRetailValue(sell, qty);
    costValue += stockBuyValue(cost, qty, p.packSize);

    if (qty <= 0) {
      outOfStockCount += 1;
      alerts.push({
        _id: p._id,
        name: p.name,
        barcode: p.barcode || '',
        stock: qty,
        unit: p.unit || 'pcs',
        lowStockThreshold: threshold,
        status: 'out_of_stock',
      });
    } else if (qty <= threshold) {
      lowStockCount += 1;
      alerts.push({
        _id: p._id,
        name: p.name,
        barcode: p.barcode || '',
        stock: qty,
        unit: p.unit || 'pcs',
        lowStockThreshold: threshold,
        status: 'low_stock',
      });
    }
  }

  alerts.sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));

  return {
    totalProducts: products.length,
    totalStockUnits: Number(totalStockUnits.toFixed(3)),
    retailValue: roundMoney(retailValue),
    costValue: roundMoney(costValue),
    potentialProfit: roundMoney(Math.max(0, retailValue - costValue)),
    lowStockCount,
    outOfStockCount,
    lowStockItems: alerts.slice(0, 6),
  };
};

export const getOverviewReport = async (
  ownerId,
  { period = 'week', limit = 5 } = {}
) => {
  const normalizedPeriod = String(period || 'week').toLowerCase();
  const billQuery = { owner: ownerId };
  const startDate = getPeriodStartDate(normalizedPeriod);
  if (startDate) {
    billQuery.createdAt = { $gte: startDate };
  }

  const [periodBills, inventoryHealth] = await Promise.all([
    Bill.find(billQuery).lean(),
    computeInventoryHealth(ownerId),
  ]);

  const completedBills = [];
  let voidedCount = 0;
  let totalRevenue = 0;
  let totalCost = 0;
  let totalProfit = 0;
  let totalDiscount = 0;
  let itemsSold = 0;

  const paymentMap = new Map([
    ['cash', { method: 'cash', count: 0, total: 0 }],
    ['card', { method: 'card', count: 0, total: 0 }],
    ['transfer', { method: 'transfer', count: 0, total: 0 }],
    ['credit', { method: 'credit', count: 0, total: 0 }],
  ]);

  for (const bill of periodBills) {
    if (bill.status === 'voided') {
      voidedCount += 1;
      continue;
    }

    completedBills.push(bill);
    const rev = Number(bill.total) || 0;
    const cost = Number(bill.totalCost) || 0;
    const prof = Number(bill.profit) || 0;
    const disc = Number(bill.discount) || 0;

    totalRevenue += rev;
    totalCost += cost;
    totalProfit += prof;
    totalDiscount += disc;

    for (const item of bill.items || []) {
      itemsSold += Number(item.qty) || 0;
    }

    const pmKey = String(bill.paymentMethod || 'cash').toLowerCase();
    const pmEntry = paymentMap.get(pmKey) || { method: pmKey, count: 0, total: 0 };
    pmEntry.count += 1;
    pmEntry.total += rev;
    paymentMap.set(pmKey, pmEntry);
  }

  const billCount = completedBills.length;
  const averageBillValue = billCount > 0 ? totalRevenue / billCount : 0;
  const profitMargin =
    totalRevenue > 0 ? Number(((totalProfit / totalRevenue) * 100).toFixed(1)) : 0;

  const paymentBreakdown = Array.from(paymentMap.values())
    .filter((entry) => entry.count > 0 || totalRevenue === 0)
    .sort((a, b) => b.total - a.total)
    .map((entry) => ({
      method: entry.method,
      count: entry.count,
      total: roundMoney(entry.total),
      sharePercent:
        totalRevenue > 0
          ? Number(((entry.total / totalRevenue) * 100).toFixed(1))
          : 0,
    }));

  const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 50);

  return {
    period: normalizedPeriod,
    summary: {
      totalRevenue: roundMoney(totalRevenue),
      totalCost: roundMoney(totalCost),
      totalProfit: roundMoney(totalProfit),
      profitMargin,
      totalDiscount: roundMoney(totalDiscount),
      billCount,
      voidedCount,
      itemsSold: Number(itemsSold.toFixed(3)),
      averageBillValue: roundMoney(averageBillValue),
    },
    trend: buildTrendBuckets(normalizedPeriod, completedBills),
    paymentBreakdown,
    topProducts: aggregateTopProducts(completedBills, safeLimit),
    inventory: inventoryHealth,
  };
};

export const getTopProductsReport = async (
  ownerId,
  { period = 'month', limit = 10 } = {}
) => {
  const normalizedPeriod = String(period || 'month').toLowerCase();
  const query = { owner: ownerId, status: 'completed' };
  const startDate = getPeriodStartDate(normalizedPeriod);
  if (startDate) {
    query.createdAt = { $gte: startDate };
  }

  const completedBills = await Bill.find(query).lean();
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 50);

  return {
    period: normalizedPeriod,
    products: aggregateTopProducts(completedBills, safeLimit),
  };
};

export const getInventoryReport = async (ownerId) => {
  return computeInventoryHealth(ownerId);
};
