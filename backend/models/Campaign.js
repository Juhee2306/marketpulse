const mongoose = require('mongoose');
const { COMPANY_SIZES } = require('./Company');

const CAMPAIGN_STATUSES = ['Draft', 'Active', 'Completed'];

const campaignSchema = new mongoose.Schema(
  {
    campaignName: {
      type: String,
      required: [true, 'Campaign name is required'],
      trim: true,
      maxlength: [150, 'Campaign name cannot exceed 150 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    targetIndustry: {
      type: String,
      trim: true,
      default: '',
    },
    targetLocation: {
      type: String,
      trim: true,
      default: '',
    },
    targetCompanySizes: {
      type: [
        {
          type: String,
          enum: {
            values: COMPANY_SIZES,
            message: 'Target company size must be Small, Medium, or Large',
          },
        },
      ],
      default: [],
    },
    minimumIntentScore: {
      type: Number,
      min: [0, 'Minimum intent score cannot be below 0'],
      max: [100, 'Minimum intent score cannot exceed 100'],
      default: 0,
    },
    conversionTarget: {
      type: Number,
      required: [true, 'Conversion target is required'],
      min: [0, 'Conversion target cannot be negative'],
      validate: {
        validator: (value) => Number.isFinite(value) && value >= 0,
        message: 'Conversion target must be a valid non-negative number',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Campaign start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'Campaign end date is required'],
      validate: {
        validator(value) {
          if (!this.startDate || !value) return true;
          return value >= this.startDate;
        },
        message: 'End date must be on or after start date',
      },
    },
    status: {
      type: String,
      required: [true, 'Campaign status is required'],
      enum: {
        values: CAMPAIGN_STATUSES,
        message: 'Campaign status must be Draft, Active, or Completed',
      },
      default: 'Draft',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Campaign creator is required'],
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

campaignSchema.index({ status: 1, startDate: 1, endDate: 1 });
campaignSchema.index({ createdBy: 1 });
campaignSchema.index({ targetIndustry: 1, targetLocation: 1, minimumIntentScore: 1 });

const Campaign = mongoose.model('Campaign', campaignSchema);

module.exports = Campaign;
module.exports.CAMPAIGN_STATUSES = CAMPAIGN_STATUSES;
