import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { contributeToCatalog } from './catalog.service.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildSummary = (allProducts) => {
  let totalStockUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let inventoryValue = 0;
  const categorySet = new Set();

  for (const item of allProducts) {
    const qty = Number(item.stock) || 0;
    const price = Number(item.sellingPrice) || 0;
    const threshold = Number(item.lowStockThreshold) || 0;

    totalStockUnits += qty;
    inventoryValue += qty * price;

    if (qty <= 0) {
      outOfStockCount += 1;
    } else if (qty <= threshold) {
      lowStockCount += 1;
    }

    if (item.category) {
      categorySet.add(item.category);
    }
  }

  return {
    summary: {
      totalProducts: allProducts.length,
      totalStockUnits,
      lowStockCount,
      outOfStockCount,
      inventoryValue: Number(inventoryValue.toFixed(2)),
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
    query.$or = [{ name: regex }, { barcode: regex }];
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
    throw new ApiError(404, 'Product not found');
  }

  return product;
};

export const getProductByBarcode = async (ownerId, barcode) => {
  const normalizedBarcode = String(barcode || '').trim();
  if (!normalizedBarcode) {
    throw new ApiError(400, 'Barcode is required');
  }

  const product = await Product.findOne({
    owner: ownerId,
    barcode: normalizedBarcode,
    isActive: true,
  });

  if (!product) {
    throw new ApiError(404, `No product found with barcode ${normalizedBarcode}`);
  }

  return product;
};

export const createProduct = async (ownerId, payload) => {
  const normalizedBarcode = payload.barcode ? String(payload.barcode).trim() : '';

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

  const product = await Product.create({
    owner: ownerId,
    name: payload.name.trim(),
    barcode: normalizedBarcode,
    category: payload.category?.trim() || 'General',
    unit: payload.unit?.trim() || 'pcs',
    costPrice: Number(payload.costPrice) || 0,
    sellingPrice: Number(payload.sellingPrice),
    stock: Number(payload.stock) || 0,
    lowStockThreshold:
      payload.lowStockThreshold !== undefined && payload.lowStockThreshold !== ''
        ? Number(payload.lowStockThreshold)
        : 5,
  });

  // Share product name & barcode with the global catalog for all shop owners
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
    throw new ApiError(404, 'Product not found');
  }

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

  if (payload.name !== undefined) product.name = payload.name.trim();
  if (payload.category !== undefined) product.category = payload.category.trim() || 'General';
  if (payload.unit !== undefined) product.unit = payload.unit.trim() || 'pcs';
  if (payload.costPrice !== undefined) product.costPrice = Number(payload.costPrice) || 0;
  if (payload.sellingPrice !== undefined) product.sellingPrice = Number(payload.sellingPrice);
  if (payload.stock !== undefined) product.stock = Number(payload.stock);
  if (payload.lowStockThreshold !== undefined) {
    product.lowStockThreshold = Number(payload.lowStockThreshold);
  }

  await product.save();

  void contributeToCatalog({
    name: product.name,
    barcode: product.barcode,
    category: product.category,
    unit: product.unit,
  });

  return product;
};

export const adjustProductStock = async (ownerId, productId, { adjustment, stock }) => {
  const product = await Product.findOne({
    _id: productId,
    owner: ownerId,
    isActive: true,
  });

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const nextStock =
    stock !== undefined
      ? Number(stock)
      : Number(product.stock) + Number(adjustment);

  if (nextStock < 0) {
    throw new ApiError(400, 'Stock quantity cannot drop below 0');
  }

  product.stock = Number(nextStock.toFixed(3));
  await product.save();
  return product;
};

export const deleteProduct = async (ownerId, productId) => {
  const product = await Product.findOneAndDelete({
    _id: productId,
    owner: ownerId,
  });

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  return product;
};
