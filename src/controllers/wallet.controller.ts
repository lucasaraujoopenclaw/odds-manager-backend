import { Response } from 'express';
import { WalletService } from '../services/wallet.service';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { AuthenticatedRequest } from '../types';
import { Helpers } from '../utils/helpers';
import { SUCCESS_MESSAGES, TRANSACTION_TYPES } from '../utils/constants';

export class WalletController {
  private walletService: WalletService;

  constructor() {
    this.walletService = new WalletService();
  }

  /**
   * Get user's wallet information
   */
  public getWallet = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const wallet = await this.walletService.getUserWallet(userId);

    res.status(200).json(
      Helpers.createResponse('Wallet retrieved successfully', {
        id: wallet._id,
        userId: wallet.userId,
        balance: wallet.balance,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
        totalTransactions: wallet.transactions.length
      })
    );
  });

  /**
   * Get wallet balance
   */
  public getBalance = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const balance = await this.walletService.getBalance(userId);

    res.status(200).json(
      Helpers.createResponse('Balance retrieved successfully', {
        balance,
        formatted: Helpers.formatCurrency(balance)
      })
    );
  });

  /**
   * Deposit money to wallet
   */
  public deposit = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { amount, description, paymentMethod = 'credit_card' } = req.body;

    // In a real application, you would integrate with a payment processor here
    // For now, we'll just add the money directly to the wallet
    
    const result = await this.walletService.deposit(
      userId,
      amount,
      description || `Deposit via ${paymentMethod}`,
      Helpers.generateTransactionRef('DEP')
    );

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.DEPOSIT_SUCCESS, {
        wallet: {
          balance: result.wallet.balance,
          updatedAt: result.wallet.updatedAt
        },
        transaction: {
          id: result.transaction._id,
          type: result.transaction.type,
          amount: result.transaction.amount,
          description: result.transaction.description,
          reference: result.transaction.reference,
          createdAt: result.transaction.createdAt
        }
      })
    );
  });

  /**
   * Withdraw money from wallet
   */
  public withdraw = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { amount, description, withdrawalMethod = 'bank_transfer' } = req.body;

    // In a real application, you would integrate with a payment processor here
    // and handle the actual transfer of funds
    
    const result = await this.walletService.withdraw(
      userId,
      amount,
      description || `Withdrawal via ${withdrawalMethod}`,
      Helpers.generateTransactionRef('WTH')
    );

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.WITHDRAWAL_SUCCESS, {
        wallet: {
          balance: result.wallet.balance,
          updatedAt: result.wallet.updatedAt
        },
        transaction: {
          id: result.transaction._id,
          type: result.transaction.type,
          amount: result.transaction.amount,
          description: result.transaction.description,
          reference: result.transaction.reference,
          createdAt: result.transaction.createdAt
        }
      })
    );
  });

  /**
   * Get transaction history
   */
  public getTransactionHistory = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const {
      type,
      limit = 50,
      skip = 0,
      startDate,
      endDate
    } = req.query;

    const options: any = {
      limit: Number(limit),
      skip: Number(skip)
    };

    if (type && Object.values(TRANSACTION_TYPES).includes(type as any)) {
      options.type = type as string;
    }

    if (startDate) {
      options.startDate = new Date(startDate as string);
    }

    if (endDate) {
      options.endDate = new Date(endDate as string);
    }

    const result = await this.walletService.getTransactionHistory(userId, options);

    res.status(200).json(
      Helpers.createResponse('Transaction history retrieved successfully', {
        transactions: result.transactions.map(transaction => ({
          id: transaction._id,
          type: transaction.type,
          amount: transaction.amount,
          description: transaction.description,
          reference: transaction.reference,
          createdAt: transaction.createdAt,
          formattedAmount: Helpers.formatCurrency(transaction.amount)
        })),
        total: result.total,
        limit: Number(limit),
        skip: Number(skip)
      })
    );
  });

  /**
   * Get wallet statistics
   */
  public getWalletStatistics = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const statistics = await this.walletService.getWalletStatistics(userId);

    res.status(200).json(
      Helpers.createResponse('Wallet statistics retrieved successfully', {
        ...statistics,
        formattedBalance: Helpers.formatCurrency(statistics.balance),
        formattedTotalDeposits: Helpers.formatCurrency(statistics.totalDeposits),
        formattedTotalWithdrawals: Helpers.formatCurrency(statistics.totalWithdrawals),
        formattedTotalBets: Helpers.formatCurrency(statistics.totalBets),
        formattedTotalWinnings: Helpers.formatCurrency(statistics.totalWinnings),
        formattedNetProfit: Helpers.formatCurrency(statistics.totalWinnings - statistics.totalBets)
      })
    );
  });

  /**
   * Check if user can afford a specific amount
   */
  public canAfford = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { amount } = req.query;

    if (!amount || isNaN(Number(amount))) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid amount provided')
      );
      return;
    }

    const canAfford = await this.walletService.canAfford(userId, Number(amount));
    const balance = await this.walletService.getBalance(userId);

    res.status(200).json(
      Helpers.createResponse('Affordability check completed', {
        amount: Number(amount),
        canAfford,
        currentBalance: balance,
        shortfall: canAfford ? 0 : Number(amount) - balance
      })
    );
  });

  /**
   * Get transaction by reference
   */
  public getTransactionByReference = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { reference } = req.params;

    const wallet = await this.walletService.getUserWallet(userId);
    const transaction = wallet.transactions.find(t => t.reference === reference);

    if (!transaction) {
      res.status(404).json(
        Helpers.createErrorResponse('Transaction not found')
      );
      return;
    }

    res.status(200).json(
      Helpers.createResponse('Transaction retrieved successfully', {
        id: transaction._id,
        type: transaction.type,
        amount: transaction.amount,
        description: transaction.description,
        reference: transaction.reference,
        createdAt: transaction.createdAt,
        formattedAmount: Helpers.formatCurrency(transaction.amount)
      })
    );
  });

  // Admin-only endpoints below

  /**
   * Get all wallets (Admin only)
   */
  public getAllWallets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const {
      page = 1,
      limit = 20,
      sortBy = 'updatedAt',
      sortOrder = 'desc'
    } = req.query;

    const result = await this.walletService.getWallets({
      page: Number(page),
      limit: Number(limit),
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc'
    });

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'Wallets retrieved successfully',
        result.wallets.map(wallet => ({
          id: wallet._id,
          userId: wallet.userId,
          balance: wallet.balance,
          totalTransactions: wallet.transactions.length,
          createdAt: wallet.createdAt,
          updatedAt: wallet.updatedAt,
          formattedBalance: Helpers.formatCurrency(wallet.balance)
        })),
        result.total,
        result.page,
        result.limit
      )
    );
  });

  /**
   * Get wallet by user ID (Admin only)
   */
  public getWalletByUserId = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { userId } = req.params;

    const wallet = await this.walletService.getUserWallet(userId);

    res.status(200).json(
      Helpers.createResponse('Wallet retrieved successfully', {
        id: wallet._id,
        userId: wallet.userId,
        balance: wallet.balance,
        transactions: wallet.transactions.slice(-10).map(transaction => ({
          id: transaction._id,
          type: transaction.type,
          amount: transaction.amount,
          description: transaction.description,
          reference: transaction.reference,
          createdAt: transaction.createdAt
        })),
        totalTransactions: wallet.transactions.length,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
        formattedBalance: Helpers.formatCurrency(wallet.balance)
      })
    );
  });

  /**
   * Get overall wallet statistics (Admin only)
   */
  public getOverallStatistics = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const statistics = await this.walletService.getAllWalletsStatistics();

    res.status(200).json(
      Helpers.createResponse('Overall wallet statistics retrieved successfully', {
        ...statistics,
        formattedTotalBalance: Helpers.formatCurrency(statistics.totalBalance),
        formattedTotalDeposits: Helpers.formatCurrency(statistics.totalDeposits),
        formattedTotalWithdrawals: Helpers.formatCurrency(statistics.totalWithdrawals),
        formattedTotalBets: Helpers.formatCurrency(statistics.totalBets),
        formattedTotalWinnings: Helpers.formatCurrency(statistics.totalWinnings),
        formattedAverageBalance: Helpers.formatCurrency(statistics.averageBalance)
      })
    );
  });

  /**
   * Transfer funds between wallets (Admin only)
   */
  public transferFunds = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { fromUserId, toUserId, amount, reason } = req.body;

    if (!fromUserId || !toUserId || !amount) {
      res.status(400).json(
        Helpers.createErrorResponse('From user ID, to user ID, and amount are required')
      );
      return;
    }

    if (fromUserId === toUserId) {
      res.status(400).json(
        Helpers.createErrorResponse('Cannot transfer to the same wallet')
      );
      return;
    }

    const result = await this.walletService.transferFunds(
      fromUserId,
      toUserId,
      amount,
      reason || 'Admin transfer'
    );

    res.status(200).json(
      Helpers.createResponse('Funds transferred successfully', {
        fromWallet: {
          userId: result.fromWallet.userId,
          newBalance: result.fromWallet.balance,
          formattedBalance: Helpers.formatCurrency(result.fromWallet.balance)
        },
        toWallet: {
          userId: result.toWallet.userId,
          newBalance: result.toWallet.balance,
          formattedBalance: Helpers.formatCurrency(result.toWallet.balance)
        },
        transferAmount: amount,
        formattedAmount: Helpers.formatCurrency(amount),
        transactions: result.transactions.map(transaction => ({
          id: transaction._id,
          type: transaction.type,
          amount: transaction.amount,
          description: transaction.description,
          reference: transaction.reference,
          createdAt: transaction.createdAt
        }))
      })
    );
  });

  /**
   * Adjust wallet balance (Admin only)
   */
  public adjustBalance = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { userId } = req.params;
    const { amount, reason, type = 'deposit' } = req.body;

    if (!amount || !reason) {
      res.status(400).json(
        Helpers.createErrorResponse('Amount and reason are required')
      );
      return;
    }

    let result;
    if (amount > 0) {
      result = await this.walletService.deposit(
        userId,
        Math.abs(amount),
        `Admin adjustment: ${reason}`,
        Helpers.generateTransactionRef('ADJ')
      );
    } else {
      result = await this.walletService.withdraw(
        userId,
        Math.abs(amount),
        `Admin adjustment: ${reason}`,
        Helpers.generateTransactionRef('ADJ')
      );
    }

    res.status(200).json(
      Helpers.createResponse('Balance adjusted successfully', {
        wallet: {
          userId: result.wallet.userId,
          newBalance: result.wallet.balance,
          formattedBalance: Helpers.formatCurrency(result.wallet.balance)
        },
        adjustment: {
          amount,
          formattedAmount: Helpers.formatCurrency(Math.abs(amount)),
          type: amount > 0 ? 'increase' : 'decrease',
          reason
        },
        transaction: {
          id: result.transaction._id,
          type: result.transaction.type,
          amount: result.transaction.amount,
          description: result.transaction.description,
          reference: result.transaction.reference,
          createdAt: result.transaction.createdAt
        }
      })
    );
  });
}