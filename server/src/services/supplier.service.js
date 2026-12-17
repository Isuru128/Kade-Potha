import Supplier from '../models/Supplier.js';
import ApiError from '../utils/ApiError.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const generateNextSupplierCode = async (ownerId) => {
  const existing = await Supplier.find({ owner: ownerId })
    .select('supplierCode')
    .lean();

  let maxNum = 0;
  for (const s of existing) {
    const match = /^SUP-(\d+)$/i.exec(s.supplierCode || '');
    if (match) {
      maxNum = Math.max(maxNum, Number.parseInt(match[1], 10));
    }
  }
  return `SUP-${String(maxNum + 1).padStart(3, '0')}`;
};

export const listSuppliers = async (ownerId, { search, activeOnly } = {}) => {
  const query = { owner: ownerId };
  if (activeOnly === 'true' || activeOnly === true) {
    query.isActive = true;
  }

  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    query.$or = [
      { supplierCode: regex },
      { name: regex },
      { contactPerson: regex },
      { mobile: regex },
    ];
  }

  const suppliers = await Supplier.find(query).sort({ isActive: -1, name: 1 });
  return { suppliers, total: suppliers.length };
};

export const createSupplier = async (ownerId, payload = {}) => {
  const name = String(payload.name || '').trim();
  if (!name) {
    throw new ApiError(400, 'Please enter the supplier name.');
  }

  const supplierCode = payload.supplierCode
    ? String(payload.supplierCode).trim().toUpperCase()
    : await generateNextSupplierCode(ownerId);

  const duplicate = await Supplier.findOne({ owner: ownerId, supplierCode });
  if (duplicate) {
    throw new ApiError(409, `Supplier code "${supplierCode}" is already used by another supplier.`);
  }

  const supplier = await Supplier.create({
    owner: ownerId,
    supplierCode,
    name,
    address: String(payload.address || '').trim(),
    contactPerson: String(payload.contactPerson || '').trim(),
    email: String(payload.email || '').trim().toLowerCase(),
    mobile: String(payload.mobile || '').trim(),
    creditLimit: Math.max(0, Number(payload.creditLimit) || 0),
    creditPeriod: Math.max(0, Number.parseInt(payload.creditPeriod, 10) || 0),
    discount: Math.min(100, Math.max(0, Number(payload.discount) || 0)),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
  });

  return supplier;
};

export const updateSupplier = async (ownerId, supplierId, payload = {}) => {
  const supplier = await Supplier.findOne({ _id: supplierId, owner: ownerId });
  if (!supplier) {
    throw new ApiError(404, 'This supplier could not be found.');
  }

  if (payload.supplierCode !== undefined) {
    const nextCode = String(payload.supplierCode || '').trim().toUpperCase();
    if (!nextCode) {
      throw new ApiError(400, 'Please enter a supplier code.');
    }
    if (nextCode !== supplier.supplierCode) {
      const dup = await Supplier.findOne({
        owner: ownerId,
        supplierCode: nextCode,
        _id: { $ne: supplier._id },
      });
      if (dup) {
        throw new ApiError(409, `Supplier code "${nextCode}" is already used by another supplier.`);
      }
      supplier.supplierCode = nextCode;
    }
  }

  if (payload.name !== undefined) {
    const nextName = String(payload.name || '').trim();
    if (!nextName) throw new ApiError(400, 'Please enter the supplier name.');
    supplier.name = nextName;
  }
  if (payload.address !== undefined) supplier.address = String(payload.address || '').trim();
  if (payload.contactPerson !== undefined) {
    supplier.contactPerson = String(payload.contactPerson || '').trim();
  }
  if (payload.email !== undefined) {
    supplier.email = String(payload.email || '').trim().toLowerCase();
  }
  if (payload.mobile !== undefined) supplier.mobile = String(payload.mobile || '').trim();
  if (payload.creditLimit !== undefined) {
    supplier.creditLimit = Math.max(0, Number(payload.creditLimit) || 0);
  }
  if (payload.creditPeriod !== undefined) {
    supplier.creditPeriod = Math.max(0, Number.parseInt(payload.creditPeriod, 10) || 0);
  }
  if (payload.discount !== undefined) {
    supplier.discount = Math.min(100, Math.max(0, Number(payload.discount) || 0));
  }
  if (payload.isActive !== undefined) {
    supplier.isActive = Boolean(payload.isActive);
  }

  await supplier.save();
  return supplier;
};

export const deleteSupplier = async (ownerId, supplierId) => {
  const deleted = await Supplier.findOneAndDelete({
    _id: supplierId,
    owner: ownerId,
  });
  if (!deleted) {
    throw new ApiError(404, 'This supplier could not be found.');
  }
  return deleted;
};
