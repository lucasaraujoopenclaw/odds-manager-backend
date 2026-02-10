import { Request } from 'express';
import { JwtPayload } from 'jsonwebtoken';
import { Document, Types } from 'mongoose';

// User Types
export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  password: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export interface IUserPayload {
  id: string;
  email: string;
  name: string;
}

// Wallet Types
export interface ITransaction extends Document {
  _id: Types.ObjectId;
  type: 'deposit' | 'withdrawal' | 'bet' | 'win' | 'refund';
  amount: number;
  description: string;
  reference?: string;
  createdAt: Date;
}

export interface IWallet extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  balance: number;
  transactions: ITransaction[];
  createdAt: Date;
  updatedAt: Date;
}

// Bet Types
export type BetStatus = 'pending' | 'won' | 'lost' | 'cancelled' | 'refunded';

export interface IBet extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  oddId: Types.ObjectId;
  stake: number;
  odds: number;
  potentialWin: number;
  status: BetStatus;
  placedAt: Date;
  settledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Odds Types
export type OddStatus = 'active' | 'suspended' | 'settled' | 'cancelled';

export interface IOdd extends Document {
  _id: Types.ObjectId;
  externalId: string;
  sport: string;
  league: string;
  event: string;
  market: string;
  selection: string;
  odds: number;
  status: OddStatus;
  eventStartTime: Date;
  updatedAt: Date;
  createdAt: Date;
}

// Auth Types
export interface AuthenticatedRequest extends Request {
  user?: IUserPayload;
}

export interface JWTPayload extends JwtPayload {
  id: string;
  email: string;
  name: string;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T = any> extends ApiResponse<T> {
  data: {
    items: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Altenar API Types
export interface AltenarOdd {
  id: string;
  sport: string;
  league: string;
  event: string;
  market: string;
  selection: string;
  odds: number;
  status: string;
  eventStartTime: string;
  updatedAt: string;
}

export interface AltenarResponse<T = any> {
  success: boolean;
  data: T;
  timestamp: string;
}

// WebSocket Types
export interface SocketUser {
  userId: string;
  socketId: string;
}

export interface OddsUpdateEvent {
  type: 'odds_update';
  data: IOdd[];
}

export interface BetUpdateEvent {
  type: 'bet_update';
  data: IBet;
}

export interface WalletUpdateEvent {
  type: 'wallet_update';
  data: {
    userId: string;
    balance: number;
    transaction: ITransaction;
  };
}

export type SocketEvent = OddsUpdateEvent | BetUpdateEvent | WalletUpdateEvent;

// Environment Types
export interface Environment {
  PORT: number;
  NODE_ENV: string;
  MONGODB_URI: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  ALTENAR_API_KEY: string;
  ALTENAR_API_URL: string;
  ALTENAR_WEBSOCKET_URL: string;
  CORS_ORIGIN: string;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX_REQUESTS: number;
  BCRYPT_SALT_ROUNDS: number;
}