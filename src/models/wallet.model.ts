import mongoose, { Schema } from 'mongoose';
import { IWallet, ITransaction } from '../types';

const transactionSchema = new Schema<ITransaction>({
  type: {
    type: String,
    required: [true, 'Transaction type is required'],
    enum: ['deposit', 'withdrawal', 'bet', 'win', 'refund']
  },
  amount: {
    type: Number,
    required: [true, 'Transaction amount is required'],
    min: [0.01, 'Transaction amount must be greater than 0']
  },
  description: {
    type: String,
    required: [true, 'Transaction description is required'],
    trim: true,
    maxlength: [200, 'Description cannot exceed 200 characters']
  },
  reference: {
    type: String,
    trim: true,
    sparse: true
  }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  _id: true
});

const walletSchema = new Schema<IWallet>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    unique: true,
    index: true
  },
  balance: {
    type: Number,
    required: [true, 'Balance is required'],
    default: 0,
    min: [0, 'Balance cannot be negative'],
    validate: {
      validator: function(value: number) {
        return Number.isFinite(value) && value >= 0;
      },
      message: 'Balance must be a valid positive number'
    }
  },
  transactions: [transactionSchema]
}, {
  timestamps: true,
  toJSON: {
    transform: function(_doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Indexes
walletSchema.index({ userId: 1 });
walletSchema.index({ 'transactions.type': 1 });
walletSchema.index({ 'transactions.createdAt': -1 });

// Instance methods
walletSchema.methods.addTransaction = function(transaction: Partial<ITransaction>): ITransaction {
  const newTransaction = {
    type: transaction.type,
    amount: transaction.amount,
    description: transaction.description,
    reference: transaction.reference,
    createdAt: new Date()
  } as ITransaction;
  
  this.transactions.push(newTransaction);
  return newTransaction;
};

walletSchema.methods.updateBalance = function(amount: number, operation: 'add' | 'subtract' = 'add'): number {
  if (operation === 'add') {
    this.balance += amount;
  } else {
    if (this.balance < amount) {
      throw new Error('Insufficient balance');
    }
    this.balance -= amount;
  }
  return this.balance;
};

walletSchema.methods.canAfford = function(amount: number): boolean {
  return this.balance >= amount;
};

walletSchema.methods.getTransactionHistory = function(limit: number = 50) {
  return this.transactions
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit);
};

// Static methods
walletSchema.statics.findByUserId = function(userId: string) {
  return this.findOne({ userId }).populate('userId', 'name email');
};

walletSchema.statics.createWallet = async function(userId: string) {
  const wallet = new this({
    userId,
    balance: 0,
    transactions: []
  });
  
  // Add initial transaction
  wallet.addTransaction({
    type: 'deposit',
    amount: 0,
    description: 'Wallet created',
    reference: 'INITIAL'
  });
  
  return await wallet.save();
};

export const Wallet = mongoose.model<IWallet>('Wallet', walletSchema);