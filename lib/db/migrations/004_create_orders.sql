CREATE TABLE orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code      VARCHAR(32) NOT NULL UNIQUE,
    customer_id     UUID NOT NULL REFERENCES customers(id),
    status          VARCHAR(32) NOT NULL DEFAULT 'draft',
    order_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date        DATE,
    completed_date  DATE,
    quote_amount    NUMERIC(12,2),
    quote_currency  VARCHAR(3) NOT NULL DEFAULT 'CNY',
    quote_notes     TEXT,
    quote_valid_until DATE,
    priority        VARCHAR(16) NOT NULL DEFAULT 'normal',
    contact_name    VARCHAR(128),
    contact_email   VARCHAR(255),
    contact_phone   VARCHAR(32),
    delivery_method VARCHAR(32),
    delivery_address JSONB,
    tracking_number VARCHAR(128),
    notes           TEXT,
    internal_notes  TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by      UUID NOT NULL REFERENCES users(id),
    updated_by      UUID NOT NULL REFERENCES users(id),
    deleted_at      TIMESTAMPTZ,
    metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_orders_customer ON orders(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_orders_status ON orders(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_orders_code ON orders(order_code);
CREATE INDEX idx_orders_date ON orders(order_date);

CREATE TABLE order_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL REFERENCES orders(id),
    line_number     INTEGER NOT NULL,
    service_type    VARCHAR(64) NOT NULL,
    service_name    VARCHAR(255) NOT NULL,
    description     TEXT,
    quantity        INTEGER NOT NULL DEFAULT 1,
    unit_price      NUMERIC(10,2),
    total_price     NUMERIC(12,2),
    currency        VARCHAR(3) NOT NULL DEFAULT 'CNY',
    sequencing_config JSONB,
    status          VARCHAR(32) NOT NULL DEFAULT 'pending',
    due_date        DATE,
    completed_date  DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (order_id, line_number)
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_status ON order_items(status);

-- Add FK constraints from samples to orders (deferred because samples table is created first)
ALTER TABLE samples ADD CONSTRAINT fk_samples_order
    FOREIGN KEY (order_id) REFERENCES orders(id);
ALTER TABLE samples ADD CONSTRAINT fk_samples_order_item
    FOREIGN KEY (order_item_id) REFERENCES order_items(id);
