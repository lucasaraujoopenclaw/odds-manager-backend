import mongoose, { Schema } from 'mongoose';
import { IOdd, OddStatus } from '../types';

const oddSchema = new Schema<IOdd>({
  externalId: {
    type: String,
    required: [true, 'External ID is required'],
    unique: true,
    trim: true,
    index: true
  },
  sport: {
    type: String,
    required: [true, 'Sport is required'],
    trim: true,
    lowercase: true,
    index: true,
    enum: {
      values: ['football', 'basketball', 'tennis', 'soccer', 'baseball', 'hockey', 'golf', 'boxing', 'mma', 'esports'],
      message: 'Sport must be one of the supported sports'
    }
  },
  league: {
    type: String,
    required: [true, 'League is required'],
    trim: true,
    index: true,
    maxlength: [100, 'League name cannot exceed 100 characters']
  },
  event: {
    type: String,
    required: [true, 'Event is required'],
    trim: true,
    maxlength: [200, 'Event name cannot exceed 200 characters'],
    index: true
  },
  market: {
    type: String,
    required: [true, 'Market is required'],
    trim: true,
    lowercase: true,
    index: true,
    enum: {
      values: ['1x2', 'total', 'handicap', 'btts', 'correct_score', 'first_goal', 'match_winner', 'over_under'],
      message: 'Market must be one of the supported market types'
    }
  },
  selection: {
    type: String,
    required: [true, 'Selection is required'],
    trim: true,
    maxlength: [100, 'Selection cannot exceed 100 characters']
  },
  odds: {
    type: Number,
    required: [true, 'Odds value is required'],
    min: [1.01, 'Minimum odds is 1.01'],
    max: [1000, 'Maximum odds is 1000'],
    validate: {
      validator: function(value: number) {
        return Number.isFinite(value) && value >= 1.01;
      },
      message: 'Odds must be a valid number greater than or equal to 1.01'
    }
  },
  status: {
    type: String,
    required: [true, 'Status is required'],
    enum: {
      values: ['active', 'suspended', 'settled', 'cancelled'] as OddStatus[],
      message: 'Status must be one of: active, suspended, settled, cancelled'
    },
    default: 'active',
    index: true
  },
  eventStartTime: {
    type: Date,
    required: [true, 'Event start time is required'],
    index: true,
    validate: {
      validator: function(value: Date) {
        return value instanceof Date && !isNaN(value.getTime());
      },
      message: 'Event start time must be a valid date'
    }
  }
}, {
  timestamps: { updatedAt: true, createdAt: true },
  toJSON: {
    transform: function(_doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes for efficient queries
oddSchema.index({ sport: 1, league: 1 });
oddSchema.index({ sport: 1, status: 1, eventStartTime: 1 });
oddSchema.index({ status: 1, updatedAt: -1 });
oddSchema.index({ eventStartTime: 1, status: 1 });
oddSchema.index({ market: 1, sport: 1, status: 1 });

// Text index for search functionality
oddSchema.index({
  event: 'text',
  league: 'text',
  selection: 'text'
}, {
  weights: {
    event: 10,
    league: 5,
    selection: 3
  }
});

// Pre-save middleware to update timestamp
oddSchema.pre('save', function(next) {
  if (this.isModified('odds') || this.isModified('status')) {
    this.updatedAt = new Date();
  }
  next();
});

// Instance methods
oddSchema.methods.isActive = function(): boolean {
  return this.status === 'active';
};

oddSchema.methods.isSuspended = function(): boolean {
  return this.status === 'suspended';
};

oddSchema.methods.isSettled = function(): boolean {
  return this.status === 'settled';
};

oddSchema.methods.isCancelled = function(): boolean {
  return this.status === 'cancelled';
};

oddSchema.methods.isExpired = function(): boolean {
  return this.eventStartTime < new Date();
};

oddSchema.methods.canBet = function(): boolean {
  return this.isActive() && !this.isExpired();
};

oddSchema.methods.suspend = function(): void {
  this.status = 'suspended';
  this.updatedAt = new Date();
};

oddSchema.methods.activate = function(): void {
  this.status = 'active';
  this.updatedAt = new Date();
};

oddSchema.methods.settle = function(): void {
  this.status = 'settled';
  this.updatedAt = new Date();
};

oddSchema.methods.cancel = function(): void {
  this.status = 'cancelled';
  this.updatedAt = new Date();
};

oddSchema.methods.updateOdds = function(newOdds: number): void {
  if (newOdds < 1.01 || newOdds > 1000) {
    throw new Error('Invalid odds value');
  }
  
  this.odds = newOdds;
  this.updatedAt = new Date();
};

// Static methods
oddSchema.statics.findActive = function(filters: any = {}) {
  return this.find({ 
    ...filters, 
    status: 'active',
    eventStartTime: { $gt: new Date() }
  });
};

oddSchema.statics.findBySport = function(sport: string, options: any = {}) {
  const { status = 'active', limit = 100, sort = { eventStartTime: 1 } } = options;
  
  return this.find({ sport, status })
    .sort(sort)
    .limit(limit);
};

oddSchema.statics.findByLeague = function(sport: string, league: string, options: any = {}) {
  const { status = 'active', limit = 50, sort = { eventStartTime: 1 } } = options;
  
  return this.find({ sport, league, status })
    .sort(sort)
    .limit(limit);
};

oddSchema.statics.searchOdds = function(searchTerm: string, options: any = {}) {
  const { sport, status = 'active', limit = 50 } = options;
  
  const query: any = {
    $text: { $search: searchTerm },
    status,
    eventStartTime: { $gt: new Date() }
  };
  
  if (sport) {
    query.sport = sport;
  }
  
  return this.find(query, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' }, eventStartTime: 1 })
    .limit(limit);
};

oddSchema.statics.findUpcoming = function(hours: number = 24) {
  const now = new Date();
  const futureTime = new Date(now.getTime() + (hours * 60 * 60 * 1000));
  
  return this.find({
    status: 'active',
    eventStartTime: {
      $gte: now,
      $lte: futureTime
    }
  }).sort({ eventStartTime: 1 });
};

oddSchema.statics.findExpired = function() {
  return this.find({
    status: { $in: ['active', 'suspended'] },
    eventStartTime: { $lt: new Date() }
  });
};

oddSchema.statics.getPopularOdds = function(limit: number = 20) {
  // This would typically be based on bet volume, but for now we'll use recent updates
  return this.find({
    status: 'active',
    eventStartTime: { $gt: new Date() }
  })
  .sort({ updatedAt: -1 })
  .limit(limit);
};

export const Odd = mongoose.model<IOdd>('Odd', oddSchema);