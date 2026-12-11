const Review = require("../models/review");
const Booking = require("../models/booking");
const Bus = require("../models/bus");

const MIN_CHARS = 20;
const MAX_CHARS = 1500;
const EDIT_WINDOW_MS = 24 * 3600 * 1000;
const REPORT_HIDE_THRESHOLD = 3; // distinct reporters
const TRUSTED_MIN_REVIEWS = 3;
const TRUSTED_MIN_UPVOTES = 5;

/** A journey is complete when the booking is marked completed, or its arrival time has passed. */
function journeyCompleted(b) {
  if (b.status === "cancelled") return false;
  if (b.status === "completed") return true;
  const a = b.arrivalDetails || {};
  const d = new Date(`${a.date}T00:00:00`);
  if (isNaN(d.getTime())) return false;
  d.setHours(parseInt(a.time, 10) || 0, 0, 0, 0);
  return d.getTime() <= Date.now();
}

function shape(r, viewerId, trustedSet) {
  return {
    _id: r._id,
    busId: r.busId,
    bookingId: r.bookingId,
    customerId: r.customerId,
    customerName: r.customerName,
    rating: r.rating,
    text: r.text,
    upvotes: r.upvotes.length,
    upvoted: viewerId ? r.upvotes.includes(viewerId) : false,
    trusted: trustedSet ? trustedSet.has(r.customerId) : false,
    reported: viewerId ? (r.reports || []).some((x) => x.customerId === viewerId) : false,
    status: r.status,
    createdAt: r.createdAt,
    editableUntil: new Date(new Date(r.createdAt).getTime() + EDIT_WINDOW_MS),
    mine: viewerId ? r.customerId === viewerId : false,
  };
}

async function trustedReviewers() {
  const rows = await Review.aggregate([
    { $match: { status: "visible" } },
    { $group: { _id: "$customerId", reviews: { $sum: 1 }, upvotes: { $sum: { $size: "$upvotes" } } } },
    { $match: { reviews: { $gte: TRUSTED_MIN_REVIEWS }, upvotes: { $gte: TRUSTED_MIN_UPVOTES } } },
  ]);
  return new Set(rows.map((r) => r._id));
}

function validate(rating, text) {
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) return "rating_1_to_5";
  const t = (text || "").trim();
  if (t.length < MIN_CHARS) return "review_too_short";
  if (t.length > MAX_CHARS) return "review_too_long";
  return null;
}

exports.create = async (req, res) => {
  const { bookingId, rating, text } = req.body || {};
  const err = validate(rating, text);
  if (err) return res.status(400).json({ error: err, min: MIN_CHARS });
  const me = String(req.customer._id);
  const booking = await Booking.findById(bookingId).lean();
  if (!booking || booking.customerId !== me) return res.status(403).json({ error: "not_your_booking" });
  if (!journeyCompleted(booking)) return res.status(409).json({ error: "journey_not_completed" });
  if (await Review.exists({ bookingId: String(booking._id), customerId: me })) {
    return res.status(409).json({ error: "already_reviewed" });
  }
  const bus = await Bus.findById(booking.busId).lean();
  try {
    const review = await Review.create({
      busId: booking.busId,
      routeId: bus && String(bus.routes),
      bookingId: String(booking._id),
      customerId: me,
      customerName: req.customer.name,
      rating: Number(rating),
      text: text.trim(),
    });
    res.status(201).json(shape(review, me));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "already_reviewed" });
    throw e;
  }
};

exports.update = async (req, res) => {
  const me = String(req.customer._id);
  const review = await Review.findById(req.params.id);
  if (!review || review.customerId !== me) return res.status(404).json({ error: "not_found" });
  if (Date.now() - new Date(review.createdAt).getTime() > EDIT_WINDOW_MS) {
    return res.status(403).json({ error: "edit_window_closed" });
  }
  const rating = req.body.rating !== undefined ? req.body.rating : review.rating;
  const text = req.body.text !== undefined ? req.body.text : review.text;
  const err = validate(rating, text);
  if (err) return res.status(400).json({ error: err, min: MIN_CHARS });
  review.rating = Number(rating);
  review.text = text.trim();
  await review.save();
  res.json(shape(review, me));
};

exports.forBus = async (req, res) => {
  const me = req.customer ? String(req.customer._id) : null;
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const all = await Review.find({ busId: req.params.busId, status: "visible" }).sort({ createdAt: -1 }).lean();
  const count = all.length;
  const sum = all.reduce((s, r) => s + r.rating, 0);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  all.forEach((r) => distribution[r.rating]++);
  const trusted = await trustedReviewers();
  res.json({
    average: count ? Math.round((sum / count) * 10) / 10 : 0, // hidden/removed reviews are excluded
    count,
    distribution,
    reviews: all.slice(0, limit).map((r) => shape(r, me, trusted)),
  });
};

exports.mine = async (req, res) => {
  const list = await Review.find({ customerId: String(req.customer._id) }).sort({ createdAt: -1 }).lean();
  res.json(list.map((r) => shape(r, String(req.customer._id))));
};

exports.eligibility = async (req, res) => {
  const me = String(req.customer._id);
  const booking = await Booking.findById(req.params.bookingId).lean();
  if (!booking || booking.customerId !== me) return res.json({ eligible: false, reason: "not_your_booking" });
  const existing = await Review.findOne({ bookingId: String(booking._id), customerId: me }).lean();
  if (existing) return res.json({ eligible: false, reason: "already_reviewed", review: shape(existing, me) });
  if (!journeyCompleted(booking)) return res.json({ eligible: false, reason: "journey_not_completed" });
  res.json({ eligible: true, minChars: MIN_CHARS });
};

exports.upvote = async (req, res) => {
  const me = String(req.customer._id);
  const review = await Review.findById(req.params.id);
  if (!review || review.status !== "visible") return res.status(404).json({ error: "not_found" });
  if (review.customerId === me) return res.status(400).json({ error: "cannot_upvote_own_review" });
  const i = review.upvotes.indexOf(me);
  if (i >= 0) review.upvotes.splice(i, 1);
  else review.upvotes.push(me);
  await review.save();
  res.json({ upvotes: review.upvotes.length, upvoted: i < 0 });
};

exports.report = async (req, res) => {
  const me = String(req.customer._id);
  const review = await Review.findById(req.params.id);
  if (!review) return res.status(404).json({ error: "not_found" });
  if (review.customerId === me) return res.status(400).json({ error: "cannot_report_own_review" });
  if (review.reports.some((r) => r.customerId === me)) return res.status(409).json({ error: "already_reported" });
  review.reports.push({ customerId: me, reason: String((req.body && req.body.reason) || "").slice(0, 300) });
  const distinct = new Set(review.reports.map((r) => r.customerId)).size;
  if (review.status === "visible" && distinct >= REPORT_HIDE_THRESHOLD) review.status = "hidden";
  await review.save();
  res.json({ reported: true, hidden: review.status !== "visible" });
};

/* ---- moderation ---- */
exports.moderationQueue = async (req, res) => {
  const items = await Review.find({ $or: [{ status: { $ne: "visible" } }, { "reports.0": { $exists: true } }] })
    .sort({ updatedAt: -1 }).limit(100).lean();
  res.json(items);
};
exports.moderate = async (req, res) => {
  const { action } = req.body || {};
  const status = { restore: "visible", hide: "hidden", remove: "removed" }[action];
  if (!status) return res.status(400).json({ error: "invalid_action" });
  const update = { status };
  if (action === "restore") update.reports = [];
  const r = await Review.findByIdAndUpdate(req.params.id, update, { new: true });
  if (!r) return res.status(404).json({ error: "not_found" });
  res.json(r);
};
