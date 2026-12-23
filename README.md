# Sanubari Coffee — Mobile App & PostgreSQL Backend

Full-stack mobile cafe app built from your Figma design (**Sanubari Coffee**) and connected directly to your PostgreSQL schema (`Cafe_database.sql`):
- **Mobile**: React Native (Expo + Expo Router + TypeScript)
- **Backend**: Node.js + Express + `pg` (node-postgres) + TypeScript
- **Database**: Your `Cafe_database.sql` tables (`Customer`, `Product`, `CustomerOrder`, `Payment`, `Employee`, `Category`, `Supplier`, `ingredientStock`, `Recipe`)

## 1. Set Up Your Database in pgAdmin 4

1. In **pgAdmin 4**, create a database (e.g. `cafe_database`) and run your `Cafe_database.sql` script in the Query Tool.
   - Note: In `Cafe_database.sql`, lines 191 (`SELECT * FROM Category`) and 200 (`SELECT * FROM Supplier`) are missing a trailing `;`, and the bottom sample queries reference `unit_of_measure` / `stock_quantity_level` instead of `unit` / `stock_qty`—make sure the `CREATE TABLE` and `INSERT INTO` statements run cleanly.
2. Configure `backend/.env`:
   ```bash
   cd backend
   cp .env.example .env
   ```
   Edit `DATABASE_URL` in `backend/.env` with your PostgreSQL username, password, and database name:
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/cafe_database"
   ```

## 2. Run the Backend API

```bash
cd backend
npm install
npm run dev
```

Verify the connection at `http://localhost:4000/health` (returns `"database": "connected"`).
- **Login with existing customers from your DB**: `Hal`, `Stewart`, `Clark`, `Selena`, or `CU0001`–`CU0004` (or register a new customer, which auto-generates `CU0005`, `CU0006`, etc.).
- **Menu**: Loads live from your `Product`, `Recipe`, and `ingredientStock` tables.
- **Orders & Payments**: Auto-generates `OR0004`+ in `CustomerOrder` and `PY0004`+ in `Payment` matching all your `CHECK` constraints.

## 3. Run the Expo Mobile App

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone (if testing on a physical device, set `EXPO_PUBLIC_API_URL=http://<YOUR_MAC_LAN_IP>:4000` in `mobile/.env`).
