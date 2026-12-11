const Booking=require("../models/booking");
const notifier=require("../services/notifier");

exports.addbooking=async(req,res)=>{
    const booking =await Booking.create(req.body);
    console.log(booking);
    // booking confirmation (fire and forget - never blocks or fails the booking)
    notifier.notifyById(booking.customerId,"booking_confirmation",notifier.bookingParams(booking));
    res.send(booking);
}

exports.getBooking =async(req,res)=>{
    let {id}=req.params;
    const booking=await Booking.find().lean().exec();
    let filteredBookings=booking.filter((booking)=>booking.customerId.toString()== id);
    res.send(filteredBookings)
}

// PATCH /booking/:id/status  { status: "cancelled" | "completed" }
exports.updateStatus=async(req,res)=>{
    const {status}=req.body||{};
    if(!["cancelled","completed"].includes(status)) return res.status(400).json({error:"invalid_status"});
    const booking=await Booking.findById(req.params.id);
    if(!booking || booking.customerId!==String(req.customer._id)) return res.status(404).json({error:"not_found"});
    if(booking.status===status) return res.json(booking);
    booking.status=status;
    await booking.save();
    if(status==="cancelled"){
        notifier.notifyById(booking.customerId,"cancellation",notifier.bookingParams(booking));
    }
    res.json(booking);
}
