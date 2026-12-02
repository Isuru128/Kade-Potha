import mongoose from 'mongoose';

const catalogItemSchema = new mongoose.Schema(
  {
    itemCode: {
      type: String,
      trim: true,
      default: '',
      maxlength: [40, 'Item code cannot exceed 40 characters'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Catalog product name is required'],
      trim: true,
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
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
      index: true,
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
      maxlength: [20, 'Unit cannot exceed 20 characters'],
    },
    source: {
      type: String,
      enum: ['sri_lanka_seed', 'community'],
      default: 'sri_lanka_seed',
    },
    usageCount: {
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
        delete ret.normalizedName;
        return ret;
      },
    },
  }
);

catalogItemSchema.index(
  { barcode: 1 },
  {
    unique: true,
    partialFilterExpression: { barcode: { $type: 'string', $gt: '' } },
  }
);

catalogItemSchema.index({ usageCount: -1, name: 1 });

const CatalogItem = mongoose.model('CatalogItem', catalogItemSchema);

export default CatalogItem;
