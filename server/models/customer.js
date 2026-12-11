const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const customerSchema = new Schema({
  name: {
    type: String,
    required: true,
  },
  googleId: {
    type: String,
    required: false,
  },
  age: {
    type: Number,
    required: false,
  },
  gender: {
    type: String,
    required: false,
  },
  email: {
    type: String,
    required: true,
  },
  dateOfBirth: {
    type: String,
    required: false,
  },
  profilePicture: {
    type: String,
    required: false,
  },
  // Google-verified account flag. Legacy documents without the field are treated as verified.
  verified: { type: Boolean, required: false },
  role: { type: String, enum: ["user", "moderator", "admin"], default: "user" },
  preferences: {
    language: { type: String, default: "en" },
    theme: { type: String, enum: ["light", "dark"], default: "light" },
    notifications: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      promotional: { type: Boolean, default: false },
    },
  },
});

module.exports=mongoose.model("Customers",customerSchema)