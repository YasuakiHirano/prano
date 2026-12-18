<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use JsonException;

class WorkspaceTransferController extends Controller
{
    private const string FORMAT = 'prano-workspace';

    private const int VERSION = 1;

    public function index(Request $request): Response
    {
        $token = $request->query('preview');
        $data = Str::isUuid($token) ? Cache::get($this->previewKey($request, $token)) : null;

        return Inertia::render('Settings', [
            'ownedWorkspaces' => $request->user()->workspaces()
                ->wherePivot('role', 'owner')
                ->orderBy('workspaces.name')
                ->get(['workspaces.id', 'workspaces.name'])
                ->map(fn (Workspace $workspace): array => $workspace->only(['id', 'name'])),
            'preview' => $data === null ? null : [
                'token' => $token,
                'name' => $data['name'],
                'projectCount' => count($data['projects']),
                'taskCount' => array_sum(array_map(fn (array $project): int => count($project['tasks']), $data['projects'])),
            ],
            'previewExpired' => $token !== null && $data === null,
        ]);
    }

    public function export(Workspace $workspace): JsonResponse
    {
        Gate::authorize('update', $workspace);

        $workspace->load(['projects.tasks.assignee:id,email']);

        return response()->json([
            'format' => self::FORMAT,
            'version' => self::VERSION,
            'workspace' => [
                'name' => $workspace->name,
                'projects' => $workspace->projects->map(fn (Project $project): array => [
                    ...$project->only(['name', 'description', 'status']),
                    'tasks' => $project->tasks->map(fn (Task $task): array => [
                        ...$task->only(['title', 'description', 'status', 'priority']),
                        'start_date' => $task->start_date?->toDateString(),
                        'due_at' => $task->due_at?->toDateString(),
                        'completed_at' => $task->completed_at?->toDateTimeString(),
                        'assignee_email' => $task->assignee?->email,
                    ])->values(),
                ])->values(),
            ],
        ], headers: [
            'Content-Disposition' => "attachment; filename=\"prano-workspace-{$workspace->id}.json\"",
            'Cache-Control' => 'private, no-store',
        ], options: JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }

    public function preview(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'extensions:json', 'max:2048'],
        ], [
            'file.required' => 'JSONファイルを選択してください。',
            'file.extensions' => '拡張子が .json のファイルを選択してください。',
            'file.max' => '2 MB以下のJSONファイルを選択してください。',
            'file.uploaded' => 'ファイルをアップロードできませんでした。',
        ]);

        try {
            $payload = json_decode($request->file('file')->get(), true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw ValidationException::withMessages(['file' => 'JSONを読み込めませんでした。ファイルの内容を確認してください。']);
        }

        $validator = Validator::make(is_array($payload) ? $payload : [], [
            'format' => ['required', Rule::in([self::FORMAT])],
            'version' => ['required', 'integer', Rule::in([self::VERSION])],
            'workspace' => ['required', 'array:name,projects'],
            'workspace.name' => ['required', 'string', 'max:120'],
            'workspace.projects' => ['present', 'array', 'list'],
            'workspace.projects.*' => ['required', 'array:name,description,status,tasks'],
            'workspace.projects.*.name' => ['required', 'string', 'max:120'],
            'workspace.projects.*.description' => ['nullable', 'string', 'max:2000'],
            'workspace.projects.*.status' => ['required', 'string', 'max:32'],
            'workspace.projects.*.tasks' => ['present', 'array', 'list'],
            'workspace.projects.*.tasks.*' => ['required', 'array:title,description,status,priority,start_date,due_at,completed_at,assignee_email'],
            'workspace.projects.*.tasks.*.title' => ['required', 'string', 'max:255'],
            'workspace.projects.*.tasks.*.description' => ['nullable', 'string', 'max:2000'],
            'workspace.projects.*.tasks.*.status' => ['required', 'string', Rule::in(Task::STATUSES)],
            'workspace.projects.*.tasks.*.priority' => ['required', 'string', Rule::in(['low', 'normal', 'high'])],
            'workspace.projects.*.tasks.*.start_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:1000-01-01'],
            'workspace.projects.*.tasks.*.due_at' => ['nullable', 'date_format:Y-m-d', 'after:1970-01-01', 'before_or_equal:2038-01-19', 'after_or_equal:workspace.projects.*.tasks.*.start_date'],
            'workspace.projects.*.tasks.*.completed_at' => ['nullable', 'date_format:Y-m-d H:i:s', 'after:1970-01-01 00:00:00', 'before_or_equal:2038-01-19 03:14:07'],
            'workspace.projects.*.tasks.*.assignee_email' => ['nullable', 'string', 'email', 'max:255'],
        ]);

        if ($validator->fails()) {
            $field = $validator->errors()->keys()[0];

            throw ValidationException::withMessages(['file' => "PranoのJSON形式に一致しません。項目「{$field}」を確認してください。"]);
        }

        $token = (string) Str::uuid();
        Cache::put($this->previewKey($request, $token), $validator->validated()['workspace'], now()->addMinutes(15));

        return to_route('settings.index', ['preview' => $token]);
    }

    public function import(Request $request): RedirectResponse
    {
        $token = $request->validate(['token' => ['required', 'uuid']])['token'];
        $key = $this->previewKey($request, $token);
        $data = Cache::lock("{$key}:lock", 10)->get(fn () => Cache::pull($key));

        if (! is_array($data)) {
            throw ValidationException::withMessages(['token' => '確認内容の有効期限が切れたか、すでに取り込み済みです。ファイルを選び直してください。']);
        }

        $user = $request->user();
        $newWorkspace = DB::transaction(function () use ($data, $user): Workspace {
            $newWorkspace = Workspace::create(['name' => $data['name']]);
            $newWorkspace->members()->attach($user, ['role' => 'owner']);

            foreach ($data['projects'] as $projectData) {
                $project = $newWorkspace->projects()->create([
                    'name' => $projectData['name'],
                    'description' => $projectData['description'] ?? null,
                    'status' => $projectData['status'],
                ]);

                $project->tasks()->createMany(array_map(fn (array $task): array => [
                    'title' => $task['title'],
                    'description' => $task['description'] ?? null,
                    'status' => $task['status'],
                    'priority' => $task['priority'],
                    'start_date' => $task['start_date'] ?? null,
                    'due_at' => $task['due_at'] ?? null,
                    'completed_at' => $task['status'] === 'done' ? ($task['completed_at'] ?? null) : null,
                    'created_by' => $user->getKey(),
                    'assigned_to' => mb_strtolower($task['assignee_email'] ?? '') === mb_strtolower($user->email) ? $user->getKey() : null,
                ], $projectData['tasks']));
            }

            return $newWorkspace;
        });

        return to_route('workspaces.edit', $newWorkspace)->with('status', '新しいワークスペースにデータを取り込みました。');
    }

    private function previewKey(Request $request, string $token): string
    {
        return "workspace-transfer:{$request->user()->getKey()}:{$token}";
    }
}
