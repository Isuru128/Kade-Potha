import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as inventoryService from '../services/inventory.service.js';

export const recordGrn = asyncHandler(async (req, res) => {
  const result = await inventoryService.recordDirectGrn(req.user._id, req.body);
  res
    .status(201)
    .json(new ApiResponse(201, result, 'Direct Goods Received saved successfully'));
});

export const recordReturn = asyncHandler(async (req, res) => {
  const result = await inventoryService.recordReturnToSupplier(
    req.user._id,
    req.body
  );
  res
    .status(201)
    .json(new ApiResponse(201, result, 'Return to Supplier saved successfully'));
});

export const recordInternalNote = asyncHandler(async (req, res) => {
  const result = await inventoryService.recordInternalMovement(
    req.user._id,
    req.body
  );
  res
    .status(201)
    .json(new ApiResponse(201, result, 'Stock note saved successfully'));
});

export const recordVerification = asyncHandler(async (req, res) => {
  const result = await inventoryService.recordStockVerification(
    req.user._id,
    req.body
  );
  res
    .status(201)
    .json(
      new ApiResponse(201, result, 'Stock Verification Note saved successfully')
    );
});

export const listMovements = asyncHandler(async (req, res) => {
  const result = await inventoryService.listMovements(req.user._id, req.query);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Stock movements retrieved successfully'));
});

export const getProductBatches = asyncHandler(async (req, res) => {
  const result = await inventoryService.getProductBatches(
    req.user._id,
    req.params.productId
  );
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Product batches retrieved successfully'));
});

export const applyPriceChange = asyncHandler(async (req, res) => {
  const result = await inventoryService.applyPriceChange(req.user._id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Price updated successfully'));
});

export const listPriceChanges = asyncHandler(async (req, res) => {
  const result = await inventoryService.listPriceChanges(req.user._id, req.query);
  res
    .status(200)
    .json(
      new ApiResponse(200, result, 'Price change history retrieved successfully')
    );
});

export const assignBarcode = asyncHandler(async (req, res) => {
  const result = await inventoryService.assignBarcode(req.user._id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Barcode assigned successfully'));
});
