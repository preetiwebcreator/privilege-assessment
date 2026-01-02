const mongoose = require("mongoose");

const resultSchema = new mongoose.Schema({
  answers: [Number],
  user_id: { type: Number, required: true },
  ts: { type: Number, required: true },
  signature: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Results", resultSchema);
