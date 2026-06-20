import { page } from "fresh";
import { define } from "../../../utils.ts";
import {
  listAutomationJobs,
  listInstrumentAdapters,
  listRecentInstrumentEvents,
} from "../../../lib/domain/automation.ts";

export const handler = define.handlers({
  async GET(_ctx) {
    const [adapters, events, jobs] = await Promise.all([
      listInstrumentAdapters(),
      listRecentInstrumentEvents(20),
      listAutomationJobs({ limit: 20 }),
    ]);

    return page({ adapters, events, jobs });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Equipment Management
          </div>
          <h1 class="text-2xl font-bold gradient-title">设备管理</h1>
          <p class="text-sm text-base-content/60">
            管理实验室设备、维护记录和校准计划
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {data.adapters.map((adapter) => (
          <div class="card bg-base-100 border border-base-300" key={adapter.id}>
            <div class="card-body gap-3">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h2 class="card-title text-base">{adapter.name}</h2>
                  <div class="font-mono text-xs text-base-content/50">
                    {adapter.adapterCode}
                  </div>
                </div>
                <span
                  class={`badge ${
                    adapter.status === "active"
                      ? "badge-success"
                      : adapter.status === "error"
                      ? "badge-error"
                      : "badge-ghost"
                  }`}
                >
                  {adapter.status}
                </span>
              </div>
              <div class="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div class="text-xs text-base-content/50">类型</div>
                  <div class="font-medium">{adapter.adapterType}</div>
                </div>
                <div>
                  <div class="text-xs text-base-content/50">测序代际</div>
                  <div class="font-medium">
                    {adapter.serviceGeneration ?? "-"}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-base-content/50">厂商</div>
                  <div class="font-medium">{adapter.vendor ?? "-"}</div>
                </div>
                <div>
                  <div class="text-xs text-base-content/50">最后心跳</div>
                  <div class="font-medium">
                    {adapter.lastHeartbeatAt
                      ? new Date(adapter.lastHeartbeatAt).toLocaleString(
                        "zh-CN",
                      )
                      : "尚未上报"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div class="card bg-base-100 border border-base-300 mb-6">
        <div class="card-body">
          <div class="flex items-center justify-between gap-3 mb-2">
            <div>
              <h2 class="card-title text-base">自动化任务</h2>
              <p class="text-sm text-base-content/60">
                由设备事件触发、等待 worker 执行的任务队列
              </p>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>创建时间</th>
                  <th>任务类型</th>
                  <th>优先级</th>
                  <th>状态</th>
                  <th>尝试</th>
                  <th>Worker</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.length === 0
                  ? (
                    <tr>
                      <td colSpan={6} class="text-center text-base-content/50">
                        暂无任务
                      </td>
                    </tr>
                  )
                  : data.jobs.map((job) => (
                    <tr key={job.id}>
                      <td class="whitespace-nowrap">
                        {new Date(job.createdAt).toLocaleString("zh-CN")}
                      </td>
                      <td>{job.jobType}</td>
                      <td>
                        <span class="badge badge-outline badge-sm">
                          {job.priority}
                        </span>
                      </td>
                      <td>
                        <span
                          class={`badge badge-sm ${
                            job.status === "failed"
                              ? "badge-error"
                              : job.status === "succeeded"
                              ? "badge-success"
                              : job.status === "running"
                              ? "badge-warning"
                              : "badge-ghost"
                          }`}
                        >
                          {job.status}
                        </span>
                      </td>
                      <td>{job.attemptCount}/{job.maxAttempts}</td>
                      <td class="font-mono text-xs">{job.lockedBy ?? "-"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card bg-base-100 border border-base-300">
        <div class="card-body">
          <div class="flex items-center justify-between gap-3 mb-2">
            <div>
              <h2 class="card-title text-base">最近设备事件</h2>
              <p class="text-sm text-base-content/60">
                设备适配器上报的 run、文件和异常事件
              </p>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>适配器</th>
                  <th>事件</th>
                  <th>状态</th>
                  <th>事件 ID</th>
                </tr>
              </thead>
              <tbody>
                {data.events.length === 0
                  ? (
                    <tr>
                      <td colSpan={5} class="text-center text-base-content/50">
                        暂无事件
                      </td>
                    </tr>
                  )
                  : data.events.map((event) => (
                    <tr key={event.id}>
                      <td class="whitespace-nowrap">
                        {new Date(event.receivedAt).toLocaleString("zh-CN")}
                      </td>
                      <td class="font-mono text-xs">{event.adapterCode}</td>
                      <td>{event.eventType}</td>
                      <td>
                        <span class="badge badge-ghost badge-sm">
                          {event.processingStatus}
                        </span>
                      </td>
                      <td class="font-mono text-xs">
                        {event.adapterEventId}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
});
