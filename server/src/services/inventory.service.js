import Product from '../models/Product.js';
import ProductBatch from '../models/ProductBatch.js';
import ProductPriceChange from '../models/ProductPriceChange.js';
import StockMovement, { MOVEMENT_TYPES } from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
import ApiError from '../utils/ApiError.js';
import {
  effectivePackSize,
  purchaseLineSubTotal,
  roundMoney,
  toSellableUnits,
} from '../utils/stockValuation.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatTimestampRef = (prefix) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${prefix}-${y}${m}${d}-${hh}${mm}${ss}`;
};

const parseOptionalDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const syncProductEarliestExpiry = async (ownerId, productId) => {
  const earliest = await ProductBatch.findOne({
    owner: ownerId,
    product: productId,
    quantity: { $gt: 0 },
    expiryDate: { $ne: null },
  })
    .sort({ expiryDate: 1 })
    .select('expiryDate')
    .lean();

  await Product.updateOne(
    { _id: productId, owner: ownerId },
    { $set: { expiryDate: earliest?.expiryDate || null } }
  );
};

export const ensureOpeningBatch = async (ownerId, product) => {
  const currentStock = Number(product.stock) || 0;
  if (currentStock <= 0) return;

  const hasAnyBatch = await ProductBatch.exists({
    owner: ownerId,
    product: product._id,
  });
  if (hasAnyBatch) return;

  const codeTag = product.code || String(product._id).slice(-6).toUpperCase();
  await ProductBatch.create({
    owner: ownerId,
    product: product._id,
    batchNumber: `OPENING-${codeTag}`,
    expiryDate: product.expiryDate || null,
    initialQuantity: currentStock,
    quantity: currentStock,
    billedQuantity: currentStock,
    freeQuantity: 0,
    costPrice: Number(product.costPrice) || 0,
    mrp: Number(product.sellingPrice) || 0,
    referenceNumber: 'OPENING-STOCK',
    receivedAt: product.createdAt || new Date(),
  });
};

export const consumeBatchesFifo = async (ownerId, product, unitsToConsume) => {
  let remaining = Number(unitsToConsume) || 0;
  if (remaining <= 0) return;

  await ensureOpeningBatch(ownerId, product);

  const batches = await ProductBatch.find({
    owner: ownerId,
    product: product._id,
    quantity: { $gt: 0 },
  }).sort({ receivedAt: 1, _id: 1 });

  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(Number(batch.quantity) || 0, remaining);
    if (take > 0) {
      batch.quantity = Number((batch.quantity - take).toFixed(3));
      await batch.save();
      remaining = Number((remaining - take).toFixed(3));
    }
  }

  await syncProductEarliestExpiry(ownerId, product._id);
};

export const reconcileBatchesToQuantity = async (
  ownerId,
  product,
  targetQuantity,
  referenceNumber
) => {
  const currentStock = Number(product.stock) || 0;
  const delta = Number((targetQuantity - currentStock).toFixed(3));
  await ensureOpeningBatch(ownerId, product);

  if (delta < 0) {
    await consumeBatchesFifo(ownerId, product, Math.abs(delta));
  } else if (delta > 0) {
    const codeTag = product.code || String(product._id).slice(-6).toUpperCase();
    const batchNumber = `${referenceNumber || 'ADJ'}-${codeTag}-${Date.now()
      .toString()
      .slice(-4)}`;
    await ProductBatch.create({
      owner: ownerId,
      product: product._id,
      batchNumber,
      expiryDate: product.expiryDate || null,
      initialQuantity: delta,
      quantity: delta,
      billedQuantity: delta,
      freeQuantity: 0,
      costPrice: Number(product.costPrice) || 0,
      mrp: Number(product.sellingPrice) || 0,
      referenceNumber: referenceNumber || 'ADJUSTMENT',
      receivedAt: new Date(),
    });
  }

  await syncProductEarliestExpiry(ownerId, product._id);
};

export const recordPriceChangesIfNeeded = async (
  ownerId,
  product,
  { oldCost, newCost, oldSell, newSell, source = 'PRODUCT_EDIT' }
) => {
  const records = [];
  if (
    oldCost !== undefined &&
    newCost !== undefined &&
    roundMoney(oldCost) !== roundMoney(newCost)
  ) {
    records.push({
      owner: ownerId,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      priceType: 'COST_PRICE',
      oldPrice: roundMoney(oldCost),
      newPrice: roundMoney(newCost),
      source,
    });
  }
  if (
    oldSell !== undefined &&
    newSell !== undefined &&
    roundMoney(oldSell) !== roundMoney(newSell)
  ) {
    records.push({
      owner: ownerId,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      priceType: 'SELL_PRICE',
      oldPrice: roundMoney(oldSell),
      newPrice: roundMoney(newSell),
      source,
    });
  }

  if (records.length > 0) {
    await ProductPriceChange.insertMany(records);
  }
};

// 1. Direct Goods Received (GRN) — port of DirectGoodsReceivedController & StockMovement.recordBatch
export const recordDirectGrn = async (ownerId, payload = {}) => {
  const { supplierId, referenceNumber, invoiceDate, invoiceAmount, lines } = payload;

  if (!supplierId) {
    throw new ApiError(400, 'Please select a supplier before saving the GRN.');
  }
  const cleanRef = String(referenceNumber || '').trim();
  if (!cleanRef) {
    throw new ApiError(400, 'Please enter the invoice or GRN reference number.');
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new ApiError(400, 'Please add at least one product before saving the GRN.');
  }

  const supplier = await Supplier.findOne({ _id: supplierId, owner: ownerId });
  if (!supplier) throw new ApiError(404, 'This supplier could not be found. Please refresh your supplier list.');
  if (!supplier.isActive) throw new ApiError(400, 'This supplier is inactive. Please choose an active supplier.');

  // Duplicate invoice check per supplier (exact petsParadise ERP rule)
  const dupInvoice = await StockMovement.exists({
    owner: ownerId,
    movementType: 'DIRECT_GOODS_RECEIVED',
    supplier: supplier._id,
    referenceNumber: { $regex: `^${escapeRegex(cleanRef)}$`, $options: 'i' },
  });
  if (dupInvoice) {
    throw new ApiError(
      409,
      `Invoice "${cleanRef}" already exists for supplier ${supplier.name}`
    );
  }

  const seenProducts = new Set();
  const parsedInvoiceDate = parseOptionalDate(invoiceDate) || new Date();
  const safeInvoiceAmount = Math.max(0, roundMoney(invoiceAmount));

  // Pre-validate all lines before writing
  const resolvedLines = [];
  for (const line of lines) {
    const pid = String(line.productId || '').trim();
    if (!pid) throw new ApiError(400, 'Please choose a product for each GRN item.');
    if (seenProducts.has(pid)) {
      throw new ApiError(400, 'Each product can only be added once in the same GRN.');
    }
    seenProducts.add(pid);

    const product = await Product.findOne({
      _id: pid,
      owner: ownerId,
      isActive: true,
    });
    if (!product) throw new ApiError(404, 'This product was not found in your inventory.');
    if (product.inactiveForGrn) {
      throw new ApiError(400, `"${product.name}" is disabled for GRN receiving.`);
    }

    const packSize = effectivePackSize(line.packSize ?? product.packSize);
    const billedPacks = Math.max(0, Number(line.billedQuantity) || 0);
    const freePacks = Math.max(0, Number(line.freeQuantity) || 0);
    if (billedPacks + freePacks <= 0) {
      throw new ApiError(
        400,
        `Please enter a billed or free quantity greater than 0 for "${product.name}".`
      );
    }

    const discountPercent = Math.min(100, Math.max(0, Number(line.discountPercent) || 0));
    const costPrice =
      line.costPrice !== undefined && line.costPrice !== ''
        ? Math.max(0, roundMoney(line.costPrice))
        : roundMoney(product.costPrice);
    const mrp =
      line.mrp !== undefined && line.mrp !== ''
        ? Math.max(0, roundMoney(line.mrp))
        : roundMoney(product.sellingPrice);
    const expiryDate = parseOptionalDate(line.expiryDate);

    const billedUnits = toSellableUnits(billedPacks, packSize);
    const freeUnits = toSellableUnits(freePacks, packSize);
    const totalUnits = Number((billedUnits + freeUnits).toFixed(3));
    const subTotal = purchaseLineSubTotal(costPrice, billedPacks, discountPercent);

    resolvedLines.push({
      product,
      packSize,
      billedUnits,
      freeUnits,
      totalUnits,
      costPrice,
      mrp,
      discountPercent,
      expiryDate,
      subTotal,
      reason: String(line.reason || '').trim(),
    });
  }

  const createdMovements = [];
  for (const item of resolvedLines) {
    const { product } = item;
    await ensureOpeningBatch(ownerId, product);

    const stockBefore = Number(product.stock) || 0;
    const stockAfter = Number((stockBefore + item.totalUnits).toFixed(3));
    const oldCost = product.costPrice;
    const oldSell = product.sellingPrice;

    product.stock = stockAfter;
    product.costPrice = item.costPrice;
    product.sellingPrice = item.mrp;
    if (item.packSize !== product.packSize) {
      product.packSize = item.packSize;
    }
    await product.save();

    await recordPriceChangesIfNeeded(ownerId, product, {
      oldCost,
      newCost: item.costPrice,
      oldSell,
      newSell: item.mrp,
      source: 'GRN',
    });

    const movement = await StockMovement.create({
      owner: ownerId,
      movementType: 'DIRECT_GOODS_RECEIVED',
      supplier: supplier._id,
      supplierCode: supplier.supplierCode,
      supplierName: supplier.name,
      referenceNumber: cleanRef,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      packSize: item.packSize,
      quantity: item.totalUnits,
      billedQuantity: item.billedUnits,
      freeQuantity: item.freeUnits,
      costPrice: item.costPrice,
      mrp: item.mrp,
      subTotal: item.subTotal,
      expiryDate: item.expiryDate,
      discountPercent: item.discountPercent,
      reason: item.reason,
      stockBefore,
      stockAfter,
      invoiceDate: parsedInvoiceDate,
      invoiceAmount: safeInvoiceAmount,
    });

    const codeTag = product.code || String(product._id).slice(-6).toUpperCase();
    const batchNumber = `${cleanRef}-${codeTag}`;

    await ProductBatch.findOneAndUpdate(
      { owner: ownerId, product: product._id, batchNumber },
      {
        $inc: {
          initialQuantity: item.totalUnits,
          quantity: item.totalUnits,
          billedQuantity: item.billedUnits,
          freeQuantity: item.freeUnits,
        },
        $set: {
          expiryDate: item.expiryDate,
          costPrice: item.costPrice,
          mrp: item.mrp,
          supplier: supplier._id,
          supplierName: supplier.name,
          referenceNumber: cleanRef,
          stockMovement: movement._id,
          receivedAt: parsedInvoiceDate,
        },
      },
      { upsert: true, new: true }
    );

    await syncProductEarliestExpiry(ownerId, product._id);
    createdMovements.push(movement);
  }

  return {
    referenceNumber: cleanRef,
    count: createdMovements.length,
    movements: createdMovements,
  };
};

// 2. Returns to Supplier (SRN) — port of ReturnsToSupplierController
export const recordReturnToSupplier = async (ownerId, payload = {}) => {
  const { supplierId, referenceNumber, returnDate, reason, lines } = payload;

  if (!supplierId) {
    throw new ApiError(400, 'Please select a supplier before saving the return.');
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new ApiError(400, 'Please add at least one product to return.');
  }

  const supplier = await Supplier.findOne({ _id: supplierId, owner: ownerId });
  if (!supplier) throw new ApiError(404, 'This supplier could not be found. Please refresh your supplier list.');
  if (!supplier.isActive) throw new ApiError(400, 'This supplier is inactive. Please choose an active supplier.');

  const cleanRef =
    String(referenceNumber || '').trim() || formatTimestampRef('RTS');
  const parsedDate = parseOptionalDate(returnDate) || new Date();
  const headerReason = String(reason || '').trim();

  const seen = new Set();
  const resolved = [];
  for (const line of lines) {
    const pid = String(line.productId || '').trim();
    if (!pid) throw new ApiError(400, 'Please choose a product for each return item.');
    if (seen.has(pid)) throw new ApiError(400, 'Each product can only be added once in the same return note.');
    seen.add(pid);

    const product = await Product.findOne({
      _id: pid,
      owner: ownerId,
      isActive: true,
    });
    if (!product) throw new ApiError(404, 'This product was not found in your inventory.');

    const packSize = effectivePackSize(product.packSize);
    const returnQty = Number(line.quantity) || 0;
    if (returnQty <= 0) {
      throw new ApiError(400, `Please enter a return quantity greater than 0 for "${product.name}".`);
    }
    const returnUnits = line.inPacks ? toSellableUnits(returnQty, packSize) : returnQty;
    if (returnUnits > product.stock) {
      throw new ApiError(
        400,
        `Not enough stock for "${product.name}". Available: ${product.stock}.`
      );
    }

    const costPrice = roundMoney(product.costPrice);
    const subTotal = roundMoney((costPrice * returnUnits) / packSize);

    resolved.push({
      product,
      packSize,
      returnUnits,
      costPrice,
      mrp: roundMoney(product.sellingPrice),
      subTotal,
      reason: String(line.reason || headerReason || 'Return to Supplier').trim(),
    });
  }

  const movements = [];
  for (const item of resolved) {
    const { product } = item;
    const stockBefore = Number(product.stock) || 0;
    const stockAfter = Number(Math.max(0, stockBefore - item.returnUnits).toFixed(3));

    await consumeBatchesFifo(ownerId, product, item.returnUnits);
    product.stock = stockAfter;
    await product.save();

    const movement = await StockMovement.create({
      owner: ownerId,
      movementType: 'RETURN_TO_SUPPLIER',
      supplier: supplier._id,
      supplierCode: supplier.supplierCode,
      supplierName: supplier.name,
      referenceNumber: cleanRef,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      packSize: item.packSize,
      quantity: item.returnUnits,
      billedQuantity: item.returnUnits,
      freeQuantity: 0,
      costPrice: item.costPrice,
      mrp: item.mrp,
      subTotal: item.subTotal,
      reason: item.reason,
      stockBefore,
      stockAfter,
      invoiceDate: parsedDate,
    });

    movements.push(movement);
  }

  return { referenceNumber: cleanRef, count: movements.length, movements };
};

// 3. Internal Stock Movements (Usage Note, Damaged Note, Wastage/Disposal Note)
export const recordInternalMovement = async (ownerId, payload = {}) => {
  const { movementType, referenceNumber, reason, lines } = payload;

  const allowedTypes = ['USAGE_NOTE', 'DAMAGED_NOTE', 'WASTAGE_DISPOSAL_NOTE'];
  if (!allowedTypes.includes(movementType)) {
    throw new ApiError(400, 'Please select a valid stock note type (Usage, Damaged, or Wastage).');
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new ApiError(400, 'Please add at least one product before saving the stock note.');
  }

  const meta = MOVEMENT_TYPES[movementType];
  const cleanRef =
    String(referenceNumber || '').trim() || formatTimestampRef(meta.prefix);
  const headerReason = String(reason || '').trim();

  const seen = new Set();
  const resolved = [];
  for (const line of lines) {
    const pid = String(line.productId || '').trim();
    if (!pid) throw new ApiError(400, 'Please choose a product for each item.');
    if (seen.has(pid)) throw new ApiError(400, 'Each product can only be added once in the same stock note.');
    seen.add(pid);

    const product = await Product.findOne({
      _id: pid,
      owner: ownerId,
      isActive: true,
    });
    if (!product) throw new ApiError(404, 'This product was not found in your inventory.');

    const qty = Number(line.quantity) || 0;
    if (qty <= 0) {
      throw new ApiError(400, `Please enter a quantity greater than 0 for "${product.name}".`);
    }
    if (qty > product.stock) {
      throw new ApiError(
        400,
        `Not enough stock for "${product.name}". Available: ${product.stock}.`
      );
    }

    const packSize = effectivePackSize(product.packSize);
    resolved.push({
      product,
      packSize,
      qty,
      subTotal: roundMoney((product.costPrice * qty) / packSize),
      reason: String(line.reason || headerReason || meta.label).trim(),
    });
  }

  const movements = [];
  for (const item of resolved) {
    const { product } = item;
    const stockBefore = Number(product.stock) || 0;
    const stockAfter = Number(Math.max(0, stockBefore - item.qty).toFixed(3));

    await consumeBatchesFifo(ownerId, product, item.qty);
    product.stock = stockAfter;
    await product.save();

    const movement = await StockMovement.create({
      owner: ownerId,
      movementType,
      referenceNumber: cleanRef,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      packSize: item.packSize,
      quantity: item.qty,
      billedQuantity: item.qty,
      costPrice: roundMoney(product.costPrice),
      mrp: roundMoney(product.sellingPrice),
      subTotal: item.subTotal,
      reason: item.reason,
      stockBefore,
      stockAfter,
    });
    movements.push(movement);
  }

  return { referenceNumber: cleanRef, count: movements.length, movements };
};

// 4. Stock Verification Note (SVN) — port of StockVerificationNoteController
export const recordStockVerification = async (ownerId, payload = {}) => {
  const { referenceNumber, lines } = payload;
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new ApiError(400, 'Please add at least one product before saving the stock check.');
  }

  const cleanRef =
    String(referenceNumber || '').trim() || formatTimestampRef('SVN');

  const seen = new Set();
  const resolved = [];
  for (const line of lines) {
    const pid = String(line.productId || '').trim();
    if (!pid) throw new ApiError(400, 'Please choose a product for each stock check item.');
    if (seen.has(pid)) throw new ApiError(400, 'Each product can only be added once in the same stock check.');
    seen.add(pid);

    const product = await Product.findOne({
      _id: pid,
      owner: ownerId,
      isActive: true,
    });
    if (!product) throw new ApiError(404, 'This product was not found in your inventory.');

    const currentStock = Number(product.stock) || 0;
    let targetStock;
    if (line.actualStock !== undefined && line.actualStock !== '') {
      targetStock = Number(line.actualStock);
    } else {
      const addQty = Math.max(0, Number(line.addQuantity) || 0);
      const removeQty = Math.max(0, Number(line.removeQuantity) || 0);
      targetStock = currentStock + addQty - removeQty;
    }

    if (!Number.isFinite(targetStock) || targetStock < 0) {
      throw new ApiError(
        400,
        `Verified stock cannot be negative for "${product.name}"`
      );
    }

    resolved.push({
      product,
      stockBefore: currentStock,
      stockAfter: Number(targetStock.toFixed(3)),
      reason: String(line.reason || 'Physical stock verification').trim(),
    });
  }

  const movements = [];
  for (const item of resolved) {
    const { product, stockBefore, stockAfter, reason } = item;
    await reconcileBatchesToQuantity(ownerId, product, stockAfter, cleanRef);
    product.stock = stockAfter;
    await product.save();

    const movement = await StockMovement.create({
      owner: ownerId,
      movementType: 'STOCK_VERIFICATION_NOTE',
      referenceNumber: cleanRef,
      product: product._id,
      productCode: product.code || product.barcode || '',
      productName: product.name,
      packSize: effectivePackSize(product.packSize),
      quantity: stockAfter,
      billedQuantity: Math.abs(Number((stockAfter - stockBefore).toFixed(3))),
      costPrice: roundMoney(product.costPrice),
      mrp: roundMoney(product.sellingPrice),
      reason,
      stockBefore,
      stockAfter,
    });
    movements.push(movement);
  }

  return { referenceNumber: cleanRef, count: movements.length, movements };
};

// 5. Movement History (grouped by referenceNumber + individual lines)
export const listMovements = async (
  ownerId,
  { type, search, limit = 80 } = {}
) => {
  const query = { owner: ownerId };
  if (type && type !== 'all') {
    const types = String(type)
      .split(',')
      .map((s) => s.trim())
      .filter((s) => Boolean(MOVEMENT_TYPES[s]));
    if (types.length === 1) query.movementType = types[0];
    else if (types.length > 1) query.movementType = { $in: types };
  }

  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    query.$or = [
      { referenceNumber: regex },
      { supplierName: regex },
      { productName: regex },
      { productCode: regex },
      { reason: regex },
    ];
  }

  const safeLimit = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 80));
  const movements = await StockMovement.find(query)
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  // Group into document summaries (exact petsParadise ERP history table pattern)
  const groupMap = new Map();
  for (const m of movements) {
    const key = `${m.movementType}::${m.supplierName || ''}::${m.referenceNumber}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        movementType: m.movementType,
        referenceNumber: m.referenceNumber,
        supplierName: m.supplierName || '',
        supplierCode: m.supplierCode || '',
        invoiceDate: m.invoiceDate || m.createdAt,
        invoiceAmount: Number(m.invoiceAmount) || 0,
        createdAt: m.createdAt,
        totalQuantity: 0,
        totalFreeQuantity: 0,
        totalSubTotal: 0,
        netDifference: 0,
        itemCount: 0,
        reason: m.reason || '',
        lines: [],
      });
    }
    const g = groupMap.get(key);
    g.totalQuantity = Number((g.totalQuantity + (Number(m.quantity) || 0)).toFixed(3));
    g.totalFreeQuantity = Number(
      (g.totalFreeQuantity + (Number(m.freeQuantity) || 0)).toFixed(3)
    );
    g.totalSubTotal = roundMoney(g.totalSubTotal + (Number(m.subTotal) || 0));
    g.netDifference = Number(
      (g.netDifference + ((Number(m.stockAfter) || 0) - (Number(m.stockBefore) || 0))).toFixed(3)
    );
    g.itemCount += 1;
    g.lines.push(m);
  }

  return {
    summaries: Array.from(groupMap.values()),
    movements,
  };
};

// 6. FIFO Batches for a Product
export const getProductBatches = async (ownerId, productId) => {
  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  }).lean();
  if (!product) {
    throw new ApiError(404, 'This product was not found in your inventory.');
  }

  const batches = await ProductBatch.find({
    owner: ownerId,
    product: product._id,
  })
    .sort({ quantity: -1, receivedAt: 1, _id: 1 })
    .lean();

  return { product, batches };
};

// 7. Price Change Master (Retail MRP or Cost Price)
export const applyPriceChange = async (ownerId, payload = {}) => {
  const { productId, priceType = 'SELL_PRICE', newPrice } = payload;

  if (!productId) throw new ApiError(400, 'Please select a product first.');
  if (!['SELL_PRICE', 'COST_PRICE'].includes(priceType)) {
    throw new ApiError(400, 'Please choose either Selling Price or Cost Price.');
  }
  const parsedPrice = Number(newPrice);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw new ApiError(400, 'Please enter a valid price (0 or higher).');
  }

  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });
  if (!product) throw new ApiError(404, 'This product was not found in your inventory.');

  const cleanNew = roundMoney(parsedPrice);
  const oldPrice =
    priceType === 'COST_PRICE'
      ? roundMoney(product.costPrice)
      : roundMoney(product.sellingPrice);

  if (oldPrice === cleanNew) {
    return { product, changed: false };
  }

  if (priceType === 'COST_PRICE') {
    product.costPrice = cleanNew;
  } else {
    product.sellingPrice = cleanNew;
  }
  await product.save();

  const change = await ProductPriceChange.create({
    owner: ownerId,
    product: product._id,
    productCode: product.code || product.barcode || '',
    productName: product.name,
    priceType,
    oldPrice,
    newPrice: cleanNew,
    source: 'PRICE_CHANGE',
  });

  return { product, change, changed: true };
};

export const listPriceChanges = async (ownerId, { productId, limit = 40 } = {}) => {
  const query = { owner: ownerId };
  if (productId) query.product = productId;

  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 40));
  const changes = await ProductPriceChange.find(query)
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  return { changes };
};

// 8. Barcode Assign (port of BarcodeAssignController)
export const assignBarcode = async (ownerId, payload = {}) => {
  const { productId, barcode, force = false } = payload;
  if (!productId) throw new ApiError(400, 'Please select a product first.');

  const cleanBarcode = String(barcode || '').trim();
  if (!cleanBarcode) throw new ApiError(400, 'Please scan or enter a barcode first.');

  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });
  if (!product) throw new ApiError(404, 'This product was not found in your inventory.');

  const conflict = await Product.findOne({
    owner: ownerId,
    barcode: cleanBarcode,
    _id: { $ne: product._id },
    isActive: true,
  });

  if (conflict && !force) {
    throw new ApiError(
      409,
      `Barcode "${cleanBarcode}" is already assigned to "${conflict.name}". Confirm to reassign.`
    );
  }

  if (conflict && force) {
    conflict.barcode = '';
    await conflict.save();
  }

  product.barcode = cleanBarcode;
  await product.save();

  return { product, reassignedFrom: conflict ? conflict.name : null };
};
