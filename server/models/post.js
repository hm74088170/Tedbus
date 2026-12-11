const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const commentSchema = new Schema(
  {
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorPicture: String,
    text: { type: String, required: true },
    reports: [{ customerId: String, reason: String, at: { type: Date, default: Date.now } }],
    status: { type: String, enum: ["visible", "hidden", "removed"], default: "visible" },
  },
  { timestamps: true }
);

const postSchema = new Schema(
  {
    authorId: { type: String, required: true, index: true },
    authorName: { type: String, required: true },
    authorPicture: String,
    type: { type: String, enum: ["story", "tip", "discussion"], default: "story" },
    topic: { type: String, enum: ["routes", "destinations", "advice", "general"], default: "general" },
    routeTag: String, // e.g. "Delhi - Jaipur"
    title: { type: String, required: true },
    body: { type: String, required: true },
    images: { type: [String], default: [] },
    likes: { type: [String], default: [] },
    comments: [commentSchema],
    reports: [{ customerId: String, reason: String, at: { type: Date, default: Date.now } }],
    status: { type: String, enum: ["visible", "hidden", "removed"], default: "visible" },
  },
  { timestamps: true }
);
postSchema.index({ topic: 1, createdAt: -1 });

module.exports = mongoose.model("Posts", postSchema);
