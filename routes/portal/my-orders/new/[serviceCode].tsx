import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../../utils.ts";
import { getPortalServiceByCode } from "../../../../lib/domain/service.ts";
import { createPortalServiceRequest } from "../../../../lib/domain/order.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const service = await getPortalServiceByCode(ctx.params.serviceCode);
    if (service.generation === "sanger") {
      return ctx.redirect("/portal/my-orders/new", 302);
    }
    return page({ service, submitted: false });
  },

  async POST(ctx) {
    const service = await getPortalServiceByCode(ctx.params.serviceCode);
    if (service.generation === "sanger") {
      return ctx.redirect("/portal/my-orders/new", 303);
    }
    const form = await ctx.req.formData();
    const sampleCount = Number(form.get("sample_count")?.toString() ?? "0");
    const order = await createPortalServiceRequest({
      serviceCode: service.serviceCode,
      projectName: form.get("project_name")?.toString().trim() ?? "",
      sampleCount,
      requirements: form.get("requirements")?.toString().trim() ?? "",
    }, ctx.state.user!.id);

    return ctx.redirect(`/portal/my-orders/${order.id}`, 303);
  },
});

export default define.page<typeof handler>(({ data }) => {
  const service = data.service;

  return (
    <>
      <Head>
        <title>{service.nameZh} 需求登记 - SAMS</title>
      </Head>
      <div class="space-y-6">
        <div class="breadcrumbs text-sm">
          <ul>
            <li>
              <a href="/portal/services">服务目录</a>
            </li>
            <li>
              <a href={`/portal/services/${service.serviceCode}`}>
                {service.nameZh}
              </a>
            </li>
            <li>需求登记</li>
          </ul>
        </div>

        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p class="text-sm text-base-content/60">Sequencing Request</p>
            <h1 class="text-2xl font-semibold">{service.nameZh} 需求登记</h1>
            <p class="mt-2 max-w-3xl text-sm text-base-content/70">
              该服务需要人工审核或报价。当前 MVP
              先收集需求信息，后续会升级为服务 schema 驱动的正式下单表单。
            </p>
          </div>
          <span class="badge badge-warning">待报价/待审核</span>
        </div>

        <form method="POST" f-client-nav={false} class="space-y-4">
          <div class="card bg-base-200 border border-base-300">
            <div class="card-body">
              <h2 class="card-title">服务信息</h2>
              <div class="grid gap-4 md:grid-cols-3">
                <label class="form-control">
                  <span class="label-text">服务代码</span>
                  <input
                    class="input input-bordered"
                    value={service.serviceCode}
                    disabled
                  />
                </label>
                <label class="form-control">
                  <span class="label-text">预计 TAT</span>
                  <input
                    class="input input-bordered"
                    value={service.defaultTatDays
                      ? `${service.defaultTatDays} 天`
                      : "需确认"}
                    disabled
                  />
                </label>
                <label class="form-control">
                  <span class="label-text">服务版本</span>
                  <input
                    class="input input-bordered"
                    value={service.activeVersion?.version ?? "未发布"}
                    disabled
                  />
                </label>
              </div>
            </div>
          </div>

          <div class="card bg-base-200 border border-base-300">
            <div class="card-body">
              <h2 class="card-title">需求摘要</h2>
              <div class="grid gap-4 md:grid-cols-2">
                <label class="form-control">
                  <span class="label-text">项目名称</span>
                  <input
                    name="project_name"
                    class="input input-bordered"
                    required
                    placeholder="例如：16S 菌群分析项目"
                  />
                </label>
                <label class="form-control">
                  <span class="label-text">样品数量</span>
                  <input
                    name="sample_count"
                    type="number"
                    min="1"
                    class="input input-bordered"
                    required
                  />
                </label>
              </div>
              <label class="form-control">
                <span class="label-text">实验/分析需求</span>
                <textarea
                  name="requirements"
                  class="textarea textarea-bordered min-h-32"
                  required
                  placeholder="请描述样品类型、目标区域、数据量、分析内容、交付期望等。"
                />
              </label>
            </div>
          </div>

          <div class="flex flex-wrap gap-3">
            <button type="submit" class="btn btn-primary">
              提交需求
            </button>
            <a
              href={`/portal/services/${service.serviceCode}`}
              class="btn btn-ghost"
            >
              返回服务详情
            </a>
          </div>
        </form>
      </div>
    </>
  );
});
