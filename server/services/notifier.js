const Notification = require("../models/notification");
const Customer = require("../models/customer");
const Booking = require("../models/booking");
const { render, SUPPORTED } = require("./templates");

const MAX_ATTEMPTS = Number(process.env.NOTIFY_MAX_ATTEMPTS || 5);
const BACKOFF_BASE_MS = Number(process.env.NOTIFY_BACKOFF_MS || 30000);

/* ---------------- email transport (nodemailer, optional) ---------------- */
let transporter = null;
let emailMode = "simulated";
try {
  if (process.env.SMTP_HOST) {
    const nodemailer = require("nodemailer");
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    emailMode = "smtp";
  }
} catch (e) {
  console.warn("[notifier] nodemailer not available, emails will be simulated:", e.message);
}

async function sendEmail(customer, n) {
  if (!transporter) {
    console.log(`[notifier] (simulated email) to=${customer.email} subject="${n.title}"`);
    return "simulated - set SMTP_HOST to send real email";
  }
  await transporter.sendMail({
    from: process.env.MAIL_FROM || "Tedbus <no-reply@tedbus.local>",
    to: customer.email,
    subject: n.title,
    text: n.body,
  });
  return "smtp";
}

/* ---------------- push channel (Server-Sent Events) ---------------- */
const streams = new Map(); // customerId -> Set(res)

exports.addStream = (customerId, res) => {
  if (!streams.has(customerId)) streams.set(customerId, new Set());
  streams.get(customerId).add(res);
};
exports.removeStream = (customerId, res) => {
  const set = streams.get(customerId);
  if (set) {
    set.delete(res);
    if (!set.size) streams.delete(customerId);
  }
};
const hasStream = (customerId) => streams.has(customerId);
function pushToStreams(customerId, n) {
  const set = streams.get(customerId);
  if (!set) return false;
  const payload = `event: notification\ndata: ${JSON.stringify({
    _id: n._id, type: n.type, title: n.title, body: n.body, createdAt: n.createdAt,
  })}\n\n`;
  set.forEach((res) => res.write(payload));
  return true;
}

/* ---------------- channel delivery with status tracking ---------------- */
async function attemptChannel(n, ch, customer) {
  try {
    if (ch.name === "email") {
      ch.note = await sendEmail(customer, n);
    } else if (ch.name === "push") {
      if (!pushToStreams(n.customerId, n)) return; // user offline: stays pending, flushed on next connect
      ch.note = "delivered over live connection";
    }
    ch.attempts += 1;
    ch.status = "sent";
    ch.sentAt = new Date();
    ch.lastError = undefined;
  } catch (err) {
    ch.attempts += 1;
    ch.lastError = err.message;
    if (ch.attempts >= MAX_ATTEMPTS) {
      ch.status = "failed";
    } else {
      ch.status = "retrying";
      ch.nextRetryAt = new Date(Date.now() + BACKOFF_BASE_MS * Math.pow(2, ch.attempts - 1));
    }
  }
}

async function deliver(n, customer) {
  for (const ch of n.channels) {
    if (["pending", "retrying"].includes(ch.status) && ch.nextRetryAt <= new Date()) {
      await attemptChannel(n, ch, customer);
    }
  }
  await n.save();
  return n;
}

/**
 * Create a notification for a customer, honouring their channel + promo preferences,
 * localising it to their language, logging it for the history page and delivering it.
 */
async function notify(customer, type, params = {}, opts = {}) {
  if (!customer) return null;
  const prefs = (customer.preferences && customer.preferences.notifications) || {};
  if (type === "promotion" && prefs.promotional !== true) return null; // opt-in only
  if (opts.dedupeKey && (await Notification.exists({ dedupeKey: opts.dedupeKey }))) return null;

  const lang = SUPPORTED.includes(customer.preferences && customer.preferences.language) ? customer.preferences.language : "en";
  const { title, body } = render(type, lang, { name: customer.name, ...params });
  const wantEmail = prefs.email !== false;
  const wantPush = prefs.push !== false;
  const n = new Notification({
    customerId: String(customer._id),
    type, title, body, lang,
    data: params.data,
    dedupeKey: opts.dedupeKey,
    channels: [
      { name: "email", status: wantEmail ? "pending" : "skipped" },
      { name: "push", status: wantPush ? "pending" : "skipped" },
    ],
  });
  await n.save();
  return deliver(n, customer);
}
exports.notify = notify;

/** Safe wrapper for fire-and-forget calls from request handlers. */
exports.notifyById = async (customerId, type, params, opts) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(String(customerId))) return null;
    const customer = await Customer.findById(customerId);
    return await notify(customer, type, params, opts);
  } catch (e) {
    console.error("[notifier] notify failed:", e.message);
    return null;
  }
};

exports.bookingParams = (b) => ({
  from: b.departureDetails && b.departureDetails.city,
  to: b.arrivalDetails && b.arrivalDetails.city,
  date: b.departureDetails && b.departureDetails.date,
  time: b.departureDetails && b.departureDetails.time,
  seats: (b.seats || []).join(", "),
  fare: b.fare,
  data: { bookingId: String(b._id) },
});

/* ---------------- background workers ---------------- */
async function retryWorker() {
  try {
    const due = await Notification.find({
      channels: { $elemMatch: { status: { $in: ["pending", "retrying"] }, attempts: { $lt: MAX_ATTEMPTS }, nextRetryAt: { $lte: new Date() } } },
    }).limit(50);
    for (const n of due) {
      const customer = await Customer.findById(n.customerId);
      if (customer) await deliver(n, customer);
    }
  } catch (e) {
    console.error("[notifier] retry worker:", e.message);
  }
}

// Flush push notifications that were stored while the user was offline.
exports.flushPending = async (customerId) => {
  const customer = await Customer.findById(customerId);
  if (!customer) return;
  const pending = await Notification.find({
    customerId: String(customerId),
    channels: { $elemMatch: { name: "push", status: "pending" } },
  }).sort({ createdAt: 1 }).limit(20);
  for (const n of pending) await deliver(n, customer);
};

function departureDate(b) {
  const d = new Date(`${b.departureDetails.date}T00:00:00`);
  if (isNaN(d.getTime())) return null;
  d.setHours(Number(b.departureDetails.time) || 0, 0, 0, 0);
  return d;
}

async function reminderWorker() {
  try {
    const now = Date.now();
    const bookings = await Booking.find({ status: "upcoming" }).lean();
    for (const b of bookings) {
      const dep = departureDate(b);
      if (!dep) continue;
      const diff = dep.getTime() - now;
      if (diff > 0 && diff <= 24 * 3600 * 1000) {
        await exports.notifyById(b.customerId, "journey_reminder", exports.bookingParams(b), { dedupeKey: `reminder:${b._id}` });
      }
    }
  } catch (e) {
    console.error("[notifier] reminder worker:", e.message);
  }
}

exports.startWorkers = () => {
  setInterval(retryWorker, 30 * 1000).unref();
  setInterval(reminderWorker, 10 * 60 * 1000).unref();
  setTimeout(reminderWorker, 5000).unref();
  console.log(`[notifier] workers started (email mode: ${emailMode}, max attempts: ${MAX_ATTEMPTS})`);
};
exports.deliver = deliver;
exports.hasStream = hasStream;
