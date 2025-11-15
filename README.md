# Bufferbloat Test Tool

A bufferbloat and latency test tool similar to Waveform.com. This tool measures your internet connection's latency performance under load.

## Features

- **Idle Latency Measurement**: Measures latency for 5 seconds when there is no load
- **Download Load Test**: Creates parallel download traffic for 15 seconds to saturate the connection
- **Upload Load Test**: Creates parallel upload traffic for 15 seconds to test upload impact
- **Real-time Updates**: Live updates of latency statistics and box plots during testing
- **Speed Test**: Measures download and upload speeds simultaneously with latency tests
- **Grading System**: DSLReports-based grading system (A+, A, B, C, D, F)
- **Detailed Statistics**: Box plots with min, max, median, percentiles, and jitter

## Project Structure

```
bufferbloat/
├── server/          # Backend (Node.js + Express)
│   ├── src/
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
├── client/          # Frontend (Vite + TypeScript)
│   ├── src/
│   │   ├── main.ts
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## Installation

### Requirements

- Node.js 18+
- npm or yarn

### Steps

1. **Install Backend:**

```bash
cd server
npm install
```

2. **Install Frontend:**

```bash
cd ../client
npm install
```

3. **Set Environment Variables (Optional):**

Create `server/.env` file:

```
PORT=3000
```

Create `client/.env` file (optional):

```
VITE_API_URL=http://localhost:3000
```

## Running

### Development Mode

1. **Start Backend** (in one terminal):

```bash
cd server
npm run dev
```

Backend will run on `http://localhost:3000`.

2. **Start Frontend** (in another terminal):

```bash
cd client
npm run dev
```

Frontend will run on `http://localhost:5173`.

Open `http://localhost:5173` in your browser and click "Testi Başlat" to start the test.

## API Endpoints

### `GET /latency`

Used for latency measurement. Returns server timestamp.

**Response:**
```json
{
  "serverTime": 1234567890123
}
```

### `GET /download?size=5000000`

Used to generate download traffic. Returns dummy data of the specified size.

**Query Parameters:**
- `size` (optional): Size in bytes (default: 5,000,000)

### `POST /upload`

Used for upload traffic testing. Accepts any body and returns 200 OK.

## Test Flow

1. **Stage 1 - Idle Latency (5 seconds):**
   - Requests `/latency` endpoint every 100ms
   - RTT (Round Trip Time) is measured and recorded

2. **Stage 2 - Download Load Test (15 seconds):**
   - Continuously opens 4 parallel `/download` requests
   - Simultaneously measures `/latency` every 100ms
   - Keeps the connection saturated
   - Measures download speed in real-time

3. **Stage 3 - Upload Load Test (15 seconds):**
   - Continuously opens 4 parallel `/upload` requests
   - Simultaneously measures `/latency` every 100ms
   - Keeps the connection saturated
   - Measures upload speed in real-time

4. **Stage 4 - Results:**
   - Calculates idle and load averages
   - Determines maximum increase (download or upload)
   - Assigns grade based on DSLReports rubric
   - Displays results with detailed statistics

## Results Display

The test displays the following information:

- **Bufferbloat Grade**: Letter grade (A+, A, B, C, D, F) with description
- **Latency Card**: Unloaded latency, Download Active increase, Upload Active increase
- **Speed Card**: Download speed (Mbps), Upload speed (Mbps)
- **Connection Status**: Performance indicators for various activities
- **Detailed Latency Statistics**: Box plots with individual data points showing:
  - Min, Max, Median, Mean
  - 25th, 75th, 95th percentiles
  - Jitter (standard deviation)

## Grading System

The grading system is based on the DSLReports grading rubric:

- **A+**: Less than 5 ms latency increase
- **A**: Less than 30 ms latency increase
- **B**: Less than 60 ms latency increase
- **C**: Less than 200 ms latency increase
- **D**: Less than 400 ms latency increase
- **F**: 400 ms or greater latency increase

The grade is determined by the largest increase measured (either download or upload).

## Development

### Backend Build

```bash
cd server
npm run build
npm start
```

### Frontend Build

```bash
cd client
npm run build
npm run preview
```

## Notes

- Test duration is approximately 35 seconds (5s idle + 15s download + 15s upload)
- Each download/upload request is 5MB in size
- Measurements are taken every 100ms for more accurate results
- CORS is open to all origins (for development)
- In production, restrict CORS settings for security

## Troubleshooting

- **CORS error**: Make sure the backend is running
- **Latency measurement fails**: Check requests in the Network tab
- **Port conflict**: Use different ports in `.env` file
- **Speed shows as N/A**: Speed is measured during download/upload tests, wait for those stages

## License

MIT
