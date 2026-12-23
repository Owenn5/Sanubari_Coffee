-- 1. Core Tables
CREATE TABLE IF NOT EXISTS Employee (
    employee_id       CHAR(6) PRIMARY KEY,
    employee_name     VARCHAR(50) NOT NULL,
    employee_gender   VARCHAR(10) NOT NULL,
    employee_role     VARCHAR(50) NOT NULL,
    employee_email    VARCHAR(50) NOT NULL,
    employee_phone    VARCHAR(50) NOT NULL,
    employee_password VARCHAR(100),

    CONSTRAINT chk_employee_id    CHECK (employee_id ~ '^EM[0-9]{4}$'),
    CONSTRAINT chk_employee_email CHECK (employee_email ~ '.*@gmail\.com$'),
    CONSTRAINT chk_phone_number   CHECK (employee_phone ~ '^\+?[0-9\s\-]{8,20}$')
);

ALTER TABLE Employee ADD COLUMN IF NOT EXISTS employee_password VARCHAR(100);

CREATE TABLE IF NOT EXISTS Customer (
    customer_id      CHAR(6) PRIMARY KEY,
    customer_name    VARCHAR(50) NOT NULL,
    customer_phone   VARCHAR(20) NOT NULL,
    customer_email   VARCHAR(100),
    customer_address VARCHAR(200),
    password_hash    TEXT,
    loyalty_points   INT NOT NULL DEFAULT 0,

    CONSTRAINT chk_customer_id    CHECK (customer_id ~ '^CU[0-9]{4}$'),
    CONSTRAINT chk_customer_phone CHECK (customer_phone ~ '^\+?[0-9\s\-]{8,20}$')
);

-- Safely add new columns if Customer table already existed from Cafe_database.sql
ALTER TABLE Customer ADD COLUMN IF NOT EXISTS customer_email   VARCHAR(100);
ALTER TABLE Customer ADD COLUMN IF NOT EXISTS customer_address VARCHAR(200);
ALTER TABLE Customer ADD COLUMN IF NOT EXISTS password_hash    TEXT;
ALTER TABLE Customer ADD COLUMN IF NOT EXISTS loyalty_points   INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS Product (
    product_id    CHAR(6) PRIMARY KEY,
    product_name  VARCHAR(50) NOT NULL,
    product_price INT NOT NULL,
    product_type  VARCHAR(20) NOT NULL DEFAULT 'Coffee',
    product_image TEXT,

    CONSTRAINT chk_product_id    CHECK (product_id ~ '^PR[0-9]{4}$'),
    CONSTRAINT chk_product_price CHECK (product_price > 0),
    CONSTRAINT chk_product_type  CHECK (product_type IN ('Coffee', 'Non-Coffee', 'Snack'))
);

ALTER TABLE Product ADD COLUMN IF NOT EXISTS product_type VARCHAR(20) NOT NULL DEFAULT 'Coffee';
ALTER TABLE Product ADD COLUMN IF NOT EXISTS product_image TEXT;

CREATE TABLE IF NOT EXISTS Category (
    category_id   CHAR(6) PRIMARY KEY,
    category_name VARCHAR(50) NOT NULL,

    CONSTRAINT chk_category_id CHECK (category_id ~ '^CA[0-9]{4}$')
);

CREATE TABLE IF NOT EXISTS Supplier (
    supplier_id      CHAR(6) PRIMARY KEY,
    supplier_name    VARCHAR(50) NOT NULL,
    supplier_phone   VARCHAR(50) NOT NULL,
    supplier_address VARCHAR(50) NOT NULL,
    supplier_status  VARCHAR(50) NOT NULL,

    CONSTRAINT chk_supplier_id CHECK (supplier_id ~ '^SU[0-9]{4}$')
);

CREATE TABLE IF NOT EXISTS ingredientStock (
    ingredient_id   CHAR(6) PRIMARY KEY,
    supplier_id     CHAR(6) NOT NULL,
    category_id     CHAR(6) NOT NULL,
    ingredient_name VARCHAR(50) NOT NULL,
    unit            VARCHAR(20) NOT NULL,
    stock_qty       DECIMAL(10, 2) NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_ingredient_supplier FOREIGN KEY (supplier_id) REFERENCES Supplier(supplier_id) ON DELETE RESTRICT,
    CONSTRAINT fk_ingredient_category FOREIGN KEY (category_id) REFERENCES Category(category_id) ON DELETE RESTRICT,
    CONSTRAINT chk_ingredient_id      CHECK (ingredient_id ~ '^IN[0-9]{4}$'),
    CONSTRAINT chk_positive_stock     CHECK (stock_qty >= 0)
);

CREATE TABLE IF NOT EXISTS Recipe (
    product_id    CHAR(6) NOT NULL,
    ingredient_id CHAR(6) NOT NULL,
    quantity_used DECIMAL(10, 2) NOT NULL,
    unit          VARCHAR(20) NOT NULL,

    PRIMARY KEY (product_id, ingredient_id),
    CONSTRAINT fk_recipe_product     FOREIGN KEY (product_id)    REFERENCES Product(product_id) ON DELETE CASCADE,
    CONSTRAINT fk_recipe_ingredient  FOREIGN KEY (ingredient_id) REFERENCES ingredientStock(ingredient_id) ON DELETE RESTRICT,
    CONSTRAINT chk_positive_quantity CHECK (quantity_used > 0)
);

CREATE TABLE IF NOT EXISTS CustomerOrder (
    order_id     CHAR(6) PRIMARY KEY,
    customer_id  CHAR(6) NOT NULL,
    employee_id  CHAR(6),
    product_id   CHAR(6) NOT NULL,
    total        INT NOT NULL,
    order_date   DATE NOT NULL DEFAULT CURRENT_DATE,
    order_status VARCHAR(20) NOT NULL,

    CONSTRAINT fk_order_customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id) ON DELETE CASCADE,
    CONSTRAINT fk_order_employee FOREIGN KEY (employee_id) REFERENCES Employee(employee_id) ON DELETE SET NULL,
    CONSTRAINT fk_order_product  FOREIGN KEY (product_id)  REFERENCES Product(product_id)  ON DELETE RESTRICT,
    CONSTRAINT chk_order_id      CHECK (order_id ~ '^OR[0-9]{4}$')
);

-- Multi-item order lines with drink customization notes (Hot/Iced, Sugar, Ice, Oat Milk)
CREATE TABLE IF NOT EXISTS OrderItem (
    order_item_id SERIAL PRIMARY KEY,
    order_id      CHAR(6) NOT NULL REFERENCES CustomerOrder(order_id) ON DELETE CASCADE,
    product_id    CHAR(6) NOT NULL REFERENCES Product(product_id) ON DELETE RESTRICT,
    quantity      INT NOT NULL CHECK (quantity > 0),
    unit_price    INT NOT NULL CHECK (unit_price > 0),
    notes         VARCHAR(120) DEFAULT 'Iced • Regular Ice • Normal Sugar'
);

CREATE TABLE IF NOT EXISTS Payment (
    payment_id     CHAR(6) PRIMARY KEY,
    order_id       CHAR(6) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    amount         INT NOT NULL,
    payment_status VARCHAR(20) NOT NULL,
    payment_date   DATE NOT NULL DEFAULT CURRENT_DATE,

    CONSTRAINT fk_customer_order FOREIGN KEY (order_id) REFERENCES CustomerOrder(order_id) ON DELETE CASCADE,
    CONSTRAINT chk_payment_id    CHECK (payment_id ~ '^PY[0-9]{4}$')
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_customerorder_customer ON CustomerOrder (customer_id);
CREATE INDEX IF NOT EXISTS idx_orderitem_order        ON OrderItem (order_id);
CREATE INDEX IF NOT EXISTS idx_payment_order          ON Payment (order_id);

-- 2. Seed Data (safe to re-run)
INSERT INTO Employee (employee_id, employee_name, employee_gender, employee_role, employee_email, employee_phone, employee_password)
VALUES
    ('EM0001', 'Danny', 'Female', 'Manager', 'danny@gmail.com', '+627890909867', 'danny123'),
    ('EM0002', 'Robb',  'Male',   'Barista', 'robb@gmail.com',  '+628767876787', 'robb123'),
    ('EM0003', 'Jon',   'Male',   'Chef',    'jon@gmail.com',   '+628196789783', 'jon123'),
    ('EM0004', 'Jaime', 'Male',   'Barista', 'jaime@gmail.com', '+626787678767', 'jaime123')
ON CONFLICT (employee_id) DO UPDATE
    SET employee_email    = EXCLUDED.employee_email,
        employee_password = COALESCE(Employee.employee_password, EXCLUDED.employee_password);

INSERT INTO Customer (customer_id, customer_name, customer_phone, customer_email, loyalty_points)
VALUES
    ('CU0001', 'Hal',     '+628142814281', 'hal@gmail.com',     3),
    ('CU0002', 'Stewart', '+620148739840', 'stewart@gmail.com', 5),
    ('CU0003', 'Clark',   '+628174920394', 'clark@gmail.com',   2),
    ('CU0004', 'Selena',  '+629900182736', 'selena@gmail.com',  7)
ON CONFLICT (customer_id) DO UPDATE SET customer_email = EXCLUDED.customer_email;

INSERT INTO Product (product_id, product_name, product_price, product_type)
VALUES
    ('PR0001', 'Matcha Latte',           35000, 'Non-Coffee'),
    ('PR0002', 'Americano',              28000, 'Coffee'),
    ('PR0003', 'Cappucino',              30000, 'Coffee'),
    ('PR0004', 'Biscoffe',               20000, 'Coffee'),
    ('PR0005', 'Iced Chocolate',         20000, 'Non-Coffee'),
    ('PR0006', 'Lychee Tea',             20000, 'Non-Coffee'),
    ('PR0007', 'Fried Onion Ring',       20000, 'Snack'),
    ('PR0008', 'Tahu Cabe Garam',        20000, 'Snack'),
    ('PR0009', 'Tempe Malangan',         20000, 'Snack'),
    ('PR0010', 'Bundle Biscoff & Berry', 49000, 'Coffee')
ON CONFLICT (product_id) DO UPDATE SET product_type = EXCLUDED.product_type;

INSERT INTO Category (category_id, category_name)
VALUES
    ('CA0001', 'Dairy & Milk'),
    ('CA0002', 'Coffee Beans'),
    ('CA0003', 'Syrups & Flavors'),
    ('CA0004', 'Tea & Powders')
ON CONFLICT (category_id) DO NOTHING;

INSERT INTO Supplier (supplier_id, supplier_name, supplier_phone, supplier_address, supplier_status)
VALUES
    ('SU0001', 'KOPEN',         '+628111111111', 'Jl. Tumpang Jawa Tengah',      'Active'),
    ('SU0002', 'DIAMONDfair',   '+628222222222', 'Jl. Hanoman Jawa Timur',       'Active'),
    ('SU0003', 'Matchasii',     '+628333333333', 'Jl. Cipunegara Jawa Timur',    'Active'),
    ('SU0004', 'ES TUBE ATLAS', '+628444444444', 'Jl. Simpang Janti Jawa Timur', 'Active')
ON CONFLICT (supplier_id) DO NOTHING;

INSERT INTO ingredientStock (ingredient_id, supplier_id, category_id, ingredient_name, unit, stock_qty)
VALUES
    ('IN0001', 'SU0001', 'CA0001', 'Diamond Fresh Whole Milk', 'ml',    20000.00),
    ('IN0002', 'SU0002', 'CA0002', 'Arabica Espresso Beans',   'grams', 10000.00),
    ('IN0003', 'SU0003', 'CA0004', 'Matcha Powder',            'grams',  3000.00),
    ('IN0004', 'SU0001', 'CA0001', 'Oat Milk',                 'ml',    20000.00)
ON CONFLICT (ingredient_id) DO NOTHING;

INSERT INTO Recipe (product_id, ingredient_id, quantity_used, unit)
VALUES
    ('PR0001', 'IN0003',  10.00, 'grams'),
    ('PR0001', 'IN0001', 200.00, 'ml'),
    ('PR0002', 'IN0002',  18.00, 'grams'),
    ('PR0003', 'IN0002',  18.00, 'grams'),
    ('PR0003', 'IN0001', 150.00, 'ml'),
    ('PR0004', 'IN0002',  18.00, 'grams'),
    ('PR0004', 'IN0001', 150.00, 'ml'),
    ('PR0010', 'IN0002',  18.00, 'grams'),
    ('PR0010', 'IN0001', 200.00, 'ml')
ON CONFLICT (product_id, ingredient_id) DO NOTHING;

INSERT INTO CustomerOrder (order_id, customer_id, employee_id, product_id, total, order_date, order_status)
VALUES
    ('OR0001', 'CU0001', 'EM0001', 'PR0002', 28000, '2026-10-01', 'Completed'),
    ('OR0002', 'CU0002', 'EM0002', 'PR0001', 35000, '2026-10-01', 'Completed'),
    ('OR0003', 'CU0003', 'EM0003', 'PR0003', 32000, '2026-10-02', 'Pending')
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO Payment (payment_id, order_id, payment_method, amount, payment_status, payment_date)
VALUES
    ('PY0001', 'OR0001', 'Cash',        25000, 'Paid', '2026-10-01'),
    ('PY0002', 'OR0002', 'QRIS',        35000, 'Paid', '2026-10-01'),
    ('PY0003', 'OR0003', 'Credit Card', 32000, 'Paid', '2026-10-02')
ON CONFLICT (payment_id) DO NOTHING;

-- 3. App User Permissions
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sanubari') THEN
        CREATE USER sanubari WITH PASSWORD 'sanubari123';
    END IF;
END $$;

GRANT USAGE ON SCHEMA public TO sanubari;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO sanubari;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO sanubari;
