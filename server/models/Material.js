import mongoose from 'mongoose';

export const MATERIAL_CATEGORIES = [
  'Fabric',
  'Sewing Thread',
  'Buttons',
  'Zippers',
  'Labels',
  'Packaging Materials',
];

const materialSchema = new mongoose.Schema(
  {
    materialCode: {
      type: String,
      required: [true, 'Material code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    materialName: {
      type: String,
      required: [true, 'Material name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: MATERIAL_CATEGORIES,
        message: 'Invalid material category: {VALUE}',
      },
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
      default: 0,
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
    },
    reorderLevel: {
      type: Number,
      required: [true, 'Reorder level is required'],
      min: [0, 'Reorder level cannot be negative'],
      default: 0,
    },
    unitCost: {
      type: Number,
      min: [0, 'Unit cost cannot be negative'],
      default: 0,
    },
    warehouseLocation: {
      type: String,
      trim: true,
      default: 'Main Warehouse',
    },
    lowStockAlertSent: {
      type: Boolean,
      default: false,
    },
    lastLowStockAlertAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

materialSchema.virtual('isLowStock').get(function () {
  return this.quantity <= this.reorderLevel;
});

materialSchema.virtual('stockStatus').get(function () {
  if (this.quantity <= 0) return 'Out of Stock';
  if (this.quantity <= this.reorderLevel) return 'Low Stock';
  return 'In Stock';
});

materialSchema.virtual('totalValue').get(function () {
  return Number((this.quantity * (this.unitCost || 0)).toFixed(2));
});

const Material = mongoose.model('Material', materialSchema);
export default Material;
