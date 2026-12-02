import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import CatalogItem from '../models/CatalogItem.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE_PATH = path.resolve(__dirname, '../data/sriLankanProducts.json');

const CATALOG_CATEGORIES = [
  'Grocery',
  'Beverages',
  'Dairy',
  'Snacks',
  'Personal Care',
  'Household',
  'Stationery',
  'General',
];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const loadSeedRecords = () => {
  const raw = JSON.parse(fs.readFileSync(DATA_FILE_PATH, 'utf8'));
  return raw
    .map((entry) => {
      const name = String(entry.name || entry.product_name || '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!name || name.length > 120) return null;
      return {
        itemCode: String(entry.id || entry.itemCode || '').trim(),
        name,
        normalizedName: name.toLowerCase(),
        barcode: entry.barcode ? String(entry.barcode).trim() : '',
        category: entry.category || 'General',
        unit: entry.unit || 'pcs',
        source: 'sri_lanka_seed',
        usageCount: 0,
      };
    })
    .filter(Boolean);
};

export const seedCatalogFromFile = async () => {
  const records = loadSeedRecords();
  const batchSize = 1000;
  let inserted = 0;

  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const ops = batch.map((doc) => ({
      updateOne: {
        filter: { normalizedName: doc.normalizedName },
        update: { $setOnInsert: doc },
        upsert: true,
      },
    }));
    const result = await CatalogItem.bulkWrite(ops, { ordered: false });
    inserted += result.upsertedCount || 0;
  }

  const total = await CatalogItem.estimatedDocumentCount();
  return { inserted, total };
};

export const ensureCatalogSeeded = async () => {
  const existingCount = await CatalogItem.estimatedDocumentCount();
  if (existingCount > 0) {
    return { seeded: false, total: existingCount };
  }

  const { inserted, total } = await seedCatalogFromFile();
  console.log(`Shared Sri Lankan product catalog seeded (${inserted} items, total: ${total}).`);
  return { seeded: true, inserted, total };
};

export const searchCatalog = async ({
  search = '',
  category = 'all',
  page = 1,
  limit = 25,
} = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 25));
  const skip = (safePage - 1) * safeLimit;

  const query = {};
  const trimmedCategory = String(category || '').trim();
  if (trimmedCategory && trimmedCategory !== 'all') {
    query.category = trimmedCategory;
  }

  const trimmedSearch = String(search || '').trim();
  if (trimmedSearch) {
    const tokens = trimmedSearch
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    if (tokens.length === 1) {
      const regex = new RegExp(escapeRegex(tokens[0]), 'i');
      query.$or = [
        { normalizedName: regex },
        { barcode: regex },
        { itemCode: regex },
      ];
    } else if (tokens.length > 1) {
      query.$and = tokens.map((token) => ({
        normalizedName: new RegExp(escapeRegex(token), 'i'),
      }));
    }
  }

  const [items, total] = await Promise.all([
    CatalogItem.find(query)
      .sort({ usageCount: -1, name: 1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    CatalogItem.countDocuments(query),
  ]);

  const sanitizedItems = items.map(
    ({ _id, itemCode, name, barcode, category: cat, unit, source, usageCount }) => ({
      _id,
      id: itemCode || '',
      itemCode: itemCode || '',
      name,
      barcode: barcode || '',
      category: cat || 'General',
      unit: unit || 'pcs',
      source,
      usageCount: usageCount || 0,
    })
  );

  return {
    items: sanitizedItems,
    total,
    page: safePage,
    limit: safeLimit,
    hasMore: skip + sanitizedItems.length < total,
    categories: CATALOG_CATEGORIES,
  };
};

export const getCatalogByBarcode = async (barcode) => {
  const normalizedBarcode = String(barcode || '').trim();
  if (!normalizedBarcode) return null;

  const item = await CatalogItem.findOne({ barcode: normalizedBarcode }).lean();
  if (!item) return null;

  return {
    _id: item._id,
    id: item.itemCode || '',
    itemCode: item.itemCode || '',
    name: item.name,
    barcode: item.barcode || '',
    category: item.category || 'General',
    unit: item.unit || 'pcs',
    source: item.source,
    usageCount: item.usageCount || 0,
  };
};

// Non-blocking community contribution: links barcodes & boosts popularity across all shops
export const contributeToCatalog = async ({ name, barcode = '', category = 'General', unit = 'pcs' }) => {
  try {
    const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
    if (!cleanName || cleanName.length > 120) return;

    const normalizedName = cleanName.toLowerCase();
    const cleanBarcode = String(barcode || '').trim();
    const cleanCategory = String(category || 'General').trim() || 'General';
    const cleanUnit = String(unit || 'pcs').trim() || 'pcs';

    const existing = await CatalogItem.findOne({ normalizedName });
    if (existing) {
      existing.usageCount = (existing.usageCount || 0) + 1;

      if (cleanBarcode && !existing.barcode) {
        const barcodeTaken = await CatalogItem.exists({ barcode: cleanBarcode });
        if (!barcodeTaken) {
          existing.barcode = cleanBarcode;
        }
      }
      await existing.save();
      return;
    }

    const barcodeTaken = cleanBarcode
      ? await CatalogItem.exists({ barcode: cleanBarcode })
      : false;

    await CatalogItem.create({
      name: cleanName,
      normalizedName,
      barcode: barcodeTaken ? '' : cleanBarcode,
      category: cleanCategory,
      unit: cleanUnit,
      source: 'community',
      usageCount: 1,
    });
  } catch {
    // Catalog sync is best-effort and must never fail a shop owner's product save
  }
};
