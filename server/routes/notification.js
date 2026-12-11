const express = require("express");
const router = express.Router();
const c = require("../controller/notification");
const { requireCustomer, requireModerator } = require("../middleware/auth");
const w = require("../middleware/wrap");

router.get("/notifications/stream", requireCustomer, w(c.stream));
router.get("/notifications", requireCustomer, w(c.list));
router.post("/notifications/read-all", requireCustomer, w(c.markAllRead));
router.post("/notifications/:id/read", requireCustomer, w(c.markRead));
router.post("/notifications/:id/retry", requireCustomer, w(c.retry));

router.get("/preferences", requireCustomer, w(c.getPreferences));
router.put("/preferences", requireCustomer, w(c.updatePreferences));

router.post("/admin/notifications/schedule-change", requireCustomer, requireModerator, w(c.scheduleChange));
router.post("/admin/notifications/promo", requireCustomer, requireModerator, w(c.promo));

module.exports = router;
