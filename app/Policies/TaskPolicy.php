<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Auth\Access\Response;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class TaskPolicy
{
    public function viewAny(User $user, Project $project): Response
    {
        return $this->isMemberOfProjectWorkspace($user, $project)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function create(User $user, Project $project): Response
    {
        return $this->isMemberOfProjectWorkspace($user, $project)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function update(User $user, Task $task): Response
    {
        $isMember = $this->workspacesContainingTask($user, $task)->exists();

        return $isMember ? Response::allow() : Response::denyAsNotFound();
    }

    public function delete(User $user, Task $task): Response
    {
        $workspaces = $this->workspacesContainingTask($user, $task);

        if ($task->created_by !== $user->getKey()) {
            $workspaces->wherePivot('role', 'owner');
        }

        return $workspaces->exists() ? Response::allow() : Response::denyAsNotFound();
    }

    private function workspacesContainingTask(User $user, Task $task): BelongsToMany
    {
        return $user->workspaces()
            ->whereHas('projects', fn (Builder $query) => $query->whereKey($task->project_id));
    }

    private function isMemberOfProjectWorkspace(User $user, Project $project): bool
    {
        return $user->workspaces()->whereKey($project->workspace_id)->exists();
    }
}
