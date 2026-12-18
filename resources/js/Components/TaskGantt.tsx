import { Link } from '@inertiajs/react';

type ScheduledTask = {
    id: number;
    title: string;
    start_date: string | null;
    due_at: string | null;
};

const millisecondsPerDay = 86_400_000;
const axisFormat = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
const yearAxisFormat = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });

function asCalendarDay(date: string): number {
    return Date.parse(`${date}T00:00:00Z`) / millisecondsPerDay;
}

export default function TaskGantt({
    tasks,
    workspaceId,
    projectId,
}: {
    tasks: ScheduledTask[];
    workspaceId: number;
    projectId: number;
}) {
    const scheduled = tasks.flatMap((task) => {
        const firstDate = task.start_date ?? task.due_at;
        const lastDate = task.due_at ?? task.start_date;

        return firstDate && lastDate ? [{
            task,
            firstDay: asCalendarDay(firstDate),
            lastDay: asCalendarDay(lastDate),
            kind: task.start_date ? (task.due_at ? 'range' : 'start') : 'due',
        }] : [];
    }).sort((a, b) => a.firstDay - b.firstDay || a.lastDay - b.lastDay);
    const unscheduled = tasks.filter((task) => !task.start_date && !task.due_at);

    const firstDay = scheduled[0]?.firstDay ?? 0;
    const lastDay = scheduled.reduce((latest, row) => Math.max(latest, row.lastDay), firstDay);
    const dayCount = Math.max(7, lastDay - firstDay + 1);
    const tickStep = dayCount <= 10 ? 1 : 7 * Math.ceil(dayCount / 70);
    const ticks = Array.from({ length: Math.ceil(dayCount / tickStep) }, (_, index) => index * tickStep);
    const dateLabel = new Date(firstDay * millisecondsPerDay).getUTCFullYear() === new Date((firstDay + dayCount - 1) * millisecondsPerDay).getUTCFullYear()
        ? axisFormat
        : yearAxisFormat;
    const percent = (days: number) => `${100 * days / dayCount}%`;

    const editHref = (task: ScheduledTask) => route('workspaces.projects.tasks.edit', {
        workspace: workspaceId,
        project: projectId,
        task: task.id,
        view: 'gantt',
    });

    return (
        <section aria-label="ガントチャート" className="flex flex-col gap-5">
            {scheduled.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <ul aria-label="凡例" className="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-200 px-4 py-3 text-sm text-slate-600">
                        <li className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-5 rounded-full bg-emerald-600" />期間</li>
                        <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 rotate-45 rounded-sm bg-sky-700" />期限のみ</li>
                        <li className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full border-2 border-emerald-700" />開始日のみ</li>
                    </ul>
                    <div role="region" aria-label="タスクの日程表" tabIndex={0} className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600">
                        <table className="w-full min-w-[54rem] table-fixed border-separate border-spacing-0 text-sm">
                            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                                <tr>
                                    <th scope="col" className="sticky left-0 z-10 w-36 border-b border-r border-slate-200 bg-slate-50 px-3 py-3 sm:w-56 sm:px-4">タスク</th>
                                    <th scope="col" aria-label="日付" className="border-b border-slate-200 p-0">
                                        <div aria-hidden className="relative h-10">
                                            {ticks.map((offset) => (
                                                <span key={offset} className="absolute top-3 whitespace-nowrap pl-1 tabular-nums" style={{ left: percent(offset) }}>
                                                    {dateLabel.format((firstDay + offset) * millisecondsPerDay)}
                                                </span>
                                            ))}
                                        </div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {scheduled.map(({ task, firstDay: start, lastDay: end, kind }) => (
                                    <tr key={task.id}>
                                        <th scope="row" className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-3 text-left sm:px-4">
                                            <Link href={editHref(task)} className="break-words font-semibold text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
                                                {task.title}
                                            </Link>
                                            <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">
                                                {kind === 'range'
                                                    ? `${task.start_date} 〜 ${task.due_at}`
                                                    : kind === 'due' ? `期限 ${task.due_at}` : `開始 ${task.start_date}`}
                                            </span>
                                        </th>
                                        <td className="relative border-b border-slate-200 p-0">
                                            <div aria-hidden className="absolute inset-0">
                                                {ticks.slice(1).map((offset) => (
                                                    <span key={offset} className="absolute inset-y-0 border-l border-slate-100" style={{ left: percent(offset) }} />
                                                ))}
                                                {kind === 'range' ? (
                                                    <span className="absolute top-1/2 h-3 min-w-[2px] -translate-y-1/2 rounded-full bg-emerald-600" style={{ left: percent(start - firstDay), width: percent(end - start + 1) }} />
                                                ) : (
                                                    <span className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 ${kind === 'due' ? 'rotate-45 rounded-sm bg-sky-700' : 'rounded-full border-2 border-emerald-700 bg-white'}`} style={{ left: percent(start - firstDay + 0.5) }} />
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600">
                    {tasks.length ? '日付が設定されたタスクはありません。' : 'タスクがありません。'}
                </p>
            )}

            {unscheduled.length > 0 && (
                <section aria-labelledby="unscheduled-tasks" className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h2 id="unscheduled-tasks" className="font-semibold text-slate-950">日程未設定 <span className="text-sm font-normal text-slate-600">{unscheduled.length}件</span></h2>
                    <ul className="mt-3 divide-y divide-slate-100">
                        {unscheduled.map((task) => (
                            <li key={task.id}>
                                <Link href={editHref(task)} className="block break-words rounded py-2 text-sm font-medium text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
                                    {task.title}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </section>
    );
}
