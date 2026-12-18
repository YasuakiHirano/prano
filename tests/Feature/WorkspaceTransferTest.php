<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WorkspaceTransferTest extends TestCase
{
    use RefreshDatabase;

    public function test_settings_lists_only_workspaces_the_user_owns(): void
    {
        $user = User::factory()->create();
        $owned = Workspace::factory()->create(['name' => 'Owned workspace']);
        $joined = Workspace::factory()->create();
        $unrelated = Workspace::factory()->create();
        $owned->members()->attach($user, ['role' => 'owner']);
        $joined->members()->attach($user, ['role' => 'member']);
        $unrelated->members()->attach(User::factory()->create(), ['role' => 'owner']);

        $this->get(route('settings.index'))->assertRedirectToRoute('login');
        $this->actingAs($user)->get(route('settings.index'))->assertInertia(fn (Assert $page) => $page
            ->component('Settings')
            ->has('ownedWorkspaces', 1)
            ->where('ownedWorkspaces.0', ['id' => $owned->id, 'name' => 'Owned workspace']));
    }

    public function test_owner_can_export_preview_and_copy_a_workspace_with_same_named_tasks(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $workspace = Workspace::factory()->create(['name' => 'リリースチーム']);
        $workspace->members()->attach($owner, ['role' => 'owner']);
        $workspace->members()->attach($member, ['role' => 'member']);
        $project = Project::factory()->for($workspace)->create(['name' => 'リリース', 'description' => '手順をまとめる']);
        Project::factory()->for($workspace)->create();
        Task::factory()->for($project)->create([
            'title' => 'レビュー',
            'assigned_to' => $owner->id,
            'status' => 'done',
            'priority' => 'high',
            'start_date' => '2026-12-17',
            'due_at' => '2026-12-21',
            'completed_at' => '2026-12-20 10:30:00',
        ]);
        Task::factory()->for($project)->create([
            'title' => 'レビュー',
            'assigned_to' => $member->id,
            'status' => 'in_progress',
        ]);

        $export = $this->actingAs($owner)
            ->get(route('workspaces.transfer.export', $workspace))
            ->assertOk()
            ->assertDownload("prano-workspace-{$workspace->id}.json")
            ->assertJsonPath('format', 'prano-workspace')
            ->assertJsonPath('version', 1)
            ->assertJsonMissingPath('workspace.members')
            ->assertJsonMissingPath('workspace.projects.0.tasks.0.id');

        $previewResponse = $this->post(route('settings.import.preview'), [
            'file' => UploadedFile::fake()->createWithContent('workspace.json', $export->getContent()),
        ])->assertSessionHasNoErrors()->assertRedirectContains('settings?preview=');

        $previewUrl = $previewResponse->headers->get('Location');
        $preview = $this->get($previewUrl)->assertInertia(fn (Assert $page) => $page
            ->component('Settings')
            ->where('preview.name', 'リリースチーム')
            ->where('preview.projectCount', 2)
            ->where('preview.taskCount', 2));
        $token = $preview->inertiaProps('preview.token');
        $this->assertDatabaseCount('workspaces', 1);

        $importUrl = route('settings.import.store');
        $result = $this->from($previewUrl)->post($importUrl, ['token' => $token]);
        $copy = Workspace::query()->whereKeyNot($workspace->id)->sole();
        $result->assertRedirectToRoute('workspaces.edit', $copy);
        $this->assertSame('リリースチーム', $copy->name);
        $this->assertSame([$owner->id], $copy->members()->pluck('users.id')->all());
        $this->assertSame(2, $copy->projects()->count());
        $copiedProject = $copy->projects()->where('name', 'リリース')->sole();
        $this->assertSame('手順をまとめる', $copiedProject->description);
        $this->assertSame(2, $copiedProject->tasks()->where('title', 'レビュー')->count());
        $this->assertDatabaseHas('tasks', [
            'project_id' => $copiedProject->id,
            'status' => 'done',
            'priority' => 'high',
            'assigned_to' => $owner->id,
            'start_date' => '2026-12-17',
            'due_at' => '2026-12-21 00:00:00',
            'completed_at' => '2026-12-20 10:30:00',
        ]);
        $this->assertDatabaseHas('tasks', [
            'project_id' => $copiedProject->id,
            'status' => 'in_progress',
            'assigned_to' => null,
        ]);
        $this->assertSame(2, $project->tasks()->count());

        $this->post($importUrl, ['token' => $token])->assertSessionHasErrors('token');
        $this->assertDatabaseCount('workspaces', 2);
    }

    public function test_invalid_json_and_invalid_task_data_are_rejected_before_confirmation(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::factory()->create();
        $workspace->members()->attach($owner, ['role' => 'owner']);
        $showUrl = route('settings.index');
        $previewUrl = route('settings.import.preview');

        $this->actingAs($owner)->from($showUrl)->post($previewUrl, [
            'file' => UploadedFile::fake()->createWithContent('workspace.json', '{'),
        ])->assertRedirect($showUrl)->assertSessionHasErrors('file');

        $invalid = json_encode([
            'format' => 'prano-workspace',
            'version' => 1,
            'workspace' => [
                'name' => 'Invalid board',
                'projects' => [[
                    'name' => 'Project',
                    'status' => 'active',
                    'tasks' => [['title' => 'Task', 'status' => 'unknown', 'priority' => 'normal']],
                ]],
            ],
        ], JSON_THROW_ON_ERROR);

        $this->post($previewUrl, [
            'file' => UploadedFile::fake()->createWithContent('workspace.json', $invalid),
        ])->assertRedirect($showUrl)->assertSessionHasErrors('file');

        $this->assertDatabaseCount('workspaces', 1);
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_user_without_any_workspace_can_import_from_settings(): void
    {
        $newUser = User::factory()->create();
        $otherUser = User::factory()->create();
        $this->actingAs($newUser)->get(route('settings.index'))->assertInertia(fn (Assert $page) => $page
            ->component('Settings')
            ->has('ownedWorkspaces', 0)
            ->where('preview', null));

        $response = $this->post(route('settings.import.preview'), [
            'file' => UploadedFile::fake()->createWithContent('workspace.json', json_encode([
                'format' => 'prano-workspace',
                'version' => 1,
                'workspace' => [
                    'name' => 'First workspace',
                    'projects' => [[
                        'name' => 'First project',
                        'status' => 'active',
                        'tasks' => [['title' => 'First task', 'status' => 'todo', 'priority' => 'normal']],
                    ]],
                ],
            ], JSON_THROW_ON_ERROR)),
        ])->assertSessionHasNoErrors()->assertRedirectContains('settings?preview=');

        $previewUrl = $response->headers->get('Location');
        $preview = $this->get($previewUrl)->assertInertia(fn (Assert $page) => $page
            ->where('preview.name', 'First workspace')
            ->where('preview.projectCount', 1)
            ->where('preview.taskCount', 1));
        $token = $preview->inertiaProps('preview.token');
        $this->assertDatabaseCount('workspaces', 0);

        $this->actingAs($otherUser)->get($previewUrl)->assertInertia(fn (Assert $page) => $page
            ->where('preview', null));
        $this->post(route('settings.import.store'), ['token' => $token])->assertSessionHasErrors('token');
        $this->assertDatabaseCount('workspaces', 0);

        $import = $this->actingAs($newUser)->post(route('settings.import.store'), ['token' => $token]);
        $workspace = Workspace::query()->sole();
        $import->assertRedirectToRoute('workspaces.edit', $workspace);
        $this->assertSame('First workspace', $workspace->name);
        $project = $workspace->projects()->sole();
        $this->assertSame('First project', $project->name);
        $this->assertSame('First task', $project->tasks()->sole()->title);
        $this->assertDatabaseHas('workspace_user', [
            'workspace_id' => $workspace->id,
            'user_id' => $newUser->id,
            'role' => 'owner',
        ]);
    }

    public function test_member_cannot_export_a_workspace_they_do_not_own(): void
    {
        $member = User::factory()->create();
        $workspace = Workspace::factory()->create();
        $workspace->members()->attach($member, ['role' => 'member']);
        $this->actingAs($member);

        $this->get(route('workspaces.transfer.export', $workspace))->assertNotFound();
        $this->assertDatabaseCount('workspaces', 1);
    }

    public function test_guest_cannot_preview_or_import_a_workspace(): void
    {
        $this->post(route('settings.import.preview'))->assertRedirectToRoute('login');
        $this->post(route('settings.import.store'), ['token' => (string) Str::uuid()])->assertRedirectToRoute('login');
        $this->assertDatabaseCount('workspaces', 0);
    }
}
