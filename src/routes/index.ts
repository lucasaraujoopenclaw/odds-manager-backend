import { Router } from 'express';
import authRoutes from './auth.routes';
import oddsRoutes from './odds.routes';
import walletRoutes from './wallet.routes';
import betRoutes from './bet.routes';

const router = Router();

// API Routes
router.use('/auth', authRoutes);
router.use('/odds', oddsRoutes);
router.use('/wallet', walletRoutes);
router.use('/bets', betRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Odds Manager API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Info endpoint
router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Odds Manager API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      odds: '/api/odds',
      wallet: '/api/wallet',
      bets: '/api/bets'
    },
    documentation: '/api/docs',
    health: '/api/health'
  });
});

// 404 handler for API routes
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found`,
    error: 'Not Found'
  });
});

export default router;