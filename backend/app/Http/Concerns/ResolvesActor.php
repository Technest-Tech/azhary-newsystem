<?php

namespace App\Http\Concerns;

use Illuminate\Http\Request;

trait ResolvesActor
{
    /**
     * Returns ['type' => fqcn, 'id' => int] for the authenticated user, or null
     * when running unauthenticated (system jobs, console).
     */
    protected function actor(?Request $request = null): ?array
    {
        $user = $request?->user() ?? auth()->user();
        if (! $user) {
            return null;
        }

        return [
            'type' => $user::class,
            'id' => $user->getKey(),
        ];
    }
}
