import { Router } from 'express';
import { ApiResponse } from '../utils/ApiResponse.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);

router.get('/health', (req, res) => {

  res.status(200).json(new ApiResponse(
    200,
    { status: 'ok', database: 'connected' },
    'Service is healthy',
  ));
});

export default router;
