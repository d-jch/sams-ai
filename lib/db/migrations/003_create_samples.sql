CREATE TABLE sample_types (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(64) NOT NULL UNIQUE,
    category        VARCHAR(32) NOT NULL,
    description     TEXT
);

INSERT INTO sample_types (name, category, description) VALUES
    ('blood', 'biological', 'Whole blood sample'),
    ('tissue', 'biological', 'Tissue sample'),
    ('plasma', 'biological', 'Plasma sample'),
    ('dna', 'extracted', 'Extracted DNA'),
    ('rna', 'extracted', 'Extracted RNA'),
    ('protein', 'extracted', 'Extracted protein'),
    ('library', 'prepared', 'Sequencing library'),
    ('pool', 'prepared', 'Pooled libraries');

CREATE TABLE storage_locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_code   VARCHAR(64) NOT NULL UNIQUE,
    name            VARCHAR(128) NOT NULL,
    location_type   VARCHAR(32) NOT NULL,
    parent_id       UUID REFERENCES storage_locations(id),
    temperature_c   NUMERIC(5,1),
    capacity        INTEGER,
    current_count   INTEGER NOT NULL DEFAULT 0,
    is_occupied     BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_storage_locations_parent ON storage_locations(parent_id);
CREATE INDEX idx_storage_locations_code ON storage_locations(location_code);

CREATE TABLE samples (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sample_code         VARCHAR(64) NOT NULL UNIQUE,
    barcode             VARCHAR(128) NOT NULL UNIQUE,
    barcode_type        VARCHAR(16) NOT NULL DEFAULT 'code128',
    sample_type_id      INTEGER NOT NULL REFERENCES sample_types(id),
    sample_name         VARCHAR(255),
    organism            VARCHAR(128),
    status              VARCHAR(32) NOT NULL DEFAULT 'registered',
    parent_id           UUID REFERENCES samples(id),
    relationship_type   VARCHAR(32),
    order_id            UUID,
    order_item_id       UUID,
    customer_id         UUID NOT NULL REFERENCES customers(id),
    collection_date     DATE,
    collection_site     VARCHAR(128),
    received_date       TIMESTAMPTZ,
    received_by         UUID REFERENCES users(id),
    volume_ul           NUMERIC(10,2),
    concentration_ng_ul NUMERIC(10,2),
    mass_ng             NUMERIC(10,2),
    a260_280            NUMERIC(4,2),
    a260_230            NUMERIC(4,2),
    rin_score           NUMERIC(3,1),
    integrity_status    VARCHAR(16),
    storage_location_id UUID REFERENCES storage_locations(id),
    storage_condition   VARCHAR(32),
    storage_date        TIMESTAMPTZ,
    qc_status           VARCHAR(16) DEFAULT 'pending',
    qc_date             TIMESTAMPTZ,
    qc_by               UUID REFERENCES users(id),
    qc_notes            TEXT,
    expiry_date         DATE,
    disposed_date       TIMESTAMPTZ,
    disposed_by         UUID REFERENCES users(id),
    disposal_method     VARCHAR(64),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by          UUID NOT NULL REFERENCES users(id),
    updated_by          UUID NOT NULL REFERENCES users(id),
    deleted_at          TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_samples_barcode ON samples(barcode);
CREATE INDEX idx_samples_code ON samples(sample_code);
CREATE INDEX idx_samples_status ON samples(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_samples_customer ON samples(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_samples_order ON samples(order_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_samples_parent ON samples(parent_id);
CREATE INDEX idx_samples_storage ON samples(storage_location_id);
CREATE INDEX idx_samples_metadata ON samples USING gin(metadata);

CREATE TABLE sample_custody_events (
    id              BIGSERIAL PRIMARY KEY,
    sample_id       UUID NOT NULL REFERENCES samples(id),
    event_type      VARCHAR(32) NOT NULL,
    from_location   UUID REFERENCES storage_locations(id),
    to_location     UUID REFERENCES storage_locations(id),
    performed_by    UUID NOT NULL REFERENCES users(id),
    performed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes           TEXT,
    metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_custody_sample ON sample_custody_events(sample_id, performed_at);

CREATE TABLE sample_qc_results (
    id              BIGSERIAL PRIMARY KEY,
    sample_id       UUID NOT NULL REFERENCES samples(id),
    qc_type         VARCHAR(32) NOT NULL,
    method          VARCHAR(64),
    result_value    NUMERIC,
    result_unit     VARCHAR(16),
    pass_threshold  NUMERIC,
    pass_fail       VARCHAR(8),
    performed_by    UUID NOT NULL REFERENCES users(id),
    performed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes           TEXT,
    metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_qc_sample ON sample_qc_results(sample_id, performed_at);
