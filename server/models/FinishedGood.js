import mongoose from 'mongoose';

const finishedGoodSchema = new mongoose.Schema(
  {
    productCode: {
      type: String,
      required: [true, 'Product code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    productionOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrder',
      required: [true, 'Production order reference is required'],
      unique: true,
    },
    productionOrderId: {
      type: String,
      required: [true, 'Production Order ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    availableQuantity: {
      type: Number,
      required: [true, 'Available quantity is required'],
      min: [0, 'Available quantity cannot be negative'],
    },
    passedQuantity: {
      type: Number,
      required: [true, 'Passed quantity is required'],
      min: [0, 'Passed quantity cannot be negative'],
    },
    warehouseLocation: {
      type: String,
      required: [true, 'Warehouse location is required'],
      trim: true,
      default: 'FG Warehouse A',
    },
    dateReceived: {
      type: Date,
      required: [true, 'Date received is required'],
      default: Date.now,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const FinishedGood = mongoose.model('FinishedGood', finishedGoodSchema);
export default FinishedGood;
