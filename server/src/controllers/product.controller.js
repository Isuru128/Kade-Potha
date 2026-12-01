import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as productService from '../services/product.service.js';

export const listProducts = asyncHandler(async (req, res) => {
  const result = await productService.listProducts(req.user._id, req.query);
  res.status(200).json(new ApiResponse(200, result, 'Products fetched successfully'));
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.user._id, req.params.id);
  res.status(200).json(new ApiResponse(200, { product }, 'Product fetched successfully'));
});

export const getProductByBarcode = asyncHandler(async (req, res) => {
  const product = await productService.getProductByBarcode(
    req.user._id,
    req.params.barcode
  );
  res.status(200).json(new ApiResponse(200, { product }, 'Product found'));
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.user._id, req.body);
  res.status(201).json(new ApiResponse(201, { product }, 'Product created successfully'));
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.user._id,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse(200, { product }, 'Product updated successfully'));
});

export const adjustProductStock = asyncHandler(async (req, res) => {
  const product = await productService.adjustProductStock(
    req.user._id,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse(200, { product }, 'Stock updated successfully'));
});

export const deleteProduct = asyncHandler(async (req, res) => {
  await productService.deleteProduct(req.user._id, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Product deleted successfully'));
});
