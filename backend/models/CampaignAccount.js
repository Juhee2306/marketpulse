const mongoose = require('mongoose');

const CAMPAIGN_ACCOUNT_STATUSES = ['Targeted', 'Engaged', 'Converted'];

const campaignAccountSchema = new mongoose.Schema(
  {
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: [true, 'Campaign reference is required'],
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
    },
    targetedContactIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Contact',
        },
      ],
      default: [],
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: CAMPAIGN_ACCOUNT_STATUSES,
        message: 'Invalid campaign account status',
      },
      default: 'Targeted',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate campaign-company pairs
campaignAccountSchema.index({ campaign: 1, company: 1 }, { unique: true });
campaignAccountSchema.index({ company: 1 });

const CampaignAccount = mongoose.model('CampaignAccount', campaignAccountSchema);

module.exports = CampaignAccount;
module.exports.CAMPAIGN_ACCOUNT_STATUSES = CAMPAIGN_ACCOUNT_STATUSES;
