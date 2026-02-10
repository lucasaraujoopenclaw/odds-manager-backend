import { Request, Response } from 'express';
import { User } from '../models/user.model';
import { WalletService } from '../services/wallet.service';
import { AuthMiddleware } from '../middlewares/auth.middleware';
import { ErrorMiddleware } from '../middlewares/error.middleware';
import { AuthenticatedRequest } from '../types';
import { Helpers } from '../utils/helpers';
import { SUCCESS_MESSAGES, ERROR_MESSAGES } from '../utils/constants';

export class AuthController {
  private walletService: WalletService;

  constructor() {
    this.walletService = new WalletService();
  }

  /**
   * Register new user
   */
  public register = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { email, password, name } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email }).exec();
    if (existingUser) {
      res.status(409).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_ALREADY_EXISTS)
      );
      return;
    }

    // Create new user
    const user = new User({
      email,
      password,
      name
    });

    const savedUser = await user.save();

    // Create wallet for the user
    await this.walletService.createWallet(savedUser._id.toString());

    // Generate JWT token
    const token = AuthMiddleware.generateToken({
      id: savedUser._id.toString(),
      email: savedUser.email,
      name: savedUser.name
    });

    // Generate refresh token
    const refreshToken = AuthMiddleware.generateRefreshToken({
      id: savedUser._id.toString(),
      email: savedUser.email
    });

    res.status(201).json(
      Helpers.createResponse(SUCCESS_MESSAGES.REGISTRATION_SUCCESS, {
        user: {
          id: savedUser._id,
          email: savedUser.email,
          name: savedUser.name,
          isActive: savedUser.isActive,
          createdAt: savedUser.createdAt
        },
        token,
        refreshToken
      })
    );
  });

  /**
   * Login user
   */
  public login = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;

    // Find user with password
    const user = await User.findOne({ email }).select('+password').exec();
    
    if (!user || !user.isActive) {
      res.status(401).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.INVALID_CREDENTIALS)
      );
      return;
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      res.status(401).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.INVALID_CREDENTIALS)
      );
      return;
    }

    // Update last login
    user.updatedAt = new Date();
    await user.save();

    // Generate JWT token
    const token = AuthMiddleware.generateToken({
      id: user._id.toString(),
      email: user.email,
      name: user.name
    });

    // Generate refresh token
    const refreshToken = AuthMiddleware.generateRefreshToken({
      id: user._id.toString(),
      email: user.email
    });

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.LOGIN_SUCCESS, {
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt
        },
        token,
        refreshToken
      })
    );
  });

  /**
   * Refresh access token
   */
  public refreshToken = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(401).json(
        Helpers.createErrorResponse('Refresh token is required')
      );
      return;
    }

    try {
      // Verify refresh token
      const decoded = AuthMiddleware.verifyRefreshToken(refreshToken);
      
      // Check if user still exists and is active
      const user = await User.findById(decoded.id).exec();
      if (!user || !user.isActive) {
        res.status(401).json(
          Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
        );
        return;
      }

      // Generate new access token
      const newToken = AuthMiddleware.generateToken({
        id: user._id.toString(),
        email: user.email,
        name: user.name
      });

      // Optionally generate new refresh token
      const newRefreshToken = AuthMiddleware.generateRefreshToken({
        id: user._id.toString(),
        email: user.email
      });

      res.status(200).json(
        Helpers.createResponse('Token refreshed successfully', {
          token: newToken,
          refreshToken: newRefreshToken,
          user: {
            id: user._id,
            email: user.email,
            name: user.name,
            isActive: user.isActive
          }
        })
      );
    } catch (error) {
      res.status(401).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.TOKEN_INVALID)
      );
    }
  });

  /**
   * Get current user profile
   */
  public getProfile = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    // Get user details
    const user = await User.findById(userId).exec();
    if (!user) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
      );
      return;
    }

    // Get wallet information
    const wallet = await this.walletService.getUserWallet(userId);

    res.status(200).json(
      Helpers.createResponse('Profile retrieved successfully', {
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt
        },
        wallet: {
          balance: wallet.balance,
          totalTransactions: wallet.transactions.length
        }
      })
    );
  });

  /**
   * Update user profile
   */
  public updateProfile = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { name, email } = req.body;

    // Find user
    const user = await User.findById(userId).exec();
    if (!user) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
      );
      return;
    }

    // Check if email is being changed and if it's already taken
    if (email && email !== user.email) {
      const existingUser = await User.findOne({ email, _id: { $ne: userId } }).exec();
      if (existingUser) {
        res.status(409).json(
          Helpers.createErrorResponse('Email is already in use by another account')
        );
        return;
      }
      user.email = email;
    }

    // Update name if provided
    if (name && name !== user.name) {
      user.name = name;
    }

    // Save changes
    const updatedUser = await user.save();

    res.status(200).json(
      Helpers.createResponse('Profile updated successfully', {
        user: {
          id: updatedUser._id,
          email: updatedUser.email,
          name: updatedUser.name,
          isActive: updatedUser.isActive,
          updatedAt: updatedUser.updatedAt
        }
      })
    );
  });

  /**
   * Change password
   */
  public changePassword = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { currentPassword, newPassword } = req.body;

    // Find user with password
    const user = await User.findById(userId).select('+password').exec();
    if (!user) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
      );
      return;
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      res.status(401).json(
        Helpers.createErrorResponse('Current password is incorrect')
      );
      return;
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json(
      Helpers.createResponse('Password changed successfully')
    );
  });

  /**
   * Deactivate account
   */
  public deactivateAccount = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { password } = req.body;

    // Find user with password
    const user = await User.findById(userId).select('+password').exec();
    if (!user) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
      );
      return;
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      res.status(401).json(
        Helpers.createErrorResponse('Password is incorrect')
      );
      return;
    }

    // Check if user has pending bets or positive balance
    const wallet = await this.walletService.getUserWallet(userId);
    if (wallet.balance > 0) {
      res.status(400).json(
        Helpers.createErrorResponse('Cannot deactivate account with positive wallet balance. Please withdraw all funds first.')
      );
      return;
    }

    // Deactivate account
    user.isActive = false;
    await user.save();

    res.status(200).json(
      Helpers.createResponse('Account deactivated successfully')
    );
  });

  /**
   * Logout (client-side token invalidation)
   */
  public logout = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    // In a stateless JWT system, logout is typically handled client-side
    // by removing the token. However, you could implement a token blacklist
    // here if needed for additional security.

    res.status(200).json(
      Helpers.createResponse(SUCCESS_MESSAGES.LOGOUT_SUCCESS)
    );
  });

  /**
   * Validate token (check if token is still valid)
   */
  public validateToken = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    // If we reach here, the token is valid (middleware validated it)
    const user = req.user!;

    res.status(200).json(
      Helpers.createResponse('Token is valid', {
        user,
        tokenExpiresIn: req.headers.authorization ? 
          AuthMiddleware.isTokenExpired(req.headers.authorization.substring(7)) ? 
            'expired' : 'valid' 
          : 'invalid'
      })
    );
  });

  /**
   * Request password reset (placeholder - would need email service)
   */
  public requestPasswordReset = ErrorMiddleware.catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { email } = req.body;

    // Find user
    const user = await User.findOne({ email, isActive: true }).exec();
    
    // Always return success to prevent email enumeration
    // In production, you would send an email with a reset link
    res.status(200).json(
      Helpers.createResponse('If an account with this email exists, a password reset link has been sent.')
    );

    // TODO: Implement actual password reset email
    if (user) {
      console.log(`Password reset requested for user: ${user.email}`);
      // Generate reset token and send email
    }
  });

  /**
   * Get user activity summary
   */
  public getActivitySummary = ErrorMiddleware.catchAsync(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;

    // Get basic counts
    const [user, wallet] = await Promise.all([
      User.findById(userId).exec(),
      this.walletService.getUserWallet(userId)
    ]);

    if (!user) {
      res.status(404).json(
        Helpers.createErrorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
      );
      return;
    }

    // Get wallet statistics
    const walletStats = await this.walletService.getWalletStatistics(userId);

    // Get recent transactions
    const recentTransactions = await this.walletService.getTransactionHistory(userId, { limit: 5 });

    res.status(200).json(
      Helpers.createResponse('Activity summary retrieved successfully', {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          memberSince: user.createdAt
        },
        wallet: {
          currentBalance: wallet.balance,
          ...walletStats
        },
        recentActivity: recentTransactions.transactions
      })
    );
  });
}