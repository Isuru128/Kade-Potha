import { Router } from 'express';
import {
  getOverviewReport,
  getTopProductsReport,
  getInventoryReport,
} from '../controllers/report.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateReportQuery } from '../validators/report.validator.js';

const router = Router();

router.use(protect);

router.get('/overview', validateReportQuery, getOverviewReport);
router.get('/top-products', validateReportQuery, getTopProductsReport);
router.get('/inventory', getInventoryReport);

export default router;
