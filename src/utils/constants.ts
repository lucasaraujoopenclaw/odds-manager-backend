export const SPORTS = {
  FOOTBALL: 'football',
  BASKETBALL: 'basketball',
  TENNIS: 'tennis',
  SOCCER: 'soccer',
  BASEBALL: 'baseball',
  HOCKEY: 'hockey',
  GOLF: 'golf',
  BOXING: 'boxing',
  MMA: 'mma',
  ESPORTS: 'esports'
} as const;

export const MARKETS = {
  MONEYLINE: '1x2',
  TOTAL: 'total',
  HANDICAP: 'handicap',
  BOTH_TEAMS_TO_SCORE: 'btts',
  CORRECT_SCORE: 'correct_score',
  FIRST_GOAL: 'first_goal',
  MATCH_WINNER: 'match_winner',
  OVER_UNDER: 'over_under'
} as const;

export const BET_STATUS = {
  PENDING: 'pending',
  WON: 'won',
  LOST: 'lost',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded'
} as const;

export const ODD_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  SETTLED: 'settled',
  CANCELLED: 'cancelled'
} as const;

export const TRANSACTION_TYPES = {
  DEPOSIT: 'deposit',
  WITHDRAWAL: 'withdrawal',
  BET: 'bet',
  WIN: 'win',
  REFUND: 'refund'
} as const;

export const WALLET_LIMITS = {
  MIN_DEPOSIT: 1,
  MAX_DEPOSIT: 10000,
  MIN_WITHDRAWAL: 10,
  MAX_WITHDRAWAL: 10000,
  MIN_BALANCE: 0,
  MAX_BALANCE: 100000
} as const;

export const BET_LIMITS = {
  MIN_STAKE: 0.01,
  MAX_STAKE: 10000,
  MIN_ODDS: 1.01,
  MAX_ODDS: 1000
} as const;

export const PAGINATION_LIMITS = {
  MIN_LIMIT: 1,
  MAX_LIMIT: 100,
  DEFAULT_LIMIT: 20,
  DEFAULT_PAGE: 1
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
} as const;

export const ERROR_MESSAGES = {
  // Authentication
  INVALID_CREDENTIALS: 'Invalid email or password',
  TOKEN_EXPIRED: 'Token has expired',
  TOKEN_INVALID: 'Invalid token',
  ACCESS_DENIED: 'Access denied',
  
  // User
  USER_NOT_FOUND: 'User not found',
  USER_ALREADY_EXISTS: 'User with this email already exists',
  USER_INACTIVE: 'User account is inactive',
  
  // Wallet
  WALLET_NOT_FOUND: 'Wallet not found',
  INSUFFICIENT_BALANCE: 'Insufficient wallet balance',
  INVALID_AMOUNT: 'Invalid amount',
  
  // Bet
  BET_NOT_FOUND: 'Bet not found',
  BET_ALREADY_SETTLED: 'Bet is already settled',
  CANNOT_CANCEL_BET: 'Cannot cancel this bet',
  INVALID_STAKE: 'Invalid stake amount',
  
  // Odds
  ODD_NOT_FOUND: 'Odd not found',
  ODD_NOT_ACTIVE: 'Odd is not active',
  ODD_EXPIRED: 'Odd has expired',
  ODDS_CHANGED: 'Odds have changed since your last view',
  
  // General
  VALIDATION_FAILED: 'Validation failed',
  INTERNAL_SERVER_ERROR: 'Internal server error',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable',
  RATE_LIMIT_EXCEEDED: 'Rate limit exceeded'
} as const;

export const SUCCESS_MESSAGES = {
  // Authentication
  LOGIN_SUCCESS: 'Login successful',
  LOGOUT_SUCCESS: 'Logout successful',
  REGISTRATION_SUCCESS: 'Registration successful',
  
  // User
  USER_CREATED: 'User created successfully',
  USER_UPDATED: 'User updated successfully',
  USER_DELETED: 'User deleted successfully',
  
  // Wallet
  DEPOSIT_SUCCESS: 'Deposit completed successfully',
  WITHDRAWAL_SUCCESS: 'Withdrawal completed successfully',
  WALLET_CREATED: 'Wallet created successfully',
  
  // Bet
  BET_PLACED: 'Bet placed successfully',
  BET_CANCELLED: 'Bet cancelled successfully',
  BET_SETTLED: 'Bet settled successfully',
  
  // Odds
  ODD_CREATED: 'Odd created successfully',
  ODD_UPDATED: 'Odd updated successfully',
  ODD_DELETED: 'Odd deleted successfully',
  
  // General
  OPERATION_SUCCESS: 'Operation completed successfully',
  DATA_RETRIEVED: 'Data retrieved successfully'
} as const;

export const WEBSOCKET_EVENTS = {
  // Connection
  CONNECTION: 'connection',
  DISCONNECT: 'disconnect',
  
  // Authentication
  AUTHENTICATE: 'authenticate',
  AUTHENTICATED: 'authenticated',
  
  // Odds
  ODDS_UPDATE: 'odds_update',
  SUBSCRIBE_ODDS: 'subscribe_odds',
  UNSUBSCRIBE_ODDS: 'unsubscribe_odds',
  
  // Bets
  BET_UPDATE: 'bet_update',
  BET_PLACED: 'bet_placed',
  BET_SETTLED: 'bet_settled',
  
  // Wallet
  WALLET_UPDATE: 'wallet_update',
  BALANCE_CHANGED: 'balance_changed',
  
  // Errors
  ERROR: 'error',
  AUTHENTICATION_ERROR: 'authentication_error'
} as const;

export const ALTENAR_EVENTS = {
  ODDS_CHANGE: 'odds_change',
  MARKET_UPDATE: 'market_update',
  EVENT_UPDATE: 'event_update',
  RESULT_UPDATE: 'result_update'
} as const;

export const CACHE_KEYS = {
  USER_PREFIX: 'user:',
  WALLET_PREFIX: 'wallet:',
  ODDS_PREFIX: 'odds:',
  BET_PREFIX: 'bet:',
  POPULAR_ODDS: 'popular_odds',
  SPORTS_LIST: 'sports_list',
  LEAGUES_PREFIX: 'leagues:'
} as const;

export const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 1800, // 30 minutes
  VERY_LONG: 3600 // 1 hour
} as const;

export const REGEX_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
  PHONE: /^\+?[\d\s\-\(\)]{10,}$/,
  USERNAME: /^[a-zA-Z0-9_]{3,20}$/,
  ALPHANUMERIC: /^[a-zA-Z0-9]+$/,
  DECIMAL: /^\d+(\.\d{1,2})?$/
} as const;

export const DATE_FORMATS = {
  ISO: 'YYYY-MM-DDTHH:mm:ss.sssZ',
  SHORT: 'YYYY-MM-DD',
  MEDIUM: 'MMM D, YYYY',
  LONG: 'MMMM D, YYYY, h:mm A',
  TIME_ONLY: 'h:mm A',
  DATE_TIME: 'YYYY-MM-DD HH:mm:ss'
} as const;

export const SUPPORTED_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'BTC', 'ETH'
] as const;

export const TIME_ZONES = [
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney'
] as const;

export const ENVIRONMENT = {
  DEVELOPMENT: 'development',
  PRODUCTION: 'production',
  TEST: 'test',
  STAGING: 'staging'
} as const;

export const LOG_LEVELS = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
  VERBOSE: 'verbose'
} as const;

export const RATE_LIMIT = {
  WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  MAX_REQUESTS: 100,
  SKIP_SUCCESSFUL_REQUESTS: false,
  SKIP_FAILED_REQUESTS: false
} as const;

export const FILE_UPLOAD = {
  MAX_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  ALLOWED_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.gif', '.webp']
} as const;

export const API_VERSIONS = {
  V1: 'v1',
  CURRENT: 'v1'
} as const;

export const ENCRYPTION = {
  ALGORITHM: 'aes-256-gcm',
  KEY_LENGTH: 32,
  IV_LENGTH: 16,
  TAG_LENGTH: 16
} as const;