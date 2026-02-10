import mongoose, { Schema } from 'mongoose';
import { IBet, BetStatus } from '../types';

const betSchema = new Schema<IBet>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  oddId: {
    type: Schema.Types.ObjectId,
    ref: 'Odd',
    required: [true, 'Odd ID is required'],
    index: true
  },
  stake: {
    type: Number,
    required: [true, 'Stake is required'],
    min: [0.01, 'Minimum stake is 0.01'],
    max: [10000, 'Maximum stake is 10000'],
    validate: {
      validator: function(value: number) {
        return Number.isFinite(value) && value > 0;
      },
      message: 'Stake must be a valid positive number'
    }
  },
  odds: {
    type: Number,
    required: [true, 'Odds are required'],
    min: [1.01, 'Minimum odds is 1.01'],
    max: [1000, 'Maximum odds is 1000'],
    validate: {
      validator: function(value: number) {
        return Number.isFinite(value) && value >= 1.01;
      },
      message: 'Odds must be a valid number greater than or equal to 1.01'
    }
  },
  potentialWin: {
    type: Number,
    required: [true, 'Potential win is required'],
    min: [0, 'Potential win cannot be negative']
  },
  status: {
    type: String,
    required: [true, 'Bet status is required'],
    enum: {
      values: ['pending', 'won', 'lost', 'cancelled', 'refunded'] as BetStatus[],
      message: 'Status must be one of: pending, won, lost, cancelled, refunded'
    },
    default: 'pending',
    index: true
  },
  placedAt: {
    type: Date,
    required: [true, 'Placed at timestamp is required'],
    default: Date.now
  },
  settledAt: {
    type: Date,
    index: true
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(_doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes
betSchema.index({ userId: 1, status: 1 });
betSchema.index({ userId: 1, placedAt: -1 });
betSchema.index({ oddId: 1, status: 1 });
betSchema.index({ status: 1, placedAt: -1 });

// Pre-save middleware to calculate potential win
betSchema.pre('save', function(next) {
  if (this.isModified('stake') || this.isModified('odds') || this.isNew) {
    this.potentialWin = this.stake * this.odds;
  }
  
  // Set settledAt when status changes from pending
  if (this.isModified('status') && this.status !== 'pending' && !this.settledAt) {
    this.settledAt = new Date();
  }
  
  next();
});

// Instance methods
betSchema.methods.isSettled = function(): boolean {
  return this.status !== 'pending';
};

betSchema.methods.isWinning = function(): boolean {
  return this.status === 'won';
};

betSchema.methods.settle = function(result: 'won' | 'lost'): void {
  if (this.isSettled()) {
    throw new Error('Bet is already settled');
  }
  
  this.status = result;
  this.settledAt = new Date();
};

betSchema.methods.cancel = function(): void {
  if (this.isSettled()) {
    throw new Error('Cannot cancel a settled bet');
  }
  
  this.status = 'cancelled';
  this.settledAt = new Date();
};

betSchema.methods.refund = function(): void {
  this.status = 'refunded';
  this.settledAt = new Date();
};

// Static methods
betSchema.statics.findByUserId = function(userId: string, options: any = {}) {
  const { status, limit = 50, skip = 0, sort = { placedAt: -1 } } = options;
  
  const query = this.find({ userId });
  
  if (status) {
    query.where('status').equals(status);
  }
  
  return query
    .populate('oddId', 'sport league event market selection odds status')
    .sort(sort)
    .skip(skip)
    .limit(limit);
};

betSchema.statics.findPendingBets = function() {
  return this.find({ status: 'pending' })
    .populate('userId', 'name email')
    .populate('oddId');
};

betSchema.statics.calculateUserStats = async function(userId: string) {
  const [stats] = await this.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: null,
        totalBets: { $sum: 1 },
        totalStaked: { $sum: '$stake' },
        totalWon: {
          $sum: {
            $cond: [
              { $eq: ['$status', 'won'] },
              '$potentialWin',
              0
            ]
          }
        },
        wonBets: {
          $sum: {
            $cond: [{ $eq: ['$status', 'won'] }, 1, 0]
          }
        },
        lostBets: {
          $sum: {
            $cond: [{ $eq: ['$status', 'lost'] }, 1, 0]
          }
        },
        pendingBets: {
          $sum: {
            $cond: [{ $eq: ['$status', 'pending'] }, 1, 0]
          }
        }
      }
    },
    {
      $addFields: {
        winRate: {
          $cond: [
            { $gt: [{ $add: ['$wonBets', '$lostBets'] }, 0] },
            {
              $multiply: [
                { $divide: ['$wonBets', { $add: ['$wonBets', '$lostBets'] }] },
                100
              ]
            },
            0
          ]
        },
        netProfit: { $subtract: ['$totalWon', '$totalStaked'] }
      }
    }
  ]);
  
  return stats || {
    totalBets: 0,
    totalStaked: 0,
    totalWon: 0,
    wonBets: 0,
    lostBets: 0,
    pendingBets: 0,
    winRate: 0,
    netProfit: 0
  };
};

export const Bet = mongoose.model<IBet>('Bet', betSchema);