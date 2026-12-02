import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as reportService from '../services/report.service.js';

export const getOverviewReport = asyncHandler(async (req, res) => {
  const report = await reportService.getOverviewReport(req.user._id, req.query);
  res
    .status(200)
    .json(new ApiResponse(200, report, 'Overview report generated successfully'));
});

export const getTopProductsReport = asyncHandler(async (req, res) => {
  const report = await reportService.getTopProductsReport(req.user._id, req.query);
  res
    .status(200)
    .json(new ApiResponse(200, report, 'Top products report generated successfully'));
});

export const getInventoryReport = asyncHandler(async (req, res) => {
  const inventory = await reportService.getInventoryReport(req.user._id);
  res
    .status(200)
    .json(
      new ApiResponse(200, { inventory }, 'Inventory report generated successfully')
    );
});
