import mongoose from 'mongoose';

const qualityInspectionSchema = new mongoose.Schema(
  {
    inspectionId: {
      type: String,
      required: [true, 'Inspection ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    productionOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrder',
      required: [true, 'Production order reference is required'],
      index: true,
    },
    productionOrderId: {
      type: String,
      required: [true, 'Production Order ID is required'],
      uppercase: true,
      trim: true,
    },
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    inspectedQuantity: {
      type: Number,
      required: [true, 'Inspected quantity is required'],
      min: [1, 'Inspected quantity must be at least 1'],
    },
    passedQuantity: {
      type: Number,
      required: [true, 'Passed quantity is required'],
      min: [0, 'Passed quantity cannot be negative'],
    },
    rejectedQuantity: {
      type: Number,
      required: [true, 'Rejected quantity is required'],
      min: [0, 'Rejected quantity cannot be negative'],
    },
    defectDescription: {
      type: String,
      default: '',
      trim: true,
    },
    inspectionDate: {
      type: Date,
      required: [true, 'Inspection date is required'],
      default: Date.now,
    },
    inspector: {
      type: String,
      required: [true, 'Inspector name is required'],
      trim: true,
    },
    flaggedForReview: {
      type: Boolean,
      default: false,
    },
    reviewStatus: {
      type: String,
      enum: ['Approved', 'Flagged for Review', 'Reviewed'],
      default: 'Approved',
    },
  },
  {
    timestamps: true,
  }
);

qualityInspectionSchema.pre('validate', function (next) {
  if (this.passedQuantity + this.rejectedQuantity !== this.inspectedQuantity) {
    this.invalidate(
      'inspectedQuantity',
      'Passed Quantity + Rejected Quantity must equal Inspected Quantity'
    );
  }
  next();
});

const QualityInspection = mongoose.model('QualityInspection', qualityInspectionSchema);
export default QualityInspection;
