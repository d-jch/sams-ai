-- Status field CHECK constraints
ALTER TABLE samples ADD CONSTRAINT chk_sample_status
  CHECK (status IN (
    'draft', 'submitted', 'registered', 'received', 'qc_pending',
    'qc_passed', 'qc_failed', 'in_storage', 'in_prep', 'sequencing',
    'analysis', 'completed', 'archived', 'destroyed', 'returned'
  ));

ALTER TABLE samples ADD CONSTRAINT chk_qc_status
  CHECK (qc_status IN ('pending', 'passed', 'failed'));

ALTER TABLE orders ADD CONSTRAINT chk_order_status
  CHECK (status IN (
    'draft', 'submitted', 'quoted', 'confirmed', 'in_progress', 'completed',
    'cancelled', 'invoiced', 'paid'
  ));

ALTER TABLE orders ADD CONSTRAINT chk_order_priority
  CHECK (priority IN ('low', 'normal', 'high', 'urgent'));

ALTER TABLE order_items ADD CONSTRAINT chk_order_item_status
  CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled'));

-- Numeric range constraints
ALTER TABLE samples ADD CONSTRAINT chk_volume
  CHECK (volume_ul IS NULL OR volume_ul >= 0);

ALTER TABLE samples ADD CONSTRAINT chk_concentration
  CHECK (concentration_ng_ul IS NULL OR concentration_ng_ul >= 0);

ALTER TABLE samples ADD CONSTRAINT chk_mass
  CHECK (mass_ng IS NULL OR mass_ng >= 0);

ALTER TABLE samples ADD CONSTRAINT chk_rin
  CHECK (rin_score IS NULL OR (rin_score >= 0 AND rin_score <= 10));

ALTER TABLE samples ADD CONSTRAINT chk_a260_280
  CHECK (a260_280 IS NULL OR (a260_280 >= 0 AND a260_280 <= 3));

ALTER TABLE samples ADD CONSTRAINT chk_a260_230
  CHECK (a260_230 IS NULL OR (a260_230 >= 0 AND a260_230 <= 3));

-- updated_at auto-update trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_samples_updated_at
  BEFORE UPDATE ON samples
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
