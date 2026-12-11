const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const channelSchema = new Schema(
  {
    name: { type: String, enum: ["email", "push"], required: true },
    status: { type: String, enum: ["pending", "sent", "retrying", "failed", "skipped"], default: "pending" },
    attempts: { type: Number, default: 0 },
    lastError: String,
    note: String,
    nextRetryAt: { type: Date, default: Date.now },
    sentAt: Date,
  },
  { _id: false }
);

const notificationSchema = new Schema(
  {
    customerId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ["booking_confirmation", "cancellation", "schedule_change", "journey_reminder", "promotion"],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    lang: { type: String, default: "en" },
    data: Schema.Types.Mixed,
    channels: [channelSchema],
    read: { type: Boolean, default: false },
    dedupeKey: { type: String, index: true, sparse: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notifications", notificationSchema);
