ALTER TABLE customers
  ADD COLUMN user_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX idx_customers_user_id ON customers(user_id) WHERE user_id IS NOT NULL;
