import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { contributeToCatalog } from './catalog.service.js';
import {
  ensureOpeningBatch,
  reconcileBatchesToQuantity,
  recordPriceChangesIfNeeded,
} from './inventory.service.js';
import {
  effectivePackSize,
  roundMoney,
  stockBuyValue,
  stockRetailValue,
} from '../utils/stockValuation.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const EXPIRING_SOON_DAYS = 30;

const parseOptionalDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const buildSummary = (allProducts) => {
  const nowMs = Date.now();
  const soonMs = nowMs + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000;

  let totalStockUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiringSoonCount = 0;
  let inventoryValue = 0;
  let costValue = 0;
  const categorySet = new Set();

  for (const item of allProducts) {
    const qty = Number(item.stock) || 0;
    const price = Number(item.sellingPrice) || 0;
    const cost = Number(item.costPrice) || 0;
    const packSize = effectivePackSize(item.packSize);
    const threshold = Number(item.lowStockThreshold) || 0;

    totalStockUnits += qty;
    inventoryValue += stockRetailValue(price, qty);
    costValue += stockBuyValue(cost, qty, packSize);

    if (qty <= 0) {
      outOfStockCount += 1;
    } else if (qty <= threshold) {
      lowStockCount += 1;
    }

    if (item.expiryDate && qty > 0) {
      const expMs = new Date(item.expiryDate).getTime();
      if (Number.isFinite(expMs) && expMs <= soonMs) {
        expiringSoonCount += 1;
      }
    }

    if (item.category) {
      categorySet.add(item.category);
    }
  }

  return {
    summary: {
      totalProducts: allProducts.length,
      totalStockUnits: Number(totalStockUnits.toFixed(3)),
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
      inventoryValue: roundMoney(inventoryValue),
      costValue: roundMoney(costValue),
      potentialProfit: roundMoney(Math.max(0, inventoryValue - costValue)),
    },
    categories: Array.from(categorySet).sort((a, b) => a.localeCompare(b)),
  };
};

export const listProducts = async (ownerId, { search, category, filter } = {}) => {
  const baseQuery = { owner: ownerId, isActive: true };
  const allOwnerProducts = await Product.find(baseQuery).lean();
  const { summary, categories } = buildSummary(allOwnerProducts);

  const query = { ...baseQuery };

  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    query.$or = [
      { name: regex },
      { code: regex },
      { barcode: regex },
      { brand: regex },
    ];
  }

  if (category && String(category).trim() && category !== 'all') {
    query.category = String(category).trim();
  }

  if (filter === 'out_of_stock') {
    query.stock = { $lte: 0 };
  } else if (filter === 'low_stock') {
    query.$expr = {
      $and: [
        { $gt: ['$stock', 0] },
        { $lte: ['$stock', '$lowStockThreshold'] },
      ],
    };
  } else if (filter === 'expiring_soon') {
    const soonDate = new Date(Date.now() + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000);
    query.stock = { $gt: 0 };
    query.expiryDate = { $ne: null, $lte: soonDate };
  }

  const products = await Product.find(query).sort({ updatedAt: -1, name: 1 });

  return {
    products,
    summary,
    categories,
  };
};

export const getProductById = async (ownerId, productId) => {
  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });

  if (!product) {
    throw new ApiError(404, 'This product was not found in your inventory.');
  }

  return product;
};

export const getProductByBarcode = async (ownerId, barcode) => {
  const normalizedKey = String(barcode || '').trim();
  if (!normalizedKey) {
    throw new ApiError(400, 'Please scan or enter a barcode.');
  }

  const product = await Product.findOne({
    owner: ownerId,
    isActive: true,
    $or: [
      { barcode: normalizedKey },
      { code: normalizedKey.toUpperCase() },
    ],
  });

  if (!product) {
    throw new ApiError(404, `No product found in your inventory for barcode "${normalizedKey}".`);
  }

  return product;
};

export const createProduct = async (ownerId, payload) => {
  const normalizedBarcode = payload.barcode ? String(payload.barcode).trim() : '';
  const normalizedCode = payload.code
    ? String(payload.code).trim().toUpperCase()
    : '';

  if (normalizedBarcode) {
    const duplicate = await Product.findOne({
      owner: ownerId,
      barcode: normalizedBarcode,
      isActive: true,
    });
    if (duplicate) {
      throw new ApiError(
        409,
        `A product with barcode "${normalizedBarcode}" already exists (${duplicate.name})`
      );
    }
  }

  if (normalizedCode) {
    const dupCode = await Product.findOne({
      owner: ownerId,
      code: normalizedCode,
      isActive: true,
    });
    if (dupCode) {
      throw new ApiError(
        409,
        `Item code "${normalizedCode}" already exists (${dupCode.name})`
      );
    }
  }

  const product = await Product.create({
    owner: ownerId,
    code: normalizedCode,
    name: payload.name.trim(),
    posDescription: payload.posDescription
      ? String(payload.posDescription).trim()
      : payload.name.trim(),
    barcode: normalizedBarcode,
    category: payload.category?.trim() || 'General',
    brand: payload.brand ? String(payload.brand).trim() : '',
    unit: payload.unit?.trim() || 'pcs',
    packSize: effectivePackSize(payload.packSize),
    costPrice: Number(payload.costPrice) || 0,
    sellingPrice: Number(payload.sellingPrice),
    stock: Number(payload.stock) || 0,
    lowStockThreshold:
      payload.lowStockThreshold !== undefined && payload.lowStockThreshold !== ''
        ? Number(payload.lowStockThreshold)
        : 5,
    expiryDate: parseOptionalDate(payload.expiryDate),
    maintainExpiry:
      payload.maintainExpiry !== undefined ? Boolean(payload.maintainExpiry) : true,
    directGrn: payload.directGrn !== undefined ? Boolean(payload.directGrn) : true,
    inactiveForGrn: Boolean(payload.inactiveForGrn),
  });

  if (product.stock > 0) {
    await ensureOpeningBatch(ownerId, product);
  }

  void contributeToCatalog({
    name: product.name,
    barcode: product.barcode,
    category: product.category,
    unit: product.unit,
  });

  return product;
};

export const updateProduct = async (ownerId, productId, payload) => {
  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });

  if (!product) {
    throw new ApiError(404, 'This product was not found in your inventory.');
  }

  const oldCost = product.costPrice;
  const oldSell = product.sellingPrice;
  const oldStock = product.stock;

  if (payload.barcode !== undefined) {
    const normalizedBarcode = String(payload.barcode || '').trim();
    if (normalizedBarcode && normalizedBarcode !== product.barcode) {
      const duplicate = await Product.findOne({
        owner: ownerId,
        barcode: normalizedBarcode,
        _id: { $ne: product._id },
        isActive: true,
      });
      if (duplicate) {
        throw new ApiError(
          409,
          `Another product already uses barcode "${normalizedBarcode}" (${duplicate.name})`
        );
      }
    }
    product.barcode = normalizedBarcode;
  }

  if (payload.code !== undefined) {
    const normalizedCode = String(payload.code || '').trim().toUpperCase();
    if (normalizedCode && normalizedCode !== product.code) {
      const dupCode = await Product.findOne({
        owner: ownerId,
        code: normalizedCode,
        _id: { $ne: product._id },
        isActive: true,
      });
      if (dupCode) {
        throw new ApiError(
          409,
          `Another product already uses item code "${normalizedCode}" (${dupCode.name})`
        );
      }
    }
    product.code = normalizedCode;
  }

  if (payload.name !== undefined) product.name = payload.name.trim();
  if (payload.posDescription !== undefined) {
    product.posDescription = String(payload.posDescription || '').trim();
  }
  if (payload.category !== undefined) {
    product.category = payload.category.trim() || 'General';
  }
  if (payload.brand !== undefined) product.brand = String(payload.brand || '').trim();
  if (payload.unit !== undefined) product.unit = payload.unit.trim() || 'pcs';
  if (payload.packSize !== undefined) {
    product.packSize = effectivePackSize(payload.packSize);
  }
  if (payload.costPrice !== undefined) {
    product.costPrice = Number(payload.costPrice) || 0;
  }
  if (payload.sellingPrice !== undefined) {
    product.sellingPrice = Number(payload.sellingPrice);
  }
  if (payload.lowStockThreshold !== undefined) {
    product.lowStockThreshold = Number(payload.lowStockThreshold);
  }
  if (payload.expiryDate !== undefined) {
    product.expiryDate = parseOptionalDate(payload.expiryDate);
  }
  if (payload.maintainExpiry !== undefined) {
    product.maintainExpiry = Boolean(payload.maintainExpiry);
  }
  if (payload.directGrn !== undefined) {
    product.directGrn = Boolean(payload.directGrn);
  }
  if (payload.inactiveForGrn !== undefined) {
    product.inactiveForGrn = Boolean(payload.inactiveForGrn);
  }

  if (payload.stock !== undefined && Number(payload.stock) !== oldStock) {
    const nextStock = Math.max(0, Number(payload.stock));
    await reconcileBatchesToQuantity(ownerId, product, nextStock, 'ITEM-EDIT');
    product.stock = nextStock;
  }

  await product.save();

  await recordPriceChangesIfNeeded(ownerId, product, {
    oldCost,
    newCost: product.costPrice,
    oldSell,
    newSell: product.sellingPrice,
    source: 'PRODUCT_EDIT',
  });

  void contributeToCatalog({
    name: product.name,
    barcode: product.barcode,
    category: product.category,
    unit: product.unit,
  });

  return product;
};

export const adjustProductStock = async (
  ownerId,
  productId,
  { adjustment, stock }
) => {
  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });

  if (!product) {
    throw new ApiError(404, 'This product was not found in your inventory.');
  }

  const nextStock =
    stock !== undefined
      ? Number(stock)
      : Number(product.stock) + Number(adjustment);

  if (nextStock < 0) {
    throw new ApiError(400, 'Stock quantity cannot be less than 0.');
  }

  const rounded = Number(nextStock.toFixed(3));
  await reconcileBatchesToQuantity(ownerId, product, rounded, 'QUICK-ADJ');
  product.stock = rounded;
  await product.save();
  return product;
};

export const deleteProduct = async (ownerId, productId) => {
  const product = await Product.findOneAndDelete({
    _id: productId,
    owner: ownerId,
  });

  if (!product) {
    throw new ApiError(404, 'This product was not found in your inventory.');
  }

  return product;
};
