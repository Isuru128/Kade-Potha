import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  getCatalogByBarcode,
  searchCatalog,
} from '../services/catalog.service.js';

export const searchCatalogItems = asyncHandler(async (req, res) => {
  const result = await searchCatalog({
    search: req.query.search,
    category: req.query.category,
    page: req.query.page,
    limit: req.query.limit,
  });

  res
    .status(200)
    .json(new ApiResponse(200, result, 'Catalog products retrieved successfully'));
});

export const lookupCatalogBarcode = asyncHandler(async (req, res) => {
  const item = await getCatalogByBarcode(req.params.barcode);

  res.status(200).json(
    new ApiResponse(
      200,
      { item },
      item
        ? 'Catalog product found'
        : 'No shared catalog match for this barcode yet'
    )
  );
});
