const mongoose = require('mongoose');

const expenseItemSchema = new mongoose.Schema({
  material: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MaterialMaster',
    default: null,
  },
  materialName: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 0,
  },
  unit: {
    type: String,
    required: true,
  },
  rate: {
    type: Number,
    required: true,
    min: 0,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
});

const expenseSchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: true,
    },
    submissionKey: { type: String },
    siteName: {
      type: String,
      default: '',
    },
    siteCode: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['Materials', 'Labour', 'Rental', 'Vehicle Rent', 'Additional Work', 'Other'],
      required: true,
      default: 'Materials',
    },
    subCategory: {
      type: String,
      default: '',
    },
    expenseType: {
      type: String,
      enum: ['NORMAL', 'ADDITIONAL_WORK'],
      default: 'NORMAL',
    },
    isAdditionalWork: {
      type: Boolean,
      default: false,
    },
    billableToClient: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    supplierName: {
      type: String,
      trim: true,
      default: '-',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    calculatedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    billingAmount: {
      type: Number,
      default: null,
    },
    labourDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Partial'],
      default: 'Paid',
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    pendingAmount: {
      type: Number,
      default: 0,
    },
    paymentMode: {
      type: String,
      default: 'Bank Transfer (NEFT)',
    },
    referenceNo: {
      type: String,
      default: '',
    },
    invoiceBillNo: {
      type: String,
      default: '',
    },
    receiptUrl: {
      type: String,
      default: '',
    },
    date: {
      type: Date,
      default: Date.now,
    },
    items: [expenseItemSchema],
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

expenseSchema.index({ site: 1, submissionKey: 1 }, { unique: true, partialFilterExpression: { submissionKey: { $type: 'string' } } });

require('../auth/recordPolicy')(expenseSchema, { entity: 'Expense', siteField: 'site' });

module.exports = mongoose.model('Expense', expenseSchema);

