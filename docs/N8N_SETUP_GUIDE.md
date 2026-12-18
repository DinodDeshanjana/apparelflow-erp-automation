# ApparelFlow ERP — n8n Automation Setup Guide

This guide explains how to connect your local n8n instance (`http://localhost:5678`) to **ApparelFlow ERP** for:
1. **AI Inventory Summary Report** (Google Gemini + Google Sheets)
2. **Automatic Low-Stock Email Alert** (Threshold crossing + duplicate prevention)
3. **Production Order Notification** (Email to Production Manager)

---

## 1. Backend Environment Variables (`server/.env`)

Configure these variables in `server/.env`:

```env
N8N_WEBHOOK_BASE_URL=http://localhost:5678/webhook
N8N_WEBHOOK_SECRET=apparelflow_n8n_webhook_secret_2026
N8N_WEBHOOK_TIMEOUT_MS=20000

# Optional per-workflow URL overrides (leave empty to use N8N_WEBHOOK_BASE_URL + slug)
N8N_AI_INVENTORY_REPORT_URL=
N8N_LOW_STOCK_ALERT_URL=
N8N_PRODUCTION_ORDER_URL=

# Configurable recipient emails (never hardcoded)
PURCHASING_ALERT_EMAIL=purchasing@apparelflow.com
PRODUCTION_MANAGER_EMAIL=production@apparelflow.com
```

---

## 2. n8n Credentials Setup

In n8n (`http://localhost:5678` → **Credentials**):
1. **Webhook Header Auth (`httpHeaderAuth`):**
   - Name: `ApparelFlow Webhook Secret`
   - Header Name: `X-ApparelFlow-Secret`
   - Header Value: must match `N8N_WEBHOOK_SECRET` in `server/.env`.
2. **Google Gemini (`googlePalmApi`):**
   - Paste your Google AI Studio Gemini API Key.
3. **Google Sheets (`googleSheetsOAuth2Api`):**
   - Connect your Google account and create a target spreadsheet (e.g. `ApparelFlow AI Inventory Reports`) with columns:
     `Generated At | Total Materials | Healthy | Low Stock | Out of Stock | Executive Summary | Inventory Risks | Replenishment Recommendations`
4. **Email / SMTP or Gmail (`smtp` or `gmailOAuth2`):**
   - Connect your SMTP server or Gmail OAuth2 account for sending alerts.

---

## 3. Workflow Node Configurations

### Workflow 1: AI Inventory Summary Report (`/webhook/inventory-ai-report`)
1. **Webhook** (Trigger)
   - HTTP Method: `POST`
   - Path: `inventory-ai-report`
   - Authentication: `Header Auth` (`ApparelFlow Webhook Secret`)
   - Respond: `Using 'Respond to Webhook' Node`
2. **Google Gemini Chat Model / Basic LLM Chain** (or `@n8n/n8n-nodes-langchain.googleGemini`)
   - Prompt (advisory only — never modifies stock or approves purchases):
     `Analyze this apparel manufacturing inventory JSON and return ONLY valid JSON with keys: executiveSummary (string), inventoryRisks (string[]), replenishmentRecommendations (string[]). Input: {{ JSON.stringify($json.body.data) }}`
3. **Code** (or **Edit Fields**) — Parse Gemini JSON safely and merge with `$('Webhook').item.json.body.data.summary` and `materials`.
4. **Google Sheets** (`Append Row`)
   - Document: Your `ApparelFlow AI Inventory Reports` spreadsheet
   - Sheet: `Reports`
   - Map `Generated At`, `Total Materials`, `Healthy`, `Low Stock`, `Out of Stock`, `Executive Summary`, `Inventory Risks`, `Replenishment Recommendations`.
5. **Respond to Webhook**
   - Response Code: `200`
   - Response Body (JSON):
     ```json
     {
       "totalInventoryMaterials": "{{ $json.totalInventoryMaterials }}",
       "healthyStockCount": "{{ $json.healthyStockCount }}",
       "lowStockCount": "{{ $json.lowStockCount }}",
       "outOfStockCount": "{{ $json.outOfStockCount }}",
       "materials": "{{ $json.materials }}",
       "inventoryRisks": "{{ $json.inventoryRisks }}",
       "replenishmentRecommendations": "{{ $json.replenishmentRecommendations }}",
       "executiveSummary": "{{ $json.executiveSummary }}",
       "googleSheetsUrl": "https://docs.google.com/spreadsheets/d/<YOUR_SHEET_ID>"
     }
     ```
   - Wire error branches (`onError: continueErrorOutput`) on Gemini & Google Sheets to a `502` **Respond to Webhook** node returning `{ "error": "upstream_error", "message": "AI report generation failed" }`.

### Workflow 2: Automatic Low-Stock Email Alert (`/webhook/inventory-low-stock`)
1. **Webhook** (Trigger)
   - HTTP Method: `POST`, Path: `inventory-low-stock`, Authentication: `Header Auth`
2. **IF** Node
   - Condition: `{{ $json.body.data.currentStock }}` **is less than or equal to** `{{ $json.body.data.reorderLevel }}` **AND** `{{ $json.body.data.previousStock }}` **is greater than** `{{ $json.body.data.reorderLevel }}`
3. **Send Email** (True branch)
   - To: `{{ $json.body.data.purchasingEmail }}`
   - Subject: `[ApparelFlow ERP] Low Stock Alert: {{ $json.body.data.materialCode }} - {{ $json.body.data.materialName }}`
   - Body: Include `materialName`, `materialCode`, `previousStock`, `currentStock`, `reorderLevel`, `unit`, and `warehouseLocation`.

### Workflow 3: Production Order Notification (`/webhook/production-order-created`)
1. **Webhook** (Trigger)
   - HTTP Method: `POST`, Path: `production-order-created`, Authentication: `Header Auth`
2. **Send Email**
   - To: `{{ $json.body.data.productionManagerEmail }}`
   - Subject: `[ApparelFlow ERP] New Production Order: {{ $json.body.data.productionOrderId }}`
   - Body: Include `productionOrderId`, `productName`, `orderQuantity`, `assignedDepartment`, and `expectedCompletionDate`.

---

## 4. Local Testing

1. Start n8n locally (`n8n start`) and activate all 3 workflows.
2. Start backend (`cd server && npm run dev`) and frontend (`cd client && npm run dev`).
3. **Test Feature 1:** Click **Generate AI Inventory Report** on the Dashboard.
4. **Test Feature 2:** Perform a Stock-Out on a material so its stock crosses from above `reorderLevel` to `<= reorderLevel`. Confirm 1 email is sent, a second stock-out does NOT send a duplicate email, and replenishing above `reorderLevel` resets the alert state.
5. **Test Feature 3:** Create a new Production Order and confirm the Production Manager email arrives.
