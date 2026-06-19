-- 012_reaction_results.sql
-- Create order_item_reactions and result_files tables for sequencing result delivery.

CREATE TABLE order_item_reactions (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_item_id           UUID NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
    reaction_index          INTEGER NOT NULL,
    sample_name             VARCHAR(64) NOT NULL,
    primer_name             VARCHAR(128) NOT NULL,
    template_type           VARCHAR(32),
    sequencing_requirement  VARCHAR(32),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (order_item_id, reaction_index)
);

CREATE INDEX idx_oir_order_item ON order_item_reactions(order_item_id);

CREATE TABLE result_files (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reaction_id         UUID NOT NULL REFERENCES order_item_reactions(id) ON DELETE RESTRICT,
    order_id            UUID NOT NULL REFERENCES orders(id),
    file_kind           VARCHAR(16) NOT NULL,
    original_filename   VARCHAR(255) NOT NULL,
    storage_provider    VARCHAR(16) NOT NULL,
    storage_bucket      VARCHAR(128),
    storage_key         VARCHAR(512) NOT NULL,
    mime_type           VARCHAR(128) NOT NULL,
    file_size_bytes     BIGINT NOT NULL,
    checksum_sha256     VARCHAR(64) NOT NULL,
    uploaded_by         UUID NOT NULL REFERENCES users(id),
    uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ,
    deleted_by          UUID REFERENCES users(id),
    notes               TEXT,
    metadata            JSONB DEFAULT '{}'::jsonb,
    CONSTRAINT chk_result_file_kind CHECK (file_kind IN ('ab1', 'seq', 'fasta', 'pdf', 'txt', 'zip', 'qc_report'))
);

CREATE INDEX idx_result_files_reaction ON result_files(reaction_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_result_files_order ON result_files(order_id) WHERE deleted_at IS NULL;

-- Backfill: create order_item_reactions rows for existing order_items that have sequencing_config.
-- Does NOT write reactionId back into JSONB — the relational table is the source of truth.
DO $$
DECLARE
    item_rec RECORD;
    reaction JSONB;
    idx INTEGER;
BEGIN
    FOR item_rec IN
        SELECT id, sequencing_config
        FROM order_items
        WHERE sequencing_config IS NOT NULL
          AND sequencing_config ? 'reactions'
    LOOP
        idx := 0;
        FOR reaction IN SELECT * FROM jsonb_array_elements(item_rec.sequencing_config->'reactions')
        LOOP
            INSERT INTO order_item_reactions (order_item_id, reaction_index, sample_name, primer_name, template_type, sequencing_requirement)
            VALUES (
                item_rec.id,
                idx,
                COALESCE(reaction->>'sampleName', ''),
                COALESCE(reaction->>'primerName', ''),
                reaction->>'templateType',
                reaction->>'sequencingRequirement'
            )
            ON CONFLICT (order_item_id, reaction_index) DO NOTHING;
            idx := idx + 1;
        END LOOP;
    END LOOP;
END;
$$;
