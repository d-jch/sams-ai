export type SampleStatus =
  | "draft"
  | "submitted"
  | "registered"
  | "received"
  | "qc_pending"
  | "qc_passed"
  | "qc_failed"
  | "in_storage"
  | "in_prep"
  | "sequencing"
  | "analysis"
  | "completed"
  | "archived"
  | "destroyed"
  | "returned";

export type OrderStatus =
  | "draft"
  | "submitted"
  | "quoted"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "invoiced"
  | "paid";

export interface Sample {
  id: string;
  sampleCode: string;
  barcode: string;
  barcodeType: string;
  sampleTypeId: number;
  sampleName: string | null;
  organism: string | null;
  status: SampleStatus;
  parentId: string | null;
  relationshipType: string | null;
  orderId: string | null;
  orderItemId: string | null;
  customerId: string;
  collectionDate: string | null;
  collectionSite: string | null;
  receivedDate: string | null;
  receivedBy: string | null;
  volumeUl: number | null;
  concentrationNgUl: number | null;
  massNg: number | null;
  a260_280: number | null;
  a260_230: number | null;
  rinScore: number | null;
  integrityStatus: string | null;
  storageLocationId: string | null;
  storageCondition: string | null;
  storageDate: string | null;
  qcStatus: string;
  qcDate: string | null;
  qcBy: string | null;
  qcNotes: string | null;
  expiryDate: string | null;
  disposedDate: string | null;
  disposedBy: string | null;
  disposalMethod: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}

export interface SampleWithRelations extends Sample {
  sampleType?: { id: number; name: string; category: string };
  customer?: {
    id: string;
    name: string;
    customerCode: string;
    contactName: string | null;
  };
  storageLocation?: { id: string; locationCode: string; name: string };
  parent?: { id: string; sampleCode: string; barcode: string };
  children?: Sample[];
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  status: OrderStatus;
  orderDate: string | null;
  dueDate: string | null;
  completedDate: string | null;
  quoteAmount: number | null;
  quoteCurrency: string;
  quoteNotes: string | null;
  quoteValidUntil: string | null;
  priority: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  deliveryMethod: string | null;
  deliveryAddress: Record<string, unknown> | null;
  trackingNumber: string | null;
  notes: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}

export interface OrderWithRelations extends Order {
  customer?: {
    id: string;
    name: string;
    customerCode: string;
    contactName: string | null;
  };
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  lineNumber: number;
  serviceId?: string | null;
  serviceVersionId?: string | null;
  serviceCode?: string | null;
  serviceType: string;
  serviceName: string;
  description: string | null;
  quantity: number;
  unitPrice: number | null;
  totalPrice: number | null;
  currency: string;
  sequencingConfig: Record<string, unknown> | null;
  status: string;
  dueDate: string | null;
  completedDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  customerCode: string;
  name: string;
  type: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: Record<string, unknown> | null;
  billingInfo: Record<string, unknown> | null;
  contractType: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}

export interface CustomerContact {
  id: string;
  customerId: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustodyEvent {
  id: number;
  sampleId: string;
  eventType: string;
  fromLocationId: string | null;
  toLocationId: string | null;
  performedBy: string;
  performedAt: string;
  notes: string | null;
  metadata: Record<string, unknown>;
}

export interface QCResult {
  id: number;
  sampleId: string;
  qcType: string;
  method: string | null;
  resultValue: number | null;
  resultUnit: string | null;
  passThreshold: number | null;
  passFail: string | null;
  performedBy: string;
  performedAt: string;
  notes: string | null;
  metadata: Record<string, unknown>;
}

export interface StorageLocation {
  id: string;
  locationCode: string;
  name: string;
  locationType: string;
  parentId: string | null;
  temperatureC: number | null;
  capacity: number | null;
  currentCount: number;
  isOccupied: boolean;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface SampleFilter extends PaginationParams {
  status?: string;
  customerId?: string;
  orderId?: string;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
  createdAfter?: string;
  createdBefore?: string;
}

export interface OrderFilter extends PaginationParams {
  status?: string;
  customerId?: string;
  priority?: string;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export interface CustomerFilter extends PaginationParams {
  type?: string;
  isActive?: boolean;
  q?: string;
}

export interface ServiceCategory {
  id: string;
  categoryCode: string;
  nameZh: string;
  nameEn: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  metadata: Record<string, unknown>;
}

export interface ServiceVersion {
  id: string;
  serviceId: string;
  version: string;
  status: "draft" | "active" | "retired";
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sopCode: string | null;
  defaultOrderItemStatus: string;
  defaultLabWorkflow: Record<string, unknown>;
  metadata: Record<string, unknown>;
}

export interface SequencingService {
  id: string;
  categoryId: string;
  serviceCode: string;
  nameZh: string;
  nameEn: string;
  shortDescription: string | null;
  description: string | null;
  generation: string;
  defaultTatDays: number | null;
  requiresQuote: boolean;
  requiresStaffReview: boolean;
  isPortalVisible: boolean;
  isActive: boolean;
  metadata: Record<string, unknown>;
  category?: ServiceCategory;
  activeVersion?: ServiceVersion | null;
  requirements?: ServiceRequirement[];
  resultSchemas?: ServiceResultSchema[];
  pricingRules?: ServicePricingRule[];
}

export interface ServiceRequirement {
  id: string;
  serviceVersionId: string;
  sampleType: string;
  minVolumeUl: number | null;
  minConcentration: number | null;
  concentrationUnit: string | null;
  minMassNg: number | null;
  purityRequirements: Record<string, unknown>;
  containerRequirements: Record<string, unknown>;
  shippingRequirements: Record<string, unknown>;
  primerRequirements: Record<string, unknown>;
  acceptancePolicy: Record<string, unknown>;
}

export interface ServiceResultSchema {
  id: string;
  serviceVersionId: string;
  resultPackageCode: string;
  expectedFiles: Record<string, unknown>[];
  qcMetricsSchema: Record<string, unknown>;
  releasePolicy: Record<string, unknown>;
  retentionPolicy: Record<string, unknown>;
}

export interface ServicePricingRule {
  id: string;
  serviceVersionId: string;
  currency: string;
  pricingModel: string;
  basePrice: number | null;
  unitPrice: number | null;
  unitName: string | null;
  rushSurchargeRules: Record<string, unknown>;
  discountRules: Record<string, unknown>;
  validFrom: string | null;
  validTo: string | null;
}
