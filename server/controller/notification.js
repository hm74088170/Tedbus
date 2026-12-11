const Notification = require("../models/notification");
const Customer = require("../models/customer");
const Booking = require("../models/booking");
const notifier = require("../services/notifier");
const { SUPPORTED } = require("../services/templates");

exports.list = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const filter = { customerId: String(req.customer._id) };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, read: false }),
  ]);
  res.json({ items, total, unread, page, limit });
};

exports.markRead = async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, customerId: String(req.customer._id) }, { read: true });
  res.json({ ok: true });
};

exports.markAllRead = async (req, res) => {
  await Notification.updateMany({ customerId: String(req.customer._id), read: false }, { read: true });
  res.json({ ok: true });
};

// Manual retry of a failed channel (user-triggered from the history page)
exports.retry = async (req, res) => {
  const n = await Notification.findOne({ _id: req.params.id, customerId: String(req.customer._id) });
  if (!n) return res.status(404).json({ error: "not_found" });
  n.channels.forEach((c) => {
    if (c.status === "failed" || c.status === "retrying") {
      c.status = "pending";
      c.attempts = 0;
      c.nextRetryAt = new Date();
    }
  });
  await notifier.deliver(n, req.customer);
  res.json(n);
};

exports.stream = async (req, res) => {
  const id = String(req.customer._id);
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  res.write("retry: 5000\n\n");
  notifier.addStream(id, res);
  const ping = setInterval(() => res.write(": ping\n\n"), 25000);
  req.on("close", () => {
    clearInterval(ping);
    notifier.removeStream(id, res);
  });
  notifier.flushPending(id).catch(() => {});
};

/* ---- preferences (language, theme, notification settings) ---- */
exports.getPreferences = (req, res) => res.json(req.customer.preferences || {});

exports.updatePreferences = async (req, res) => {
  const { language, theme, notifications } = req.body || {};
  const c = req.customer;
  c.preferences = c.preferences || {};
  if (language !== undefined) {
    if (!SUPPORTED.includes(language)) return res.status(400).json({ error: "unsupported_language" });
    c.set("preferences.language", language);
  }
  if (theme !== undefined) {
    if (!["light", "dark"].includes(theme)) return res.status(400).json({ error: "invalid_theme" });
    c.set("preferences.theme", theme);
  }
  if (notifications) {
    ["email", "push", "promotional"].forEach((k) => {
      if (typeof notifications[k] === "boolean") c.set(`preferences.notifications.${k}`, notifications[k]);
    });
  }
  await c.save();
  res.json(c.preferences);
};

/* ---- moderator/admin triggers ---- */
exports.scheduleChange = async (req, res) => {
  const { busId, date, message } = req.body || {};
  if (!busId || !message) return res.status(400).json({ error: "busId_and_message_required" });
  const filter = { busId: String(busId), status: "upcoming" };
  if (date) filter["departureDetails.date"] = date;
  const bookings = await Booking.find(filter).lean();
  for (const b of bookings) {
    await notifier.notifyById(b.customerId, "schedule_change", { ...notifier.bookingParams(b), message });
  }
  res.json({ notified: bookings.length });
};

exports.promo = async (req, res) => {
  const { title, message } = req.body || {};
  if (!title || !message) return res.status(400).json({ error: "title_and_message_required" });
  const customers = await Customer.find({ "preferences.notifications.promotional": true });
  for (const c of customers) await notifier.notify(c, "promotion", { title, message });
  res.json({ notified: customers.length });
};
