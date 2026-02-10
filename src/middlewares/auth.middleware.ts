import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/user.model';
import { AuthenticatedRequest, JWTPayload } from '../types';
import { env } from '../config/environment';

export class AuthMiddleware {
  /**
   * Middleware to verify JWT token and authenticate user
   */
  public static async authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // Get token from header
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          message: 'Access denied. No valid token provided.'
        });
        return;
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix

      // Verify token
      const decoded = jwt.verify(token, env.JWT_SECRET) as JWTPayload;
      
      // Check if user exists and is active
      const user = await User.findById(decoded.id).select('_id email name isActive');
      
      if (!user || !user.isActive) {
        res.status(401).json({
          success: false,
          message: 'Invalid token. User not found or inactive.'
        });
        return;
      }

      // Add user to request object
      req.user = {
        id: user._id.toString(),
        email: user.email,
        name: user.name
      };

      next();
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          message: 'Token has expired.'
        });
        return;
      }
      
      if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          success: false,
          message: 'Invalid token.'
        });
        return;
      }

      console.error('Authentication error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during authentication.'
      });
    }
  }

  /**
   * Optional authentication - doesn't block request if no token provided
   */
  public static async optionalAuthenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        // No token provided, continue without authentication
        next();
        return;
      }

      const token = authHeader.substring(7);
      
      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as JWTPayload;
        const user = await User.findById(decoded.id).select('_id email name isActive');
        
        if (user && user.isActive) {
          req.user = {
            id: user._id.toString(),
            email: user.email,
            name: user.name
          };
        }
      } catch (tokenError) {
        // Invalid token, but continue without authentication
        console.warn('Invalid token in optional auth:', tokenError);
      }

      next();
    } catch (error) {
      console.error('Optional authentication error:', error);
      next(); // Continue even if there's an error
    }
  }

  /**
   * Generate JWT token for user
   */
  public static generateToken(payload: { id: string; email: string; name: string }): string {
    return jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
      issuer: 'odds-manager',
      audience: 'odds-manager-client'
    });
  }

  /**
   * Generate refresh token (longer expiry)
   */
  public static generateRefreshToken(payload: { id: string; email: string }): string {
    return jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: '30d',
      issuer: 'odds-manager',
      audience: 'odds-manager-client'
    });
  }

  /**
   * Verify refresh token
   */
  public static verifyRefreshToken(token: string): JWTPayload {
    return jwt.verify(token, env.JWT_SECRET) as JWTPayload;
  }

  /**
   * Extract user ID from token without verification (for expired tokens)
   */
  public static extractUserIdFromToken(token: string): string | null {
    try {
      const decoded = jwt.decode(token) as JWTPayload;
      return decoded?.id || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if token is expired
   */
  public static isTokenExpired(token: string): boolean {
    try {
      const decoded = jwt.decode(token) as JWTPayload;
      if (!decoded?.exp) return true;
      
      return Date.now() >= decoded.exp * 1000;
    } catch (error) {
      return true;
    }
  }
}