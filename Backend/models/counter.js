const mongoose = require("mongoose");

// Atomic sequence numbers for human-readable refs (FND-24001, LST-24002, CLM-10001...)
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // sequence name, e.g. "item"
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model("Counter", counterSchema);

// Returns start, start + 1, start + 2, ... for each call with the same name
const nextSeq = async (name, start = 1) => {
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return start - 1 + doc.seq;
};

module.exports = { Counter, nextSeq };
