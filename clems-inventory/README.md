# Clem's Caffeinated Inventory and Stock Transaction System

React (JSX, Vite) frontend + PHP (PDO) backend + MySQL (phpMyAdmin).

## Database: 6 tables
`users`, `categories`, `suppliers`, `products`, `stock_transactions`, `transaction_items`

## Setup (XAMPP)
1. Copy this whole folder to `C:\xampp\htdocs\clems-inventory` and start Apache + MySQL.
2. Open phpMyAdmin → Import → choose `database/schema.sql` → Go.
3. If your MySQL has a password, edit `backend/config.php`.
4. In `frontend/`: `npm install` then `npm run dev`, then open http://localhost:5173
5. Sign in with `admin` / `admin123` (created automatically on first sign-in).

If you don't use XAMPP: run `php -S localhost:8000 backend/api/index.php` and set
`PHP_BACKEND` in `frontend/vite.config.js` to `http://localhost:8000`.

## Accounts and permissions
- Admins can create staff accounts from **Manage staff** on the dashboard.
- Staff can view the dashboard and products and create or view stock moves.
- Only admins can manage products, categories, suppliers, or staff accounts.
- Prices display in Philippine pesos (`₱`). Existing numeric amounts are not converted.

## How stock works
- Receive delivery (IN) adds stock and updates the unit cost.
- Use stock (OUT) subtracts and refuses to go below zero.
- Recount (ADJUST) sets stock to the counted number.
- Each move is one row in `stock_transactions` plus its lines in `transaction_items`,
  saved in a single database transaction so stock never goes out of sync.
