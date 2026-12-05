import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import {
  lookupCatalogBarcode,
  searchCatalogItems,
} from '../controllers/catalog.controller.js';

const router = Router();

router.use(protect);

router.get('/', searchCatalogItems);
router.get('/barcode/:barcode', lookupCatalogBarcode);

export default router;
