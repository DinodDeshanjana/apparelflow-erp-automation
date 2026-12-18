# ApparelFlow ERP

**Apparel Manufacturing Management System** — A full-stack MERN prototype demonstrating how ERP systems manage raw material inventory, production orders, quality control inspections, finished goods, finance (income/expense ledger), human resources (employees & leave), and internal IT helpdesk operations.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts
- **Backend:** Node.js, Express.js, Mongoose, MongoDB, dotenv, CORS
- **API Testing:** Postman/Bruno collection in [`docs/ApparelFlow_ERP_Postman_Collection.json`](docs/ApparelFlow_ERP_Postman_Collection.json)

## Project Structure

```text
ApparelFlow ERP/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/     # Reusable UI components (Sidebar, Navbar, DataTable, Modal, etc.)
│       ├── layouts/        # MainLayout
│       ├── pages/          # Dashboard, Inventory, Production, QualityControl, FinishedGoods, Finance, HRM, Helpdesk
│       ├── services/       # Axios client and ERP API wrappers
│       └── utils/          # Currency, date, and number formatters
├── server/                 # Node.js + Express backend
│   ├── config/             # MongoDB connection
│   ├── controllers/        # Route handlers for all 8 modules + dashboard
│   ├── middleware/         # Centralized error handler
│   ├── models/             # Mongoose schemas (10 collections)
│   ├── routes/             # REST API routes
│   ├── services/           # Inventory, Production, and n8n Automation services
│   ├── tests/              # End-to-end API integration tests
│   └── utils/              # Seed script, transaction helper, ID generator
└── docs/                   # Postman/Bruno API collection
```

## Getting Started

### 1. Configure Environment Variables

Review `server/.env` (or copy from `server/.env.example`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/apparelflow_erp
CLIENT_URL=http://localhost:5173
N8N_WEBHOOK_BASE_URL=
N8N_WEBHOOK_SECRET=
```

Ensure MongoDB is running locally on `127.0.0.1:27017` or update `MONGODB_URI` to point to your MongoDB instance / Atlas cluster.

### 2. Seed Sample Data

```bash
cd server
npm run seed
```

### 3. Run Backend & Frontend

Backend (`http://localhost:5000`):
```bash
cd server
npm run dev
```

Frontend (`http://localhost:5173`):
```bash
cd client
npm run dev
```

### 4. Run Backend Integration Tests

```bash
cd server
npm test
```

## n8n Automation Preparation

`server/services/automationService.js` provides decoupled event emitters for future authenticated n8n webhook integrations:
- `inventory.low_stock`
- `production.order_created`
- `production.completed`
- `quality.rejection_alert`
- `helpdesk.ticket_created`
