const express = require("express");
const router = express.Router();
const c = require("../controller/planner");
const { requireCustomer } = require("../middleware/auth");
const w = require("../middleware/wrap");

router.get("/planner/geocode", w(c.geocode));
router.post("/planner/routes", w(c.routes));
router.get("/planner/saved", requireCustomer, w(c.listSaved));
router.post("/planner/saved", requireCustomer, w(c.saveRoute));
router.delete("/planner/saved/:id", requireCustomer, w(c.deleteSaved));

module.exports = router;
