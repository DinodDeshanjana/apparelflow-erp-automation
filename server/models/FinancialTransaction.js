import mongoose from 'mongoose';

export const TRANSACTION_TYPES = ['Income', 'Expense'];

export const INCOME_CATEGORIES = [
  'Sales Revenue',
  'Service Income',
  'Commission',
  'Export Incentive',
  'Other Income',
];

export const EXPENSE_CATEGORIES = [
  'Raw Material Purchase',
  'Payroll',
  'Utilities',
  'Rent',
  'Transport & Logistics',
  'Maintenance',
  'Marketing',
  'Other Expense',
];

export const TRANSACTION_DEPARTMENTS = [
  'Finance & Admin',
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Quality Assurance',
  'Inventory & Warehouse',
  'Export & Logistics',
];

const financialTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: [true, 'Transaction ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: TRANSACTION_TYPES,
        message: 'Invalid transaction type: {VALUE}',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    transactionDate: {
      type: Date,
      default: Date.now,
    },
    department: {
      type: String,
      default: 'Finance & Admin',
      trim: true,
    },
    reference: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    recordedBy: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const FinancialTransaction = mongoose.model(
  'FinancialTransaction',
  financialTransactionSchema
);

export default FinancialTransaction;
