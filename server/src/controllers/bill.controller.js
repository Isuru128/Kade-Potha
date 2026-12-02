import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as billService from '../services/bill.service.js';

export const createBill = asyncHandler(async (req, res) => {
  const bill = await billService.createBill(req.user._id, req.body);
  res.status(201).json(new ApiResponse(201, { bill }, 'Bill created successfully'));
});

export const listBills = asyncHandler(async (req, res) => {
  const result = await billService.listBills(req.user._id, req.query);
  res.status(200).json(new ApiResponse(200, result, 'Bills fetched successfully'));
});

export const getBillById = asyncHandler(async (req, res) => {
  const bill = await billService.getBillById(req.user._id, req.params.id);
  res.status(200).json(new ApiResponse(200, { bill }, 'Bill fetched successfully'));
});

export const voidBill = asyncHandler(async (req, res) => {
  const bill = await billService.voidBill(req.user._id, req.params.id);
  res
    .status(200)
    .json(new ApiResponse(200, { bill }, 'Bill voided and stock restored'));
});

export const deleteBill = asyncHandler(async (req, res) => {
  await billService.deleteBill(req.user._id, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Bill deleted successfully'));
});
