<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use App\Models\Admin;
use App\Models\Teacher;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        // Reset cached roles and permissions
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        // create permissions
        $adminPerms = ['manage teachers', 'manage students', 'manage schedules', 'manage finances'];
        foreach ($adminPerms as $perm) {
            Permission::firstOrCreate(['name' => $perm, 'guard_name' => 'admin']);
        }

        $teacherPerms = ['view own schedule', 'evaluate students'];
        foreach ($teacherPerms as $perm) {
            Permission::firstOrCreate(['name' => $perm, 'guard_name' => 'teacher']);
        }

        // create roles and assign created permissions
        $teacherRole = Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'teacher']);
        $teacherRole->syncPermissions(['view own schedule', 'evaluate students']);

        $adminRole = Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'admin']);
        $adminRole->syncPermissions(['manage teachers', 'manage students', 'manage schedules']);

        $superAdminRole = Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'admin']);
        $superAdminRole->syncPermissions(Permission::where('guard_name', 'admin')->get());

        // Assign to existing seed users
        $superAdmin = Admin::where('email', 'admin@azhary.com')->first();
        if ($superAdmin) {
            $superAdmin->assignRole('super_admin');
        }

        $teacher = Teacher::where('email', 'teacher@azhary.com')->first();
        if ($teacher) {
            $teacher->assignRole('teacher');
        }
    }
}
