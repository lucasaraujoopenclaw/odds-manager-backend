# Odds Manager Backend

A comprehensive sports betting odds management system with real-time updates, digital wallet functionality, and Altenar API integration.

## 🚀 Features

- **Real-time Odds Management**: Live odds updates via WebSocket integration with Altenar API
- **User Authentication**: JWT-based authentication with refresh tokens
- **Digital Wallet System**: Secure wallet management with deposits, withdrawals, and transaction history
- **Betting Engine**: Complete bet placement, tracking, and settlement system
- **WebSocket Support**: Real-time updates for odds changes, bet status, and wallet transactions
- **Admin Dashboard**: Comprehensive admin tools for managing users, bets, and odds
- **Rate Limiting**: Protection against abuse with configurable rate limits
- **Security**: Helmet.js security headers, CORS configuration, and input validation

## 🏗️ Architecture

### Technology Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Real-time**: Socket.IO for WebSocket communication
- **Authentication**: JWT (JSON Web Tokens)
- **Security**: Helmet.js, CORS, Express Rate Limit
- **Validation**: Express Validator
- **External API**: Altenar Sports Data API

### Project Structure

```
src/
├── config/          # Configuration files
│   ├── altenar.ts   # Altenar API configuration
│   ├── database.ts  # MongoDB connection setup
│   └── environment.ts # Environment variables
├── controllers/     # Request handlers
│   ├── auth.controller.ts
│   ├── bet.controller.ts
│   ├── odds.controller.ts
│   └── wallet.controller.ts
├── middlewares/     # Express middlewares
│   ├── auth.middleware.ts
│   ├── error.middleware.ts
│   └── validation.middleware.ts
├── models/          # Mongoose schemas
│   ├── bet.model.ts
│   ├── odd.model.ts
│   ├── user.model.ts
│   └── wallet.model.ts
├── routes/          # API route definitions
│   ├── auth.routes.ts
│   ├── bet.routes.ts
│   ├── odds.routes.ts
│   ├── wallet.routes.ts
│   └── index.ts
├── services/        # Business logic layer
│   ├── altenar.service.ts
│   ├── bet.service.ts
│   ├── odds.service.ts
│   └── wallet.service.ts
├── types/           # TypeScript type definitions
│   └── index.ts
├── utils/           # Utility functions and constants
│   ├── constants.ts
│   └── helpers.ts
├── app.ts           # Express application setup
└── server.ts        # Application entry point
```

## 🛠️ Installation

### Prerequisites

- Node.js (v18 or higher)
- MongoDB (v5 or higher)
- npm or yarn

### Setup

1. **Clone the repository**
   ```bash
   git clone git@github.com:lucasaraujoopenclaw/odds-manager-backend.git
   cd odds-manager-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   
   # Database
   MONGODB_URI=mongodb://localhost:27017/odds-manager
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-here
   JWT_EXPIRES_IN=7d
   JWT_REFRESH_SECRET=your-refresh-token-secret-here
   JWT_REFRESH_EXPIRES_IN=30d
   
   # Altenar API Configuration
   ALTENAR_API_KEY=your-altenar-api-key
   ALTENAR_API_URL=https://api.altenar.com
   ALTENAR_WEBSOCKET_URL=wss://ws.altenar.com
   
   # CORS Configuration
   CORS_ORIGIN=http://localhost:5173,http://localhost:3000
   
   # Rate Limiting
   RATE_LIMIT_WINDOW_MS=900000
   RATE_LIMIT_MAX_REQUESTS=100
   
   # Security
   BCRYPT_SALT_ROUNDS=12
   ```

4. **Start MongoDB**
   ```bash
   # Using MongoDB service
   sudo systemctl start mongod
   
   # Or using Docker
   docker run -d -p 27017:27017 --name mongodb mongo:latest
   ```

5. **Build the application**
   ```bash
   npm run build
   ```

## 🚦 Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

### Testing
```bash
npm test
```

The server will start on `http://localhost:3000` (or your configured PORT).

## 📡 API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - Register new user
- `POST /login` - User login
- `POST /refresh-token` - Refresh access token
- `GET /me` - Get current user profile
- `PUT /profile` - Update user profile
- `PUT /change-password` - Change user password
- `POST /logout` - Logout user
- `DELETE /deactivate` - Deactivate account

### Odds (`/api/odds`)
- `GET /` - Get all odds (with filters)
- `GET /:id` - Get odds by ID
- `GET /sport/:sport` - Get odds by sport
- `GET /search` - Search odds
- `GET /popular` - Get popular odds
- `GET /live` - Get live/in-play odds

### Wallet (`/api/wallet`)
- `GET /balance` - Get wallet balance
- `POST /deposit` - Deposit funds
- `POST /withdraw` - Withdraw funds
- `GET /transactions` - Get transaction history
- `GET /statistics` - Get wallet statistics

### Bets (`/api/bets`)
- `POST /place` - Place a new bet
- `GET /` - Get user's bets
- `GET /:id` - Get bet by ID
- `PUT /:id/cancel` - Cancel a bet
- `GET /statistics` - Get betting statistics

### System
- `GET /health` - Health check endpoint
- `GET /api` - API information

## 🔌 WebSocket Events

### Client → Server
- `subscribe_odds` - Subscribe to odds updates
- `unsubscribe_odds` - Unsubscribe from odds updates
- `subscribe_bet_updates` - Subscribe to bet status updates
- `subscribe_wallet_updates` - Subscribe to wallet updates

### Server → Client
- `odds_update` - Real-time odds changes
- `bet_update` - Bet status changes
- `wallet_update` - Wallet balance/transaction updates
- `authenticated` - Authentication confirmation

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with configurable salt rounds
- **Rate Limiting**: Protection against brute force attacks
- **CORS Configuration**: Controlled cross-origin access
- **Helmet.js**: Security headers for protection
- **Input Validation**: Comprehensive request validation
- **Error Handling**: Secure error responses without data leakage

## 📊 Database Schema

### User Model
- Authentication and profile information
- Account status and timestamps

### Wallet Model
- User wallet balance
- Transaction history
- Wallet status and limits

### Bet Model
- Bet details and status
- Stake, odds, and potential winnings
- Settlement information

### Odd Model
- Sports odds from Altenar API
- Event, market, and selection details
- Real-time odds values and status

## 🔄 Real-time Updates

The system provides real-time updates through WebSocket connections:

1. **Odds Updates**: Live odds changes from Altenar API
2. **Bet Status**: Immediate bet settlement notifications
3. **Wallet Changes**: Real-time balance and transaction updates
4. **System Events**: Important system notifications

## 🛡️ Error Handling

Comprehensive error handling with:
- Custom error classes for different scenarios
- Proper HTTP status codes
- Detailed error logging
- User-friendly error messages
- Production-safe error responses

## 📈 Monitoring & Logging

- Request/response logging
- Error tracking and reporting
- Performance monitoring
- WebSocket connection tracking
- Database query optimization

## 🚀 Deployment

### Docker Support (Coming Soon)
```dockerfile
# Dockerfile example
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### Environment Variables for Production
- Secure JWT secrets
- Production MongoDB URI
- Altenar API credentials
- CORS origins configuration
- Rate limiting settings

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation and API reference

## 🔄 Version History

- **v1.0.0** - Initial release with core functionality
  - User authentication and authorization
  - Odds management with Altenar integration
  - Digital wallet system
  - Betting engine
  - Real-time WebSocket updates
  - Admin dashboard features

---

**Built with ❤️ by the Odds Manager Team**\n// qualitygate pr test 2026-02-12T01:59:06Z
