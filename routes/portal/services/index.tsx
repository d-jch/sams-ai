import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { listPortalServices } from "../../../lib/domain/service.ts";
import type { SequencingService } from "../../../lib/domain/types.ts";

function generationLabel(generation: string) {
  const labels: Record<string, string> = {
    sanger: "一代测序",
    ngs: "二代测序",
    long_read: "三代测序",
    custom: "定制项目",
  };
  return labels[generation] ?? generation;
}

function serviceUrl(service: SequencingService) {
  return `/portal/services/${service.serviceCode}`;
}

export const handler = define.handlers({
  async GET(ctx) {
    const services = await listPortalServices({
      generation: ctx.url.searchParams.get("generation") ?? undefined,
      categoryCode: ctx.url.searchParams.get("category") ?? undefined,
    });
    return page({ services });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const services = data.services;

  return (
    <>
      <Head>
        <title>测序服务目录 - SAMS</title>
      </Head>
      <div class="space-y-6">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-sm text-base-content/60">Service Catalog</p>
            <h1 class="text-2xl font-semibold">测序服务目录</h1>
          </div>
          <a href="/portal/my-orders/new" class="btn btn-primary">
            新建订单
          </a>
        </div>

        <div class="tabs tabs-boxed w-fit">
          <a href="/portal/services" class="tab tab-active">全部</a>
          <a href="/portal/services?generation=sanger" class="tab">一代</a>
          <a href="/portal/services?generation=ngs" class="tab">二代</a>
          <a href="/portal/services?generation=long_read" class="tab">三代</a>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          {services.map((service) => (
            <a
              key={service.id}
              href={serviceUrl(service)}
              class="card bg-base-200 border border-base-300 transition hover:border-primary"
            >
              <div class="card-body gap-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h2 class="card-title text-lg">{service.nameZh}</h2>
                    <p class="text-sm text-base-content/60">{service.nameEn}</p>
                  </div>
                  <span class="badge badge-outline shrink-0">
                    {generationLabel(service.generation)}
                  </span>
                </div>
                <p class="min-h-10 text-sm text-base-content/75">
                  {service.shortDescription ?? service.description}
                </p>
                <div class="flex flex-wrap gap-2 text-xs">
                  {service.defaultTatDays && (
                    <span class="badge badge-neutral">
                      TAT {service.defaultTatDays} 天
                    </span>
                  )}
                  {service.requiresQuote && (
                    <span class="badge badge-warning">需报价</span>
                  )}
                  {service.requiresStaffReview && (
                    <span class="badge badge-info">需审核</span>
                  )}
                  {service.activeVersion && (
                    <span class="badge badge-success">
                      v{service.activeVersion.version}
                    </span>
                  )}
                </div>
              </div>
            </a>
          ))}
        </div>

        {services.length === 0 && (
          <div class="alert">
            <span>当前筛选条件下没有可下单服务。</span>
          </div>
        )}
      </div>
    </>
  );
});
