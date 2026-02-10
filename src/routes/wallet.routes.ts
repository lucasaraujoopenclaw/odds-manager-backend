import { Router } from 'express';
import { WalletController } from '../controllers/wallet.controller';
import { AuthMiddleware } from '../middlewares/auth.middleware';
import { ValidationMiddleware } from '../middlewares/validation.middleware';

const router = Router();
const walletController = new WalletController();

// All wallet routes require authentication
router.use(AuthMiddleware.authenticate);

/**
 * @route   GET /api/wallet/balance
 * @desc    Get user's wallet balance
 * @access  Private
 */
router.get(
  '/balance',
  walletController.getBalance
);

/**
 * @route   POST /api/wallet/deposit
 * @desc    Deposit funds to wallet
 * @access  Private
 */
router.post(
  '/deposit',
  ValidationMiddleware.validateDeposit,
  walletController.deposit
);

/**
 * @route   POST /api/wallet/withdraw
 * @desc    Withdraw funds from wallet
 * @access  Private
 */
router.post(
  '/withdraw',
  ValidationMiddleware.validateWithdrawal,
  walletController.withdraw
);

/**
 * @route   GET /api/wallet/transactions
 * @desc    Get transaction history
 * @access  Private
 * @query   type, page, limit, startDate, endDate
 */
router.get(
  '/transactions',
  ValidationMiddleware.validatePagination,
  walletController.getTransactions
);

/**
 * @route   GET /api/wallet/transactions/:id
 * @desc    Get transaction by ID
 * @access  Private
 */
router.get(
  '/transactions/:id',
  ValidationMiddleware.validateObjectId('id'),
  walletController.getTransactionById
);

/**
 * @route   GET /api/wallet/summary
 * @desc    Get wallet summary with statistics
 * @access  Private
 */
router.get(
  '/summary',
  walletController.getWalletSummary
);

/**
 * @route   GET /api/wallet/statistics
 * @desc    Get detailed wallet statistics
 * @access  Private
 * @query   period (7d, 30d, 90d, 1y)
 */
router.get(
  '/statistics',
  walletController.getWalletStatistics
);

/**
 * @route   GET /api/wallet/transactions/recent
 * @desc    Get recent transactions
 * @access  Private
 * @query   limit (default: 10, max: 50)
 */
router.get(
  '/transactions/recent',
  walletController.getRecentTransactions
);

/**
 * @route   GET /api/wallet/transactions/by-type/:type
 * @desc    Get transactions by type
 * @access  Private
 * @query   page, limit, startDate, endDate
 */
router.get(
  '/transactions/by-type/:type',
  ValidationMiddleware.validateTransactionType('type'),
  ValidationMiddleware.validatePagination,
  walletController.getTransactionsByType
);

/**
 * @route   GET /api/wallet/transactions/summary
 * @desc    Get transactions summary by type and date range
 * @access  Private
 * @query   startDate, endDate
 */
router.get(
  '/transactions/summary',
  ValidationMiddleware.validateDateRange,
  walletController.getTransactionsSummary
);

/**
 * @route   POST /api/wallet/transfer
 * @desc    Transfer funds between users (if enabled)
 * @access  Private
 */
router.post(
  '/transfer',
  ValidationMiddleware.validateTransfer,
  walletController.transferFunds
);

/**
 * @route   GET /api/wallet/limits
 * @desc    Get wallet limits and restrictions
 * @access  Private
 */
router.get(
  '/limits',
  walletController.getWalletLimits
);

/**
 * @route   POST /api/wallet/verify-balance
 * @desc    Verify if user can afford a specific amount
 * @access  Private
 */
router.post(
  '/verify-balance',
  ValidationMiddleware.validateAmount,
  walletController.verifyBalance
);

/**
 * @route   GET /api/wallet/pending
 * @desc    Get pending transactions
 * @access  Private
 */
router.get(
  '/pending',
  walletController.getPendingTransactions
);

/**
 * @route   PUT /api/wallet/transactions/:id/cancel
 * @desc    Cancel a pending transaction
 * @access  Private
 */
router.put(
  '/transactions/:id/cancel',
  ValidationMiddleware.validateObjectId('id'),
  walletController.cancelTransaction
);

// Admin routes (would typically be in a separate admin router)

/**
 * @route   GET /api/wallet/admin/all-wallets
 * @desc    Get all user wallets (admin)
 * @access  Private (Admin)
 * @query   page, limit, minBalance, maxBalance
 */
router.get(
  '/admin/all-wallets',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validatePagination,
  walletController.getAllWallets
);

/**
 * @route   GET /api/wallet/admin/user/:userId
 * @desc    Get specific user's wallet (admin)
 * @access  Private (Admin)
 */
router.get(
  '/admin/user/:userId',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('userId'),
  walletController.getUserWallet
);

/**
 * @route   POST /api/wallet/admin/adjust-balance
 * @desc    Manually adjust user balance (admin)
 * @access  Private (Admin)
 */
router.post(
  '/admin/adjust-balance',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateBalanceAdjustment,
  walletController.adjustUserBalance
);

/**
 * @route   GET /api/wallet/admin/statistics
 * @desc    Get overall wallet statistics (admin)
 * @access  Private (Admin)
 */
router.get(
  '/admin/statistics',
  AuthMiddleware.requireAdmin,
  walletController.getOverallStatistics
);

/**
 * @route   GET /api/wallet/admin/high-balance
 * @desc    Get users with high balance (admin)
 * @access  Private (Admin)
 * @query   minBalance, limit
 */
router.get(
  '/admin/high-balance',
  AuthMiddleware.requireAdmin,
  walletController.getHighBalanceUsers
);

/**
 * @route   GET /api/wallet/admin/suspicious
 * @desc    Get suspicious transactions (admin)
 * @access  Private (Admin)
 * @query   page, limit, minAmount
 */
router.get(
  '/admin/suspicious',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validatePagination,
  walletController.getSuspiciousTransactions
);

/**
 * @route   PUT /api/wallet/admin/freeze/:userId
 * @desc    Freeze user wallet (admin)
 * @access  Private (Admin)
 */
router.put(
  '/admin/freeze/:userId',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('userId'),
  walletController.freezeWallet
);

/**
 * @route   PUT /api/wallet/admin/unfreeze/:userId
 * @desc    Unfreeze user wallet (admin)
 * @access  Private (Admin)
 */
router.put(
  '/admin/unfreeze/:userId',
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('userId'),
  walletController.unfreezeWallet
);

export default router;