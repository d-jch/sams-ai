import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { getPortalServiceByCode } from "../../../lib/domain/service.ts";

function formatRequirementValue(value: number | null, unit?: string | null) {
  if (value === null) return "未设置";
  return unit ? `${value} ${unit}` : String(value);
}

export const handler = define.handlers({
  async GET(ctx) {
    const service = await getPortalServiceByCode(ctx.params.serviceCode);
    return page({ service });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const service = data.service;
  const version = service.activeVersion;
  const requirements = service.requirements ?? [];
  const resultSchemas = service.resultSchemas ?? [];
  const pricingRules = service.pricingRules ?? [];

  return (
    <>
      <Head>
        <title>{service.nameZh} - SAMS</title>
      </Head>
      <div class="space-y-6">
        <div class="breadcrumbs text-sm">
          <ul>
            <li>
              <a href="/portal/services">服务目录</a>
            </li>
            <li>{service.nameZh}</li>
          </ul>
        </div>

        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div class="max-w-3xl space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-3xl font-semibold">{service.nameZh}</h1>
              {version && (
                <span class="badge badge-success">v{version.version}</span>
              )}
              {service.requiresQuote && (
                <span class="badge badge-warning">需人工报价</span>
              )}
              {service.requiresStaffReview && (
                <span class="badge badge-info">需审核</span>
              )}
            </div>
            <p class="text-base-content/70">{service.description}</p>
          </div>
          <a
            href={`/portal/my-orders/new/${service.serviceCode}`}
            class="btn btn-primary"
          >
            去下单
          </a>
        </div>

        <div class="stats stats-vertical w-full bg-base-200 shadow sm:stats-horizontal">
          <div class="stat">
            <div class="stat-title">服务代码</div>
            <div class="stat-value text-base">{service.serviceCode}</div>
          </div>
          <div class="stat">
            <div class="stat-title">预计 TAT</div>
            <div class="stat-value text-base">
              {service.defaultTatDays
                ? `${service.defaultTatDays} 天`
                : "需确认"}
            </div>
          </div>
          <div class="stat">
            <div class="stat-title">服务代际</div>
            <div class="stat-value text-base">{service.generation}</div>
          </div>
        </div>

        <section class="space-y-3">
          <h2 class="text-xl font-semibold">样品要求</h2>
          <div class="overflow-x-auto rounded border border-base-300">
            <table class="table">
              <thead>
                <tr>
                  <th>样品类型</th>
                  <th>最低体积</th>
                  <th>最低浓度</th>
                  <th>最低总量</th>
                  <th>运输/容器</th>
                </tr>
              </thead>
              <tbody>
                {requirements.map((requirement) => (
                  <tr key={requirement.id}>
                    <td>{requirement.sampleType}</td>
                    <td>
                      {formatRequirementValue(
                        requirement.minVolumeUl,
                        "uL",
                      )}
                    </td>
                    <td>
                      {formatRequirementValue(
                        requirement.minConcentration,
                        requirement.concentrationUnit,
                      )}
                    </td>
                    <td>
                      {formatRequirementValue(requirement.minMassNg, "ng")}
                    </td>
                    <td class="text-sm">
                      {JSON.stringify(requirement.containerRequirements)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section class="grid gap-4 lg:grid-cols-2">
          <div class="card bg-base-200 border border-base-300">
            <div class="card-body">
              <h2 class="card-title">结果包</h2>
              <div class="space-y-3">
                {resultSchemas.map((schema) => (
                  <div key={schema.id} class="rounded bg-base-100 p-3">
                    <p class="font-medium">{schema.resultPackageCode}</p>
                    <p class="mt-1 text-sm text-base-content/70">
                      {schema.expectedFiles.map((file) =>
                        String(file.type ?? "file")
                      ).join(" / ")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div class="card bg-base-200 border border-base-300">
            <div class="card-body">
              <h2 class="card-title">价格与报价</h2>
              <div class="space-y-3">
                {pricingRules.map((rule) => (
                  <div key={rule.id} class="rounded bg-base-100 p-3">
                    <p class="font-medium">{rule.pricingModel}</p>
                    <p class="mt-1 text-sm text-base-content/70">
                      {rule.unitPrice
                        ? `${rule.currency} ${rule.unitPrice} / ${
                          rule.unitName ?? "unit"
                        }`
                        : "需人工报价"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
});
