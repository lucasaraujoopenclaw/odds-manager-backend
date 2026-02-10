import { Types } from 'mongoose';
import { Wallet } from '../models/wallet.model';
import { IWallet, ITransaction } from '../types';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { Helpers } from '../utils/helpers';
import { TRANSACTION_TYPES, WALLET_LIMITS } from '../utils/constants';

export class WalletService {
  /**
   * Get user's wallet
   */
  public async getUserWallet(userId: string): Promise<IWallet> {
    if (!Helpers.isValidObjectId(userId)) {
      throw ErrorMiddleware.validationError('Invalid user ID format');
    }

    let wallet = await Wallet.findOne({ userId }).populate('userId', 'name email').exec();

    // Create wallet if it doesn't exist
    if (!wallet) {
      wallet = await this.createWallet(userId);
    }

    return wallet;
  }

  /**
   * Create wallet for user
   */
  public async createWallet(userId: string): Promise<IWallet> {
    if (!Helpers.isValidObjectId(userId)) {
      throw ErrorMiddleware.validationError('Invalid user ID format');
    }

    // Check if wallet already exists
    const existingWallet = await Wallet.findOne({ userId }).exec();
    if (existingWallet) {
      throw ErrorMiddleware.conflictError('Wallet already exists for this user');
    }

    const wallet = new Wallet({
      userId: Helpers.toObjectId(userId),
      balance: 0,
      transactions: []
    });

    // Add initial transaction
    wallet.addTransaction({
      type: TRANSACTION_TYPES.DEPOSIT,
      amount: 0,
      description: 'Wallet created',
      reference: Helpers.generateTransactionRef('INITIAL')
    });

    return await wallet.save();
  }

  /**
   * Get wallet balance
   */
  public async getBalance(userId: string): Promise<number> {
    const wallet = await this.getUserWallet(userId);
    return wallet.balance;
  }

  /**
   * Deposit money to wallet
   */
  public async deposit(
    userId: string,
    amount: number,
    description: string = 'Wallet deposit',
    reference?: string
  ): Promise<{
    wallet: IWallet;
    transaction: ITransaction;
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid deposit amount');
    }

    if (amount < WALLET_LIMITS.MIN_DEPOSIT) {
      throw ErrorMiddleware.validationError(`Minimum deposit amount is ${WALLET_LIMITS.MIN_DEPOSIT}`);
    }

    if (amount > WALLET_LIMITS.MAX_DEPOSIT) {
      throw ErrorMiddleware.validationError(`Maximum deposit amount is ${WALLET_LIMITS.MAX_DEPOSIT}`);
    }

    const wallet = await this.getUserWallet(userId);

    // Check if deposit would exceed maximum balance
    if (wallet.balance + amount > WALLET_LIMITS.MAX_BALANCE) {
      throw ErrorMiddleware.validationError(`Deposit would exceed maximum wallet balance of ${WALLET_LIMITS.MAX_BALANCE}`);
    }

    // Update balance
    wallet.updateBalance(amount, 'add');

    // Add transaction
    const transaction = wallet.addTransaction({
      type: TRANSACTION_TYPES.DEPOSIT,
      amount,
      description,
      reference: reference || Helpers.generateTransactionRef('DEP')
    });

    await wallet.save();

    return { wallet, transaction };
  }

  /**
   * Withdraw money from wallet
   */
  public async withdraw(
    userId: string,
    amount: number,
    description: string = 'Wallet withdrawal',
    reference?: string
  ): Promise<{
    wallet: IWallet;
    transaction: ITransaction;
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid withdrawal amount');
    }

    if (amount < WALLET_LIMITS.MIN_WITHDRAWAL) {
      throw ErrorMiddleware.validationError(`Minimum withdrawal amount is ${WALLET_LIMITS.MIN_WITHDRAWAL}`);
    }

    if (amount > WALLET_LIMITS.MAX_WITHDRAWAL) {
      throw ErrorMiddleware.validationError(`Maximum withdrawal amount is ${WALLET_LIMITS.MAX_WITHDRAWAL}`);
    }

    const wallet = await this.getUserWallet(userId);

    // Check if user has sufficient balance
    if (!wallet.canAfford(amount)) {
      throw ErrorMiddleware.validationError('Insufficient wallet balance');
    }

    // Update balance
    wallet.updateBalance(amount, 'subtract');

    // Add transaction
    const transaction = wallet.addTransaction({
      type: TRANSACTION_TYPES.WITHDRAWAL,
      amount,
      description,
      reference: reference || Helpers.generateTransactionRef('WTH')
    });

    await wallet.save();

    return { wallet, transaction };
  }

  /**
   * Deduct money for betting
   */
  public async deductForBet(
    userId: string,
    amount: number,
    betReference: string,
    description?: string
  ): Promise<{
    wallet: IWallet;
    transaction: ITransaction;
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid bet amount');
    }

    const wallet = await this.getUserWallet(userId);

    // Check if user has sufficient balance
    if (!wallet.canAfford(amount)) {
      throw ErrorMiddleware.validationError('Insufficient wallet balance for this bet');
    }

    // Update balance
    wallet.updateBalance(amount, 'subtract');

    // Add transaction
    const transaction = wallet.addTransaction({
      type: TRANSACTION_TYPES.BET,
      amount,
      description: description || `Bet placed: ${betReference}`,
      reference: betReference
    });

    await wallet.save();

    return { wallet, transaction };
  }

  /**
   * Add winnings to wallet
   */
  public async addWinnings(
    userId: string,
    amount: number,
    betReference: string,
    description?: string
  ): Promise<{
    wallet: IWallet;
    transaction: ITransaction;
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid winnings amount');
    }

    const wallet = await this.getUserWallet(userId);

    // Check if winnings would exceed maximum balance
    if (wallet.balance + amount > WALLET_LIMITS.MAX_BALANCE) {
      throw ErrorMiddleware.validationError(`Winnings would exceed maximum wallet balance of ${WALLET_LIMITS.MAX_BALANCE}`);
    }

    // Update balance
    wallet.updateBalance(amount, 'add');

    // Add transaction
    const transaction = wallet.addTransaction({
      type: TRANSACTION_TYPES.WIN,
      amount,
      description: description || `Bet won: ${betReference}`,
      reference: betReference
    });

    await wallet.save();

    return { wallet, transaction };
  }

  /**
   * Refund bet amount
   */
  public async refundBet(
    userId: string,
    amount: number,
    betReference: string,
    description?: string
  ): Promise<{
    wallet: IWallet;
    transaction: ITransaction;
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid refund amount');
    }

    const wallet = await this.getUserWallet(userId);

    // Update balance
    wallet.updateBalance(amount, 'add');

    // Add transaction
    const transaction = wallet.addTransaction({
      type: TRANSACTION_TYPES.REFUND,
      amount,
      description: description || `Bet refunded: ${betReference}`,
      reference: betReference
    });

    await wallet.save();

    return { wallet, transaction };
  }

  /**
   * Get transaction history
   */
  public async getTransactionHistory(
    userId: string,
    options: {
      type?: string;
      limit?: number;
      skip?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{
    transactions: ITransaction[];
    total: number;
  }> {
    const wallet = await this.getUserWallet(userId);
    let transactions = [...wallet.transactions];

    // Filter by type
    if (options.type) {
      transactions = transactions.filter(t => t.type === options.type);
    }

    // Filter by date range
    if (options.startDate || options.endDate) {
      transactions = transactions.filter(t => {
        const transactionDate = new Date(t.createdAt);
        let includeTransaction = true;

        if (options.startDate) {
          includeTransaction = includeTransaction && transactionDate >= options.startDate;
        }

        if (options.endDate) {
          includeTransaction = includeTransaction && transactionDate <= options.endDate;
        }

        return includeTransaction;
      });
    }

    // Sort by date (most recent first)
    transactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = transactions.length;

    // Apply pagination
    if (options.skip) {
      transactions = transactions.slice(options.skip);
    }

    if (options.limit) {
      transactions = transactions.slice(0, options.limit);
    }

    return { transactions, total };
  }

  /**
   * Get wallet statistics
   */
  public async getWalletStatistics(userId: string): Promise<{
    balance: number;
    totalDeposits: number;
    totalWithdrawals: number;
    totalBets: number;
    totalWinnings: number;
    totalRefunds: number;
    transactionCount: number;
    lastTransactionDate: Date | null;
  }> {
    const wallet = await this.getUserWallet(userId);

    const stats = {
      balance: wallet.balance,
      totalDeposits: 0,
      totalWithdrawals: 0,
      totalBets: 0,
      totalWinnings: 0,
      totalRefunds: 0,
      transactionCount: wallet.transactions.length,
      lastTransactionDate: null as Date | null
    };

    // Calculate statistics from transactions
    wallet.transactions.forEach(transaction => {
      switch (transaction.type) {
        case TRANSACTION_TYPES.DEPOSIT:
          stats.totalDeposits += transaction.amount;
          break;
        case TRANSACTION_TYPES.WITHDRAWAL:
          stats.totalWithdrawals += transaction.amount;
          break;
        case TRANSACTION_TYPES.BET:
          stats.totalBets += transaction.amount;
          break;
        case TRANSACTION_TYPES.WIN:
          stats.totalWinnings += transaction.amount;
          break;
        case TRANSACTION_TYPES.REFUND:
          stats.totalRefunds += transaction.amount;
          break;
      }
    });

    // Get last transaction date
    if (wallet.transactions.length > 0) {
      const sortedTransactions = wallet.transactions.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      stats.lastTransactionDate = sortedTransactions[0].createdAt;
    }

    return stats;
  }

  /**
   * Check if user can afford amount
   */
  public async canAfford(userId: string, amount: number): Promise<boolean> {
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      return false;
    }

    const wallet = await this.getUserWallet(userId);
    return wallet.canAfford(amount);
  }

  /**
   * Get multiple wallets (admin function)
   */
  public async getWallets(options: {
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<{
    wallets: IWallet[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const {
      page = 1,
      limit = 20,
      sortBy = 'updatedAt',
      sortOrder = 'desc'
    } = options;

    const { page: currentPage, limit: currentLimit, skip } = Helpers.calculatePagination(page, limit);

    const sortOption: any = {};
    sortOption[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const [wallets, total] = await Promise.all([
      Wallet.find()
        .populate('userId', 'name email')
        .sort(sortOption)
        .skip(skip)
        .limit(currentLimit)
        .exec(),
      Wallet.countDocuments()
    ]);

    return {
      wallets,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit)
    };
  }

  /**
   * Get wallet statistics for all users (admin function)
   */
  public async getAllWalletsStatistics(): Promise<{
    totalWallets: number;
    totalBalance: number;
    totalDeposits: number;
    totalWithdrawals: number;
    totalBets: number;
    totalWinnings: number;
    averageBalance: number;
  }> {
    const stats = await Wallet.aggregate([
      {
        $group: {
          _id: null,
          totalWallets: { $sum: 1 },
          totalBalance: { $sum: '$balance' },
          totalTransactions: { $sum: { $size: '$transactions' } },
          transactions: { $push: '$transactions' }
        }
      },
      {
        $project: {
          totalWallets: 1,
          totalBalance: 1,
          totalTransactions: 1,
          allTransactions: {
            $reduce: {
              input: '$transactions',
              initialValue: [],
              in: { $concatArrays: ['$$value', '$$this'] }
            }
          }
        }
      }
    ]);

    if (!stats.length) {
      return {
        totalWallets: 0,
        totalBalance: 0,
        totalDeposits: 0,
        totalWithdrawals: 0,
        totalBets: 0,
        totalWinnings: 0,
        averageBalance: 0
      };
    }

    const result = stats[0];
    const allTransactions = result.allTransactions || [];

    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let totalBets = 0;
    let totalWinnings = 0;

    allTransactions.forEach((transaction: ITransaction) => {
      switch (transaction.type) {
        case TRANSACTION_TYPES.DEPOSIT:
          totalDeposits += transaction.amount;
          break;
        case TRANSACTION_TYPES.WITHDRAWAL:
          totalWithdrawals += transaction.amount;
          break;
        case TRANSACTION_TYPES.BET:
          totalBets += transaction.amount;
          break;
        case TRANSACTION_TYPES.WIN:
          totalWinnings += transaction.amount;
          break;
      }
    });

    return {
      totalWallets: result.totalWallets,
      totalBalance: result.totalBalance,
      totalDeposits,
      totalWithdrawals,
      totalBets,
      totalWinnings,
      averageBalance: result.totalWallets > 0 ? result.totalBalance / result.totalWallets : 0
    };
  }

  /**
   * Transfer funds between wallets (admin function)
   */
  public async transferFunds(
    fromUserId: string,
    toUserId: string,
    amount: number,
    reason: string = 'Admin transfer'
  ): Promise<{
    fromWallet: IWallet;
    toWallet: IWallet;
    transactions: ITransaction[];
  }> {
    // Validate amount
    if (!Helpers.isNumeric(amount) || amount <= 0) {
      throw ErrorMiddleware.validationError('Invalid transfer amount');
    }

    if (fromUserId === toUserId) {
      throw ErrorMiddleware.validationError('Cannot transfer to same wallet');
    }

    // Get both wallets
    const [fromWallet, toWallet] = await Promise.all([
      this.getUserWallet(fromUserId),
      this.getUserWallet(toUserId)
    ]);

    // Check if sender has sufficient balance
    if (!fromWallet.canAfford(amount)) {
      throw ErrorMiddleware.validationError('Insufficient balance in source wallet');
    }

    // Check if transfer would exceed maximum balance for recipient
    if (toWallet.balance + amount > WALLET_LIMITS.MAX_BALANCE) {
      throw ErrorMiddleware.validationError(`Transfer would exceed maximum wallet balance for recipient`);
    }

    const transferRef = Helpers.generateTransactionRef('TRANSFER');

    // Deduct from sender
    fromWallet.updateBalance(amount, 'subtract');
    const fromTransaction = fromWallet.addTransaction({
      type: TRANSACTION_TYPES.WITHDRAWAL,
      amount,
      description: `Transfer to user ${toUserId}: ${reason}`,
      reference: transferRef
    });

    // Add to recipient
    toWallet.updateBalance(amount, 'add');
    const toTransaction = toWallet.addTransaction({
      type: TRANSACTION_TYPES.DEPOSIT,
      amount,
      description: `Transfer from user ${fromUserId}: ${reason}`,
      reference: transferRef
    });

    // Save both wallets
    await Promise.all([
      fromWallet.save(),
      toWallet.save()
    ]);

    return {
      fromWallet,
      toWallet,
      transactions: [fromTransaction, toTransaction]
    };
  }
}