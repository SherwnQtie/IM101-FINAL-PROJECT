-- Clem's Caffeinated Inventory and Stock Transaction System
-- Import in phpMyAdmin: just import this file (it creates the database).

CREATE DATABASE IF NOT EXISTS clems_inventory
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clems_inventory;

-- 1. users: people who can sign in
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','staff') NOT NULL DEFAULT 'staff',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. categories: groups of products (beans, milk, cups...)
CREATE TABLE categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB;

-- 3. suppliers: who we buy from
CREATE TABLE suppliers (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  contact_person VARCHAR(100) NULL,
  phone          VARCHAR(40)  NULL,
  email          VARCHAR(120) NULL,
  address        VARCHAR(255) NULL
) ENGINE=InnoDB;

-- 4. products: every item on the shelf
CREATE TABLE products (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sku           VARCHAR(40)  NOT NULL UNIQUE,
  name          VARCHAR(120) NOT NULL,
  category_id   INT UNSIGNED NOT NULL,
  supplier_id   INT UNSIGNED NULL,
  unit          VARCHAR(20)  NOT NULL DEFAULT 'pc',
  unit_cost     DECIMAL(10,2) NOT NULL DEFAULT 0,
  selling_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  stock_qty     DECIMAL(10,2) NOT NULL DEFAULT 0,
  reorder_level DECIMAL(10,2) NOT NULL DEFAULT 10,
  max_stock     DECIMAL(10,2) NOT NULL DEFAULT 100,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_products_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5. stock_transactions: one row per stock movement (the receipt)
CREATE TABLE stock_transactions (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_no VARCHAR(30) NOT NULL UNIQUE,
  type         ENUM('IN','OUT','ADJUST') NOT NULL,
  supplier_id  INT UNSIGNED NULL,
  user_id      INT UNSIGNED NOT NULL,
  notes        VARCHAR(255) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tx_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
  CONSTRAINT fk_tx_user     FOREIGN KEY (user_id)     REFERENCES users(id)
) ENGINE=InnoDB;

-- 6. transaction_items: the product lines inside each transaction
CREATE TABLE transaction_items (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT UNSIGNED NOT NULL,
  product_id     INT UNSIGNED NOT NULL,
  quantity       DECIMAL(10,2) NOT NULL,
  unit_cost      DECIMAL(10,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_items_tx      FOREIGN KEY (transaction_id) REFERENCES stock_transactions(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id)     REFERENCES products(id)
) ENGINE=InnoDB;

-- Sample data. The admin account is created automatically on first sign-in:
-- username "admin", password "admin123" (change it after your first login).
INSERT INTO categories (name, description) VALUES
 ('Coffee Beans','Whole bean and ground coffee'),
 ('Milk & Dairy','Fresh milk, cream, plant milks'),
 ('Syrups & Sauces','Flavor syrups, caramel, chocolate'),
 ('Cups & Packaging','Cups, lids, sleeves, bags'),
 ('Pastry','Baked goods and snacks');

INSERT INTO suppliers (name, contact_person, phone, email, address) VALUES
 ('Highland Roasters','Mara Lopez','0917-000-1111','orders@highlandroasters.example','Roaster Lane 12'),
 ('Fresh Fields Dairy','Jun Reyes','0917-000-2222','sales@freshfields.example','Dairy Road 3'),
 ('PackRight Supplies','Ana Cruz','0917-000-3333','hello@packright.example','Industrial Park B');

INSERT INTO products (sku,name,category_id,supplier_id,unit,unit_cost,selling_price,stock_qty,reorder_level,max_stock) VALUES
 ('BEAN-ARB-1K','Arabica House Blend',1,1,'kg',680.00,0,18,8,40),
 ('BEAN-ROB-1K','Robusta Dark Roast',1,1,'kg',520.00,0,5,8,30),
 ('MILK-WHL-1L','Whole Milk',2,2,'L',95.00,0,24,20,60),
 ('MILK-OAT-1L','Oat Milk',2,2,'L',165.00,0,6,10,30),
 ('SYR-VAN-750','Vanilla Syrup',3,1,'btl',310.00,0,9,4,16),
 ('SYR-CAR-750','Caramel Sauce',3,1,'btl',340.00,0,3,4,16),
 ('CUP-12-HOT','12oz Hot Cup',4,3,'pc',3.50,0,420,200,1000),
 ('LID-12-HOT','12oz Hot Lid',4,3,'pc',1.25,0,150,200,1000),
 ('PAS-CRS-001','Butter Croissant',5,NULL,'pc',38.00,75.00,22,10,40);
