
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const scheduleRoutes = require('./routes/scheduleRoutes');
const doseRoutes = require('./routes/doseRoutes');
const stockRoutes = require('./routes/stockRoutes');
const refillRoutes = require('./routes/refillRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { startNotificationWorker } = require('./workers/notificationWorker');

// Load environment variables
dotenv.config();

const app = express();

const medicineRoutes = require('./routes/medicineRoutes');
// Middleware
app.use(cors());
app.use(express.json());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/medicines', medicineRoutes);
app.use('/api/v1/schedules', scheduleRoutes);
app.use('/api/v1/doses', doseRoutes);
app.use('/api/v1/stock', stockRoutes);
app.use('/api/v1/refills', refillRoutes);
app.use('/api/v1/assistant', assistantRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// Connect MongoDB
connectDB()
  .then(() => startNotificationWorker())
  .catch((error) => {
    console.error(`Notification worker startup error: ${error.message}`);
  });

// Test API
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MediTrack API is running!'
  });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
