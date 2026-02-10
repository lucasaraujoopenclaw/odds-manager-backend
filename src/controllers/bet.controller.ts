import { Response } from 'express';
import { BetService } from '../services/bet.service';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { AuthenticatedRequest } from '../types';
import { Helpers } from '../utils/helpers';
import { SUCCESS_MESSAGES, ERROR_MESSAGES, BET_STATUS } from '../utils/constants';

export class BetController {
  private betService: BetService;

  constructor() {
    this.betService = new BetService();
  }

  /**
   * Place a new bet
   */
  public placeBet = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { oddId, stake } = req.body;

    if (!oddId) {
      res.status(400).json(
        Helpers.createErrorResponse('Odd ID is required')
      );
      return;
    }

    if (!stake || typeof stake !== 'number') {
      res.status(400).json(
        Helpers.createErrorResponse('Valid stake amount is required')
      );
      return;
    }

    const bet = await this.betService.placeBet(userId, oddId, stake);

    res.status(201).json(
      Helpers.createResponse(SUCCESS_MESSAGES.BET_PLACED, {
        bet: {
          id: bet._id,
          oddId: bet.oddId,
          stake: bet.stake,
          odds: bet.odds,
          potentialWin: bet.potentialWin,
          status: bet.status,
          placedAt: bet.placedAt
        }
      })
    );
  });

  /**
   * Get user's bets
   */
  public getUserBets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const {
      status,
      page = 1,
      limit = 20,
      startDate,
      endDate
    } = req.query;

    const options: any = {
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10)
    };

    if (status) {
      options.status = status as any;
    }

    if (startDate) {
      options.startDate = new Date(startDate as string);
    }

    if (endDate) {
      options.endDate = new Date(endDate as string);
    }

    const result = await this.betService.getUserBets(userId, options);

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'User bets retrieved successfully',
        result.bets,
        result.total,
        result.page,
        result.limit
      )
    );
  });

  /**
   * Get bet by ID
   */
  public getBetById = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { id } = req.params;

    if (!id) {
      res.status(400).json(
        Helpers.createErrorResponse('Bet ID is required')
      );
      return;
    }

    const bet = await this.betService.getBetById(id, userId);

    if (!bet) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.BET_NOT_FOUND)
      );
      return;
    }

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.DATA_RETRIEVED, {
        bet
      })
    );
  });

  /**
   * Cancel a bet (if still pending and allowed)
   */
  public cancelBet = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { id } = req.params;
    const { reason = 'Cancelled by user' } = req.body;

    if (!id) {
      res.status(400).json(
        Helpers.createErrorResponse('Bet ID is required')
      );
      return;
    }

    // First verify the bet belongs to the user
    const existingBet = await this.betService.getBetById(id, userId);
    if (!existingBet) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.BET_NOT_FOUND)
      );
      return;
    }

    if (existingBet.status !== BET_STATUS.PENDING) {
      res.status(400).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.CANNOT_CANCEL_BET)
      );
      return;
    }

    const cancelledBet = await this.betService.cancelBet(id, reason);

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.BET_CANCELLED, {
        bet: cancelledBet
      })
    );
  });

  /**
   * Get user's bet statistics
   */
  public getBetStatistics = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const statistics = await this.betService.getUserBetStatistics(userId);

    res.status(200).json(
      Helpers.createResponse('Bet statistics retrieved successfully', {
        statistics
      })
    );
  });

  /**
   * Get recent bets for user
   */
  public getRecentBets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string, 10) || 10;

    const result = await this.betService.getUserBets(userId, { 
      limit: Math.min(limit, 50),
      page: 1 
    });

    res.status(200).json(
      Helpers.createResponse('Recent bets retrieved successfully', {
        bets: result.bets
      })
    );
  });

  /**
   * Get bets by date range
   */
  public getBetsByDateRange = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { startDate, endDate, status, page = 1, limit = 20 } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json(
        Helpers.createErrorResponse('Start date and end date are required')
      );
      return;
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid date format')
      );
      return;
    }

    if (start >= end) {
      res.status(400).json(
        Helpers.createErrorResponse('Start date must be before end date')
      );
      return;
    }

    const options: any = {
      userId,
      status: status as any,
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10)
    };

    const result = await this.betService.getBetsByDateRange(start, end, options);

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'Bets retrieved successfully',
        result.bets,
        result.total,
        result.page,
        result.limit
      )
    );
  });

  // Admin endpoints (would typically be in a separate admin controller)
  
  /**
   * Get all pending bets (admin only)
   */
  public getAllPendingBets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { page = 1, limit = 50 } = req.query;

    const options = {
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10)
    };

    const result = await this.betService.getPendingBets(options);

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'Pending bets retrieved successfully',
        result.bets,
        result.total,
        result.page,
        result.limit
      )
    );
  });

  /**
   * Settle bet as won (admin only)
   */
  public settleBetAsWon = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { id } = req.params;

    if (!id) {
      res.status(400).json(
        Helpers.createErrorResponse('Bet ID is required')
      );
      return;
    }

    const settledBet = await this.betService.settleBetAsWon(id);

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.BET_SETTLED, {
        bet: settledBet
      })
    );
  });

  /**
   * Settle bet as lost (admin only)
   */
  public settleBetAsLost = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { id } = req.params;

    if (!id) {
      res.status(400).json(
        Helpers.createErrorResponse('Bet ID is required')
      );
      return;
    }

    const settledBet = await this.betService.settleBetAsLost(id);

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.BET_SETTLED, {
        bet: settledBet
      })
    );
  });

  /**
   * Get overall betting statistics (admin only)
   */
  public getOverallStatistics = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const statistics = await this.betService.getOverallStatistics();

    res.status(200).json(
      Helpers.createResponse('Overall statistics retrieved successfully', {
        statistics
      })
    );
  });

  /**
   * Get high stakes bets (admin only)
   */
  public getHighStakesBets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const minStake = parseInt(req.query.minStake as string, 10) || 1000;
    const limit = parseInt(req.query.limit as string, 10) || 50;

    const bets = await this.betService.getHighStakesBets(minStake, limit);

    res.status(200).json(
      Helpers.createResponse('High stakes bets retrieved successfully', {
        bets
      })
    );
  });

  /**
   * Auto settle bets for a specific odd (admin only)
   */
  public autoSettleBets = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { oddId, winningSelections } = req.body;

    if (!oddId) {
      res.status(400).json(
        Helpers.createErrorResponse('Odd ID is required')
      );
      return;
    }

    if (!winningSelections || !Array.isArray(winningSelections)) {
      res.status(400).json(
        Helpers.createErrorResponse('Winning selections array is required')
      );
      return;
    }

    const result = await this.betService.autoSettleBets(oddId, winningSelections);

    res.status(200).json(
      Helpers.createResponse('Auto settlement completed', {
        settled: result.settled,
        errors: result.errors
      })
    );
  });

  /**
   * Cancel all bets for an odd (admin only)
   */
  public cancelBetsForOdd = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { oddId, reason = 'Event cancelled by admin' } = req.body;

    if (!oddId) {
      res.status(400).json(
        Helpers.createErrorResponse('Odd ID is required')
      );
      return;
    }

    const result = await this.betService.cancelBetsForOdd(oddId, reason);

    res.status(200).json(
      Helpers.createResponse('Bet cancellation completed', {
        cancelled: result.cancelled,
        errors: result.errors
      })
    );
  });

  /**
   * Get all bets for a specific odd (admin only)
   */
  public getBetsByOdd = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { oddId } = req.params;
    const { status, page = 1, limit = 20 } = req.query;

    if (!oddId) {
      res.status(400).json(
        Helpers.createErrorResponse('Odd ID is required')
      );
      return;
    }

    const query: any = { oddId };
    if (status) {
      query.status = status;
    }

    const options = {
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10)
    };

    // Use the existing getBetsByDateRange method with a query modification
    const startDate = new Date('2020-01-01'); // Far past date to include all bets
    const endDate = new Date(); // Current date
    endDate.setDate(endDate.getDate() + 1); // Include today

    const result = await this.betService.getBetsByDateRange(startDate, endDate, {
      ...options,
      status: status as any
    });

    // Filter results by oddId (since the service method doesn't support oddId filtering directly)
    const filteredBets = result.bets.filter((bet: any) => 
      bet.oddId._id.toString() === oddId || bet.oddId.toString() === oddId
    );

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'Bets for odd retrieved successfully',
        filteredBets,
        filteredBets.length,
        result.page,
        result.limit
      )
    );
  });

  /**
   * Get betting report for date range (admin only)
   */
  public getBettingReport = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { startDate, endDate, format = 'json' } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json(
        Helpers.createErrorResponse('Start date and end date are required')
      );
      return;
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid date format')
      );
      return;
    }

    if (start >= end) {
      res.status(400).json(
        Helpers.createErrorResponse('Start date must be before end date')
      );
      return;
    }

    // Get comprehensive betting data for the date range
    const [betsResult, overallStats] = await Promise.all([
      this.betService.getBetsByDateRange(start, end, { limit: 10000 }), // Large limit to get all bets
      this.betService.getOverallStatistics()
    ]);

    const report = {
      period: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        days: Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
      },
      summary: {
        totalBets: betsResult.total,
        totalStaked: betsResult.bets.reduce((sum: number, bet: any) => sum + bet.stake, 0),
        totalPaid: betsResult.bets
          .filter((bet: any) => bet.status === 'won')
          .reduce((sum: number, bet: any) => sum + bet.potentialWin, 0),
        pendingBets: betsResult.bets.filter((bet: any) => bet.status === 'pending').length,
        settledBets: betsResult.bets.filter((bet: any) => ['won', 'lost'].includes(bet.status)).length,
        wonBets: betsResult.bets.filter((bet: any) => bet.status === 'won').length,
        lostBets: betsResult.bets.filter((bet: any) => bet.status === 'lost').length,
        cancelledBets: betsResult.bets.filter((bet: any) => bet.status === 'cancelled').length
      },
      breakdown: {
        bySport: this.groupBetsBy(betsResult.bets, 'sport'),
        byMarket: this.groupBetsBy(betsResult.bets, 'market'),
        byStatus: this.groupBetsBy(betsResult.bets, 'status'),
        byDay: this.groupBetsByDay(betsResult.bets, start, end)
      },
      overallStats,
      generatedAt: new Date().toISOString()
    };

    if (format === 'csv') {
      // Convert to CSV format
      const csv = this.convertReportToCSV(report, betsResult.bets);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="betting-report-${start.toISOString().split('T')[0]}-to-${end.toISOString().split('T')[0]}.csv"`);
      res.status(200).send(csv);
    } else {
      res.status(200).json(
        Helpers.createResponse('Betting report generated successfully', report)
      );
    }
  });

  // Helper methods for report generation
  private groupBetsBy(bets: any[], field: string): Record<string, { count: number; totalStaked: number; totalPaid: number }> {
    const grouped: Record<string, { count: number; totalStaked: number; totalPaid: number }> = {};

    bets.forEach(bet => {
      const key = field === 'sport' ? bet.oddId?.sport || 'Unknown' :
                  field === 'market' ? bet.oddId?.market || 'Unknown' :
                  field === 'status' ? bet.status :
                  'Other';

      if (!grouped[key]) {
        grouped[key] = { count: 0, totalStaked: 0, totalPaid: 0 };
      }

      grouped[key].count++;
      grouped[key].totalStaked += bet.stake;
      if (bet.status === 'won') {
        grouped[key].totalPaid += bet.potentialWin;
      }
    });

    return grouped;
  }

  private groupBetsByDay(bets: any[], startDate: Date, endDate: Date): Record<string, { count: number; totalStaked: number; totalPaid: number }> {
    const grouped: Record<string, { count: number; totalStaked: number; totalPaid: number }> = {};

    // Initialize all days in range
    const current = new Date(startDate);
    while (current <= endDate) {
      const dateKey = current.toISOString().split('T')[0];
      grouped[dateKey] = { count: 0, totalStaked: 0, totalPaid: 0 };
      current.setDate(current.getDate() + 1);
    }

    // Group bets by day
    bets.forEach(bet => {
      const betDate = new Date(bet.placedAt);
      const dateKey = betDate.toISOString().split('T')[0];

      if (grouped[dateKey]) {
        grouped[dateKey].count++;
        grouped[dateKey].totalStaked += bet.stake;
        if (bet.status === 'won') {
          grouped[dateKey].totalPaid += bet.potentialWin;
        }
      }
    });

    return grouped;
  }

  private convertReportToCSV(report: any, bets: any[]): string {
    const headers = [
      'Date', 'Bet ID', 'User ID', 'Sport', 'League', 'Event', 'Market', 'Selection',
      'Stake', 'Odds', 'Potential Win', 'Status', 'Placed At', 'Settled At'
    ];

    const rows = bets.map(bet => [
      new Date(bet.placedAt).toISOString().split('T')[0],
      bet._id,
      bet.userId,
      bet.oddId?.sport || '',
      bet.oddId?.league || '',
      bet.oddId?.event || '',
      bet.oddId?.market || '',
      bet.oddId?.selection || '',
      bet.stake,
      bet.odds,
      bet.potentialWin,
      bet.status,
      bet.placedAt,
      bet.settledAt || ''
    ]);

    return [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');
  }
}