import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link } from '@inertiajs/react';

export default function InvitationUnavailable({
    switchAccountToken,
    signedIn,
}: {
    switchAccountToken: string | null;
    signedIn: boolean;
}) {
    const Layout = signedIn ? AuthenticatedLayout : GuestLayout;

    return (
        <Layout>
            <Head title="招待を開けませんでした" />

            <section className={signedIn ? 'mx-auto max-w-xl px-6 py-12 sm:py-16' : undefined}>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">招待を開けませんでした</h1>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                    {switchAccountToken
                        ? '現在ログイン中のアカウントは、この招待の宛先と異なります。招待メールが届いたメールアドレスでログインまたは新規登録してください。'
                        : 'このリンクは期限切れ、使用済み、または無効です。メールに記載されたリンクを確認し、開けない場合は招待した方に再送を依頼してください。'}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                    {switchAccountToken && (
                        <Link
                            href={route('logout')}
                            method="post"
                            as="button"
                            data={{ invitation_token: switchAccountToken }}
                            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                        >
                            ログアウトしてアカウントを切り替える
                        </Link>
                    )}
                    <Link
                        href={route(signedIn ? 'dashboard' : 'login')}
                        className="rounded text-sm font-semibold text-emerald-800 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                        {signedIn ? 'ダッシュボードへ戻る' : 'ログイン画面へ'}
                    </Link>
                </div>
            </section>
        </Layout>
    );
}
