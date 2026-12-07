import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      maxlength: [40, 'Item code cannot exceed 40 characters'],
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    posDescription: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'POS description cannot exceed 120 characters'],
    },
    barcode: {
      type: String,
      trim: true,
      default: '',
      maxlength: [64, 'Barcode cannot exceed 64 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    brand: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Brand cannot exceed 60 characters'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
      maxlength: [20, 'Unit cannot exceed 20 characters'],
    },
    packSize: {
      type: Number,
      default: 1,
      min: [1, 'Pack size must be at least 1'],
    },
    costPrice: {
      type: Number,
      default: 0,
      min: [0, 'Cost price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    stock: {
      type: Number,
      default: 0,
      min: [0, 'Stock quantity cannot be negative'],
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, 'Low stock threshold cannot be negative'],
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    maintainExpiry: {
      type: Boolean,
      default: true,
    },
    directGrn: {
      type: Boolean,
      default: true,
    },
    inactiveForGrn: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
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

// Unique barcode per shop owner (ignores empty barcodes for loose/unbarcoded items)
productSchema.index(
  { owner: 1, barcode: 1 },
  {
    unique: true,
    partialFilterExpression: { barcode: { $type: 'string', $gt: '' } },
  }
);

// Unique item code per shop owner when provided
productSchema.index(
  { owner: 1, code: 1 },
  {
    unique: true,
    partialFilterExpression: { code: { $type: 'string', $gt: '' } },
  }
);

productSchema.index({ owner: 1, name: 1 });
productSchema.index({ owner: 1, category: 1 });
productSchema.index({ owner: 1, expiryDate: 1 });

const Product = mongoose.model('Product', productSchema);

export default Product;
