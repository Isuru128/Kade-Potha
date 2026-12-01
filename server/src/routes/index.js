import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import productRoutes from './product.routes.js';
import billRoutes from './bill.routes.js';
import reportRoutes from './report.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/bills', billRoutes);
router.use('/reports', reportRoutes);

export default router;
