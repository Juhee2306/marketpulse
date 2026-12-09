const mongoose = require('mongoose');

const COMPANY_SIZES = ['Small', 'Medium', 'Large'];
const COMPANY_STATUSES = ['Prospect', 'Customer', 'Inactive'];
const INTENT_CLASSIFICATIONS = ['Low Intent', 'Medium Intent', 'High Intent'];

const companySchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [150, 'Company name cannot exceed 150 characters'],
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    industry: {
      type: String,
      required: [true, 'Industry is required'],
      trim: true,
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    employeeCount: {
      type: Number,
      min: [0, 'Employee count cannot be negative'],
      default: 0,
    },
    annualRevenue: {
      type: Number,
      min: [0, 'Annual revenue (INR) cannot be negative'],
      validate: {
        validator: (value) => value === undefined || value === null || (Number.isFinite(value) && value >= 0),
        message: 'Annual revenue must be a valid non-negative INR amount',
      },
      default: 0,
    },
    companySize: {
      type: String,
      required: [true, 'Company size is required'],
      enum: {
        values: COMPANY_SIZES,
        message: 'Company size must be Small, Medium, or Large',
      },
    },
    status: {
      type: String,
      required: [true, 'Company status is required'],
      enum: {
        values: COMPANY_STATUSES,
        message: 'Status must be Prospect, Customer, or Inactive',
      },
      default: 'Prospect',
    },
    intentScore: {
      type: Number,
      min: [0, 'Intent score cannot be below 0'],
      max: [100, 'Intent score cannot exceed 100'],
      default: 0,
    },
    intentClassification: {
      type: String,
      required: true,
      enum: {
        values: INTENT_CLASSIFICATIONS,
        message: 'Invalid intent classification',
      },
      default: 'Low Intent',
    },
    lastRepeatVisitBonusAt: {
      type: Date,
      default: null,
      select: false,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

companySchema.index({ companyName: 1 });
companySchema.index({ industry: 1, location: 1, companySize: 1, status: 1 });
companySchema.index({ intentScore: -1 });
companySchema.index({ annualRevenue: -1 });
companySchema.index({ assignedTo: 1 });

const Company = mongoose.model('Company', companySchema);

module.exports = Company;
module.exports.COMPANY_SIZES = COMPANY_SIZES;
module.exports.COMPANY_STATUSES = COMPANY_STATUSES;
module.exports.INTENT_CLASSIFICATIONS = INTENT_CLASSIFICATIONS;
