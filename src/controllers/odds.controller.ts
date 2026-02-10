import { Request, Response } from 'express';
import { OddsService } from '../services/odds.service';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { AuthenticatedRequest } from '../types';
import { Helpers } from '../utils/helpers';
import { SPORTS, MARKETS } from '../utils/constants';

export class OddsController {
  private oddsService: OddsService;

  constructor() {
    this.oddsService = new OddsService();
  }

  /**
   * Get all active odds with filters and pagination
   */
  public getOdds = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const {
      sport,
      league,
      market,
      search,
      page = 1,
      limit = 20
    } = req.query;

    const result = await this.oddsService.getActiveOdds({
      sport: sport as string,
      league: league as string,
      market: market as string,
      search: search as string,
      page: Number(page),
      limit: Number(limit)
    });

    res.status(200).json(
      Helpers.createPaginatedResponse(
        'Odds retrieved successfully',
        result.odds,
        result.total,
        result.page,
        result.limit
      )
    );
  });

  /**
   * Get odds by sport
   */
  public getOddsBySport = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { sport } = req.params;
    const { limit = 50, market, league } = req.query;

    // Validate sport
    if (!Object.values(SPORTS).includes(sport as any)) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid sport specified')
      );
      return;
    }

    const odds = await this.oddsService.getOddsBySport(sport, {
      limit: Number(limit),
      market: market as string,
      league: league as string
    });

    res.status(200).json(
      Helpers.createResponse('Odds retrieved successfully', odds)
    );
  });

  /**
   * Get single odd by ID
   */
  public getOddById = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const odd = await this.oddsService.getOddById(id);

    res.status(200).json(
      Helpers.createResponse('Odd retrieved successfully', odd)
    );
  });

  /**
   * Search odds
   */
  public searchOdds = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { q: searchTerm, sport, limit = 50 } = req.query;

    if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.trim().length < 2) {
      res.status(400).json(
        Helpers.createErrorResponse('Search term must be at least 2 characters long')
      );
      return;
    }

    const odds = await this.oddsService.searchOdds(searchTerm.trim(), {
      sport: sport as string,
      limit: Number(limit)
    });

    res.status(200).json(
      Helpers.createResponse('Search results retrieved successfully', odds)
    );
  });

  /**
   * Get popular odds
   */
  public getPopularOdds = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { limit = 20 } = req.query;

    const odds = await this.oddsService.getPopularOdds(Number(limit));

    res.status(200).json(
      Helpers.createResponse('Popular odds retrieved successfully', odds)
    );
  });

  /**
   * Get upcoming odds
   */
  public getUpcomingOdds = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { hours = 24 } = req.query;

    const odds = await this.oddsService.getUpcomingOdds(Number(hours));

    res.status(200).json(
      Helpers.createResponse('Upcoming odds retrieved successfully', odds)
    );
  });

  /**
   * Get available sports
   */
  public getSports = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const sports = Object.values(SPORTS);
    
    res.status(200).json(
      Helpers.createResponse('Sports retrieved successfully', sports)
    );
  });

  /**
   * Get available markets
   */
  public getMarkets = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const markets = Object.values(MARKETS);
    
    res.status(200).json(
      Helpers.createResponse('Markets retrieved successfully', markets)
    );
  });

  /**
   * Get odds statistics
   */
  public getOddsStatistics = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const statistics = await this.oddsService.getOddsStatistics();

    res.status(200).json(
      Helpers.createResponse('Odds statistics retrieved successfully', statistics)
    );
  });

  // Admin-only endpoints below

  /**
   * Create new odd (Admin only)
   */
  public createOdd = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const oddData = req.body;

    // Convert Altenar format for consistency
    const altenarOdd = {
      id: oddData.externalId,
      sport: oddData.sport,
      league: oddData.league,
      event: oddData.event,
      market: oddData.market,
      selection: oddData.selection,
      odds: oddData.odds,
      status: oddData.status || 'active',
      eventStartTime: oddData.eventStartTime,
      updatedAt: new Date().toISOString()
    };

    const odd = await this.oddsService.createOddFromAltenar(altenarOdd);

    res.status(201).json(
      Helpers.createResponse('Odd created successfully', odd)
    );
  });

  /**
   * Update odd (Admin only)
   */
  public updateOdd = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const updateData = req.body;

    const odd = await this.oddsService.updateOdd(id, updateData);

    res.status(200).json(
      Helpers.createResponse('Odd updated successfully', odd)
    );
  });

  /**
   * Update odds value (Admin only)
   */
  public updateOddsValue = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const { odds } = req.body;

    if (!odds || typeof odds !== 'number' || odds < 1.01) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid odds value')
      );
      return;
    }

    const odd = await this.oddsService.updateOddsValue(id, odds);

    res.status(200).json(
      Helpers.createResponse('Odds value updated successfully', odd)
    );
  });

  /**
   * Suspend odd (Admin only)
   */
  public suspendOdd = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const odd = await this.oddsService.suspendOdd(id);

    res.status(200).json(
      Helpers.createResponse('Odd suspended successfully', odd)
    );
  });

  /**
   * Activate odd (Admin only)
   */
  public activateOdd = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const odd = await this.oddsService.activateOdd(id);

    res.status(200).json(
      Helpers.createResponse('Odd activated successfully', odd)
    );
  });

  /**
   * Settle odd (Admin only)
   */
  public settleOdd = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const odd = await this.oddsService.settleOdd(id);

    res.status(200).json(
      Helpers.createResponse('Odd settled successfully', odd)
    );
  });

  /**
   * Cancel odd (Admin only)
   */
  public cancelOdd = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const odd = await this.oddsService.cancelOdd(id);

    res.status(200).json(
      Helpers.createResponse('Odd cancelled successfully', odd)
    );
  });

  /**
   * Sync odds from Altenar (Admin only)
   */
  public syncOddsFromAltenar = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { sport } = req.query;

    const stats = await this.oddsService.syncOddsFromAltenar(sport as string);

    res.status(200).json(
      Helpers.createResponse('Odds synchronization completed', {
        created: stats.created,
        updated: stats.updated,
        errors: stats.errors.length,
        errorDetails: stats.errors
      })
    );
  });

  /**
   * Clean up expired odds (Admin only)
   */
  public cleanupExpiredOdds = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const cleanedCount = await this.oddsService.cleanupExpiredOdds();

    res.status(200).json(
      Helpers.createResponse('Expired odds cleaned up successfully', {
        cleanedCount
      })
    );
  });

  /**
   * Get odds by external ID (Admin only)
   */
  public getOddByExternalId = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { externalId } = req.params;

    const odd = await this.oddsService.getOddByExternalId(externalId);

    if (!odd) {
      res.status(404).json(
        Helpers.createErrorResponse('Odd not found')
      );
      return;
    }

    res.status(200).json(
      Helpers.createResponse('Odd retrieved successfully', odd)
    );
  });

  /**
   * Bulk update odds status (Admin only)
   */
  public bulkUpdateOddsStatus = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { oddIds, status } = req.body;

    if (!Array.isArray(oddIds) || oddIds.length === 0) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid odds IDs provided')
      );
      return;
    }

    if (!['active', 'suspended', 'settled', 'cancelled'].includes(status)) {
      res.status(400).json(
        Helpers.createErrorResponse('Invalid status provided')
      );
      return;
    }

    let updated = 0;
    const errors: string[] = [];

    for (const oddId of oddIds) {
      try {
        switch (status) {
          case 'active':
            await this.oddsService.activateOdd(oddId);
            break;
          case 'suspended':
            await this.oddsService.suspendOdd(oddId);
            break;
          case 'settled':
            await this.oddsService.settleOdd(oddId);
            break;
          case 'cancelled':
            await this.oddsService.cancelOdd(oddId);
            break;
        }
        updated++;
      } catch (error) {
        errors.push(`Error updating odd ${oddId}: ${error}`);
      }
    }

    res.status(200).json(
      Helpers.createResponse('Bulk update completed', {
        requested: oddIds.length,
        updated,
        errors: errors.length,
        errorDetails: errors
      })
    );
  });
}