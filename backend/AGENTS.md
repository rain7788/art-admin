# Backend Instructions

本文件适用于 `backend/`，同时遵循仓库根目录 `AGENTS.md`。

## 架构边界

| 项目 | 职责 | 允许引用 |
| --- | --- | --- |
| `Art.Domain` | 实体、枚举、异常、共享模型 | 无 |
| `Art.Infra` | 数据访问、缓存、框架能力 | `Art.Domain` |
| `Art.Core` | 业务 Service、Worker | `Art.Domain`、`Art.Infra` |
| `Art.Api` | 路由、启动和应用装配 | `Art.Core`、`Art.Domain`、`Art.Infra` |

- Router 只负责映射、绑定和元数据，业务放 Service；框架能力放 `Art.Infra`。
- Admin、App 业务分别放 `Services/Admin/`、`Services/App/`；`Shared/` 只放真正跨端的逻辑，通过参数传值，不注入 `RequestContext`。
- `Services/App/` 里的几个 Service 目前是空壳，`Routes/App/` 还没有路由；新增应用端功能参照 Admin 的写法，路由实现 `IAppRouterBase`。
- 测试统一放在 `backend/tests/`，默认使用 `tests/Art.Tests/`。

## 推荐实现索引

新增实现前先阅读对应基础设施定义和参考调用；直接复用或扩展，不创建平行实现。

| 场景 | 基础设施 | 参考实现 |
| --- | --- | --- |
| Minimal API + Service | `IAdminRouterBase`、`ServiceAttribute` | `Art.Api/Routes/Admin/System/SysRoleRouter.cs`、`Art.Core/Services/Admin/System/SysRoleService.cs` |
| EF 动态筛选与分页 | `PredicateBuilder`、`AsExpandable` | `Art.Core/Services/Admin/System/SysUserService.cs` 的 `GetUserListAsync` |
| 新增和编辑共用接口 | `RequirePermission` + `PermissionChecker.EnsureAnyAsync` | `Art.Core/Services/Admin/System/SysRoleService.cs` 的 `UpdateRoleAsync` |
| 菜单和按钮权限 | `PermissionCodes`、`BuiltinMenuManifest` | `Art.Core/Services/Admin/System/BuiltinMenuManifest.cs` |
| 当前用户、IP、租户 | `RequestContext`（构造函数注入） | `Art.Core/Services/Admin/System/SysRoleService.cs` |
| 业务错误 | `Art.Domain/Exceptions/CustomException.cs` | 参数或业务错误抛 `BadRequestException`，无权限抛 `ForbiddenException` |
| 多租户数据 | `ITenantEntity` | `Art.Infra/MultiTenancy/MultiTenantDbContext.cs` 自动过滤和填充 |
| JSON 字段 | `HasJsonConversion` | `Art.Infra/Extensions/EntityFrameworkExtensions.cs` |
| Redis 分布式锁 | `Art.Infra/Cache/RedisLockExtensions.cs` | `Art.Core/Services/Admin/Demo/DemoDistributedLockService.cs` |
| Redis List 消息队列 | FreeRedis `LPush` / `RPop` | `Art.Core/Services/Admin/Demo/DemoMessageQueueService.cs`、`Art.Core/Workers/DemoMessageQueueWorker.cs` |
| Redis 延迟队列 | `Art.Infra/Cache/RedisDelayQueueExtensions.cs` | `Art.Core/Services/Admin/Demo/DemoDelayQueueService.cs`、`Art.Core/Workers/DemoDelayQueueWorker.cs` |
| 周期与长期任务 | `Art.Infra/Framework/Jobs/ITaskScheduler.cs` | `Art.Core/Workers/DailyWorker.cs`、`Art.Api/Hosting/TaskConfiguration.cs` |

以上 Demo 仅是对应基础设施的用法样板，业务校验、消息模型和错误处理按目标模块设计。

## 领域与 EF

- ID 使用 `long`，通过 `IdGen.NextId()` 生成；实体继承 `EntityBase` 或 `EntityBaseWithUpdate`，使用 `[Table]`，数据库为 MySQL 8.0、snake_case。
- 请求/响应 DTO 默认放对应 Service 文件底部；跨 Service 模型放 `Art.Domain/Models/Admin/` 或 `Models/App/`。
- 分页请求用可空的 `PageIndex`、`PageSize`，响应用 `Total`、`Items`。页码和条数经 `Paging.Normalize`、`Paging.Skip` 处理，每页最多 100 条。日志接口返回 `Page`、`Data` 是按天分表查询的历史格式，不要照抄。
- 多条件查询沿用 `PredicateBuilder + AsExpandable`；分页沿用 `CountAsync + Skip/Take + Select + ToListAsync`，排序末尾加 `Id` 保证翻页稳定，不要自行增加 Repository 或分页封装。
- 更新接口中没传（`null`）的字段保持原值；允许清空的文本字段由前端传空字符串。
- 同一次业务的改动集中到一次 `SaveChangesAsync`；用到 `ExecuteUpdate` / `ExecuteDelete` 或必须分步提交时才开事务。
- 保留 `ArtDbContext` 的多租户过滤；修改公共查询、事务或并发行为前检查所有调用方。
- 单语句 `if` 不加花括号，多语句或嵌套控制流保留花括号。

## 注册与路由

- 常规 Service 使用 `[Service(ServiceLifetime.Scoped)]` 自动注册，不在 `Program.cs` 重复注册。
- Admin、App、公开路由分别实现 `IAdminRouterBase`、`IAppRouterBase`、`ICommonRouterBase`；列表查询统一 POST，筛选和分页放请求体。
- 后台接口必须显式声明访问规则（`RequireMenu`、`RequirePermission`、`RequireSuperAdmin` 或 `AllowAnyAdmin`）；需要匿名访问时使用 `.AllowAnonymous()`，不复制鉴权逻辑。
- 使用现有业务异常，由中间件统一返回 `{ code, msg }`，不在 Router 或 Service 里包装响应。`ErrorCodes` 中玩家、交易、航行等编码是早期遗留，新功能不要使用。
- 请求正文含密码等敏感内容时加 `.SkipBodyLogging()`；高频轮询接口按需加 `.SkipRequestLogging()`。

## 菜单与权限

- 页面编码常量以 `Page` 结尾，配合 `RequireMenu`；按钮编码格式为 `模块:资源:动作`，配合 `RequirePermission`。`PermissionCodes` 里的每个编码都要登记到 `BuiltinMenuManifest`，否则测试不通过。
- 清单中父级写在子级前面，ID 使用新的固定值。`Component` 是相对 `web-admin/src/views` 的路径，例如 `/system/user`；一级分组写 `/index/index`，二级分组留空。
- 启动同步只更新已有菜单的路径和组件；显示名称、图标、分组、排序和可见性以后台调整为准，改清单里的这些默认值不影响已有数据库。
- 改编码等于删除旧权限再新建，已分配给角色的授权会丢失。
- 同步失败只记警告日志，API 照常启动；新菜单没出现时先看启动日志。
- 不要求登录或只要求登录的后台接口，还要登记到 `AdminRoutePermissionTests` 的白名单并写明原因。

## Worker 与队列

- Worker 使用 `[TaskWorker]`，固定为无状态单例；不得注入 `ArtDbContext`、`RequestContext` 或其他 Scoped 服务。数据库访问使用 `IDbContextFactory<ArtDbContext>`，每轮创建并释放 DbContext。
- 任务只在 `Art.Api/Hosting/TaskConfiguration.cs` 注册。普通周期任务使用 `AddRecurringTask`；队列消费和需要运行窗口的任务使用 `AddLongRunningTask`。
- 长期任务的循环由调度器负责。Worker 每次只处理一个有上限的批次并返回，不自行编写常驻循环；消费节奏由 `processingInterval` 控制。
- `interval` 是周期检查间隔，或长期任务窗口结束/抢锁失败后的重试间隔；`runDuration` 是长期任务单轮窗口；`processingInterval` 是窗口内两次调用的间隔。
- Worker 在批次和工作单元边界检查 `CancellationToken`；取消时让 `OperationCanceledException` 向调度器传播。
- 调度任务默认启用 Redis 分布式锁。需要防重复或时间窗口时配置 `allowedHours`、`preventDuplicateInterval` 和稳定 `taskName`；确认允许多实例并发后才关闭锁。
- 业务缓存 key 和队列名统一放 `Art.Domain/Constants/CacheKeys.cs`。普通 FIFO 队列沿用 `LPush + RPop`；延迟队列使用 `DelayQueuePublish/Batch/Consume`，不要重写 Sorted Set 或 Lua 消费逻辑。
- 消费必须限制单批数量。延迟队列使用 `DelayQueueConsume` 的原子领取；不要先查询再手工删除。
- 修改 Worker 生命周期、构造函数或注册规则时，同步更新 `TaskWorkerArchitectureTests`。

## Redis 锁

- 锁必须使用 `RedisLockExtensions`，key 不手工添加 `lock:` 前缀。
- 快速失败使用 `TryLock`；等待和自动续期使用 `LockAsync`，并以 `using` / `await using` 释放。
- 现有锁能力不足时扩展 `RedisLockExtensions` 并补测试，不在业务 Service 内另写锁协议。

## 验证

- 使用 xUnit。Service 测试用 `TestSupport/TestDatabase.cs`（SQLite 内存库）准备数据，用 `AdminScope` 模拟登录用户，写法参考 `Services/Admin/SysRoleServiceTests.cs`。
- 外部 Redis、MySQL 测试放在 `tests/Art.Tests/Integration/`，标记 `[Trait("Category", "Integration")]` 并使用 `IntegrationFact`（缺少连接信息时自动跳过），通过 `tests/docker-compose.integration.yml` 在容器内运行。
- 后端改动后从仓库根目录运行：`dotnet test backend/Art.sln --configuration Release`。
