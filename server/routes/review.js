const express = require("express");
const router = express.Router();
const c = require("../controller/review");
const { requireCustomer, optionalCustomer, requireVerified, requireModerator } = require("../middleware/auth");
const w = require("../middleware/wrap");

router.get("/reviews/bus/:busId", optionalCustomer, w(c.forBus));
router.get("/reviews/mine", requireCustomer, w(c.mine));
router.get("/reviews/eligibility/:bookingId", requireCustomer, w(c.eligibility));
router.post("/reviews", requireCustomer, requireVerified, w(c.create));
router.put("/reviews/:id", requireCustomer, requireVerified, w(c.update));
router.post("/reviews/:id/upvote", requireCustomer, requireVerified, w(c.upvote));
router.post("/reviews/:id/report", requireCustomer, w(c.report));

router.get("/moderation/reviews", requireCustomer, requireModerator, w(c.moderationQueue));
router.post("/moderation/reviews/:id", requireCustomer, requireModerator, w(c.moderate));

module.exports = router;
