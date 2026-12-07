import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as supplierService from '../services/supplier.service.js';

export const listSuppliers = asyncHandler(async (req, res) => {
  const result = await supplierService.listSuppliers(req.user._id, req.query);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Suppliers retrieved successfully'));
});

export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.user._id, req.body);
  res
    .status(201)
    .json(new ApiResponse(201, { supplier }, 'Supplier created successfully'));
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(
    req.user._id,
    req.params.id,
    req.body
  );
  res
    .status(200)
    .json(new ApiResponse(200, { supplier }, 'Supplier updated successfully'));
});

export const deleteSupplier = asyncHandler(async (req, res) => {
  await supplierService.deleteSupplier(req.user._id, req.params.id);
  res
    .status(200)
    .json(new ApiResponse(200, null, 'Supplier deleted successfully'));
});
