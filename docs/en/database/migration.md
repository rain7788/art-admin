# Database Migration

Art Admin uses **plain SQL files** for database changes, not EF Core Migrations.

## Three-Way Sync Principle

Every database change must update three places:

```
database/
├── schemas/01_core_tables.sql    # 1. Full schema (keep up-to-date)
├── seeds/01_sys_user.sql         # 2. Seed data (if changed)
└── migrations/yyyyMMdd_desc.sql  # 3. Incremental migration script
```

## Migration File Naming

Format: `yyyyMMdd_description.sql`

```
migrations/
├── 20260217_add_sys_user_last_active_time.sql
├── 20261207_hash_tokens.sql
├── 20261207_unique_rbac_codes.sql
└── 20261210_prune_template_menus.sql
```

## Migration Examples

### Adding a Column

```sql
ALTER TABLE `sys_user`
ADD COLUMN `last_active_time` datetime(6) DEFAULT NULL
COMMENT 'Last active time' AFTER `last_login_time`;
```

## New Pages Need No Menu SQL

::: warning Important
Menus, page routes and button permissions are declared in the backend `PermissionCodes` and `BuiltinMenuManifest`, and the API syncs them to `sys_menu` and `sys_permission` on startup. Menus inserted by hand that are missing from the manifest are deleted on the next startup.
:::

```csharp
// Art.Domain/Constants/PermissionCodes.cs
public const string OrderPage = "order";
public const string OrderAdd = "business:order:add";

// Art.Core/Services/Admin/System/BuiltinMenuManifest.cs
// Menus: ID, parent code, name, code, route, component, icon, sort
new(1000000000002005, "system", "Orders", PermissionCodes.OrderPage,
    "/system/order", "/system/order", "ri:file-list-3-line", 4),

// Permissions: ID, page code, name, code, sort
new(1000000000003009, PermissionCodes.OrderPage, "Add", PermissionCodes.OrderAdd, 1),
```

After the API restarts, super admins get the new menu and permissions automatically. Grant them to other roles in Role Management.

## Running Migrations

```bash
mysql -h localhost -P 3306 -u root -p art < database/migrations/20260217_xxx.sql
```

## Upgrading an Existing Database

A fresh install only needs `schemas/` and `seeds/`, which already include the result of every migration. To upgrade an existing database, run the scripts added since your last upgrade in file name order.

| Script | Notes |
| --- | --- |
| `20261207_hash_tokens.sql` | Converts plaintext tokens in `token_access` / `token_refresh` to SHA-256 digests in place, keeping existing sessions valid; safe to rerun |
| `20261207_unique_rbac_codes.sql` | Makes role, menu and permission codes unique. First run the queries in the script's comments to confirm there are no duplicate codes; merge or rename duplicates before running it |
| `20261210_prune_template_menus.sql` | Removes the sample menus from the early template and moves to the current three-level grouping; keeps users, roles and existing grants, and is safe to rerun |

## Guidelines

1. **No foreign keys** — never add `FOREIGN KEY` constraints in migration scripts
2. **Idempotent** — use `IF NOT EXISTS` or `INSERT IGNORE` for re-runnability
3. **Schema sync** — always update `schemas/01_core_tables.sql` after writing migrations
4. **Seeds sync** — update `seeds/` files if initial data changes
