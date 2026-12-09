const mongoose = require('mongoose');

const ACTIVITY_EVENT_TYPES = [
  'HOMEPAGE_VISIT',
  'PRODUCT_PAGE_VISIT',
  'PRICING_PAGE_VISIT',
  'BROCHURE_DOWNLOAD',
  'CONTACT_FORM_SUBMISSION',
];

const activitySchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, 'Unique eventId is required'],
      unique: true,
      trim: true,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    visitorId: {
      type: String,
      trim: true,
      default: null,
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      enum: {
        values: ACTIVITY_EVENT_TYPES,
        message: 'Invalid activity event type',
      },
    },
    visitedPage: {
      type: String,
      required: [true, 'Visited page is required'],
      trim: true,
    },
    sessionId: {
      type: String,
      required: [true, 'Session identifier is required'],
      trim: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    scorePoints: {
      type: Number,
      min: [0, 'Score points cannot be negative'],
      default: 0,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.pre('validate', function validateActorReference() {
  if (!this.company && (!this.visitorId || !this.visitorId.trim())) {
    this.invalidate('company', 'Either company or visitorId is required');
  }
});

activitySchema.index({ company: 1, timestamp: -1 });
activitySchema.index({ company: 1, timestamp: 1, sessionId: 1 });
activitySchema.index({ sessionId: 1, eventType: 1 });
activitySchema.index({ visitorId: 1 });

const Activity = mongoose.model('Activity', activitySchema);

module.exports = Activity;
module.exports.ACTIVITY_EVENT_TYPES = ACTIVITY_EVENT_TYPES;
