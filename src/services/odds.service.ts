import { Types } from 'mongoose';
import { Odd } from '../models/odd.model';
import { IOdd, AltenarOdd } from '../types';
import { AltenarService } from './altenar.service';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { Helpers } from '../utils/helpers';
import { SPORTS, MARKETS, ODD_STATUS } from '../utils/constants';

export class OddsService {
  private altenarService: AltenarService;

  constructor() {
    this.altenarService = AltenarService.getInstance();
    this.setupAltenarListeners();
  }

  /**
   * Setup Altenar WebSocket listeners
   */
  private setupAltenarListeners(): void {
    this.altenarService.on('odds_update', async (altenarOdds: AltenarOdd[]) => {
      try {
        await this.processOddsUpdate(altenarOdds);
      } catch (error) {
        console.error('Error processing odds update:', error);
      }
    });

    this.altenarService.on('event_update', async (eventData: any) => {
      try {
        await this.processEventUpdate(eventData);
      } catch (error) {
        console.error('Error processing event update:', error);
      }
    });

    this.altenarService.on('result_update', async (resultData: any) => {
      try {
        await this.processResultUpdate(resultData);
      } catch (error) {
        console.error('Error processing result update:', error);
      }
    });
  }

  /**
   * Get all active odds with filters
   */
  public async getActiveOdds(filters: {
    sport?: string;
    league?: string;
    market?: string;
    page?: number;
    limit?: number;
    search?: string;
  } = {}): Promise<{
    odds: IOdd[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { sport, league, market, search, page = 1, limit = 20 } = filters;
    const { page: currentPage, limit: currentLimit, skip } = Helpers.calculatePagination(page, limit);

    // Build query
    const query: any = {
      status: ODD_STATUS.ACTIVE,
      eventStartTime: { $gt: new Date() }
    };

    if (sport) {
      query.sport = sport;
    }

    if (league) {
      query.league = new RegExp(league, 'i');
    }

    if (market) {
      query.market = market;
    }

    if (search) {
      query.$or = [
        { event: new RegExp(search, 'i') },
        { league: new RegExp(search, 'i') },
        { selection: new RegExp(search, 'i') }
      ];
    }

    // Execute query with pagination
    const [odds, total] = await Promise.all([
      Odd.find(query)
        .sort({ eventStartTime: 1, odds: 1 })
        .skip(skip)
        .limit(currentLimit)
        .exec(),
      Odd.countDocuments(query)
    ]);

    return {
      odds,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit)
    };
  }

  /**
   * Get odds by sport
   */
  public async getOddsBySport(sport: string, options: {
    limit?: number;
    market?: string;
    league?: string;
  } = {}): Promise<IOdd[]> {
    const { limit = 50, market, league } = options;

    const query: any = {
      sport,
      status: ODD_STATUS.ACTIVE,
      eventStartTime: { $gt: new Date() }
    };

    if (market) {
      query.market = market;
    }

    if (league) {
      query.league = new RegExp(league, 'i');
    }

    return await Odd.find(query)
      .sort({ eventStartTime: 1, odds: 1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get single odd by ID
   */
  public async getOddById(id: string): Promise<IOdd | null> {
    if (!Helpers.isValidObjectId(id)) {
      throw ErrorMiddleware.validationError('Invalid odd ID format');
    }

    const odd = await Odd.findById(id).exec();
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    return odd;
  }

  /**
   * Get odd by external ID
   */
  public async getOddByExternalId(externalId: string): Promise<IOdd | null> {
    return await Odd.findOne({ externalId }).exec();
  }

  /**
   * Search odds
   */
  public async searchOdds(searchTerm: string, filters: {
    sport?: string;
    limit?: number;
  } = {}): Promise<IOdd[]> {
    const { sport, limit = 50 } = filters;

    const query: any = {
      $text: { $search: searchTerm },
      status: ODD_STATUS.ACTIVE,
      eventStartTime: { $gt: new Date() }
    };

    if (sport) {
      query.sport = sport;
    }

    return await Odd.find(query, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' }, eventStartTime: 1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get popular odds (most recently updated)
   */
  public async getPopularOdds(limit: number = 20): Promise<IOdd[]> {
    return await Odd.find({
      status: ODD_STATUS.ACTIVE,
      eventStartTime: { $gt: new Date() }
    })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .exec();
  }

  /**
   * Get upcoming odds (events starting soon)
   */
  public async getUpcomingOdds(hours: number = 24): Promise<IOdd[]> {
    const now = new Date();
    const futureTime = new Date(now.getTime() + (hours * 60 * 60 * 1000));

    return await Odd.find({
      status: ODD_STATUS.ACTIVE,
      eventStartTime: {
        $gte: now,
        $lte: futureTime
      }
    })
    .sort({ eventStartTime: 1 })
    .exec();
  }

  /**
   * Create new odd from Altenar data
   */
  public async createOddFromAltenar(altenarOdd: AltenarOdd): Promise<IOdd> {
    const oddData = this.mapAltenarOddToLocal(altenarOdd);
    
    const odd = new Odd(oddData);
    return await odd.save();
  }

  /**
   * Update existing odd
   */
  public async updateOdd(id: string, updateData: Partial<IOdd>): Promise<IOdd | null> {
    if (!Helpers.isValidObjectId(id)) {
      throw ErrorMiddleware.validationError('Invalid odd ID format');
    }

    const odd = await Odd.findByIdAndUpdate(
      id,
      { ...updateData, updatedAt: new Date() },
      { new: true, runValidators: true }
    ).exec();

    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    return odd;
  }

  /**
   * Update odd odds value
   */
  public async updateOddsValue(id: string, newOdds: number): Promise<IOdd | null> {
    const odd = await this.getOddById(id);
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    if (!odd.canBet()) {
      throw ErrorMiddleware.validationError('Cannot update odds for inactive or expired odd');
    }

    odd.updateOdds(newOdds);
    return await odd.save();
  }

  /**
   * Suspend odd
   */
  public async suspendOdd(id: string): Promise<IOdd | null> {
    const odd = await this.getOddById(id);
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    odd.suspend();
    return await odd.save();
  }

  /**
   * Activate odd
   */
  public async activateOdd(id: string): Promise<IOdd | null> {
    const odd = await this.getOddById(id);
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    if (odd.isExpired()) {
      throw ErrorMiddleware.validationError('Cannot activate expired odd');
    }

    odd.activate();
    return await odd.save();
  }

  /**
   * Settle odd
   */
  public async settleOdd(id: string): Promise<IOdd | null> {
    const odd = await this.getOddById(id);
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    odd.settle();
    return await odd.save();
  }

  /**
   * Cancel odd
   */
  public async cancelOdd(id: string): Promise<IOdd | null> {
    const odd = await this.getOddById(id);
    
    if (!odd) {
      throw ErrorMiddleware.notFoundError('Odd not found');
    }

    odd.cancel();
    return await odd.save();
  }

  /**
   * Sync odds from Altenar
   */
  public async syncOddsFromAltenar(sport?: string): Promise<{
    created: number;
    updated: number;
    errors: string[];
  }> {
    const stats = { created: 0, updated: 0, errors: [] as string[] };
    
    try {
      const sports = sport ? [sport] : Object.values(SPORTS);
      
      for (const sportType of sports) {
        try {
          const altenarOdds = await this.altenarService.getOdds(sportType);
          
          for (const altenarOdd of altenarOdds) {
            try {
              const existingOdd = await this.getOddByExternalId(altenarOdd.id);
              
              if (existingOdd) {
                // Update existing odd
                await this.updateOddFromAltenar(existingOdd, altenarOdd);
                stats.updated++;
              } else {
                // Create new odd
                await this.createOddFromAltenar(altenarOdd);
                stats.created++;
              }
            } catch (error) {
              stats.errors.push(`Error processing odd ${altenarOdd.id}: ${error}`);
            }
          }
        } catch (error) {
          stats.errors.push(`Error fetching odds for ${sportType}: ${error}`);
        }
      }
    } catch (error) {
      stats.errors.push(`General sync error: ${error}`);
    }

    return stats;
  }

  /**
   * Clean up expired odds
   */
  public async cleanupExpiredOdds(): Promise<number> {
    const result = await Odd.updateMany(
      {
        status: { $in: [ODD_STATUS.ACTIVE, ODD_STATUS.SUSPENDED] },
        eventStartTime: { $lt: new Date() }
      },
      {
        status: ODD_STATUS.CANCELLED,
        updatedAt: new Date()
      }
    );

    return result.modifiedCount;
  }

  /**
   * Get odds statistics
   */
  public async getOddsStatistics(): Promise<{
    total: number;
    active: number;
    suspended: number;
    settled: number;
    cancelled: number;
    expired: number;
    bySport: Record<string, number>;
  }> {
    const [total, active, suspended, settled, cancelled, expired, bySport] = await Promise.all([
      Odd.countDocuments(),
      Odd.countDocuments({ status: ODD_STATUS.ACTIVE }),
      Odd.countDocuments({ status: ODD_STATUS.SUSPENDED }),
      Odd.countDocuments({ status: ODD_STATUS.SETTLED }),
      Odd.countDocuments({ status: ODD_STATUS.CANCELLED }),
      Odd.countDocuments({
        status: { $in: [ODD_STATUS.ACTIVE, ODD_STATUS.SUSPENDED] },
        eventStartTime: { $lt: new Date() }
      }),
      Odd.aggregate([
        { $group: { _id: '$sport', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ])
    ]);

    const sportStats: Record<string, number> = {};
    bySport.forEach(item => {
      sportStats[item._id] = item.count;
    });

    return {
      total,
      active,
      suspended,
      settled,
      cancelled,
      expired,
      bySport: sportStats
    };
  }

  /**
   * Process odds update from Altenar WebSocket
   */
  private async processOddsUpdate(altenarOdds: AltenarOdd[]): Promise<void> {
    console.log(`Processing ${altenarOdds.length} odds updates from Altenar`);

    for (const altenarOdd of altenarOdds) {
      try {
        const existingOdd = await this.getOddByExternalId(altenarOdd.id);
        
        if (existingOdd) {
          await this.updateOddFromAltenar(existingOdd, altenarOdd);
        } else {
          await this.createOddFromAltenar(altenarOdd);
        }
      } catch (error) {
        console.error(`Error processing odd ${altenarOdd.id}:`, error);
      }
    }
  }

  /**
   * Process event update from Altenar
   */
  private async processEventUpdate(eventData: any): Promise<void> {
    console.log('Processing event update:', eventData);
    
    // Handle event updates (e.g., postponement, cancellation)
    if (eventData.status === 'cancelled' || eventData.status === 'postponed') {
      await Odd.updateMany(
        { event: eventData.name },
        { status: ODD_STATUS.CANCELLED, updatedAt: new Date() }
      );
    }
  }

  /**
   * Process result update from Altenar
   */
  private async processResultUpdate(resultData: any): Promise<void> {
    console.log('Processing result update:', resultData);
    
    // Handle match results and settle odds
    await Odd.updateMany(
      { event: resultData.event },
      { status: ODD_STATUS.SETTLED, updatedAt: new Date() }
    );
  }

  /**
   * Update existing odd from Altenar data
   */
  private async updateOddFromAltenar(odd: IOdd, altenarOdd: AltenarOdd): Promise<IOdd> {
    const hasChanges = 
      odd.odds !== altenarOdd.odds ||
      odd.status !== this.mapAltenarStatus(altenarOdd.status);

    if (hasChanges) {
      odd.odds = altenarOdd.odds;
      odd.status = this.mapAltenarStatus(altenarOdd.status);
      odd.updatedAt = new Date();
      
      await odd.save();
    }

    return odd;
  }

  /**
   * Map Altenar odd data to local odd structure
   */
  private mapAltenarOddToLocal(altenarOdd: AltenarOdd): Partial<IOdd> {
    return {
      externalId: altenarOdd.id,
      sport: altenarOdd.sport,
      league: altenarOdd.league,
      event: altenarOdd.event,
      market: altenarOdd.market,
      selection: altenarOdd.selection,
      odds: altenarOdd.odds,
      status: this.mapAltenarStatus(altenarOdd.status),
      eventStartTime: new Date(altenarOdd.eventStartTime),
      updatedAt: new Date()
    };
  }

  /**
   * Map Altenar status to local status
   */
  private mapAltenarStatus(altenarStatus: string): typeof ODD_STATUS[keyof typeof ODD_STATUS] {
    switch (altenarStatus.toLowerCase()) {
      case 'active':
      case 'open':
        return ODD_STATUS.ACTIVE;
      case 'suspended':
      case 'closed':
        return ODD_STATUS.SUSPENDED;
      case 'settled':
      case 'resulted':
        return ODD_STATUS.SETTLED;
      case 'cancelled':
      case 'void':
        return ODD_STATUS.CANCELLED;
      default:
        return ODD_STATUS.SUSPENDED;
    }
  }
}