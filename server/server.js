import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import errorHandler from './middleware/errorHandler.js';
import { protect } from './middleware/authMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import materialRoutes from './routes/materialRoutes.js';
import productionRoutes from './routes/productionRoutes.js';
import qualityRoutes from './routes/qualityRoutes.js';
import finishedGoodsRoutes from './routes/finishedGoodsRoutes.js';
import helpdeskRoutes from './routes/helpdeskRoutes.js';
import financialRoutes from './routes/financialRoutes.js';
import hrmRoutes from './routes/hrmRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ApparelFlow ERP API is running',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dashboard', protect, dashboardRoutes);
app.use('/api/materials', protect, materialRoutes);
app.use('/api/production', protect, productionRoutes);
app.use('/api/quality', protect, qualityRoutes);
app.use('/api/finished-goods', protect, finishedGoodsRoutes);
app.use('/api/helpdesk', protect, helpdeskRoutes);
app.use('/api/financial', protect, financialRoutes);
app.use('/api/hrm', protect, hrmRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(
      `ApparelFlow ERP server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`
    );
  });
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
