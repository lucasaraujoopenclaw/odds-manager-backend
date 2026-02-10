import { Router } from 'express';
import { OddsController } from '../controllers/odds.controller';
import { AuthMiddleware } from '../middlewares/auth.middleware';
import { ValidationMiddleware } from '../middlewares/validation.middleware';

const router = Router();
const oddsController = new OddsController();

/**
 * @route   GET /api/odds/
 * @desc    Get all odds with optional filters
 * @access  Public
 * @query   sport, league, market, status, page, limit, search
 */
router.get(
  '/',
  ValidationMiddleware.validatePagination,
  oddsController.getOdds
);

/**
 * @route   GET /api/odds/:id
 * @desc    Get odds by ID
 * @access  Public
 */
router.get(
  '/:id',
  ValidationMiddleware.validateObjectId('id'),
  oddsController.getOddById
);

/**
 * @route   GET /api/odds/sport/:sport
 * @desc    Get odds by sport
 * @access  Public
 * @query   league, market, status, page, limit
 */
router.get(
  '/sport/:sport',
  ValidationMiddleware.validatePagination,
  oddsController.getOddsBySport
);

/**
 * @route   GET /api/odds/search
 * @desc    Search odds
 * @access  Public
 * @query   q (search term), sport, league, market, page, limit
 */
router.get(
  '/search',
  ValidationMiddleware.validateSearch,
  ValidationMiddleware.validatePagination,
  oddsController.searchOdds
);

/**
 * @route   GET /api/odds/league/:league
 * @desc    Get odds by league
 * @access  Public
 * @query   sport, market, status, page, limit
 */
router.get(
  '/league/:league',
  ValidationMiddleware.validatePagination,
  oddsController.getOddsByLeague
);

/**
 * @route   GET /api/odds/market/:market
 * @desc    Get odds by market type
 * @access  Public
 * @query   sport, league, status, page, limit
 */
router.get(
  '/market/:market',
  ValidationMiddleware.validatePagination,
  oddsController.getOddsByMarket
);

/**
 * @route   GET /api/odds/popular
 * @desc    Get popular/trending odds
 * @access  Public
 * @query   sport, limit
 */
router.get(
  '/popular',
  oddsController.getPopularOdds
);

/**
 * @route   GET /api/odds/live
 * @desc    Get live/in-play odds
 * @access  Public
 * @query   sport, league, page, limit
 */
router.get(
  '/live',
  ValidationMiddleware.validatePagination,
  oddsController.getLiveOdds
);

/**
 * @route   GET /api/odds/upcoming
 * @desc    Get upcoming odds (events starting soon)
 * @access  Public
 * @query   sport, league, hours, page, limit
 */
router.get(
  '/upcoming',
  ValidationMiddleware.validatePagination,
  oddsController.getUpcomingOdds
);

/**
 * @route   GET /api/odds/event/:eventName
 * @desc    Get all odds for a specific event
 * @access  Public
 */
router.get(
  '/event/:eventName',
  oddsController.getOddsByEvent
);

/**
 * @route   GET /api/odds/stats/sports
 * @desc    Get available sports with counts
 * @access  Public
 */
router.get(
  '/stats/sports',
  oddsController.getSportsStatistics
);

/**
 * @route   GET /api/odds/stats/leagues
 * @desc    Get available leagues by sport
 * @access  Public
 * @query   sport
 */
router.get(
  '/stats/leagues',
  oddsController.getLeagueStatistics
);

/**
 * @route   GET /api/odds/stats/markets
 * @desc    Get available markets with counts
 * @access  Public
 * @query   sport, league
 */
router.get(
  '/stats/markets',
  oddsController.getMarketStatistics
);

// Protected routes (require authentication)

/**
 * @route   POST /api/odds/favorites
 * @desc    Add odd to user favorites
 * @access  Private
 */
router.post(
  '/favorites',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validateObjectId('oddId'),
  oddsController.addToFavorites
);

/**
 * @route   DELETE /api/odds/favorites/:id
 * @desc    Remove odd from user favorites
 * @access  Private
 */
router.delete(
  '/favorites/:id',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validateObjectId('id'),
  oddsController.removeFromFavorites
);

/**
 * @route   GET /api/odds/favorites
 * @desc    Get user's favorite odds
 * @access  Private
 * @query   page, limit
 */
router.get(
  '/favorites',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validatePagination,
  oddsController.getUserFavorites
);

// Admin routes (would typically be in a separate admin router)

/**
 * @route   POST /api/odds/sync
 * @desc    Manually sync odds from Altenar API
 * @access  Private (Admin)
 */
router.post(
  '/sync',
  AuthMiddleware.authenticate,
  AuthMiddleware.requireAdmin,
  oddsController.syncOdds
);

/**
 * @route   PUT /api/odds/:id/status
 * @desc    Update odds status
 * @access  Private (Admin)
 */
router.put(
  '/:id/status',
  AuthMiddleware.authenticate,
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('id'),
  ValidationMiddleware.validateOddsStatusUpdate,
  oddsController.updateOddsStatus
);

/**
 * @route   DELETE /api/odds/:id
 * @desc    Delete odds
 * @access  Private (Admin)
 */
router.delete(
  '/:id',
  AuthMiddleware.authenticate,
  AuthMiddleware.requireAdmin,
  ValidationMiddleware.validateObjectId('id'),
  oddsController.deleteOdds
);

/**
 * @route   GET /api/odds/stats/overview
 * @desc    Get odds statistics overview
 * @access  Private (Admin)
 */
router.get(
  '/stats/overview',
  AuthMiddleware.authenticate,
  AuthMiddleware.requireAdmin,
  oddsController.getOddsOverview
);

export default router;