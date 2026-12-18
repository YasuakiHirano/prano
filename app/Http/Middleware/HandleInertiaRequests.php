<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'flash' => [
                'status' => $request->session()->get('status'),
            ],
            'workspaceInvitationPending' => fn (): bool => $request->routeIs('login', 'register')
                && Request::create($request->session()->get('url.intended', '/'))->is('workspace-invitations/*'),
            'workspaces' => fn (): array => $request->user()
                ? $request->user()->workspaces()
                    ->with('projects:id,workspace_id,name,status')
                    ->orderBy('workspaces.name')
                    ->get(['workspaces.id', 'workspaces.name'])
                    ->toArray()
                : [],
        ];
    }
}
