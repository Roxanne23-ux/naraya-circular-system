-- Demo seed for Naraya Circular System
-- All four demo accounts use password: password
USE naraya_circular;

INSERT INTO organizations(name,slug,type) VALUES
  ('Naraya Farm','naraya-farm','farm'),
  ('Kekancan Group','hotel-kencana','hotel'),
  ('Rumah Kompos','rumah-kompos','compost')
ON DUPLICATE KEY UPDATE name=VALUES(name), type=VALUES(type);

-- Migrate the former hotel demo identity to the new organization label/email when present.
UPDATE users
SET name='Kekancan Group Admin', email='kekancan@naraya.test'
WHERE email='hotel@kencana.test'
  AND NOT EXISTS (SELECT 1 FROM (SELECT email FROM users) AS existing_users WHERE existing_users.email='kekancan@naraya.test');

-- bcrypt hash generated for the demo password "password".
INSERT INTO users(organization_id,name,email,password_hash,role) VALUES
((SELECT id FROM organizations WHERE slug='naraya-farm'),'Naraya Farm Admin','farm@naraya.test','$2y$12$M7DjuCO3U4aBMhC5k6nYIONwkkQ43tfqK0hGqqtioZueQL29hcgd6','farm_admin'),
((SELECT id FROM organizations WHERE slug='hotel-kencana'),'Kekancan Group Admin','kekancan@naraya.test','$2y$12$M7DjuCO3U4aBMhC5k6nYIONwkkQ43tfqK0hGqqtioZueQL29hcgd6','hotel_admin'),
((SELECT id FROM organizations WHERE slug='rumah-kompos'),'Rumah Kompos Admin','compost@naraya.test','$2y$12$M7DjuCO3U4aBMhC5k6nYIONwkkQ43tfqK0hGqqtioZueQL29hcgd6','compost_admin'),
(NULL,'Super Admin','admin@naraya.test','$2y$12$M7DjuCO3U4aBMhC5k6nYIONwkkQ43tfqK0hGqqtioZueQL29hcgd6','super_admin')
ON DUPLICATE KEY UPDATE
  name=VALUES(name), organization_id=VALUES(organization_id), password_hash=VALUES(password_hash), role=VALUES(role);

INSERT INTO products(name,category,unit,price,stock,low_stock_threshold,description)
SELECT seed.name,seed.category,seed.unit,seed.price,seed.stock,seed.low_stock_threshold,seed.description
FROM (
  SELECT 'Selada' AS name,'Sayuran' AS category,'kg' AS unit,18000 AS price,120 AS stock,15 AS low_stock_threshold,'Selada segar hasil budidaya Naraya Farm' AS description
  UNION ALL SELECT 'Pakcoy','Sayuran','kg',12000,85,15,'Pakcoy segar'
  UNION ALL SELECT 'Kangkung','Sayuran','kg',10000,100,15,'Kangkung segar'
  UNION ALL SELECT 'Bayam','Sayuran','kg',12000,75,12,'Bayam segar'
  UNION ALL SELECT 'Tomat','Sayuran','kg',15000,90,15,'Tomat segar'
  UNION ALL SELECT 'Timun','Sayuran','kg',11000,65,12,'Timun segar'
  UNION ALL SELECT 'Wortel','Sayuran','kg',16000,55,10,'Wortel segar'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.name=seed.name);
