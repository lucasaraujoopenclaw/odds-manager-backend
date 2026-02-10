import express, { Application, Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { config } from './config/environment';
import routes from './routes';
import { ErrorMiddleware } from './middlewares/error.middleware';
import { AuthMiddleware } from './middlewares/auth.middleware';
import { AltenarService } from './services/altenar.service';
import { Helpers } from './utils/helpers';
import { WEBSOCKET_EVENTS, RATE_LIMIT } from './utils/constants';
import { SocketEvent, SocketUser, AuthenticatedRequest } from './types';

class App {
  public app: Application;
  public server: any;
  public io: SocketIOServer;
  private altenarService: AltenarService;
  private connectedUsers: Map<string, SocketUser> = new Map();

  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: config.CORS_ORIGIN,
        methods: ['GET', 'POST'],
        credentials: true
      }
    });
    
    this.altenarService = new AltenarService();
    
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
    this.initializeWebSocket();
  }

  private initializeMiddlewares(): void {
    // Trust proxy for rate limiting behind reverse proxy
    this.app.set('trust proxy', 1);

    // Security middleware
    this.app.use(helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    }));

    // CORS configuration
    this.app.use(cors({
      origin: config.CORS_ORIGIN.split(',').map(origin => origin.trim()),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
    }));

    // Compression middleware
    this.app.use(compression());

    // Rate limiting
    const limiter = rateLimit({
      windowMs: RATE_LIMIT.WINDOW_MS,
      max: RATE_LIMIT.MAX_REQUESTS,
      message: {
        success: false,
        message: 'Too many requests from this IP, please try again later.',
        error: 'Rate limit exceeded'
      },
      standardHeaders: true,
      legacyHeaders: false
    });
    
    this.app.use('/api', limiter);

    // Body parsing middleware
    this.app.use(express.json({ 
      limit: '10mb',
      verify: (req: Request, res: Response, buf: Buffer) => {
        // Store raw body for webhook verification if needed
        (req as any).rawBody = buf;
      }
    }));
    
    this.app.use(express.urlencoded({ 
      extended: true, 
      limit: '10mb' 
    }));

    // Request logging middleware (development only)
    if (config.NODE_ENV === 'development') {
      this.app.use((req: Request, res: Response, next: NextFunction) => {
        console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
        next();
      });
    }

    // Add request ID for tracking
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      (req as any).id = Helpers.generateUUID();
      res.setHeader('X-Request-ID', (req as any).id);
      next();
    });
  }

  private initializeRoutes(): void {
    // Health check endpoint (before rate limiting)
    this.app.get('/health', (req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message: 'Odds Manager API is healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: config.NODE_ENV,
        version: '1.0.0'
      });
    });

    // API routes
    this.app.use('/api', routes);

    // Root endpoint
    this.app.get('/', (req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message: 'Welcome to Odds Manager API',
        version: '1.0.0',
        documentation: '/api',
        health: '/health'
      });
    });

    // Static files (if needed for documentation or assets)
    this.app.use('/static', express.static('public'));
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use('*', (req: Request, res: Response) => {
      res.status(404).json(
        Helpers.createErrorResponse(
          `Endpoint ${req.originalUrl} not found`,
          'Not Found'
        )
      );
    });

    // Global error handler
    this.app.use(ErrorMiddleware.globalErrorHandler);

    // Uncaught exception handler
    process.on('uncaughtException', (error: Error) => {
      console.error('Uncaught Exception:', error);
      process.exit(1);
    });

    // Unhandled promise rejection handler
    process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down gracefully...');
      this.server.close(() => {
        console.log('Process terminated');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down gracefully...');
      this.server.close(() => {
        console.log('Process terminated');
        process.exit(0);
      });
    });
  }

  private initializeWebSocket(): void {
    // WebSocket middleware for authentication
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth?.token || socket.handshake.headers.authorization?.substring(7);
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const decoded = AuthMiddleware.verifyToken(token);
        socket.data.user = decoded;
        next();
      } catch (error) {
        next(new Error('Invalid token'));
      }
    });

    // WebSocket connection handling
    this.io.on(WEBSOCKET_EVENTS.CONNECTION, (socket) => {
      console.log(`User connected: ${socket.data.user.id}`);

      // Store connected user
      this.connectedUsers.set(socket.id, {
        userId: socket.data.user.id,
        socketId: socket.id
      });

      // Send authentication confirmation
      socket.emit(WEBSOCKET_EVENTS.AUTHENTICATED, {
        success: true,
        message: 'Successfully authenticated',
        user: socket.data.user
      });

      // Handle odds subscription
      socket.on(WEBSOCKET_EVENTS.SUBSCRIBE_ODDS, (data) => {
        const { sports, leagues, markets } = data;
        
        // Join specific rooms for odds updates
        if (sports && Array.isArray(sports)) {
          sports.forEach(sport => socket.join(`odds:sport:${sport}`));
        }
        
        if (leagues && Array.isArray(leagues)) {
          leagues.forEach(league => socket.join(`odds:league:${league}`));
        }
        
        if (markets && Array.isArray(markets)) {
          markets.forEach(market => socket.join(`odds:market:${market}`));
        }

        // Join general odds room
        socket.join('odds:all');
        
        socket.emit('subscription_confirmed', {
          sports,
          leagues,
          markets
        });
      });

      // Handle odds unsubscription
      socket.on(WEBSOCKET_EVENTS.UNSUBSCRIBE_ODDS, (data) => {
        const { sports, leagues, markets } = data;
        
        if (sports && Array.isArray(sports)) {
          sports.forEach(sport => socket.leave(`odds:sport:${sport}`));
        }
        
        if (leagues && Array.isArray(leagues)) {
          leagues.forEach(league => socket.leave(`odds:league:${league}`));
        }
        
        if (markets && Array.isArray(markets)) {
          markets.forEach(market => socket.leave(`odds:market:${market}`));
        }
      });

      // Handle bet notifications subscription
      socket.on('subscribe_bet_updates', () => {
        socket.join(`bets:user:${socket.data.user.id}`);
      });

      // Handle wallet notifications subscription
      socket.on('subscribe_wallet_updates', () => {
        socket.join(`wallet:user:${socket.data.user.id}`);
      });

      // Handle disconnection
      socket.on(WEBSOCKET_EVENTS.DISCONNECT, () => {
        console.log(`User disconnected: ${socket.data.user.id}`);
        this.connectedUsers.delete(socket.id);
      });

      // Handle errors
      socket.on('error', (error) => {
        console.error(`Socket error for user ${socket.data.user.id}:`, error);
        socket.emit(WEBSOCKET_EVENTS.ERROR, {
          success: false,
          message: 'Socket error occurred',
          error: error.message
        });
      });
    });

    // Start Altenar WebSocket for odds updates
    this.initializeAltenarWebSocket();
  }

  private async initializeAltenarWebSocket(): Promise<void> {
    try {
      await this.altenarService.connectWebSocket((oddsUpdate) => {
        // Broadcast odds updates to subscribed clients
        this.broadcastOddsUpdate(oddsUpdate);
      });
      
      console.log('Altenar WebSocket connection established');
    } catch (error) {
      console.error('Failed to connect to Altenar WebSocket:', error);
      
      // Retry connection after 30 seconds
      setTimeout(() => {
        this.initializeAltenarWebSocket();
      }, 30000);
    }
  }

  private broadcastOddsUpdate(odds: any[]): void {
    // Group odds by sport, league, and market for targeted broadcasting
    const groupedOdds = this.groupOddsByCategory(odds);

    // Broadcast to all odds subscribers
    this.io.to('odds:all').emit(WEBSOCKET_EVENTS.ODDS_UPDATE, {
      type: 'odds_update',
      data: odds,
      timestamp: new Date().toISOString()
    });

    // Broadcast to specific sport rooms
    Object.keys(groupedOdds.sports).forEach(sport => {
      this.io.to(`odds:sport:${sport}`).emit(WEBSOCKET_EVENTS.ODDS_UPDATE, {
        type: 'odds_update',
        data: groupedOdds.sports[sport],
        timestamp: new Date().toISOString()
      });
    });

    // Broadcast to specific league rooms
    Object.keys(groupedOdds.leagues).forEach(league => {
      this.io.to(`odds:league:${league}`).emit(WEBSOCKET_EVENTS.ODDS_UPDATE, {
        type: 'odds_update',
        data: groupedOdds.leagues[league],
        timestamp: new Date().toISOString()
      });
    });

    // Broadcast to specific market rooms
    Object.keys(groupedOdds.markets).forEach(market => {
      this.io.to(`odds:market:${market}`).emit(WEBSOCKET_EVENTS.ODDS_UPDATE, {
        type: 'odds_update',
        data: groupedOdds.markets[market],
        timestamp: new Date().toISOString()
      });
    });
  }

  private groupOddsByCategory(odds: any[]): {
    sports: Record<string, any[]>;
    leagues: Record<string, any[]>;
    markets: Record<string, any[]>;
  } {
    const sports: Record<string, any[]> = {};
    const leagues: Record<string, any[]> = {};
    const markets: Record<string, any[]> = {};

    odds.forEach(odd => {
      // Group by sport
      if (!sports[odd.sport]) {
        sports[odd.sport] = [];
      }
      sports[odd.sport].push(odd);

      // Group by league
      if (!leagues[odd.league]) {
        leagues[odd.league] = [];
      }
      leagues[odd.league].push(odd);

      // Group by market
      if (!markets[odd.market]) {
        markets[odd.market] = [];
      }
      markets[odd.market].push(odd);
    });

    return { sports, leagues, markets };
  }

  // Public methods for broadcasting events
  public broadcastBetUpdate(userId: string, bet: any): void {
    this.io.to(`bets:user:${userId}`).emit(WEBSOCKET_EVENTS.BET_UPDATE, {
      type: 'bet_update',
      data: bet,
      timestamp: new Date().toISOString()
    });
  }

  public broadcastWalletUpdate(userId: string, walletData: any): void {
    this.io.to(`wallet:user:${userId}`).emit(WEBSOCKET_EVENTS.WALLET_UPDATE, {
      type: 'wallet_update',
      data: walletData,
      timestamp: new Date().toISOString()
    });
  }

  public getConnectedUsers(): SocketUser[] {
    return Array.from(this.connectedUsers.values());
  }

  public isUserConnected(userId: string): boolean {
    return Array.from(this.connectedUsers.values()).some(user => user.userId === userId);
  }

  // Method to get Express app instance
  public getApp(): Application {
    return this.app;
  }

  // Method to get HTTP server instance
  public getServer(): any {
    return this.server;
  }

  // Method to get Socket.IO instance
  public getIO(): SocketIOServer {
    return this.io;
  }
}

export default App;