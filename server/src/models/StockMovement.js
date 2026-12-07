import mongoose from 'mongoose';

export const MOVEMENT_TYPES = {
  DIRECT_GOODS_RECEIVED: {
    code: 'DIRECT_GOODS_RECEIVED',
    label: 'Direct Goods Received',
    operation: 'ADD',
    supplierRequired: true,
    reasonRequired: false,
    prefix: 'GRN',
  },
  RETURN_TO_SUPPLIER: {
    code: 'RETURN_TO_SUPPLIER',
    label: 'Return to Supplier',
    operation: 'SUBTRACT',
    supplierRequired: true,
    reasonRequired: false,
    prefix: 'RTS',
  },
  USAGE_NOTE: {
    code: 'USAGE_NOTE',
    label: 'Usage Note',
    operation: 'SUBTRACT',
    supplierRequired: false,
    reasonRequired: false,
    prefix: 'USG',
  },
  DAMAGED_NOTE: {
    code: 'DAMAGED_NOTE',
    label: 'Damaged Note',
    operation: 'SUBTRACT',
    supplierRequired: false,
    reasonRequired: false,
    prefix: 'DMG',
  },
  WASTAGE_DISPOSAL_NOTE: {
    code: 'WASTAGE_DISPOSAL_NOTE',
    label: 'Wastage / Disposal Note',
    operation: 'SUBTRACT',
    supplierRequired: false,
    reasonRequired: false,
    prefix: 'WST',
  },
  STOCK_VERIFICATION_NOTE: {
    code: 'STOCK_VERIFICATION_NOTE',
    label: 'Stock Verification Note',
    operation: 'SET',
    supplierRequired: false,
    reasonRequired: false,
    prefix: 'SVN',
  },
  STOCK_ADJUSTMENT: {
    code: 'STOCK_ADJUSTMENT',
    label: 'Stock Adjustment',
    operation: 'SET',
    supplierRequired: false,
    reasonRequired: true,
    prefix: 'ADJ',
  },
  PHYSICAL_STOCK_ENTRY: {
    code: 'PHYSICAL_STOCK_ENTRY',
    label: 'Physical Stock Entry',
    operation: 'SET',
    supplierRequired: false,
    reasonRequired: true,
    prefix: 'PSE',
  },
};

const stockMovementSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    movementType: {
      type: String,
      enum: Object.keys(MOVEMENT_TYPES),
      required: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    supplierCode: {
      type: String,
      trim: true,
      default: '',
    },
    supplierName: {
      type: String,
      trim: true,
      default: '',
    },
    referenceNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: [150, 'Reference number cannot exceed 150 characters'],
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productCode: {
      type: String,
      trim: true,
      default: '',
    },
    productName: {
      type: String,
      trim: true,
      default: '',
    },
    packSize: {
      type: Number,
      default: 1,
      min: 1,
    },
    // Total base units received / deducted / reconciled
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    billedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    freeQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    costPrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    mrp: {
      type: Number,
      default: 0,
      min: 0,
    },
    subTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
      maxlength: [255, 'Reason cannot exceed 255 characters'],
    },
    stockBefore: {
      type: Number,
      required: true,
    },
    stockAfter: {
      type: Number,
      required: true,
    },
    invoiceDate: {
      type: Date,
      default: null,
    },
    invoiceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

stockMovementSchema.index({ owner: 1, movementType: 1, createdAt: -1 });
stockMovementSchema.index({ owner: 1, product: 1, createdAt: -1 });
stockMovementSchema.index({ owner: 1, supplier: 1, referenceNumber: 1 });

const StockMovement = mongoose.model('StockMovement', stockMovementSchema);

export default StockMovement;
