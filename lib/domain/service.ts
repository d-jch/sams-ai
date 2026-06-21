import { NotFoundError } from "../errors.ts";
import { query, queryOne } from "../db/query.ts";
import type {
  SequencingService,
  ServiceCategory,
  ServicePricingRule,
  ServiceRequirement,
  ServiceResultSchema,
  ServiceVersion,
} from "./types.ts";

// deno-lint-ignore no-explicit-any
function rowToCategory(row: any): ServiceCategory {
  return {
    id: row.category_id ?? row.id,
    categoryCode: row.category_code,
    nameZh: row.category_name_zh ?? row.name_zh,
    nameEn: row.category_name_en ?? row.name_en,
    description: row.category_description ?? row.description,
    displayOrder: row.category_display_order ?? row.display_order,
    isActive: row.category_is_active ?? row.is_active,
    metadata: row.category_metadata ?? row.metadata ?? {},
  };
}

// deno-lint-ignore no-explicit-any
function rowToVersion(row: any): ServiceVersion | null {
  if (!row.version_id) return null;
  return {
    id: row.version_id,
    serviceId: row.id,
    version: row.version,
    status: row.version_status,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    sopCode: row.sop_code,
    defaultOrderItemStatus: row.default_order_item_status,
    defaultLabWorkflow: row.default_lab_workflow ?? {},
    metadata: row.version_metadata ?? {},
  };
}

// deno-lint-ignore no-explicit-any
function rowToService(row: any): SequencingService {
  return {
    id: row.id,
    categoryId: row.category_id,
    serviceCode: row.service_code,
    nameZh: row.name_zh,
    nameEn: row.name_en,
    shortDescription: row.short_description,
    description: row.description,
    generation: row.generation,
    defaultTatDays: row.default_tat_days,
    requiresQuote: row.requires_quote,
    requiresStaffReview: row.requires_staff_review,
    isPortalVisible: row.is_portal_visible,
    isActive: row.is_active,
    metadata: row.metadata ?? {},
    category: row.category_code ? rowToCategory(row) : undefined,
    activeVersion: rowToVersion(row),
  };
}

// deno-lint-ignore no-explicit-any
function rowToRequirement(row: any): ServiceRequirement {
  return {
    id: row.id,
    serviceVersionId: row.service_version_id,
    sampleType: row.sample_type,
    minVolumeUl: row.min_volume_ul === null ? null : Number(row.min_volume_ul),
    minConcentration: row.min_concentration === null
      ? null
      : Number(row.min_concentration),
    concentrationUnit: row.concentration_unit,
    minMassNg: row.min_mass_ng === null ? null : Number(row.min_mass_ng),
    purityRequirements: row.purity_requirements ?? {},
    containerRequirements: row.container_requirements ?? {},
    shippingRequirements: row.shipping_requirements ?? {},
    primerRequirements: row.primer_requirements ?? {},
    acceptancePolicy: row.acceptance_policy ?? {},
  };
}

// deno-lint-ignore no-explicit-any
function rowToResultSchema(row: any): ServiceResultSchema {
  return {
    id: row.id,
    serviceVersionId: row.service_version_id,
    resultPackageCode: row.result_package_code,
    expectedFiles: row.expected_files ?? [],
    qcMetricsSchema: row.qc_metrics_schema ?? {},
    releasePolicy: row.release_policy ?? {},
    retentionPolicy: row.retention_policy ?? {},
  };
}

// deno-lint-ignore no-explicit-any
function rowToPricingRule(row: any): ServicePricingRule {
  return {
    id: row.id,
    serviceVersionId: row.service_version_id,
    currency: row.currency,
    pricingModel: row.pricing_model,
    basePrice: row.base_price === null ? null : Number(row.base_price),
    unitPrice: row.unit_price === null ? null : Number(row.unit_price),
    unitName: row.unit_name,
    rushSurchargeRules: row.rush_surcharge_rules ?? {},
    discountRules: row.discount_rules ?? {},
    validFrom: row.valid_from,
    validTo: row.valid_to,
  };
}

async function enrichServiceDetails(
  service: SequencingService,
): Promise<SequencingService> {
  const versionId = service.activeVersion?.id;
  if (!versionId) return service;

  const [requirements, resultSchemas, pricingRules] = await Promise.all([
    query<Record<string, unknown>>`
      SELECT * FROM service_requirements
      WHERE service_version_id = ${versionId}
      ORDER BY sample_type
    `,
    query<Record<string, unknown>>`
      SELECT * FROM service_result_schemas
      WHERE service_version_id = ${versionId}
      ORDER BY result_package_code
    `,
    query<Record<string, unknown>>`
      SELECT * FROM service_pricing_rules
      WHERE service_version_id = ${versionId}
      ORDER BY valid_from DESC NULLS LAST, created_at DESC
    `,
  ]);

  return {
    ...service,
    requirements: requirements.map(rowToRequirement),
    resultSchemas: resultSchemas.map(rowToResultSchema),
    pricingRules: pricingRules.map(rowToPricingRule),
  };
}

const SERVICE_SELECT = `
  SELECT
    s.*,
    c.category_code,
    c.name_zh AS category_name_zh,
    c.name_en AS category_name_en,
    c.description AS category_description,
    c.display_order AS category_display_order,
    c.is_active AS category_is_active,
    c.metadata AS category_metadata,
    sv.id AS version_id,
    sv.version,
    sv.status AS version_status,
    sv.effective_from,
    sv.effective_to,
    sv.sop_code,
    sv.default_order_item_status,
    sv.default_lab_workflow,
    sv.metadata AS version_metadata
  FROM services s
  JOIN service_categories c ON c.id = s.category_id
  LEFT JOIN service_versions sv
    ON sv.service_id = s.id
   AND sv.status = 'active'
`;

export async function listPortalServices(
  filter: { generation?: string; categoryCode?: string } = {},
): Promise<SequencingService[]> {
  const conditions = [
    "s.is_active = true",
    "s.is_portal_visible = true",
    "c.is_active = true",
  ];
  const args: unknown[] = [];
  let idx = 1;

  if (filter.generation) {
    conditions.push(`s.generation = $${idx++}`);
    args.push(filter.generation);
  }

  if (filter.categoryCode) {
    conditions.push(`c.category_code = $${idx++}`);
    args.push(filter.categoryCode);
  }

  const rows = await query<Record<string, unknown>>(
    `${SERVICE_SELECT}
     WHERE ${conditions.join(" AND ")}
     ORDER BY c.display_order, s.default_tat_days NULLS LAST, s.name_zh`,
    ...args,
  );

  return rows.map(rowToService);
}

export async function getPortalServiceByCode(
  serviceCode: string,
): Promise<SequencingService> {
  const row = await queryOne<Record<string, unknown>>(
    `${SERVICE_SELECT}
     WHERE s.service_code = $1
       AND s.is_active = true
       AND s.is_portal_visible = true
       AND c.is_active = true`,
    serviceCode,
  );
  if (!row) throw new NotFoundError("Service", serviceCode);
  return await enrichServiceDetails(rowToService(row));
}

export async function getActiveServiceVersionByCode(
  serviceCode: string,
): Promise<{ serviceId: string; serviceVersionId: string } | null> {
  return await queryOne<{ serviceId: string; serviceVersionId: string }>`
    SELECT s.id AS "serviceId", sv.id AS "serviceVersionId"
    FROM services s
    JOIN service_versions sv ON sv.service_id = s.id
    WHERE s.service_code = ${serviceCode}
      AND s.is_active = true
      AND sv.status = 'active'
    LIMIT 1
  `;
}
