// Express server entry point
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require("crypto");
const resultsRouter = require("./routes/results.routes");

const app = express();
app.use(cors({
  origin: ["http://localhost:3000", "http://localhost:3000"],
  credentials: true
}));
app.use(express.json());
// Mount router
app.use("/api/results", resultsRouter);

require('dotenv').config();




// MongoDB connection
//mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/privilege-quiz', {
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/learnappdb', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const db = mongoose.connection;
db.on('error', console.error.bind(console, 'MongoDB connection error:'));
db.once('open', () => {
  console.log('Connected to MongoDB');
});

// Quiz result schema
const resultSchema = new mongoose.Schema({
  user_id: { type: Number, required: true },
  answers: [Number],
  //ts: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
});
const Result = mongoose.model('Result', resultSchema);

// API endpoint to save quiz result
app.post('/api/results', async (req, res) => {
  try {
    const { user_id, answers, ts, signature } = req.body;
 

    console.log("Received Data:");
    console.log("user_id:", user_id);
    //console.log("ts:", ts);
    console.log("signature:", signature);
    console.log("answers:", answers);

      // Step 1 — Recreate expected signature using secret key
   /* const expectedSignature = crypto
      .createHmac('sha256', process.env.SECRET_KEY)
      .update(user_id + "|" + ts)
      .digest('hex');

    console.log("expectedSignature:", expectedSignature);

    // Step 2 — Compare signatures
    if (expectedSignature !== signature) {
      console.log("Signature mismatch!");
      return res.status(401).json({ error: 'Invalid signature' });
    }
*/
    const updated = await Result.findOneAndUpdate(
      { user_id: user_id },
      {
        answers,
        // ts
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

    res.json({
      success: true,
      message: "Updated successfully",
      data: updated
    });

    //res.status(201).json({ message: 'Result saved', id: result._id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save result' });
  }
});

// API endpoint to get all results (optional)
app.get('/api/results', async (req, res) => {
  try {
    const results = await Result.find();
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch results' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
