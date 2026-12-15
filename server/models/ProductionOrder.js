import mongoose from 'mongoose';

export const PRODUCTION_STATUSES = [
  'Pending',
  'Materials Issued',
  'In Progress',
  'Quality Inspection',
  'Completed',
  'Cancelled',
];

const issuedMaterialSchema = new mongoose.Schema(
  {
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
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
    quantityIssued: {
      type: Number,
      required: true,
      min: [0.0001, 'Issued quantity must be greater than zero'],
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const productionOrderSchema = new mongoose.Schema(
  {
    productionOrderId: {
      type: String,
      required: [true, 'Production Order ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    productCategory: {
      type: String,
      required: [true, 'Product category is required'],
      trim: true,
    },
    orderQuantity: {
      type: Number,
      required: [true, 'Order quantity is required'],
      min: [1, 'Order quantity must be at least 1'],
    },
    plannedStartDate: {
      type: Date,
      required: [true, 'Planned start date is required'],
    },
    expectedCompletionDate: {
      type: Date,
      required: [true, 'Expected completion date is required'],
    },
    productionStatus: {
      type: String,
      required: true,
      enum: {
        values: PRODUCTION_STATUSES,
        message: 'Invalid production status: {VALUE}',
      },
      default: 'Pending',
    },
    assignedDepartment: {
      type: String,
      required: [true, 'Assigned department is required'],
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    issuedMaterials: {
      type: [issuedMaterialSchema],
      default: [],
    },
    materialsIssuedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    finishedGoodsPosted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const ProductionOrder = mongoose.model('ProductionOrder', productionOrderSchema);
export default ProductionOrder;
