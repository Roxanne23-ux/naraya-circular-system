-- Naraya Circular System database schema
-- Safe for repeated imports: CREATE TABLE IF NOT EXISTS and no DROP statements.
-- Database name is kept compatible with the supplied project: naraya_circular.
CREATE DATABASE IF NOT EXISTS naraya_circular CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE naraya_circular;

CREATE TABLE IF NOT EXISTS organizations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  type ENUM('farm','hotel','compost') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin','farm_admin','farm_staff','hotel_admin','hotel_staff','compost_admin','compost_staff') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_organization FOREIGN KEY(organization_id) REFERENCES organizations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS api_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tokens_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(80) DEFAULT 'Sayuran',
  unit VARCHAR(30) NOT NULL DEFAULT 'kg',
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  stock DECIMAL(12,2) NOT NULL DEFAULT 0,
  low_stock_threshold DECIMAL(12,2) NOT NULL DEFAULT 10,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_code VARCHAR(40) NOT NULL UNIQUE,
  created_by INT NOT NULL,
  status ENUM('pending','confirmed','processing','ready_to_ship','shipped','delivered','completed','cancelled') NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_created_by FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY(product_id) REFERENCES products(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS waste_shipments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shipment_code VARCHAR(40) NOT NULL UNIQUE,
  waste_type VARCHAR(120) NOT NULL,
  weight_kg DECIMAL(12,2) NOT NULL,
  status ENUM('recorded','scheduled','picked_up','received','processing','processed','rejected') NOT NULL DEFAULT 'recorded',
  notes TEXT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_waste_created_by FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS compost_batches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  batch_code VARCHAR(40) NOT NULL UNIQUE,
  input_weight_kg DECIMAL(12,2) NOT NULL,
  output_weight_kg DECIMAL(12,2) NULL,
  status ENUM('created','processing','matured','ready_for_distribution','distributed') NOT NULL DEFAULT 'created',
  started_at DATETIME NULL,
  estimated_finished_at DATETIME NULL,
  notes TEXT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_compost_created_by FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS compost_distributions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  distribution_code VARCHAR(40) NOT NULL UNIQUE,
  batch_id INT NOT NULL,
  quantity_kg DECIMAL(12,2) NOT NULL,
  status ENUM('sent','received') NOT NULL DEFAULT 'sent',
  notes TEXT NULL,
  distributed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_distribution_batch FOREIGN KEY(batch_id) REFERENCES compost_batches(id)
) ENGINE=InnoDB;
