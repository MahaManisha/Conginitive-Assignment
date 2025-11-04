const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const XLSX = require("xlsx");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());

mongoose
  .connect("mongodb://127.0.0.1:27017/cognitiveDB")
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

const assessmentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  age: { type: Number, required: true },
  test: { type: String, required: true },
  score: { type: Number, required: true },
});

const Assessment = mongoose.model("Assessment", assessmentSchema);

app.post("/add", async (req, res) => {
  try {
    const newData = new Assessment(req.body);
    await newData.save();
    res.status(201).json({ message: "✅ Data Added Successfully", data: newData });
  } catch (err) {
    res.status(400).json({ error: "❌ Failed to add data", details: err.message });
  }
});

app.get("/view", async (req, res) => {
  try {
    const data = await Assessment.find();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: "❌ Failed to fetch data", details: err.message });
  }
});

app.put("/update/:id", async (req, res) => {
  try {
    const updatedData = await Assessment.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!updatedData) return res.status(404).json({ error: "Data not found" });
    res.status(200).json({ message: "✅ Data Updated", data: updatedData });
  } catch (err) {
    res.status(400).json({ error: "❌ Failed to update", details: err.message });
  }
});

app.delete("/delete/:id", async (req, res) => {
  try {
    const deletedData = await Assessment.findByIdAndDelete(req.params.id);
    if (!deletedData) return res.status(404).json({ error: "Data not found" });
    res.status(200).json({ message: "✅ Data Deleted", data: deletedData });
  } catch (err) {
    res.status(400).json({ error: "❌ Failed to delete", details: err.message });
  }
});

app.get("/stats", async (req, res) => {
  try {
    const stats = await Assessment.aggregate([
      {
        $group: {
          _id: null,
          totalEntries: { $sum: 1 },
          avgScore: { $avg: "$score" },
          maxScore: { $max: "$score" },
          minScore: { $min: "$score" },
        },
      },
    ]);
    res.status(200).json(stats[0]);
  } catch (err) {
    res.status(500).json({ error: "❌ Failed to calculate stats", details: err.message });
  }
});

app.get("/stats-by-test", async (req, res) => {
  try {
    const groupedStats = await Assessment.aggregate([
      {
        $group: {
          _id: "$test",
          avgScore: { $avg: "$score" },
          count: { $sum: 1 },
        },
      },
      { $sort: { avgScore: -1 } }, 
    ]);
    res.status(200).json(groupedStats);
  } catch (err) {
    res.status(500).json({ error: "❌ Failed to group stats", details: err.message });
  }
});

app.get("/download-excel", async (req, res) => {
  try {
    const data = await Assessment.find().lean();
    if (!data.length) return res.status(404).send("No data available");

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Assessments");

    const filePath = path.join(__dirname, "assessments.xlsx");
    XLSX.writeFile(workbook, filePath);

    res.download(filePath, "assessments.xlsx", (err) => {
      if (err) console.error("❌ Error sending file:", err);
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "❌ Failed to generate Excel", details: err.message });
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = 5000;
app.listen(PORT, () =>
  console.log(`Server running at http://localhost:${PORT}`)
);
