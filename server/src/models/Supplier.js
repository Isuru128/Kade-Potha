import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    supplierCode: {
      type: String,
      required: [true, 'Supplier code is required'],
      trim: true,
      uppercase: true,
      maxlength: [40, 'Supplier code cannot exceed 40 characters'],
    },
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      maxlength: [150, 'Supplier name cannot exceed 150 characters'],
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Contact person cannot exceed 120 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      maxlength: [150, 'Email cannot exceed 150 characters'],
    },
    mobile: {
      type: String,
      trim: true,
      default: '',
      maxlength: [30, 'Mobile cannot exceed 30 characters'],
    },
    creditLimit: {
      type: Number,
      default: 0,
      min: [0, 'Credit limit cannot be negative'],
    },
    creditPeriod: {
      type: Number,
      default: 0,
      min: [0, 'Credit period cannot be negative'],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%'],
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

supplierSchema.index({ owner: 1, supplierCode: 1 }, { unique: true });
supplierSchema.index({ owner: 1, name: 1 });

const Supplier = mongoose.model('Supplier', supplierSchema);

export default Supplier;
