const express = require("express");
const router = express.Router();
const c = require("../controller/community");
const { requireCustomer, optionalCustomer, requireVerified, requireModerator } = require("../middleware/auth");
const w = require("../middleware/wrap");

router.get("/community/posts", optionalCustomer, w(c.list));
router.get("/community/popular", optionalCustomer, w(c.popular));
router.get("/community/posts/:id", optionalCustomer, w(c.get));
router.get("/community/users/:id/activity", optionalCustomer, w(c.activity));

// Only verified users may post content (and interact with it)
router.post("/community/posts", requireCustomer, requireVerified, w(c.create));
router.delete("/community/posts/:id", requireCustomer, w(c.remove));
router.post("/community/posts/:id/like", requireCustomer, requireVerified, w(c.like));
router.post("/community/posts/:id/comments", requireCustomer, requireVerified, w(c.comment));
router.delete("/community/posts/:id/comments/:cid", requireCustomer, w(c.deleteComment));
router.post("/community/posts/:id/report", requireCustomer, w(c.reportPost));
router.post("/community/posts/:id/comments/:cid/report", requireCustomer, w(c.reportComment));

router.get("/moderation/posts", requireCustomer, requireModerator, w(c.moderationQueue));
router.post("/moderation/posts/:id", requireCustomer, requireModerator, w(c.moderate));

module.exports = router;
