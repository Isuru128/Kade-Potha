import { Router } from 'express';
import {
  createBill,
  listBills,
  getBillById,
  voidBill,
  deleteBill,
} from '../controllers/bill.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateCreateBill } from '../validators/bill.validator.js';

const router = Router();

router.use(protect);

router.get('/', listBills);
router.get('/:id', getBillById);
router.post('/', validateCreateBill, createBill);
router.patch('/:id/void', voidBill);
router.delete('/:id', deleteBill);

export default router;
