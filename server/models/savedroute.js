const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const point = { name: String, lat: Number, lon: Number };

module.exports = mongoose.model(
  "SavedRoutes",
  new Schema(
    {
      customerId: { type: String, required: true, index: true },
      name: { type: String, required: true },
      origin: point,
      destination: point,
      waypoints: [point],
    },
    { timestamps: true }
  )
);
