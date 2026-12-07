import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import {
  recordGrn,
  recordReturn,
  recordInternalNote,
  recordVerification,
  listMovements,
  getProductBatches,
  applyPriceChange,
  listPriceChanges,
  assignBarcode,
} from '../controllers/inventory.controller.js';

const router = Router();

router.use(protect);

router.get('/movements', listMovements);
router.post('/grn', recordGrn);
router.post('/returns', recordReturn);
router.post('/notes', recordInternalNote);
router.post('/verifications', recordVerification);

router.get('/batches/:productId', getProductBatches);

router.get('/price-changes', listPriceChanges);
router.post('/price-changes', applyPriceChange);

router.post('/barcode-assign', assignBarcode);

export default router;
