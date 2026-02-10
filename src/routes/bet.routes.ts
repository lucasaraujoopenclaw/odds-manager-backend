import { Router } from 'express';
import { BetController } from '../controllers/bet.controller';
import { AuthMiddleware } from '../middlewares/auth.middleware';
import { ValidationMiddleware } from '../middlewares/validation.middleware';

const router = Router();
const betController = new BetController();

// All bet routes require authentication
router.use(AuthMiddleware.authenticate);

/**
 * @route   POST /api/bets/place
 * @desc    Place a new bet
 * @access  Private
 */
router.post(
  '/place',
  ValidationMiddleware.validateBetPlacement,
  betController.placeBet
);

/**
 * @route   GET /api/bets/
 * @desc    Get user's bets
 * @access  Private
 * @query   status, page, limit, startDate, endDate
 */
router.get(
  '/',
  ValidationMiddleware.validatePagination,
  betController.getUserBets
);

/**
 * @route   GET /api/bets/:id
 * @desc    Get bet by ID
 * @access  Private
 */
router.get(
  '/:id',
  ValidationMiddleware.validateObjectId('id'),
  betController.getBetById
);

/**
 * @route   PUT /api/bets/:id/cancel
 * @desc    Cancel a bet (if still pending)
 * @access  Private
 */
router.put(
  '/:id/cancel',
  ValidationMiddleware.validateObjectId('id'),
  betController.cancelBet
);

/**
 * @route   GET /api/bets/statistics
 * @desc    Get user's betting statistics
 * @access  Private
 */
router.get(
  '/statistics',
  betController.getBetStatistics
);

/**
 * @route   GET /api/bets/recent
 * @desc    Get user's recent bets
 * @access  Private
 * @query   limit (default: 10, max: 50)
 */
router.get(
  '/recent',
  betController.getRecentBets
);

/**
 * @route   GET /api/bets/date-range
 * @desc    Get bets by date range
 * @access  Private
 * @query   startDate, endDate, status, page, limit
 */
router.get(
  '/date-range',
  ValidationMiddleware.validateDateRange,
  ValidationMiddleware.validatePagination,
  betController.getBetsByDateRange
);

/**
 * @route   GET /api/bets/status/:status
 * @desc    Get bets by status
 * @access  Private
 * @query   page, limit, startDate, endDate
 */
router.get(
  '/status/:status',
  ValidationMiddleware.validateBetStatus('status'),
  ValidationMiddleware.validatePagination,
  betController.getUserBets
);

/**
 * @route   GET /api/bets/pending
 * @desc    Get user's pending bets
 * @access  Private
 * @query   page, limit
 */
router.get(
  '/pending',
  ValidationMiddleware.validatePagination,
  (req: any, res: any, next: any) => {
    req.query.status = 'pending';
    next();
  },
  betController.getUserBets
);

/**
 * @route   GET /api/bets/won
 * @desc    Get user's won bets
 * @access  Private
 * @query   page, limit, startDate, endDate
 */
router.get(
  '/won',
  ValidationMiddleware.validatePagination,
  (req: any, res: any, next: any) => {
    req.query.status = 'won';
    next();
  },
  betController.getUserBets
);

/**
 * @route   GET /api/bets/lost
 * @desc    Get user's lost bets
 * @access  Private
 * @query   page, limit, startDate, endDate
 */
router.get(
  '/lost',
  ValidationMiddleware.validatePagination,
  (req: any, res: any, next: any) => {
    req.query.status = 'lost';
    next();
  },
  betController.getUserBets
);

// Admin routes (would typically be in a separate admin router)

/**
 * @route   GET /api/bets/admin/all-pending
 * @desc    Get all pending bets (admin)
 * @access  Private (Admin)
 * @query   page, limit
 */
router.get(
  '/admin/all-pending',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validatePagination,
  betController.getAllPendingBets
);

/**
 * @route   PUT /api/bets/admin/:id/settle-won
 * @desc    Settle bet as won (admin)
 * @access  Private (Admin)
 */
router.put(
  '/admin/:id/settle-won',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('id'),
  betController.settleBetAsWon
);

/**
 * @route   PUT /api/bets/admin/:id/settle-lost
 * @desc    Settle bet as lost (admin)
 * @access  Private (Admin)
 */
router.put(
  '/admin/:id/settle-lost',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('id'),
  betController.settleBetAsLost
);

/**
 * @route   GET /api/bets/admin/statistics
 * @desc    Get overall betting statistics (admin)
 * @access  Private (Admin)
 */
router.get(
  '/admin/statistics',
  AuthMiddleware.requireAdmin,
  betController.getOverallStatistics
);

/**
 * @route   GET /api/bets/admin/high-stakes
 * @desc    Get high stakes bets (admin)
 * @access  Private (Admin)
 * @query   minStake, limit
 */
router.get(
  '/admin/high-stakes',
  AuthMiddleware.requireAdmin,
  betController.getHighStakesBets
);

/**
 * @route   POST /api/bets/admin/auto-settle
 * @desc    Auto settle bets for a specific odd (admin)
 * @access  Private (Admin)
 */
router.post(
  '/admin/auto-settle',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateAutoSettle,
  betController.autoSettleBets
);

/**
 * @route   POST /api/bets/admin/cancel-for-odd
 * @desc    Cancel all bets for a specific odd (admin)
 * @access  Private (Admin)
 */
router.post(
  '/admin/cancel-for-odd',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateCancelForOdd,
  betController.cancelBetsForOdd
);

/**
 * @route   GET /api/bets/admin/user/:userId
 * @desc    Get bets for specific user (admin)
 * @access  Private (Admin)
 * @query   status, page, limit, startDate, endDate
 */
router.get(
  '/admin/user/:userId',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('userId'),
  ValidationMiddleware.validatePagination,
  (req: any, res: any, next: any) => {
    // Add userId from params to the query for the controller
    req.query.userId = req.params.userId;
    next();
  },
  betController.getUserBets
);

/**
 * @route   GET /api/bets/admin/by-odd/:oddId
 * @desc    Get all bets for a specific odd (admin)
 * @access  Private (Admin)
 * @query   status, page, limit
 */
router.get(
  '/admin/by-odd/:oddId',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('oddId'),
  ValidationMiddleware.validatePagination,
  betController.getBetsByOdd
);

/**
 * @route   GET /api/bets/admin/today
 * @desc    Get today's bets (admin)
 * @access  Private (Admin)
 * @query   page, limit
 */
router.get(
  '/admin/today',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validatePagination,
  (req: any, res: any, next: any) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    req.query.startDate = today.toISOString();
    req.query.endDate = tomorrow.toISOString();
    next();
  },
  betController.getBetsByDateRange
);

/**
 * @route   GET /api/bets/admin/report
 * @desc    Get betting report for date range (admin)
 * @access  Private (Admin)
 * @query   startDate, endDate, format (json, csv)
 */
router.get(
  '/admin/report',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateDateRange,
  betController.getBettingReport
);

export default router;