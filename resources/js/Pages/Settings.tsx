import WorkspaceImport, { type WorkspaceImportPreview } from '@/Components/WorkspaceImport';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

export default function Settings({
    ownedWorkspaces,
    preview,
    previewExpired,
}: {
    ownedWorkspaces: { id: number; name: string }[];
    preview: WorkspaceImportPreview | null;
    previewExpired: boolean;
}) {
    return (
        <AuthenticatedLayout>
            <Head title="設定" />

            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10 sm:px-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight text-slate-950">設定</h1>

                <section aria-labelledby="workspace-transfer" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <h2 id="workspace-transfer" className="text-xl font-bold text-slate-950">エクスポート</h2>

                    {ownedWorkspaces.length > 0 ? (
                        <>
                            <p className="mt-2 text-sm leading-6 text-slate-600">ワークスペースのプロジェクトとタスクを、1つのJSONファイルにまとめます。</p>
                            <ul className="mt-5 flex flex-col gap-2">
                                {ownedWorkspaces.map((workspace) => (
                                    <li key={workspace.id}>
                                        <a
                                            href={route('workspaces.transfer.export', workspace.id)}
                                            className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                                        >
                                            <span className="min-w-0 break-words">{workspace.name}</span>
                                            <span className="shrink-0 text-emerald-800">JSONをダウンロード</span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        <p className="mt-2 text-sm leading-6 text-slate-600">エクスポートできるワークスペースがありません。</p>
                    )}
                </section>
                <WorkspaceImport preview={preview} previewExpired={previewExpired} />
            </div>
        </AuthenticatedLayout>
    );
}
