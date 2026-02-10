import dotenv from 'dotenv';
import { connect } from './config/database';
import App from './app';
import { config } from './config/environment';
import { AltenarService } from './services/altenar.service';

// Load environment variables
dotenv.config();

class Server {
  private app: App;
  private altenarService: AltenarService;

  constructor() {
    this.app = new App();
    this.altenarService = new AltenarService();
  }

  public async start(): Promise<void> {
    try {
      // Connect to MongoDB
      console.log('Connecting to MongoDB...');
      await connect();
      console.log('✅ MongoDB connected successfully');

      // Initialize Altenar service
      console.log('Initializing Altenar service...');
      await this.altenarService.initialize();
      console.log('✅ Altenar service initialized');

      // Start the server
      const server = this.app.getServer();
      server.listen(config.PORT, () => {
        console.log('🚀 Server started successfully');
        console.log(`📍 Environment: ${config.NODE_ENV}`);
        console.log(`🌐 Server running on port ${config.PORT}`);
        console.log(`🔗 API URL: http://localhost:${config.PORT}/api`);
        console.log(`🏥 Health check: http://localhost:${config.PORT}/health`);
        console.log(`🔌 WebSocket available on port ${config.PORT}`);
        
        if (config.NODE_ENV === 'development') {
          console.log('\n📋 Available API endpoints:');
          console.log(`   • Authentication: http://localhost:${config.PORT}/api/auth`);
          console.log(`   • Odds: http://localhost:${config.PORT}/api/odds`);
          console.log(`   • Wallet: http://localhost:${config.PORT}/api/wallet`);
          console.log(`   • Bets: http://localhost:${config.PORT}/api/bets`);
          console.log(`   • Health: http://localhost:${config.PORT}/health`);
          console.log('\n🔧 Development mode - detailed logging enabled');
        }
      });

      // Handle server errors
      server.on('error', (error: any) => {
        if (error.code === 'EADDRINUSE') {
          console.error(`❌ Port ${config.PORT} is already in use`);
        } else {
          console.error('❌ Server error:', error);
        }
        process.exit(1);
      });

      // Graceful shutdown handlers
      this.setupGracefulShutdown(server);

    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }

  private setupGracefulShutdown(server: any): void {
    const shutdown = async (signal: string) => {
      console.log(`\n🛑 ${signal} received, shutting down gracefully...`);

      try {
        // Stop accepting new connections
        server.close(async () => {
          console.log('📡 HTTP server closed');

          try {
            // Close WebSocket connections
            const io = this.app.getIO();
            io.close(() => {
              console.log('🔌 WebSocket server closed');
            });

            // Disconnect from Altenar WebSocket
            await this.altenarService.disconnect();
            console.log('🔗 Altenar WebSocket disconnected');

            // Close database connection
            const mongoose = await import('mongoose');
            await mongoose.connection.close();
            console.log('🗄️ Database connection closed');

            console.log('✅ Graceful shutdown completed');
            process.exit(0);
          } catch (error) {
            console.error('❌ Error during shutdown:', error);
            process.exit(1);
          }
        });

        // Force shutdown after 30 seconds
        setTimeout(() => {
          console.error('⏰ Forced shutdown due to timeout');
          process.exit(1);
        }, 30000);

      } catch (error) {
        console.error('❌ Error during graceful shutdown:', error);
        process.exit(1);
      }
    };

    // Listen for shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error: Error) => {
      console.error('💥 Uncaught Exception:', error);
      console.error('Stack:', error.stack);
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
      console.error('🚫 Unhandled Promise Rejection at:', promise);
      console.error('Reason:', reason);
      process.exit(1);
    });
  }
}

// Check if this file is being run directly
if (require.main === module) {
  const server = new Server();
  server.start().catch(error => {
    console.error('💥 Fatal error during server startup:', error);
    process.exit(1);
  });
}

export default Server;