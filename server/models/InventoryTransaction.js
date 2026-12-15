import mongoose from 'mongoose';

export const TRANSACTION_TYPES = [
  'STOCK_IN',
  'STOCK_OUT',
  'PRODUCTION_ISSUE',
  'ADJUSTMENT',
];

const inventoryTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
      index: true,
    },
    materialCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    materialName: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: TRANSACTION_TYPES,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.0001, 'Transaction quantity must be greater than zero'],
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: [0, 'Previous quantity cannot be negative'],
    },
    newQuantity: {
      type: Number,
      required: true,
      min: [0, 'New quantity cannot be negative'],
    },
    referenceType: {
      type: String,
      enum: ['MANUAL', 'PRODUCTION_ORDER', 'ADJUSTMENT'],
      default: 'MANUAL',
    },
    referenceId: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    performedBy: {
      type: String,
      default: 'Inventory Manager',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const InventoryTransaction = mongoose.model(
  'InventoryTransaction',
  inventoryTransactionSchema
);
export default InventoryTransaction;
