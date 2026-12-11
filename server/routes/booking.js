const express=require("express")
const router=express.Router();
const bookingController=require("../controller/booking")
const {requireCustomer}=require("../middleware/auth")
const w=require("../middleware/wrap")

router.post("/booking",w(bookingController.addbooking));
router.get("/booking/:id",w(bookingController.getBooking));
router.patch("/booking/:id/status",requireCustomer,w(bookingController.updateStatus));
module.exports=router;
