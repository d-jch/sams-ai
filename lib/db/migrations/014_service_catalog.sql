CREATE TABLE service_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_code   VARCHAR(64) NOT NULL UNIQUE,
    name_zh         VARCHAR(128) NOT NULL,
    name_en         VARCHAR(128) NOT NULL,
    description     TEXT,
    display_order   INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE services (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id           UUID NOT NULL REFERENCES service_categories(id),
    service_code          VARCHAR(64) NOT NULL UNIQUE,
    name_zh               VARCHAR(255) NOT NULL,
    name_en               VARCHAR(255) NOT NULL,
    short_description     TEXT,
    description           TEXT,
    generation            VARCHAR(32) NOT NULL,
    default_tat_days      INTEGER,
    requires_quote        BOOLEAN NOT NULL DEFAULT false,
    requires_staff_review BOOLEAN NOT NULL DEFAULT false,
    is_portal_visible     BOOLEAN NOT NULL DEFAULT true,
    is_active             BOOLEAN NOT NULL DEFAULT true,
    metadata              JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE service_versions (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id                 UUID NOT NULL REFERENCES services(id),
    version                    VARCHAR(32) NOT NULL,
    status                     VARCHAR(32) NOT NULL DEFAULT 'draft',
    effective_from             DATE,
    effective_to               DATE,
    sop_code                   VARCHAR(64),
    default_order_item_status  VARCHAR(32) NOT NULL DEFAULT 'pending',
    default_lab_workflow       JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by                 UUID REFERENCES users(id),
    approved_by                UUID REFERENCES users(id),
    approved_at                TIMESTAMPTZ,
    metadata                   JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (service_id, version),
    CHECK (status IN ('draft', 'active', 'retired'))
);

CREATE UNIQUE INDEX idx_service_versions_one_active
    ON service_versions(service_id)
    WHERE status = 'active';

CREATE INDEX idx_services_category ON services(category_id);
CREATE INDEX idx_services_portal ON services(is_portal_visible, is_active);
CREATE INDEX idx_service_versions_service ON service_versions(service_id);

CREATE TABLE service_requirements (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_version_id       UUID NOT NULL REFERENCES service_versions(id),
    sample_type              VARCHAR(64) NOT NULL,
    min_volume_ul            NUMERIC(10,2),
    min_concentration        NUMERIC(10,2),
    concentration_unit       VARCHAR(32),
    min_mass_ng              NUMERIC(12,2),
    purity_requirements      JSONB NOT NULL DEFAULT '{}'::jsonb,
    container_requirements   JSONB NOT NULL DEFAULT '{}'::jsonb,
    shipping_requirements    JSONB NOT NULL DEFAULT '{}'::jsonb,
    primer_requirements      JSONB NOT NULL DEFAULT '{}'::jsonb,
    acceptance_policy        JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE service_form_schemas (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_version_id    UUID NOT NULL REFERENCES service_versions(id),
    schema_version        VARCHAR(32) NOT NULL DEFAULT '1.0',
    form_schema           JSONB NOT NULL DEFAULT '{}'::jsonb,
    ui_schema             JSONB NOT NULL DEFAULT '{}'::jsonb,
    bulk_template_schema  JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_rules      JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (service_version_id, schema_version)
);

CREATE TABLE service_result_schemas (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_version_id    UUID NOT NULL REFERENCES service_versions(id),
    result_package_code   VARCHAR(64) NOT NULL,
    expected_files        JSONB NOT NULL DEFAULT '[]'::jsonb,
    qc_metrics_schema     JSONB NOT NULL DEFAULT '{}'::jsonb,
    release_policy        JSONB NOT NULL DEFAULT '{}'::jsonb,
    retention_policy      JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (service_version_id, result_package_code)
);

CREATE TABLE service_pricing_rules (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_version_id    UUID NOT NULL REFERENCES service_versions(id),
    currency              VARCHAR(3) NOT NULL DEFAULT 'CNY',
    pricing_model         VARCHAR(64) NOT NULL,
    base_price            NUMERIC(12,2),
    unit_price            NUMERIC(12,2),
    unit_name             VARCHAR(64),
    rush_surcharge_rules  JSONB NOT NULL DEFAULT '{}'::jsonb,
    discount_rules        JSONB NOT NULL DEFAULT '{}'::jsonb,
    valid_from            DATE,
    valid_to              DATE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE order_items ADD COLUMN service_id UUID REFERENCES services(id);
ALTER TABLE order_items ADD COLUMN service_version_id UUID REFERENCES service_versions(id);
ALTER TABLE order_items ADD COLUMN service_code VARCHAR(64);

CREATE INDEX idx_order_items_service ON order_items(service_id);
CREATE INDEX idx_order_items_service_version ON order_items(service_version_id);
CREATE INDEX idx_order_items_service_code ON order_items(service_code);

INSERT INTO service_categories (
    category_code, name_zh, name_en, description, display_order, metadata
) VALUES
    ('sanger', '一代测序', 'Sanger sequencing', '适用于质粒、PCR 产物和常规一代测序反应。', 10, '{"generation":"sanger"}'::jsonb),
    ('ngs_short_read', '二代短读长测序', 'NGS short-read sequencing', '适用于扩增子、WGS、WES、RNA-seq、宏基因组和 16S/ITS。', 20, '{"generation":"ngs"}'::jsonb),
    ('long_read', '三代长读长测序', 'Long-read sequencing', '适用于 Nanopore、PacBio 和长读长定制项目。', 30, '{"generation":"long_read"}'::jsonb),
    ('custom_project', '定制项目', 'Custom sequencing project', '适用于非标准样品、联合分析和方法开发。', 40, '{"generation":"custom"}'::jsonb)
ON CONFLICT (category_code) DO UPDATE SET
    name_zh = EXCLUDED.name_zh,
    name_en = EXCLUDED.name_en,
    description = EXCLUDED.description,
    display_order = EXCLUDED.display_order,
    metadata = EXCLUDED.metadata,
    updated_at = now();

WITH inserted_services AS (
    INSERT INTO services (
        category_id, service_code, name_zh, name_en, short_description,
        description, generation, default_tat_days, requires_quote,
        requires_staff_review, metadata
    )
    SELECT c.id, v.service_code, v.name_zh, v.name_en, v.short_description,
           v.description, v.generation, v.default_tat_days, v.requires_quote,
           v.requires_staff_review, v.metadata::jsonb
    FROM (
        VALUES
            ('sanger', 'sanger_sequencing', 'Sanger 测序', 'Sanger sequencing', '标准一代测序，支持通用或自定义引物。', '适用于质粒、菌液、PCR 产物等常规一代测序需求。', 'sanger', 2, false, false, '{"tags":["MVP","first_generation"]}'),
            ('sanger', 'plasmid_sequencing', '质粒测序', 'Plasmid sequencing', '面向质粒模板的一代测序服务。', '适用于质粒构建验证、插入片段确认和常规载体验证。', 'sanger', 2, false, false, '{"tags":["MVP","plasmid"]}'),
            ('sanger', 'pcr_product_sequencing', 'PCR 产物测序', 'PCR product sequencing', '面向 PCR 产物的一代测序服务。', '适用于扩增产物序列确认和片段验证。', 'sanger', 2, false, false, '{"tags":["MVP","pcr"]}'),
            ('ngs_short_read', 'amplicon_sequencing', '扩增子测序', 'Amplicon sequencing', '面向目标区域扩增子的二代测序服务。', '适用于 16S/ITS、靶向扩增子和小 panel 的测序需求。', 'ngs', 10, true, true, '{"tags":["MVP","ngs"]}')
    ) AS v(category_code, service_code, name_zh, name_en, short_description, description, generation, default_tat_days, requires_quote, requires_staff_review, metadata)
    JOIN service_categories c ON c.category_code = v.category_code
    ON CONFLICT (service_code) DO UPDATE SET
        category_id = EXCLUDED.category_id,
        name_zh = EXCLUDED.name_zh,
        name_en = EXCLUDED.name_en,
        short_description = EXCLUDED.short_description,
        description = EXCLUDED.description,
        generation = EXCLUDED.generation,
        default_tat_days = EXCLUDED.default_tat_days,
        requires_quote = EXCLUDED.requires_quote,
        requires_staff_review = EXCLUDED.requires_staff_review,
        metadata = EXCLUDED.metadata,
        updated_at = now()
    RETURNING id, service_code
), all_services AS (
    SELECT id, service_code FROM inserted_services
    UNION
    SELECT id, service_code FROM services
    WHERE service_code IN (
        'sanger_sequencing',
        'plasmid_sequencing',
        'pcr_product_sequencing',
        'amplicon_sequencing'
    )
), inserted_versions AS (
    INSERT INTO service_versions (
        service_id, version, status, effective_from, sop_code,
        default_lab_workflow, metadata, approved_at
    )
    SELECT id, '2026.1', 'active', CURRENT_DATE, service_code || '_SOP_2026_1',
           CASE
             WHEN service_code IN ('sanger_sequencing', 'plasmid_sequencing', 'pcr_product_sequencing')
               THEN '{"queues":["sample_receiving","qc","sequencing","result_release"]}'::jsonb
             ELSE '{"queues":["sample_receiving","qc","prep","sequencing","analysis","result_release"]}'::jsonb
           END,
           '{"seeded":true}'::jsonb,
           now()
    FROM all_services
    ON CONFLICT (service_id, version) DO UPDATE SET
        status = EXCLUDED.status,
        effective_from = EXCLUDED.effective_from,
        sop_code = EXCLUDED.sop_code,
        default_lab_workflow = EXCLUDED.default_lab_workflow,
        metadata = EXCLUDED.metadata,
        approved_at = EXCLUDED.approved_at,
        updated_at = now()
    RETURNING id, service_id
), active_versions AS (
    SELECT sv.id, s.service_code
    FROM service_versions sv
    JOIN services s ON s.id = sv.service_id
    WHERE s.service_code IN (
        'sanger_sequencing',
        'plasmid_sequencing',
        'pcr_product_sequencing',
        'amplicon_sequencing'
    )
      AND sv.version = '2026.1'
)
INSERT INTO service_requirements (
    service_version_id, sample_type, min_volume_ul, min_concentration,
    concentration_unit, min_mass_ng, purity_requirements,
    container_requirements, shipping_requirements, primer_requirements,
    acceptance_policy
)
SELECT id,
       CASE WHEN service_code = 'amplicon_sequencing' THEN 'amplicon_library' ELSE 'dna' END,
       CASE WHEN service_code = 'amplicon_sequencing' THEN 20 ELSE 10 END,
       CASE WHEN service_code = 'amplicon_sequencing' THEN 5 ELSE 20 END,
       'ng/uL',
       CASE WHEN service_code = 'amplicon_sequencing' THEN 100 ELSE 200 END,
       '{"a260_280":"1.8-2.0","a260_230":">1.5"}'::jsonb,
       '{"accepted":["tube","96_well_plate"],"barcode_required":true}'::jsonb,
       '{"temperature":"room_temperature_or_cold_pack"}'::jsonb,
       CASE WHEN service_code IN ('sanger_sequencing','plasmid_sequencing','pcr_product_sequencing')
         THEN '{"primer_required":true,"custom_primer_supported":true}'::jsonb
         ELSE '{}'::jsonb
       END,
       '{"on_fail":["retest","request_resubmission","reject"]}'::jsonb
FROM active_versions
ON CONFLICT DO NOTHING;

WITH active_versions AS (
    SELECT sv.id, s.service_code
    FROM service_versions sv
    JOIN services s ON s.id = sv.service_id
    WHERE s.service_code IN (
        'sanger_sequencing',
        'plasmid_sequencing',
        'pcr_product_sequencing',
        'amplicon_sequencing'
    )
      AND sv.version = '2026.1'
)
INSERT INTO service_result_schemas (
    service_version_id, result_package_code, expected_files,
    qc_metrics_schema, release_policy, retention_policy
)
SELECT id,
       service_code || '_standard',
       CASE WHEN service_code = 'amplicon_sequencing'
         THEN '[{"type":"fastq","required":true},{"type":"qc_report","required":true},{"type":"analysis_report","required":true}]'::jsonb
         ELSE '[{"type":"ab1","required":true},{"type":"sequence","required":true},{"type":"qc_summary","required":true}]'::jsonb
       END,
       CASE WHEN service_code = 'amplicon_sequencing'
         THEN '{"q30":{"unit":"percent","min":80},"reads":{"unit":"count","min":10000}}'::jsonb
         ELSE '{"qv20":{"unit":"bp","min":500},"signal_strength":{"unit":"relative","min":1}}'::jsonb
       END,
       '{"requires_staff_review":true,"auto_release":false}'::jsonb,
       '{"raw_days":365,"released_days":1825}'::jsonb
FROM active_versions
ON CONFLICT DO NOTHING;

WITH active_versions AS (
    SELECT sv.id, s.service_code
    FROM service_versions sv
    JOIN services s ON s.id = sv.service_id
    WHERE s.service_code IN (
        'sanger_sequencing',
        'plasmid_sequencing',
        'pcr_product_sequencing',
        'amplicon_sequencing'
    )
      AND sv.version = '2026.1'
)
INSERT INTO service_pricing_rules (
    service_version_id, currency, pricing_model, base_price,
    unit_price, unit_name, rush_surcharge_rules, discount_rules, valid_from
)
SELECT id,
       'CNY',
       CASE WHEN service_code = 'amplicon_sequencing' THEN 'custom_quote' ELSE 'per_reaction' END,
       CASE WHEN service_code = 'amplicon_sequencing' THEN NULL ELSE 0 END,
       CASE WHEN service_code = 'amplicon_sequencing' THEN NULL ELSE 25 END,
       CASE WHEN service_code = 'amplicon_sequencing' THEN NULL ELSE 'reaction' END,
       '{"same_day":1.5,"next_day":1.2}'::jsonb,
       '{"bulk_reactions":[{"min":96,"discount":0.9},{"min":384,"discount":0.85}]}'::jsonb,
       CURRENT_DATE
FROM active_versions;
