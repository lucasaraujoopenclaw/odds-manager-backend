import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { AuthMiddleware } from '../middlewares/auth.middleware';
import { ValidationMiddleware } from '../middlewares/validation.middleware';

const router = Router();
const authController = new AuthController();

/**
 * @route   POST /api/auth/register
 * @desc    Register new user
 * @access  Public
 */
router.post(
  '/register',
  ValidationMiddleware.validateRegistration,
  authController.register
);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post(
  '/login',
  ValidationMiddleware.validateLogin,
  authController.login
);

/**
 * @route   POST /api/auth/refresh-token
 * @desc    Refresh access token
 * @access  Public
 */
router.post(
  '/refresh-token',
  ValidationMiddleware.validateRefreshToken,
  authController.refreshToken
);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get(
  '/me',
  AuthMiddleware.authenticate,
  authController.getProfile
);

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put(
  '/profile',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validateProfileUpdate,
  authController.updateProfile
);

/**
 * @route   PUT /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.put(
  '/change-password',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validatePasswordChange,
  authController.changePassword
);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (client-side token removal)
 * @access  Private
 */
router.post(
  '/logout',
  AuthMiddleware.authenticate,
  authController.logout
);

/**
 * @route   GET /api/auth/validate
 * @desc    Validate current token
 * @access  Private
 */
router.get(
  '/validate',
  AuthMiddleware.authenticate,
  authController.validateToken
);

/**
 * @route   POST /api/auth/request-password-reset
 * @desc    Request password reset
 * @access  Public
 */
router.post(
  '/request-password-reset',
  ValidationMiddleware.validateEmailOnly,
  authController.requestPasswordReset
);

/**
 * @route   DELETE /api/auth/deactivate
 * @desc    Deactivate user account
 * @access  Private
 */
router.delete(
  '/deactivate',
  AuthMiddleware.authenticate,
  ValidationMiddleware.validatePasswordOnly,
  authController.deactivateAccount
);

/**
 * @route   GET /api/auth/activity
 * @desc    Get user activity summary
 * @access  Private
 */
router.get(
  '/activity',
  AuthMiddleware.authenticate,
  authController.getActivitySummary
);

export default router;