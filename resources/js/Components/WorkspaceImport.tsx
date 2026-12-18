import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import { Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export type WorkspaceImportPreview = {
    token: string;
    name: string;
    projectCount: number;
    taskCount: number;
};

export default function WorkspaceImport({
    preview,
    previewExpired,
}: {
    preview: WorkspaceImportPreview | null;
    previewExpired: boolean;
}) {
    const upload = useForm<{ file: File | null }>({ file: null });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        upload.post(route('settings.import.preview'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => upload.reset(),
        });
    };

    return (
        <section aria-labelledby="workspace-import" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 id="workspace-import" className="text-xl font-bold text-slate-950">インポート</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">PranoのJSONから新しいワークスペースを作成します。同名のタスクもそれぞれ取り込みます。</p>

            {preview ? (
                <ImportConfirmation key={preview.token} preview={preview} />
            ) : (
                <form onSubmit={submit} className="mt-5 flex flex-col items-start gap-3">
                    {previewExpired && (
                        <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                            この確認画面は期限切れか、すでに取り込み済みです。再度取り込む場合はファイルを選び直してください。
                        </p>
                    )}
                    <label htmlFor="workspace-json" className="text-sm font-medium text-slate-800">
                        JSONファイル（2 MBまで）
                    </label>
                    <input
                        id="workspace-json"
                        type="file"
                        accept=".json,application/json"
                        required
                        disabled={upload.processing}
                        onChange={(event) => upload.setData('file', event.target.files?.[0] ?? null)}
                        aria-invalid={Boolean(upload.errors.file)}
                        aria-describedby={upload.errors.file ? 'workspace-json-error' : undefined}
                        className="w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold file:text-slate-800"
                    />
                    <InputError id="workspace-json-error" message={upload.errors.file} />
                    <PrimaryButton className="rounded-xl px-4 py-2.5 text-sm normal-case tracking-normal" disabled={upload.processing || !upload.data.file}>
                        {upload.processing ? '確認中…' : '取り込む内容を確認'}
                    </PrimaryButton>
                </form>
            )}
        </section>
    );
}

function ImportConfirmation({ preview }: { preview: WorkspaceImportPreview }) {
    const confirmation = useForm({ token: preview.token });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        confirmation.post(route('settings.import.store'));
    };

    return (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                <h3 className="font-semibold text-emerald-950">取り込む内容</h3>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    <div className="sm:col-span-2">
                        <dt className="text-slate-600">新しいワークスペース名</dt>
                        <dd className="break-words font-semibold text-slate-950">{preview.name}</dd>
                    </div>
                    <div>
                        <dt className="text-slate-600">プロジェクト</dt>
                        <dd className="font-semibold text-slate-950">{preview.projectCount}件</dd>
                    </div>
                    <div>
                        <dt className="text-slate-600">タスク</dt>
                        <dd className="font-semibold text-slate-950">{preview.taskCount}件</dd>
                    </div>
                </dl>
            </div>
            <p className="text-sm leading-6 text-slate-600">あなたが新しいワークスペースのオーナーになります。メンバーは作成後に招待できます。</p>
            <InputError message={confirmation.errors.token} />
            <div className="flex flex-wrap items-center gap-3">
                <PrimaryButton className="rounded-xl px-4 py-2.5 text-sm normal-case tracking-normal" disabled={confirmation.processing}>
                    {confirmation.processing ? '取り込み中…' : '新しいワークスペースに取り込む'}
                </PrimaryButton>
                <Link href={route('settings.index')} className="rounded px-2 py-2 text-sm font-medium text-slate-700 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
                    別のファイルを選ぶ
                </Link>
            </div>
        </form>
    );
}
