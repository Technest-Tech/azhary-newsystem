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
        // Admin Guard permissions
        Permission::create(['name' => 'manage teachers', 'guard_name' => 'admin']);
        Permission::create(['name' => 'manage students', 'guard_name' => 'admin']);
        Permission::create(['name' => 'manage schedules', 'guard_name' => 'admin']);
        Permission::create(['name' => 'manage finances', 'guard_name' => 'admin']);

        // Teacher Guard permissions
        Permission::create(['name' => 'view own schedule', 'guard_name' => 'teacher']);
        Permission::create(['name' => 'evaluate students', 'guard_name' => 'teacher']);

        // create roles and assign created permissions

        // Teacher Guard Role
        $teacherRole = Role::create(['name' => 'teacher', 'guard_name' => 'teacher'])
            ->givePermissionTo(['view own schedule', 'evaluate students']);

        // Admin Guard Roles
        $adminRole = Role::create(['name' => 'admin', 'guard_name' => 'admin'])
            ->givePermissionTo(['manage teachers', 'manage students', 'manage schedules']);

        $superAdminRole = Role::create(['name' => 'super_admin', 'guard_name' => 'admin']);
        $superAdminRole->givePermissionTo(Permission::where('guard_name', 'admin')->get());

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
