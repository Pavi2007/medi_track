const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, default: 'patient', enum: ['patient', 'doctor'] },
  },
  { timestamps: true }
);

const MedicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    imageUrl: { type: String },
    dosage: { type: String },
    quantity: { type: Number, default: 0 },
    purchaseDate: { type: Date },
    expiryDate: { type: Date },
    treatmentStartDate: { type: Date },
    treatmentEndDate: { type: Date },
  },
  { timestamps: true }
);

const ScheduleSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    dayOfWeek: { type: String, required: true }, // e.g. 'monday'
    time: { type: String, required: true }, // e.g. '08:00'
    foodInstruction: { type: String, default: '' }, // 'before' | 'after' | ''
  },
  { timestamps: true }
);

const StockItemSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    quantityOnHand: { type: Number, default: 0 },
    lastRefilledAt: { type: Date },
  },
  { timestamps: true }
);

const AlertSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine' },
    type: {
      type: String,
      enum: ['low_stock', 'expiry', 'refill', 'treatment_end', 'missed_dose'],
    },
    message: { type: String },
    dueDate: { type: Date },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const AuditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    details: { type: String },
  },
  { timestamps: true }
);

module.exports = [
  UserSchema,
  MedicineSchema,
  ScheduleSchema,
  StockItemSchema,
  AlertSchema,
  AuditLogSchema,
];
