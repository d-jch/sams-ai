ALTER TABLE service_requirements
  ADD CONSTRAINT uq_service_requirements_version_sample
  UNIQUE (service_version_id, sample_type);

ALTER TABLE service_pricing_rules
  ADD CONSTRAINT uq_service_pricing_rules_version_model_unit
  UNIQUE (service_version_id, pricing_model, unit_name);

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
ON CONFLICT (service_version_id, sample_type) DO UPDATE SET
    min_volume_ul = EXCLUDED.min_volume_ul,
    min_concentration = EXCLUDED.min_concentration,
    concentration_unit = EXCLUDED.concentration_unit,
    min_mass_ng = EXCLUDED.min_mass_ng,
    purity_requirements = EXCLUDED.purity_requirements,
    container_requirements = EXCLUDED.container_requirements,
    shipping_requirements = EXCLUDED.shipping_requirements,
    primer_requirements = EXCLUDED.primer_requirements,
    acceptance_policy = EXCLUDED.acceptance_policy;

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
INSERT INTO service_form_schemas (
    service_version_id, schema_version, form_schema, ui_schema,
    bulk_template_schema, validation_rules
)
SELECT id,
       '1.0',
       CASE WHEN service_code = 'amplicon_sequencing'
         THEN '{"fields":[{"name":"projectName","type":"text","required":true},{"name":"sampleName","type":"text","required":true},{"name":"targetRegion","type":"select","required":true,"options":["16S","ITS","custom"]},{"name":"analysisRequirement","type":"textarea","required":false}]}'::jsonb
         ELSE '{"fields":[{"name":"sampleName","type":"text","required":true,"pattern":"[A-Za-z0-9._-]{1,64}"},{"name":"templateType","type":"select","required":true,"options":["菌样","质粒","PCR产物"]},{"name":"sequencingRequirement","type":"select","required":true,"options":["单向","双向"]},{"name":"primerType","type":"select","required":true,"options":["通用","自定义"]},{"name":"primerName","type":"text","required":true}]}'::jsonb
       END,
       '{"layout":"sections","density":"compact"}'::jsonb,
       '{"format":"xlsx","maxRows":500}'::jsonb,
       '{"rejectUnknownFields":true}'::jsonb
FROM active_versions
ON CONFLICT (service_version_id, schema_version) DO UPDATE SET
    form_schema = EXCLUDED.form_schema,
    ui_schema = EXCLUDED.ui_schema,
    bulk_template_schema = EXCLUDED.bulk_template_schema,
    validation_rules = EXCLUDED.validation_rules;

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
ON CONFLICT (service_version_id, result_package_code) DO UPDATE SET
    expected_files = EXCLUDED.expected_files,
    qc_metrics_schema = EXCLUDED.qc_metrics_schema,
    release_policy = EXCLUDED.release_policy,
    retention_policy = EXCLUDED.retention_policy;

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
FROM active_versions
ON CONFLICT (service_version_id, pricing_model, unit_name) DO UPDATE SET
    currency = EXCLUDED.currency,
    base_price = EXCLUDED.base_price,
    unit_price = EXCLUDED.unit_price,
    rush_surcharge_rules = EXCLUDED.rush_surcharge_rules,
    discount_rules = EXCLUDED.discount_rules,
    valid_from = EXCLUDED.valid_from;
