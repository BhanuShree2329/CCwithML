require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: ["http://localhost:8080", "http://localhost:5173", "http://localhost:3000"],
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  credentials: true,
}));

app.use(express.json());

const userRoutes = require("./routes/userRoutes");
const otpRoutes = require("./routes/otpRoutes");
const careRoutes = require("./routes/careRoutes");
const orphanRoutes = require("./routes/orphanRoutes");
const adminRoutes = require("./routes/adminRoutes");
const wellBeingRoutes = require("./routes/wellBeingRoutes");
const consentRoutes = require("./routes/consentRoutes");
const securityRoutes = require("./routes/securityRoutes");

console.log("userRoutes =", typeof userRoutes);
console.log("otpRoutes =", typeof otpRoutes);
console.log("careRoutes =", typeof careRoutes);
console.log("orphanRoutes =", typeof orphanRoutes);
console.log("adminRoutes =", typeof adminRoutes);
console.log("wellBeingRoutes =", typeof wellBeingRoutes);
console.log("consentRoutes =", typeof consentRoutes);
console.log("securityRoutes =", typeof securityRoutes);

app.use("/api", userRoutes);
app.use("/api", otpRoutes);
app.use("/api", careRoutes);
app.use("/api", orphanRoutes);
app.use("/api", adminRoutes);
app.use("/api", wellBeingRoutes);
app.use("/api", consentRoutes);
app.use("/api", securityRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
