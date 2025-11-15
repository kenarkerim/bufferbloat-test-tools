import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/latency', (req, res) => {
  res.json({ serverTime: Date.now() });
});

app.get('/download', (req, res) => {
  const size = parseInt(req.query.size as string) || 5_000_000;
  
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', size.toString());
  
  const buffer = Buffer.alloc(size, 0);
  
  res.send(buffer);
});

app.post('/upload', (req, res) => {
  res.status(200).json({ received: true });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 Latency endpoint: http://localhost:${PORT}/latency`);
  console.log(`⬇️  Download endpoint: http://localhost:${PORT}/download`);
  console.log(`⬆️  Upload endpoint: http://localhost:${PORT}/upload`);
});
