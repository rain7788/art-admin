# Art Admin Repository Instructions

本文件适用于整个仓库；进入子目录后同时遵循距离目标文件最近的 `AGENTS.md`。

## 架构速览

后台管理框架：.NET 10 Minimal API 单体 + MySQL 8 + Redis，管理端用 Vue 3，官网和文档用 VitePress。

| 路径 | 职责 | 规则 |
| --- | --- | --- |
| `backend/` | API、业务、后台任务和基础设施 | `backend/AGENTS.md` |
| `web-admin/` | Vue 3 管理端 | `web-admin/AGENTS.md` |
| `docs/` | 官网首页和中英文文档 | `docs/AGENTS.md` |
| `database/` | 建表脚本、初始数据和迁移脚本，纯 SQL | 本文件 |
| `deploy/` | K3s 清单和手动发布脚本 | 本文件、`deploy/README.md` |

一次后台请求依次经过：页面 `web-admin/src/views/` → 接口函数 `web-admin/src/api/` → 中间件校验登录和权限（`Art.Infra`）→ Router（`Art.Api`）→ Service（`Art.Core`）→ `ArtDbContext` 或 Redis（`Art.Infra`）。实体、枚举和异常在 `Art.Domain`。

### 容易猜错的约定

- 菜单、页面路由和按钮权限由代码声明：编码写在 `PermissionCodes`，清单写在 `BuiltinMenuManifest`，API 启动时同步到 `sys_menu` / `sys_permission`。不写菜单 SQL，不改前端静态路由；清单里没有的菜单和权限会在下次启动时被删除。
- 接口成功时直接返回数据，没有 `{ code, data }` 外壳；失败时返回对应的 HTTP 状态码和 `{ code, msg }`。值为 `null` 的字段不会出现在响应里。
- 主键是 `long` 雪花 ID，超出 JavaScript 安全整数时以字符串返回。前端类型写 `string`，原样传回，不转成数字。
- 不使用 EF Core Migrations、数据库外键、Repository 层、MediatR 或 AutoMapper。

## 工作方式

- 修改前先定位现有定义、调用点和同类生产实现，不猜测 API、类型、路径或依赖。
- 已有公共组件、扩展方法、Service 或基础设施时必须复用；能力不足时优先扩展原实现并补测试，不新增职责重复的 Helper、封装或依赖。
- 多种写法并存时，以目标目录最近的生产代码和子目录 `AGENTS.md` 中的推荐实现为准；Demo 只用于学习其明确演示的能力。
- 改动保持在任务范围内，不夹带无关重构，不修改生成物或依赖目录，不写入真实凭据。

## 新增一个后台功能

按顺序做，不需要的步骤跳过。完整样板是角色管理，每一步都能找到对应文件。

1. **表结构**：更新 `database/schemas/01_core_tables.sql`，新增 `database/migrations/yyyyMMdd_desc.sql`；初始数据有变化时同步 `database/seeds/`。
2. **实体**：`Art.Domain/Entities/SysRole.cs`，并在 `Art.Infra/Data/ArtDbContext.cs` 增加 `DbSet`。
3. **业务**：`Art.Core/Services/Admin/System/SysRoleService.cs`，请求和响应模型放在同一文件底部。
4. **权限和菜单**：在 `Art.Domain/Constants/PermissionCodes.cs` 增加编码，在 `Art.Core/Services/Admin/System/BuiltinMenuManifest.cs` 登记页面和按钮。
5. **接口**：`Art.Api/Routes/Admin/System/SysRoleRouter.cs`，每个接口声明访问规则。
6. **管理端**：类型 `src/types/api/api.d.ts`、接口函数 `src/api/system-manage.ts`、页面 `src/views/system/role/index.vue`。
7. **测试和文档**：`backend/tests/Art.Tests/Services/Admin/SysRoleServiceTests.cs`；用户可见的变化同步 `docs/zh/` 和 `docs/en/`。

重启 API 后菜单才会出现。超级管理员自动拥有新菜单和权限，其他角色在“角色管理”里分配。

## 跨模块同步

- 改表结构时，`database/schemas/`、相关 `database/seeds/` 和新的迁移脚本一起改。全新安装只执行前两者，迁移脚本只用于升级已有数据库。
- 改接口路由或模型时，同步后端、`web-admin/src/api/`、TypeScript 类型及中英文文档。
- 改用户可见的功能或配置时，保持 `docs/zh/` 与 `docs/en/` 一致。根目录 `README.md`（英文，默认）与 `README.zh-CN.md`（中文）同步修改，结构和事实保持一致。
- 行为变更和缺陷修复增加验证外部可观察行为的测试。

## 本地运行

需要 .NET 10 SDK、Node.js 20+、pnpm 10+、MySQL 8 和 Redis 6+。连接配置在 `backend/Art.Api/appsettings.json`，本机的连接信息不要提交。

| 服务 | 命令（仓库根目录） | 地址 |
| --- | --- | --- |
| 后端 | `ASPNETCORE_ENVIRONMENT=Development dotnet run --project backend/Art.Api` | `http://localhost:5055` |
| 管理端 | `pnpm --dir web-admin dev` | `http://localhost:5173` |
| 文档 | `pnpm --dir docs dev` | `http://localhost:5174` |

## 验证

| 范围 | 最小完整验证 |
| --- | --- |
| 后端 | `dotnet test backend/Art.sln --configuration Release`；改动会话、权限查询、Redis 缓存或 SQL 行为时，再按 `backend/tests/docker-compose.integration.yml` 运行集成测试 |
| 前端 | `pnpm --dir web-admin exec vue-tsc --noEmit`、改动文件 ESLint；生产代码尽可能执行 build |
| 文档 | `pnpm --dir docs build` |
| Docker | 构建对应 Dockerfile |
| 部署 | 解析改动的 YAML；改发布脚本时运行 `python3 deploy/test_deploy.py` |

不要为通过验证而批量修复历史问题；被基线问题阻断时，说明本次结果与剩余风险。

## 手动发布

- 仅在用户要求发布时运行 `./deploy/deploy.sh docs|frontend|backend|all`（选一个参数）。官网对应 `docs`，管理端对应 `frontend`。先核对本地 HEAD、工作区和目标版本，脚本只构建已提交内容。Git 推送和发布各自独立。
- 本机通过 `~/.config/hanghai/tencent-k3s-access.json` 的 `host`、`~/.ssh/hanghai_github_actions` 和 `~/.ssh/hanghai_github_known_hosts` 以 `ubuntu` 连接单节点 K3s，严格验证主机。只读 host 字段。远端执行 `sudo -n k3s kubectl -n apps`，操作范围限于本项目。避免使用本机默认 kubeconfig。
- 先检查迁移和部署配置差异。脚本通过 SSH 直传镜像，只更新已有 Deployment 的镜像；`deploy/apps/` 里的清单（如 Ingress）有改动时需要另外应用。发布后检查滚动状态及对应公网入口。详见 [deploy/README.md](deploy/README.md)。
