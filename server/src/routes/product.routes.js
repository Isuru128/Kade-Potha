import { Router } from 'express';
import {
  listProducts,
  getProductById,
  getProductByBarcode,
  createProduct,
  updateProduct,
  adjustProductStock,
  deleteProduct,
} from '../controllers/product.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import {
  validateCreateProduct,
  validateUpdateProduct,
  validateAdjustStock,
} from '../validators/product.validator.js';

const router = Router();

router.use(protect);

router.get('/', listProducts);
router.get('/barcode/:barcode', getProductByBarcode);
router.get('/:id', getProductById);
router.post('/', validateCreateProduct, createProduct);
router.put('/:id', validateUpdateProduct, updateProduct);
router.patch('/:id/stock', validateAdjustStock, adjustProductStock);
router.delete('/:id', deleteProduct);

export default router;
