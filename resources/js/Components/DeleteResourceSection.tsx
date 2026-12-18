import DangerButton from '@/Components/DangerButton';
import Modal from '@/Components/Modal';
import SecondaryButton from '@/Components/SecondaryButton';
import { Description, DialogTitle } from '@headlessui/react';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useId, useState } from 'react';

export default function DeleteResourceSection({
    label,
    name,
    description,
    href,
}: {
    label: string;
    name: string;
    description: string;
    href: string;
}) {
    const [confirming, setConfirming] = useState(false);
    const { delete: destroy, processing } = useForm({});
    const headingId = useId();

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        destroy(href, { onSuccess: () => setConfirming(false) });
    };

    return (
        <section aria-labelledby={headingId} className="rounded-3xl border border-red-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 id={headingId} className="text-lg font-bold text-slate-950">{label}を削除</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            <DangerButton type="button" onClick={() => setConfirming(true)} className="mt-4 rounded-xl px-4 py-2.5 text-sm normal-case tracking-normal">
                {label}を削除
            </DangerButton>

            <Modal show={confirming} onClose={() => setConfirming(false)} closeable={!processing} maxWidth="lg">
                <form onSubmit={submit} className="p-6 sm:p-8">
                    <DialogTitle as="h2" className="break-words text-lg font-bold text-slate-950">
                        「{name}」を削除しますか？
                    </DialogTitle>
                    <Description className="mt-3 text-sm leading-6 text-slate-600">
                        {description} 削除したデータは元に戻せません。
                    </Description>
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <SecondaryButton data-autofocus onClick={() => setConfirming(false)} disabled={processing} className="rounded-xl px-4 py-2.5 text-sm normal-case tracking-normal">
                            キャンセル
                        </SecondaryButton>
                        <DangerButton type="submit" disabled={processing} className="rounded-xl px-4 py-2.5 text-sm normal-case tracking-normal">
                            {processing ? '削除中…' : '削除する'}
                        </DangerButton>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
