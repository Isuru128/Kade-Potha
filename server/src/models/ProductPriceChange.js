import mongoose from 'mongoose';

const productPriceChangeSchema = new mongoose.Schema(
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
    priceType: {
      type: String,
      enum: ['SELL_PRICE', 'COST_PRICE'],
      required: true,
    },
    oldPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    newPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    source: {
      type: String,
      enum: ['PRICE_CHANGE', 'GRN', 'PRODUCT_EDIT'],
      default: 'PRICE_CHANGE',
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

productPriceChangeSchema.index({ owner: 1, product: 1, createdAt: -1 });
productPriceChangeSchema.index({ owner: 1, createdAt: -1 });

const ProductPriceChange = mongoose.model(
  'ProductPriceChange',
  productPriceChangeSchema
);

export default ProductPriceChange;
