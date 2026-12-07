const mongoose = require('mongoose');

const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
];

const leadNoteSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Note text is required'],
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const leadSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Lead title is required'],
      trim: true,
      maxlength: [150, 'Lead title cannot exceed 150 characters'],
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Associated company is required'],
    },
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
    },
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      required: [true, 'Lead status is required'],
      enum: {
        values: LEAD_STATUSES,
        message: 'Invalid lead status',
      },
      default: 'New',
    },
    estimatedValue: {
      type: Number,
      min: [0, 'Estimated value (INR) cannot be negative'],
      validate: {
        validator: (value) => value === undefined || value === null || (Number.isFinite(value) && value >= 0),
        message: 'Estimated value must be a valid non-negative INR amount',
      },
      default: 0,
    },
    source: {
      type: String,
      trim: true,
      default: 'Manual',
    },
    notes: {
      type: [leadNoteSchema],
      default: [],
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
    convertedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

leadSchema.index({ company: 1 });
leadSchema.index({ assignedTo: 1, status: 1 });
leadSchema.index({ status: 1, createdAt: -1 });
leadSchema.index({ campaign: 1 });

const Lead = mongoose.model('Lead', leadSchema);

module.exports = Lead;
module.exports.LEAD_STATUSES = LEAD_STATUSES;
