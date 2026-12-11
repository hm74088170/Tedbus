const Customer = require("../models/customer");

// NOTE: the original app has no server-side session/JWT. The Angular client sends the
// logged-in customer's id in the `x-customer-id` header (see AuthInterceptor). This is
// identification, not strong authentication - swap in Google ID-token verification
// (google-auth-library) before going to production.
const isVerified = (c) => !!c && c.verified !== false;
const isModerator = (c) => {
  if (!c) return false;
  if (c.role === "moderator" || c.role === "admin") return true;
  const list = (process.env.MODERATOR_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes((c.email || "").toLowerCase());
};

async function loadCustomer(req) {
  const id = req.get("x-customer-id") || req.query.customerId;
  if (!id || !/^[a-f\d]{24}$/i.test(id)) return null;
  return Customer.findById(id);
}

exports.isVerified = isVerified;
exports.isModerator = isModerator;

exports.requireCustomer = async (req, res, next) => {
  try {
    const customer = await loadCustomer(req);
    if (!customer) return res.status(401).json({ error: "login_required" });
    req.customer = customer;
    next();
  } catch (e) {
    next(e);
  }
};

exports.optionalCustomer = async (req, res, next) => {
  try {
    req.customer = await loadCustomer(req);
  } catch (e) {
    req.customer = null;
  }
  next();
};

exports.requireVerified = (req, res, next) => {
  if (!isVerified(req.customer)) return res.status(403).json({ error: "verified_account_required" });
  next();
};

exports.requireModerator = (req, res, next) => {
  if (!isModerator(req.customer)) return res.status(403).json({ error: "moderator_required" });
  next();
};
