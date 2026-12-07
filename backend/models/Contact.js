const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: [80, 'First name cannot exceed 80 characters'],
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: [80, 'Last name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      validate: {
        validator(value) {
          if (value === undefined || value === null || value === '') {
            return true;
          }
          return /^\S+@\S+\.\S+$/.test(value);
        },
        message: 'Please provide a valid email address',
      },
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    designation: {
      type: String,
      trim: true,
      default: '',
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Associated company is required'],
    },
  },
  {
    timestamps: true,
  }
);

contactSchema.index({ company: 1 });
contactSchema.index({ email: 1 });
contactSchema.index({ firstName: 1, lastName: 1 });

const Contact = mongoose.model('Contact', contactSchema);

module.exports = Contact;
