const express = require("express");
const router = express.Router();
const Results = require("../models/Results");

// GET previous result
router.get("/previous", async (req, res) => {
  try {
    const { user_id, ts, signature } = req.query;

    if (!user_id || !ts || !signature) {
      return res.status(400).json({ error: "Missing required parameters" });
    }

    const result = await Results.findOne({ user_id }).sort({ createdAt: -1 });

    if (!result) {
      return res.status(404).json({ error: "No previous data found" });
    }

    res.json(result);
  } catch (err) {
    console.error("Error in /previous:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
