const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const reviewSchema = new Schema(
  {
    busId: { type: String, required: true, index: true },
    routeId: { type: String },
    bookingId: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true },
    upvotes: { type: [String], default: [] },
    reports: [
      {
        customerId: String,
        reason: String,
        at: { type: Date, default: Date.now },
      },
    ],
    // visible: counted + shown | hidden: auto-hidden after reports | removed: moderator removed
    status: { type: String, enum: ["visible", "hidden", "removed"], default: "visible" },
  },
  { timestamps: true }
);
// One review per customer per journey (booking)
reviewSchema.index({ bookingId: 1, customerId: 1 }, { unique: true });

module.exports = mongoose.model("Reviews", reviewSchema);
