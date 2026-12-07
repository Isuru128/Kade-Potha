import mongoose from 'mongoose';

const productBatchSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: [120, 'Batch number cannot exceed 120 characters'],
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    initialQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    quantity: {
      type: Number,
      default: 0,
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
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    supplierName: {
      type: String,
      trim: true,
      default: '',
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: [150, 'Reference number cannot exceed 150 characters'],
    },
    stockMovement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockMovement',
      default: null,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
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

productBatchSchema.index(
  { owner: 1, product: 1, batchNumber: 1 },
  { unique: true }
);
// FIFO ordering index (oldest received batch consumed first)
productBatchSchema.index({ owner: 1, product: 1, receivedAt: 1, _id: 1 });

const ProductBatch = mongoose.model('ProductBatch', productBatchSchema);

export default ProductBatch;
