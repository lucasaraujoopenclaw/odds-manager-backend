import { Types } from 'mongoose';
import { Bet } from '../models/bet.model';
import { Odd } from '../models/odd.model';
import { IBet, BetStatus } from '../types';
import { WalletService } from './wallet.service';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { Helpers } from '../utils/helpers';
import { BET_STATUS, BET_LIMITS } from '../utils/constants';

export class BetService {
  private walletService: WalletService;

  constructor() {
    this.walletService = new WalletService();
  }

  /**
   * Place a new bet
   */
  public async placeBet(
    userId: string,
    oddId: string,
    stake: number
  ): Promise<IBet> {
    // Validate inputs
    if (!Helpers.isValidObjectId(userId)) {
      throw ErrorMiddleware.validationError('Invalid user ID format');
    }

    if (!Helpers.isValidObjectId(oddId)) {
      throw ErrorMiddleware.validationError('Invalid odd ID format');
    }

    if (!Helpers.isNumeric(stake) || stake <= 0) {
      throw ErrorMiddleware.validationError('Invalid stake amount');
    }

    if (stake < BET_LIMITS.MIN_STAKE) {
      throw ErrorMiddleware.validationError(`Minimum stake is ${BET_LIMITS.MIN_STAKE}`);
    }

    if (stake > BET_LIMITS.MAX_STAKE) {
      throw ErrorMiddleware.validationError(`Maximum stake is ${BET_LIMITS.MAX_STAKE}`);
    }

    // Get the odd
    const odd = await Odd.findById(oddId).exec();
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    // Check if odd is still active and not expired
    if (!odd.canBet()) {
      throw ErrorMiddleware.validationError('This odd is no longer available for betting');
    }

    // Check if user can afford the bet
    const canAfford = await this.walletService.canAfford(userId, stake);
    if (!canAfford) {
      throw ErrorMiddleware.validationError('Insufficient wallet balance');
    }

    // Calculate potential win
    const potentialWin = Helpers.calculatePotentialWin(stake, odd.odds);

    // Create the bet
    const bet = new Bet({
      userId: Helpers.toObjectId(userId),
      oddId: Helpers.toObjectId(oddId),
      stake,
      odds: odd.odds,
      potentialWin,
      status: BET_STATUS.PENDING,
      placedAt: new Date()
    });

    // Save bet first to get the bet ID for transaction reference
    const savedBet = await bet.save();

    try {
      // Deduct stake from wallet
      await this.walletService.deductForBet(
        userId,
        stake,
        savedBet._id.toString(),
        `Bet on ${odd.event} - ${odd.selection}`
      );

      return savedBet;
    } catch (error) {
      // If wallet deduction fails, remove the bet
      await Bet.findByIdAndDelete(savedBet._id);
      throw error;
    }
  }

  /**
   * Get bet by ID
   */
  public async getBetById(id: string, userId?: string): Promise<IBet | null> {
    if (!Helpers.isValidObjectId(id)) {
      throw ErrorMiddleware.validationError('Invalid bet ID format');
    }

    const query: any = { _id: id };
    if (userId) {
      if (!Helpers.isValidObjectId(userId)) {
        throw ErrorMiddleware.validationError('Invalid user ID format');
      }
      query.userId = userId;
    }

    const bet = await Bet.findOne(query)
      .populate('userId', 'name email')
      .populate('oddId', 'sport league event market selection odds status eventStartTime')
      .exec();

    if (!bet) {
      throw ErrorMiddleware.notFoundError('Bet not found');
    }

    return bet;
  }

  /**
   * Get user's bets
   */
  public async getUserBets(
    userId: string,
    options: {
      status?: BetStatus;
      page?: number;
      limit?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{
    bets: IBet[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    if (!Helpers.isValidObjectId(userId)) {
      throw ErrorMiddleware.validationError('Invalid user ID format');
    }

    const {
      status,
      page = 1,
      limit = 20,
      startDate,
      endDate
    } = options;

    const { page: currentPage, limit: currentLimit, skip } = Helpers.calculatePagination(page, limit);

    // Build query
    const query: any = { userId };

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      query.placedAt = {};
      if (startDate) {
        query.placedAt.$gte = startDate;
      }
      if (endDate) {
        query.placedAt.$lte = endDate;
      }
    }

    // Execute query
    const [bets, total] = await Promise.all([
      Bet.find(query)
        .populate('oddId', 'sport league event market selection odds status eventStartTime')
        .sort({ placedAt: -1 })
        .skip(skip)
        .limit(currentLimit)
        .exec(),
      Bet.countDocuments(query)
    ]);

    return {
      bets,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit)
    };
  }

  /**
   * Get all pending bets
   */
  public async getPendingBets(options: {
    page?: number;
    limit?: number;
  } = {}): Promise<{
    bets: IBet[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { page = 1, limit = 50 } = options;
    const { page: currentPage, limit: currentLimit, skip } = Helpers.calculatePagination(page, limit);

    const query = { status: BET_STATUS.PENDING };

    const [bets, total] = await Promise.all([
      Bet.find(query)
        .populate('userId', 'name email')
        .populate('oddId', 'sport league event market selection odds status eventStartTime')
        .sort({ placedAt: -1 })
        .skip(skip)
        .limit(currentLimit)
        .exec(),
      Bet.countDocuments(query)
    ]);

    return {
      bets,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit)
    };
  }

  /**
   * Settle bet as won
   */
  public async settleBetAsWon(betId: string): Promise<IBet> {
    const bet = await this.getBetById(betId);
    if (!bet) {
      throw ErrorMiddleware.notFoundError('Bet not found');
    }

    if (bet.isSettled()) {
      throw ErrorMiddleware.validationError('Bet is already settled');
    }

    // Settle bet as won
    bet.settle('won');
    const settledBet = await bet.save();

    // Add winnings to wallet
    await this.walletService.addWinnings(
      bet.userId.toString(),
      bet.potentialWin,
      betId,
      `Bet won: ${(bet.oddId as any)?.event || 'Unknown event'} - ${(bet.oddId as any)?.selection || 'Unknown selection'}`
    );

    return settledBet;
  }

  /**
   * Settle bet as lost
   */
  public async settleBetAsLost(betId: string): Promise<IBet> {
    const bet = await this.getBetById(betId);
    if (!bet) {
      throw ErrorMiddleware.notFoundError('Bet not found');
    }

    if (bet.isSettled()) {
      throw ErrorMiddleware.validationError('Bet is already settled');
    }

    // Settle bet as lost
    bet.settle('lost');
    return await bet.save();
  }

  /**
   * Cancel bet (refund stake)
   */
  public async cancelBet(betId: string, reason: string = 'Bet cancelled'): Promise<IBet> {
    const bet = await this.getBetById(betId);
    if (!bet) {
      throw ErrorMiddleware.notFoundError('Bet not found');
    }

    if (bet.isSettled()) {
      throw ErrorMiddleware.validationError('Cannot cancel a settled bet');
    }

    // Cancel the bet
    bet.cancel();
    const cancelledBet = await bet.save();

    // Refund the stake
    await this.walletService.refundBet(
      bet.userId.toString(),
      bet.stake,
      betId,
      reason
    );

    return cancelledBet;
  }

  /**
   * Refund bet (void bet)
   */
  public async refundBet(betId: string, reason: string = 'Bet refunded'): Promise<IBet> {
    const bet = await this.getBetById(betId);
    if (!bet) {
      throw ErrorMiddleware.notFoundError('Bet not found');
    }

    // Refund the bet
    bet.refund();
    const refundedBet = await bet.save();

    // Refund the stake
    await this.walletService.refundBet(
      bet.userId.toString(),
      bet.stake,
      betId,
      reason
    );

    return refundedBet;
  }

  /**
   * Get bet statistics for user
   */
  public async getUserBetStatistics(userId: string): Promise<{
    totalBets: number;
    totalStaked: number;
    totalWon: number;
    wonBets: number;
    lostBets: number;
    pendingBets: number;
    cancelledBets: number;
    refundedBets: number;
    winRate: number;
    netProfit: number;
    averageStake: number;
    averageOdds: number;
    biggestWin: number;
    biggestLoss: number;
  }> {
    if (!Helpers.isValidObjectId(userId)) {
      throw ErrorMiddleware.validationError('Invalid user ID format');
    }

    const stats = await Bet.calculateUserStats(userId);

    // Get additional statistics
    const [biggestWin, biggestLoss, avgStake, avgOdds] = await Promise.all([
      Bet.findOne({ userId, status: BET_STATUS.WON })
        .sort({ potentialWin: -1 })
        .select('potentialWin')
        .exec(),
      Bet.findOne({ userId, status: BET_STATUS.LOST })
        .sort({ stake: -1 })
        .select('stake')
        .exec(),
      Bet.aggregate([
        { $match: { userId: new Types.ObjectId(userId) } },
        { $group: { _id: null, avgStake: { $avg: '$stake' } } }
      ]),
      Bet.aggregate([
        { $match: { userId: new Types.ObjectId(userId) } },
        { $group: { _id: null, avgOdds: { $avg: '$odds' } } }
      ])
    ]);

    return {
      ...stats,
      cancelledBets: await Bet.countDocuments({ userId, status: BET_STATUS.CANCELLED }),
      refundedBets: await Bet.countDocuments({ userId, status: BET_STATUS.REFUNDED }),
      averageStake: avgStake[0]?.avgStake || 0,
      averageOdds: avgOdds[0]?.avgOdds || 0,
      biggestWin: biggestWin?.potentialWin || 0,
      biggestLoss: biggestLoss?.stake || 0
    };
  }

  /**
   * Get overall betting statistics (admin)
   */
  public async getOverallStatistics(): Promise<{
    totalBets: number;
    totalStaked: number;
    totalPaid: number;
    totalProfit: number;
    activeBets: number;
    settledBets: number;
    averageStake: number;
    averageOdds: number;
    popularSports: Array<{ sport: string; count: number }>;
    popularMarkets: Array<{ market: string; count: number }>;
  }> {
    const [
      totalStats,
      statusCounts,
      avgStats,
      popularSports,
      popularMarkets
    ] = await Promise.all([
      Bet.aggregate([
        {
          $group: {
            _id: null,
            totalBets: { $sum: 1 },
            totalStaked: { $sum: '$stake' },
            totalPaid: {
              $sum: {
                $cond: [
                  { $eq: ['$status', BET_STATUS.WON] },
                  '$potentialWin',
                  0
                ]
              }
            }
          }
        }
      ]),
      Bet.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]),
      Bet.aggregate([
        {
          $group: {
            _id: null,
            avgStake: { $avg: '$stake' },
            avgOdds: { $avg: '$odds' }
          }
        }
      ]),
      Bet.aggregate([
        {
          $lookup: {
            from: 'odds',
            localField: 'oddId',
            foreignField: '_id',
            as: 'odd'
          }
        },
        { $unwind: '$odd' },
        {
          $group: {
            _id: '$odd.sport',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]),
      Bet.aggregate([
        {
          $lookup: {
            from: 'odds',
            localField: 'oddId',
            foreignField: '_id',
            as: 'odd'
          }
        },
        { $unwind: '$odd' },
        {
          $group: {
            _id: '$odd.market',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ])
    ]);

    const total = totalStats[0] || { totalBets: 0, totalStaked: 0, totalPaid: 0 };
    const avg = avgStats[0] || { avgStake: 0, avgOdds: 0 };
    
    const statusMap: Record<string, number> = {};
    statusCounts.forEach((status: any) => {
      statusMap[status._id] = status.count;
    });

    return {
      totalBets: total.totalBets,
      totalStaked: total.totalStaked,
      totalPaid: total.totalPaid,
      totalProfit: total.totalStaked - total.totalPaid,
      activeBets: statusMap[BET_STATUS.PENDING] || 0,
      settledBets: (statusMap[BET_STATUS.WON] || 0) + (statusMap[BET_STATUS.LOST] || 0),
      averageStake: avg.avgStake,
      averageOdds: avg.avgOdds,
      popularSports: popularSports.map((item: any) => ({
        sport: item._id,
        count: item.count
      })),
      popularMarkets: popularMarkets.map((item: any) => ({
        market: item._id,
        count: item.count
      }))
    };
  }

  /**
   * Automatically settle bets based on odds results
   */
  public async autoSettleBets(oddId: string, winningSelections: string[]): Promise<{
    settled: number;
    errors: string[];
  }> {
    if (!Helpers.isValidObjectId(oddId)) {
      throw ErrorMiddleware.validationError('Invalid odd ID format');
    }

    const stats = { settled: 0, errors: [] as string[] };

    try {
      // Get all pending bets for this odd
      const pendingBets = await Bet.find({
        oddId,
        status: BET_STATUS.PENDING
      }).populate('oddId').exec();

      for (const bet of pendingBets) {
        try {
          const odd = bet.oddId as any;
          const isWinning = winningSelections.includes(odd.selection);

          if (isWinning) {
            await this.settleBetAsWon(bet._id.toString());
          } else {
            await this.settleBetAsLost(bet._id.toString());
          }

          stats.settled++;
        } catch (error) {
          stats.errors.push(`Error settling bet ${bet._id}: ${error}`);
        }
      }
    } catch (error) {
      stats.errors.push(`Error fetching bets for odd ${oddId}: ${error}`);
    }

    return stats;
  }

  /**
   * Cancel all bets for a specific odd (e.g., when event is cancelled)
   */
  public async cancelBetsForOdd(oddId: string, reason: string = 'Event cancelled'): Promise<{
    cancelled: number;
    errors: string[];
  }> {
    if (!Helpers.isValidObjectId(oddId)) {
      throw ErrorMiddleware.validationError('Invalid odd ID format');
    }

    const stats = { cancelled: 0, errors: [] as string[] };

    try {
      // Get all pending bets for this odd
      const pendingBets = await Bet.find({
        oddId,
        status: BET_STATUS.PENDING
      }).exec();

      for (const bet of pendingBets) {
        try {
          await this.cancelBet(bet._id.toString(), reason);
          stats.cancelled++;
        } catch (error) {
          stats.errors.push(`Error cancelling bet ${bet._id}: ${error}`);
        }
      }
    } catch (error) {
      stats.errors.push(`Error fetching bets for odd ${oddId}: ${error}`);
    }

    return stats;
  }

  /**
   * Get recent bets (admin)
   */
  public async getRecentBets(limit: number = 50): Promise<IBet[]> {
    return await Bet.find()
      .populate('userId', 'name email')
      .populate('oddId', 'sport league event market selection odds status')
      .sort({ placedAt: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get high stakes bets (admin)
   */
  public async getHighStakesBets(minStake: number = 1000, limit: number = 50): Promise<IBet[]> {
    return await Bet.find({ stake: { $gte: minStake } })
      .populate('userId', 'name email')
      .populate('oddId', 'sport league event market selection odds status')
      .sort({ stake: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get bets by date range
   */
  public async getBetsByDateRange(
    startDate: Date,
    endDate: Date,
    options: {
      status?: BetStatus;
      userId?: string;
      page?: number;
      limit?: number;
    } = {}
  ): Promise<{
    bets: IBet[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { status, userId, page = 1, limit = 50 } = options;
    const { page: currentPage, limit: currentLimit, skip } = Helpers.calculatePagination(page, limit);

    const query: any = {
      placedAt: {
        $gte: startDate,
        $lte: endDate
      }
    };

    if (status) {
      query.status = status;
    }

    if (userId) {
      if (!Helpers.isValidObjectId(userId)) {
        throw ErrorMiddleware.validationError('Invalid user ID format');
      }
      query.userId = userId;
    }

    const [bets, total] = await Promise.all([
      Bet.find(query)
        .populate('userId', 'name email')
        .populate('oddId', 'sport league event market selection odds status eventStartTime')
        .sort({ placedAt: -1 })
        .skip(skip)
        .limit(currentLimit)
        .exec(),
      Bet.countDocuments(query)
    ]);

    return {
      bets,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit)
    };
  }
}