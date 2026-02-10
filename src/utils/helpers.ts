import { Types } from 'mongoose';
import { ApiResponse, PaginatedResponse } from '../types';

export class Helpers {
  /**
   * Create a success response
   */
  public static createResponse<T>(
    message: string,
    data?: T,
    success: boolean = true
  ): ApiResponse<T> {
    return {
      success,
      message,
      data
    };
  }

  /**
   * Create an error response
   */
  public static createErrorResponse(message: string, error?: string): ApiResponse {
    return {
      success: false,
      message,
      error
    };
  }

  /**
   * Create a paginated response
   */
  public static createPaginatedResponse<T>(
    message: string,
    items: T[],
    total: number,
    page: number,
    limit: number
  ): PaginatedResponse<T> {
    const totalPages = Math.ceil(total / limit);
    
    return {
      success: true,
      message,
      data: {
        items,
        total,
        page,
        limit,
        totalPages
      }
    };
  }

  /**
   * Calculate pagination parameters
   */
  public static calculatePagination(page: string | number = 1, limit: string | number = 10) {
    const pageNum = Math.max(1, parseInt(page.toString(), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit.toString(), 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    return {
      page: pageNum,
      limit: limitNum,
      skip
    };
  }

  /**
   * Validate MongoDB ObjectId
   */
  public static isValidObjectId(id: string): boolean {
    return Types.ObjectId.isValid(id);
  }

  /**
   * Convert string to ObjectId
   */
  public static toObjectId(id: string): Types.ObjectId {
    if (!this.isValidObjectId(id)) {
      throw new Error('Invalid ObjectId format');
    }
    return new Types.ObjectId(id);
  }

  /**
   * Format currency values
   */
  public static formatCurrency(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  /**
   * Format odds display
   */
  public static formatOdds(odds: number, format: 'decimal' | 'american' | 'fractional' = 'decimal'): string | number {
    switch (format) {
      case 'decimal':
        return parseFloat(odds.toFixed(2));
      
      case 'american':
        if (odds >= 2) {
          return `+${Math.round((odds - 1) * 100)}`;
        } else {
          return `-${Math.round(100 / (odds - 1))}`;
        }
      
      case 'fractional':
        const numerator = Math.round((odds - 1) * 100);
        return `${numerator}/100`;
      
      default:
        return odds;
    }
  }

  /**
   * Calculate potential winnings
   */
  public static calculatePotentialWin(stake: number, odds: number): number {
    return parseFloat((stake * odds).toFixed(2));
  }

  /**
   * Calculate profit from winnings
   */
  public static calculateProfit(stake: number, odds: number): number {
    return parseFloat((stake * (odds - 1)).toFixed(2));
  }

  /**
   * Generate random string
   */
  public static generateRandomString(length: number = 16): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Generate transaction reference
   */
  public static generateTransactionRef(type: string): string {
    const timestamp = Date.now().toString(36);
    const random = this.generateRandomString(6);
    return `${type.toUpperCase()}_${timestamp}_${random}`;
  }

  /**
   * Delay function for testing or rate limiting
   */
  public static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Deep clone object
   */
  public static deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime()) as unknown as T;
    }

    if (obj instanceof Array) {
      return obj.map(item => this.deepClone(item)) as unknown as T;
    }

    if (typeof obj === 'object') {
      const cloned = {} as T;
      Object.keys(obj).forEach(key => {
        (cloned as any)[key] = this.deepClone((obj as any)[key]);
      });
      return cloned;
    }

    return obj;
  }

  /**
   * Sanitize filename
   */
  public static sanitizeFilename(filename: string): string {
    return filename.replace(/[^a-z0-9.-]/gi, '_').toLowerCase();
  }

  /**
   * Format date to string
   */
  public static formatDate(date: Date, format: 'short' | 'medium' | 'long' = 'medium'): string {
    const options: Intl.DateTimeFormatOptions = {};

    switch (format) {
      case 'short':
        options.year = 'numeric';
        options.month = '2-digit';
        options.day = '2-digit';
        break;
      case 'medium':
        options.year = 'numeric';
        options.month = 'short';
        options.day = 'numeric';
        options.hour = '2-digit';
        options.minute = '2-digit';
        break;
      case 'long':
        options.weekday = 'long';
        options.year = 'numeric';
        options.month = 'long';
        options.day = 'numeric';
        options.hour = '2-digit';
        options.minute = '2-digit';
        break;
    }

    return new Intl.DateTimeFormat('en-US', options).format(date);
  }

  /**
   * Check if date is in the future
   */
  public static isFutureDate(date: Date): boolean {
    return date.getTime() > Date.now();
  }

  /**
   * Check if date is in the past
   */
  public static isPastDate(date: Date): boolean {
    return date.getTime() < Date.now();
  }

  /**
   * Get time difference in human readable format
   */
  public static getTimeAgo(date: Date): string {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    const intervals = [
      { label: 'year', seconds: 31536000 },
      { label: 'month', seconds: 2592000 },
      { label: 'day', seconds: 86400 },
      { label: 'hour', seconds: 3600 },
      { label: 'minute', seconds: 60 }
    ];

    for (const interval of intervals) {
      const count = Math.floor(diffInSeconds / interval.seconds);
      if (count >= 1) {
        return `${count} ${interval.label}${count > 1 ? 's' : ''} ago`;
      }
    }

    return 'just now';
  }

  /**
   * Get time until a future date
   */
  public static getTimeUntil(date: Date): string {
    const now = new Date();
    const diffInSeconds = Math.floor((date.getTime() - now.getTime()) / 1000);

    if (diffInSeconds <= 0) {
      return 'expired';
    }

    const intervals = [
      { label: 'day', seconds: 86400 },
      { label: 'hour', seconds: 3600 },
      { label: 'minute', seconds: 60 }
    ];

    for (const interval of intervals) {
      const count = Math.floor(diffInSeconds / interval.seconds);
      if (count >= 1) {
        return `${count} ${interval.label}${count > 1 ? 's' : ''}`;
      }
    }

    return 'less than a minute';
  }

  /**
   * Capitalize first letter of each word
   */
  public static capitalize(str: string): string {
    return str.replace(/\w\S*/g, (txt) => 
      txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
    );
  }

  /**
   * Truncate string to specified length
   */
  public static truncate(str: string, maxLength: number, suffix: string = '...'): string {
    if (str.length <= maxLength) {
      return str;
    }
    return str.substring(0, maxLength - suffix.length) + suffix;
  }

  /**
   * Round number to specified decimal places
   */
  public static roundToDecimals(num: number, decimals: number = 2): number {
    return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
  }

  /**
   * Check if value is numeric
   */
  public static isNumeric(value: any): boolean {
    return !isNaN(parseFloat(value)) && isFinite(value);
  }

  /**
   * Generate UUID v4
   */
  public static generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
}