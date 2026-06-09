ALTER TABLE orders ALTER COLUMN order_date DROP NOT NULL;

ALTER TABLE samples DROP CONSTRAINT IF EXISTS chk_sample_status;
ALTER TABLE samples ADD CONSTRAINT chk_sample_status
  CHECK (status IN (
    'draft', 'submitted', 'registered', 'received', 'qc_pending',
    'qc_passed', 'qc_failed', 'in_storage', 'in_prep', 'sequencing',
    'analysis', 'completed', 'archived', 'destroyed', 'returned'
  ));

ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_order_status;
ALTER TABLE orders ADD CONSTRAINT chk_order_status
  CHECK (status IN (
    'draft', 'submitted', 'quoted', 'confirmed', 'in_progress', 'completed',
    'cancelled', 'invoiced', 'paid'
  ));
