# 数据库迁移

Art Admin 使用**纯 SQL 文件**管理数据库变更，不使用 EF Core Migrations。

## 三同步原则

每次数据库变更需同步更新三处：

```
database/
├── schemas/01_core_tables.sql    # 1. 完整表结构（保持最新）
├── seeds/01_sys_user.sql         # 2. 初始数据（如有变化）
└── migrations/yyyyMMdd_desc.sql  # 3. 增量迁移脚本
```

## 迁移文件命名

格式：`yyyyMMdd_描述.sql`

```
migrations/
├── 20260217_add_sys_user_last_active_time.sql
├── 20261207_hash_tokens.sql
├── 20261207_unique_rbac_codes.sql
└── 20261210_prune_template_menus.sql
```

## 迁移脚本示例

### 新增字段

```sql
-- 为 sys_user 表新增最近活跃时间字段
ALTER TABLE `sys_user`
ADD COLUMN `last_active_time` datetime(6) DEFAULT NULL
COMMENT '最近活跃时间' AFTER `last_login_time`;
```

## 新增页面不写菜单 SQL

::: warning 重要
菜单、页面路由和按钮权限在后端 `PermissionCodes` 与 `BuiltinMenuManifest` 中声明，API 启动时自动同步到 `sys_menu` 和 `sys_permission`。用 SQL 手工插入、清单里没有的菜单会在下次启动时被删除。
:::

```csharp
// Art.Domain/Constants/PermissionCodes.cs
public const string OrderPage = "order";
public const string OrderAdd = "business:order:add";

// Art.Core/Services/Admin/System/BuiltinMenuManifest.cs
// Menus：ID、父级编码、名称、编码、路由、组件、图标、排序
new(1000000000002005, "system", "订单管理", PermissionCodes.OrderPage,
    "/system/order", "/system/order", "ri:file-list-3-line", 4),

// Permissions：ID、所属页面编码、名称、编码、排序
new(1000000000003009, PermissionCodes.OrderPage, "新增", PermissionCodes.OrderAdd, 1),
```

重启 API 后，超级管理员自动拥有新菜单和权限，其他角色在“角色管理”中分配。

## 执行迁移

```bash
# 手动执行 SQL 文件
mysql -h localhost -P 3306 -u root -p art < database/migrations/20260217_xxx.sql
```

## 升级已有数据库

全新安装只需执行 `schemas/` 和 `seeds/`，它们已包含所有迁移的结果。升级已有数据库时，按文件名顺序执行上次升级之后新增的迁移脚本。

| 脚本 | 说明 |
| --- | --- |
| `20261207_hash_tokens.sql` | 把 `token_access` / `token_refresh` 中的明文 Token 就地转换为 SHA-256 摘要，现有会话保持有效；可重复执行 |
| `20261207_unique_rbac_codes.sql` | 角色、菜单、权限编码改为唯一索引。执行前先用脚本注释中的查询确认没有重复编码，有重复需先合并或改名 |
| `20261210_prune_template_menus.sql` | 清理早期模板的示例菜单，升级为现在的三层分组；保留用户、角色和已有授权，可重复执行 |

## 注意事项

1. **无外键约束** — 所有迁移脚本中不要添加 `FOREIGN KEY` 约束
2. **幂等性** — 建议使用 `IF NOT EXISTS` 或 `INSERT IGNORE` 确保可重复执行
3. **Schema 同步** — 每次写迁移脚本后，务必同步更新 `schemas/01_core_tables.sql`
4. **Seeds 同步** — 如果修改了初始数据，同步更新 `seeds/` 中的对应文件
