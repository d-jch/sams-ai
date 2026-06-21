import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { listLabTasks, listWorkQueues } from "../../../lib/domain/lab.ts";
import { requirePermission } from "../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    requirePermission(ctx.state.user?.permissions, "lab:read");
    const queueCode = ctx.url.searchParams.get("queue") ?? undefined;
    const [queues, tasks] = await Promise.all([
      listWorkQueues(),
      listLabTasks({ queueCode }),
    ]);
    return page({ queues, tasks, queueCode });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const selectedQueue = data.queueCode;

  return (
    <>
      <Head>
        <title>生产队列 - SAMS</title>
      </Head>
      <div class="space-y-6">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
              lab operations
            </div>
            <h1 class="text-2xl font-bold gradient-title">生产队列</h1>
          </div>
          <a href="/orders" class="btn btn-ghost">查看订单</a>
        </div>

        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {data.queues.map((queue) => (
            <a
              key={queue.id}
              href={`/lab?queue=${queue.queueCode}`}
              class={`card border transition ${
                selectedQueue === queue.queueCode
                  ? "bg-primary text-primary-content border-primary"
                  : "bg-base-200 border-base-300 hover:border-primary"
              }`}
            >
              <div class="card-body p-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h2 class="font-semibold">{queue.nameZh}</h2>
                    <p class="mt-1 text-xs opacity-70">{queue.defaultRole}</p>
                  </div>
                  <span class="badge badge-neutral">
                    {queue.pendingCount}
                  </span>
                </div>
                <div class="flex gap-2 text-xs">
                  {queue.blockedCount > 0 && (
                    <span class="badge badge-warning">
                      阻塞 {queue.blockedCount}
                    </span>
                  )}
                  {queue.overdueCount > 0 && (
                    <span class="badge badge-error">
                      延期 {queue.overdueCount}
                    </span>
                  )}
                </div>
              </div>
            </a>
          ))}
        </div>

        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span>待处理任务</span>
          </div>
          <div class="overflow-x-auto">
            <table class="table">
              <thead>
                <tr>
                  <th>任务</th>
                  <th>队列</th>
                  <th>订单</th>
                  <th>类型</th>
                  <th>优先级</th>
                  <th>截止</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {data.tasks.map((task) => (
                  <tr key={task.id}>
                    <td class="font-mono text-xs">{task.taskCode}</td>
                    <td>{task.queueNameZh}</td>
                    <td>
                      {task.orderId && task.orderCode
                        ? (
                          <a href={`/orders/${task.orderId}`}>
                            {task.orderCode}
                          </a>
                        )
                        : "--"}
                    </td>
                    <td>{task.taskType}</td>
                    <td>
                      <span class="badge badge-outline">{task.priority}</span>
                    </td>
                    <td>{task.dueAt ? task.dueAt.slice(0, 10) : "--"}</td>
                    <td>
                      <span class="badge badge-neutral">{task.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.tasks.length === 0 && (
            <div class="p-4 text-sm text-base-content/60">
              当前没有待处理任务。
            </div>
          )}
        </div>
      </div>
    </>
  );
});
