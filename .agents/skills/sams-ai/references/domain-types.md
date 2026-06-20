# SAMS 领域类型参考

来源：`lib/domain/types.ts`

## 样品状态枚举

```typescript
type SampleStatus =
  | "draft" | "submitted" | "registered" | "received"
  | "qc_pending" | "qc_passed" | "qc_failed"
  | "in_storage" | "in_prep" | "sequencing" | "analysis"
  | "completed" | "archived" | "destroyed" | "returned";
```

有效转换在 `lib/domain/sample.ts` 中强制执行。请勿绕过。

## 订单状态枚举

```typescript
type OrderStatus =
  | "draft" | "submitted" | "quoted" | "confirmed"
  | "in_progress" | "completed" | "cancelled"
  | "invoiced" | "paid";
```

## 核心实体

### Sample（样品）

关键字段：`id`（UUID）、`sampleCode`、`barcode`、`status`（SampleStatus）、`customerId`、`orderId`、`parentId`（派生样品）、`sampleTypeId`、`storageLocationId`、QC 字段（`qcStatus`、`qcDate`、`qcBy`、`qcNotes`）、元数据字段（`volumeUl`、`concentrationNgUl`、`a260_280` 等）、`deletedAt`（软删除）、`metadata`（JSONB）。

### SampleWithRelations（带关联的样品）

扩展 Sample，包含可选的关联：`sampleType`、`customer`、`storageLocation`、`parent`、`children`。

### Order（订单）

关键字段：`id`（UUID）、`orderCode`、`customerId`、`status`（OrderStatus）、`priority`、联系信息、`quoteAmount`/`quoteCurrency`、`deliveryAddress`（JSONB）、`deletedAt`、`metadata`。

### OrderWithRelations（带关联的订单）

扩展 Order，包含 `customer` 和 `items`（OrderItem[]）。

### OrderItem（订单项）

关键字段：`id`、`orderId`、`lineNumber`、`serviceType`、`serviceName`、`quantity`、`unitPrice`、`totalPrice`、`sequencingConfig`（JSONB）、`status`。

### Customer（客户）

关键字段：`id`（UUID）、`customerCode`、`name`、`type`、联系信息、`address`（JSONB）、`billingInfo`（JSONB）、`isActive`、`deletedAt`、`metadata`。

### CustomerContact（客户联系人）

通过 `customerId` 关联到客户。有 `isPrimary` 标志。

### CustodyEvent（保管事件）

跟踪样品保管链：`sampleId`、`eventType`、`fromLocationId`、`toLocationId`、`performedBy`、`performedAt`。

### QCResult（QC 结果）

质量控制记录：`sampleId`、`qcType`、`method`、`resultValue`、`passThreshold`、`passFail`。

### StorageLocation（存储位置）

层级结构：`parentId` 用于嵌套。有 `locationCode`、`temperatureC`、`capacity`、`currentCount`、`isOccupied`。

## 分页

```typescript
interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PaginationParams {
  page: number;
  limit: number;
}
```

## 过滤器接口

- `SampleFilter`：扩展 PaginationParams，包含 `status`、`customerId`、`orderId`、`q`（搜索）、`sort`、`order`、日期范围过滤器。
- `OrderFilter`：扩展 PaginationParams，包含 `status`、`customerId`、`priority`、`q`、`sort`、`order`。
- `CustomerFilter`：扩展 PaginationParams，包含 `type`、`isActive`、`q`。

## 领域文件

| 文件 | 函数 |
|------|------|
| `lib/domain/customer.ts` | CRUD、软删除、审计 |
| `lib/domain/order.ts` | CRUD、状态转换、Portal 工作流 |
| `lib/domain/sample.ts` | CRUD、状态转换、保管链、QC |
| `lib/domain/result.ts` | 文件上传/下载、反应管理 |
| `lib/domain/user.ts` | 用户 CRUD、角色分配、软删除/恢复 |

每个文件都有 `rowToXxx()` 映射函数，直接从 `lib/db/query.ts` 调用 `query`/`queryOne`/`execute`。
