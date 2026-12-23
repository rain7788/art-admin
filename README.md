<div align="center">

<img src="docs/public/logo.svg" width="76" alt="">

# Art Admin

**为 AI 协作而生的全栈后台框架**

.NET 10 与 Vue 3 写成的后台底座。权限、日志、队列和分布式锁都已就绪，<br>人和 AI 照着同一套约定写代码。

[在线演示](https://admin.aftbay.com) &nbsp;·&nbsp; [官网](https://aftbay.com/zh/) &nbsp;·&nbsp; [文档](https://aftbay.com/zh/guide/introduction) &nbsp;·&nbsp; [快速开始](#快速开始) &nbsp;·&nbsp; [English Docs](https://aftbay.com/en/guide/introduction)

<br>

<a href="https://admin.aftbay.com"><img src=".github/images/overview.webp" alt="总览页：请求趋势、健康状态和最近请求"></a>

<sub>演示账号 <code>admin</code> / <code>123456</code>，只读。截图均为示例数据。</sub>

</div>

<br>

## 界面

默认深色，可以切换亮色或跟随系统。背景里的星空实时绘制，页面切到后台或长时间没有操作时会自动停下，不白耗电。

<table>
  <tr>
    <td width="50%"><img src=".github/images/login.webp" alt="登录页：动态星空背景"></td>
    <td width="50%"><img src=".github/images/distributed-lock.webp" alt="分布式锁实验页：锁的剩余时间曲线"></td>
  </tr>
  <tr>
    <td align="center"><b>登录</b><br><sub>星空就是背景，没有多余的装饰</sub></td>
    <td align="center"><b>分布式锁</b><br><sub>曲线是锁的剩余时间，抢锁和排队都看得见</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/images/delay-queue.webp" alt="延迟队列实验页：每个波峰是一条等待到期的消息"></td>
    <td width="50%"><img src=".github/images/message-queue.webp" alt="消息队列实验页：曲线长度表示待消费的消息数"></td>
  </tr>
  <tr>
    <td align="center"><b>延迟队列</b><br><sub>每个波峰是一条消息，走到最左端就到期</sub></td>
    <td align="center"><b>消息队列</b><br><sub>一次推送 100 条，看后台逐条取走</sub></td>
  </tr>
</table>

锁和队列的实验页连着真实的后端接口，在演示站上可以直接动手试。

## 已经写好的部分

| 能力 | 说明 |
| --- | --- |
| [登录与令牌](https://aftbay.com/zh/backend/authentication) | 引用令牌，可随时撤销；管理端和应用端互相隔离；连续输错密码会锁定 |
| [角色权限](https://aftbay.com/zh/frontend/permission) | 用户、角色、菜单、按钮四级，后端接口和前端按钮用同一套权限编码 |
| [系统日志](https://aftbay.com/zh/backend/logging) | 按天分表写入 MySQL，密码等敏感内容自动脱敏，30 天前的自动清理 |
| [分布式锁](https://aftbay.com/zh/backend/distributed-lock) | 可以立即返回，也可以排队等待并自动续期 |
| [消息队列](https://aftbay.com/zh/backend/message-queue) · [延迟队列](https://aftbay.com/zh/backend/delay-queue) | 直接用 Redis，不需要另外部署消息中间件 |
| [任务调度](https://aftbay.com/zh/backend/task-scheduler) | 限定执行时段，多个实例同时在线也只跑一次，关闭时等任务收尾 |
| [多租户](https://aftbay.com/zh/backend/multi-tenancy) | 实体实现一个接口，过滤和填充自动完成 |
| [雪花 ID](https://aftbay.com/zh/backend/snowflake-id) | WorkerId 由 Redis 自动分配，前端不会丢精度 |
| [表格与筛选](https://aftbay.com/zh/frontend/use-table) | 分页、搜索、刷新和列设置由一个 Hook 管理 |

## 为什么适合和 AI 一起写

仓库里有四份 `AGENTS.md`，按目录生效，写明用哪个基类、参考哪段实现、改完跑什么验证。AI 助手读完就能照着写，不用每次重新解释项目。

代码本身也没有藏起来的约定。加一个接口只需要两段，都会自动注册：

```csharp
// Art.Api：路由只负责映射和权限，最终地址是 /admin/system/role/list
public class SysRoleRouter : IAdminRouterBase
{
    public void AddRoutes(RouteGroupBuilder group)
    {
        var roleGroup = group.MapGroup("system/role");

        roleGroup.MapPost("list", async (RoleListRequest request, SysRoleService service) =>
            await service.GetRoleListAsync(request))
            .RequireMenu(PermissionCodes.RolePage);
    }
}

// Art.Core：业务写在 Service，标上 [Service] 就能注入
[Service(ServiceLifetime.Scoped)]
public class SysRoleService
{
    public async Task<RoleListResponse> GetRoleListAsync(RoleListRequest request)
    {
        // 查询、分页、返回
    }
}
```

把 `IAdminRouterBase` 换成 `IAppRouterBase` 或 `ICommonRouterBase`，接口就分到应用端 `/app/*` 或公共端 `/common/*`。

## 快速开始

需要 .NET 10 SDK、Node.js 20+、pnpm 10+、MySQL 8.0+ 和 Redis 6.0+。

**1. 建库**

```bash
git clone https://github.com/rain7788/dotnet10-vue3-admin-clean-architecture.git
cd dotnet10-vue3-admin-clean-architecture
mysql -u root -p -e "CREATE DATABASE art DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p art < database/schemas/01_core_tables.sql
mysql -u root -p art < database/seeds/01_sys_user.sql
```

全新安装只需要这两个脚本。`database/migrations/` 用来[升级已有数据库](https://aftbay.com/zh/database/migration)。

**2. 启动后端**

先在 `backend/Art.Api/appsettings.json` 里填好 MySQL 和 Redis 的连接，再运行：

```bash
cd backend/Art.Api
ASPNETCORE_ENVIRONMENT=Development dotnet run
```

**3. 启动管理端**

```bash
cd web-admin
pnpm install
pnpm dev
```

打开 `http://localhost:5173`，用 `admin` / `123456` 登录。后端在 `http://localhost:5055`。正式使用前请先修改初始密码。

## 项目结构

```text
├── backend/
│   ├── Art.Api/        路由、中间件和启动配置
│   ├── Art.Core/       业务服务和后台任务
│   ├── Art.Domain/     实体、枚举和业务异常，不依赖其他层
│   └── Art.Infra/      数据库、Redis、日志和任务调度
├── web-admin/          Vue 3 管理端
├── database/           表结构、初始数据和升级脚本
├── docs/               中英文文档站
└── deploy/             K3s 清单和发布脚本
```

| | 技术栈 |
| --- | --- |
| 后端 | .NET 10 Minimal API · EF Core 9 · MySQL 8 · FreeRedis · Serilog |
| 管理端 | Vue 3.5 · TypeScript · Element Plus · Tailwind CSS 4 · Vite 7 · Pinia 3 |

它是模块化单体，没有一上来就拆微服务，原因写在[这里](https://aftbay.com/zh/guide/why-not-microservices)。

## 部署

```bash
docker build -t art-api backend
docker run -d -p 5055:80 \
  -e ConnectionStrings__DefaultConnection="server=...;database=art;user=...;password=..." \
  -e ConnectionStrings__Redis="redis:6379" \
  art-api

docker build -t art-web-admin web-admin
docker run -d -p 8080:80 -e VITE_API_URL="https://api.example.com" art-web-admin
```

更多内容见 [Docker](https://aftbay.com/zh/deployment/docker)、[Kubernetes](https://aftbay.com/zh/deployment/kubernetes) 和[手动发布](https://aftbay.com/zh/deployment/ci-cd)。要搭公开演示站，设置 `Settings__DemoMode=true` 就会[拦截写操作](https://aftbay.com/zh/guide/introduction#demo-模式)，实验页除外。

## 参与

欢迎提交 [Issue](https://github.com/rain7788/dotnet10-vue3-admin-clean-architecture/issues) 和 Pull Request。改代码前先看对应目录的 `AGENTS.md`，里面有写法约定和需要跑的验证。

## 许可

[MIT](https://opensource.org/licenses/MIT)，可以免费商用。
