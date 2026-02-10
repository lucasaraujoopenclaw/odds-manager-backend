import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult, ValidationChain } from 'express-validator';
import { Types } from 'mongoose';

export class ValidationMiddleware {
  /**
   * Check validation results and handle errors
   */
  public static handleValidationErrors(req: Request, res: Response, next: NextFunction): void {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      const formattedErrors = errors.array().map(error => ({
        field: error.type === 'field' ? error.path : error.type,
        message: error.msg,
        value: error.type === 'field' ? (error as any).value : undefined
      }));

      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formattedErrors
      });
      return;
    }
    
    next();
  }

  /**
   * Validate MongoDB ObjectId
   */
  public static isValidObjectId(value: string): boolean {
    return Types.ObjectId.isValid(value);
  }

  /**
   * User validation rules
   */
  public static validateUserRegistration(): ValidationChain[] {
    return [
      body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
      
      body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
      
      body('name')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Name can only contain letters and spaces')
    ];
  }

  public static validateUserLogin(): ValidationChain[] {
    return [
      body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
      
      body('password')
        .notEmpty()
        .withMessage('Password is required')
    ];
  }

  /**
   * Wallet validation rules
   */
  public static validateDeposit(): ValidationChain[] {
    return [
      body('amount')
        .isNumeric()
        .withMessage('Amount must be a number')
        .custom((value: number) => {
          if (value <= 0) {
            throw new Error('Amount must be greater than 0');
          }
          if (value > 10000) {
            throw new Error('Maximum deposit amount is 10000');
          }
          return true;
        }),
      
      body('description')
        .optional()
        .trim()
        .isLength({ max: 200 })
        .withMessage('Description cannot exceed 200 characters')
    ];
  }

  public static validateWithdrawal(): ValidationChain[] {
    return [
      body('amount')
        .isNumeric()
        .withMessage('Amount must be a number')
        .custom((value: number) => {
          if (value <= 0) {
            throw new Error('Amount must be greater than 0');
          }
          if (value > 10000) {
            throw new Error('Maximum withdrawal amount is 10000');
          }
          return true;
        })
    ];
  }

  /**
   * Bet validation rules
   */
  public static validatePlaceBet(): ValidationChain[] {
    return [
      body('oddId')
        .notEmpty()
        .withMessage('Odd ID is required')
        .custom((value: string) => {
          if (!ValidationMiddleware.isValidObjectId(value)) {
            throw new Error('Invalid odd ID format');
          }
          return true;
        }),
      
      body('stake')
        .isNumeric()
        .withMessage('Stake must be a number')
        .custom((value: number) => {
          if (value < 0.01) {
            throw new Error('Minimum stake is 0.01');
          }
          if (value > 10000) {
            throw new Error('Maximum stake is 10000');
          }
          return true;
        })
    ];
  }

  /**
   * Odds validation rules
   */
  public static validateCreateOdd(): ValidationChain[] {
    return [
      body('externalId')
        .trim()
        .notEmpty()
        .withMessage('External ID is required'),
      
      body('sport')
        .trim()
        .notEmpty()
        .withMessage('Sport is required')
        .isIn(['football', 'basketball', 'tennis', 'soccer', 'baseball', 'hockey', 'golf', 'boxing', 'mma', 'esports'])
        .withMessage('Invalid sport'),
      
      body('league')
        .trim()
        .notEmpty()
        .withMessage('League is required')
        .isLength({ max: 100 })
        .withMessage('League name cannot exceed 100 characters'),
      
      body('event')
        .trim()
        .notEmpty()
        .withMessage('Event is required')
        .isLength({ max: 200 })
        .withMessage('Event name cannot exceed 200 characters'),
      
      body('market')
        .trim()
        .notEmpty()
        .withMessage('Market is required')
        .isIn(['1x2', 'total', 'handicap', 'btts', 'correct_score', 'first_goal', 'match_winner', 'over_under'])
        .withMessage('Invalid market type'),
      
      body('selection')
        .trim()
        .notEmpty()
        .withMessage('Selection is required')
        .isLength({ max: 100 })
        .withMessage('Selection cannot exceed 100 characters'),
      
      body('odds')
        .isNumeric()
        .withMessage('Odds must be a number')
        .custom((value: number) => {
          if (value < 1.01) {
            throw new Error('Minimum odds is 1.01');
          }
          if (value > 1000) {
            throw new Error('Maximum odds is 1000');
          }
          return true;
        }),
      
      body('eventStartTime')
        .isISO8601()
        .withMessage('Event start time must be a valid ISO 8601 date')
        .custom((value: string) => {
          const date = new Date(value);
          if (date < new Date()) {
            throw new Error('Event start time cannot be in the past');
          }
          return true;
        })
    ];
  }

  public static validateUpdateOdds(): ValidationChain[] {
    return [
      body('odds')
        .optional()
        .isNumeric()
        .withMessage('Odds must be a number')
        .custom((value: number) => {
          if (value < 1.01) {
            throw new Error('Minimum odds is 1.01');
          }
          if (value > 1000) {
            throw new Error('Maximum odds is 1000');
          }
          return true;
        }),
      
      body('status')
        .optional()
        .isIn(['active', 'suspended', 'settled', 'cancelled'])
        .withMessage('Invalid status')
    ];
  }

  /**
   * Parameter validation rules
   */
  public static validateObjectIdParam(paramName: string = 'id'): ValidationChain {
    return param(paramName)
      .custom((value: string) => {
        if (!ValidationMiddleware.isValidObjectId(value)) {
          throw new Error(`Invalid ${paramName} format`);
        }
        return true;
      });
  }

  /**
   * Query parameter validation rules
   */
  public static validatePaginationQuery(): ValidationChain[] {
    return [
      query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),
      
      query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),
      
      query('sort')
        .optional()
        .isIn(['asc', 'desc', '1', '-1'])
        .withMessage('Sort must be asc, desc, 1, or -1')
    ];
  }

  public static validateSportQuery(): ValidationChain {
    return query('sport')
      .optional()
      .isIn(['football', 'basketball', 'tennis', 'soccer', 'baseball', 'hockey', 'golf', 'boxing', 'mma', 'esports'])
      .withMessage('Invalid sport');
  }

  public static validateStatusQuery(): ValidationChain {
    return query('status')
      .optional()
      .isIn(['active', 'suspended', 'settled', 'cancelled', 'pending', 'won', 'lost', 'refunded'])
      .withMessage('Invalid status');
  }

  public static validateSearchQuery(): ValidationChain {
    return query('q')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Search query must be between 2 and 100 characters');
  }

  /**
   * Custom validation helpers
   */
  public static validateDateRange(): ValidationChain[] {
    return [
      query('startDate')
        .optional()
        .isISO8601()
        .withMessage('Start date must be a valid ISO 8601 date'),
      
      query('endDate')
        .optional()
        .isISO8601()
        .withMessage('End date must be a valid ISO 8601 date')
        .custom((value, { req }) => {
          if (req.query?.startDate && new Date(value) <= new Date(req.query.startDate as string)) {
            throw new Error('End date must be after start date');
          }
          return true;
        })
    ];
  }

  /**
   * Sanitize input data
   */
  public static sanitizeInput(req: Request, res: Response, next: NextFunction): void {
    // Remove any potential XSS attempts
    const sanitize = (obj: any): any => {
      if (typeof obj === 'string') {
        return obj.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                  .replace(/javascript:/gi, '')
                  .replace(/on\w+\s*=/gi, '');
      }
      
      if (typeof obj === 'object' && obj !== null) {
        for (const key in obj) {
          obj[key] = sanitize(obj[key]);
        }
      }
      
      return obj;
    };

    req.body = sanitize(req.body);
    req.query = sanitize(req.query);
    req.params = sanitize(req.params);
    
    next();
  }
}