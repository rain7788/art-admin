<div align="center">

<img src="docs/public/logo.svg" width="76" alt="">

# Art Admin

**The full-stack admin framework for AI coding agents**

Written in .NET 10 and Vue 3, with permissions, logging, queues, and distributed locks ready to use.<br>Your AI agent reads the rules and keeps building. You set the requirements and review the results.

English &nbsp;|&nbsp; [简体中文](README.zh-CN.md)

[Live demo](https://admin.aftbay.com) &nbsp;·&nbsp; [Website](https://aftbay.com/en/) &nbsp;·&nbsp; [Docs](https://aftbay.com/en/guide/introduction) &nbsp;·&nbsp; [Quick start](#quick-start)

<br>

<a href="https://admin.aftbay.com"><img src=".github/images/overview.webp" alt="Overview page with request trend, health status, and recent requests"></a>

<sub>Demo login <code>admin</code> / <code>123456</code>, read-only. The admin pages are currently in Chinese. Screenshots show sample data.</sub>

</div>

<br>

## A look inside

Dark by default, with a light theme and a follow-system option. The starfield is drawn in real time and stops when the page is in the background or has been idle for a while, so it doesn't waste power.

<table>
  <tr>
    <td width="50%"><img src=".github/images/login.webp" alt="Sign-in page with a live starfield background"></td>
    <td width="50%"><img src=".github/images/distributed-lock.webp" alt="Distributed lock lab with a curve of the remaining lock time"></td>
  </tr>
  <tr>
    <td align="center"><b>Sign in</b><br><sub>Just the starfield, nothing extra</sub></td>
    <td align="center"><b>Distributed lock</b><br><sub>The curve shows the time left on the lock</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/images/delay-queue.webp" alt="Delay queue lab where each peak is a message waiting to come due"></td>
    <td width="50%"><img src=".github/images/message-queue.webp" alt="Message queue lab where the curve length is the number of pending messages"></td>
  </tr>
  <tr>
    <td align="center"><b>Delay queue</b><br><sub>Each peak is a message, due when it reaches the left edge</sub></td>
    <td align="center"><b>Message queue</b><br><sub>Push 100 messages and watch them drain</sub></td>
  </tr>
</table>

The lock and queue labs call the real backend, and you can try them on the demo site.

## What's already built

| Feature | Details |
| --- | --- |
| [Sign-in and tokens](https://aftbay.com/en/backend/authentication) | Reference tokens you can revoke at any time, separate for admin and app clients, with lockout after repeated wrong passwords |
| [Role permissions](https://aftbay.com/en/frontend/permission) | Users, roles, menus, and buttons. API endpoints and front-end buttons share the same permission codes |
| [System logs](https://aftbay.com/en/backend/logging) | One MySQL table per day, with passwords and other sensitive values masked and logs older than 30 days removed |
| [Distributed locks](https://aftbay.com/en/backend/distributed-lock) | Return at once, or wait in line with automatic renewal |
| [Message queue](https://aftbay.com/en/backend/message-queue) · [Delay queue](https://aftbay.com/en/backend/delay-queue) | Built on Redis, with no message broker to deploy |
| [Task scheduler](https://aftbay.com/en/backend/task-scheduler) | Runs in a set time window, once across all instances, and waits for running tasks on shutdown |
| [Multi-tenancy](https://aftbay.com/en/backend/multi-tenancy) | Implement one interface on an entity, and filtering and tenant IDs are handled for you |
| [Snowflake IDs](https://aftbay.com/en/backend/snowflake-id) | Redis assigns the WorkerId, and IDs keep full precision in the browser |
| [Tables and filters](https://aftbay.com/en/frontend/use-table) | One hook handles paging, search, refresh, and column settings |

## Why it works well with AI agents

Four `AGENTS.md` files apply by directory. They name the base class to use, the code to follow, and the checks to run after a change, so you don't have to explain the project every time. If an admin endpoint has no access rule, or a permission code isn't registered, the tests fail.

The code has no hidden conventions either. A new endpoint takes two pieces, and both are registered automatically:

```csharp
// Art.Api: the router only maps routes and permissions. Final path: /admin/system/role/list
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

// Art.Core: business logic lives in services. [Service] makes the class injectable
[Service(ServiceLifetime.Scoped)]
public class SysRoleService
{
    public async Task<RoleListResponse> GetRoleListAsync(RoleListRequest request)
    {
        // Query, page, return
    }
}
```

Implement `IAppRouterBase` or `ICommonRouterBase` instead of `IAdminRouterBase`, and the endpoint moves to `/app/*` for app clients or `/common/*` for public access.

## Quick start

You need .NET 10 SDK, Node.js 20+, pnpm 10+, MySQL 8.0+, and Redis 6.0+.

**1. Create the database**

```bash
git clone https://github.com/rain7788/art-admin.git
cd art-admin
mysql -u root -p -e "CREATE DATABASE art DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p art < database/schemas/01_core_tables.sql
mysql -u root -p art < database/seeds/01_sys_user.sql
```

A fresh install needs only these two scripts. `database/migrations/` is for [upgrading an existing database](https://aftbay.com/en/database/migration).

**2. Start the backend**

Set the MySQL and Redis connections in `backend/Art.Api/appsettings.json`, then run:

```bash
cd backend/Art.Api
ASPNETCORE_ENVIRONMENT=Development dotnet run
```

**3. Start the admin**

In another terminal, from the repository root:

```bash
cd web-admin
pnpm install
pnpm dev
```

Open `http://localhost:5173` and sign in with `admin` / `123456`. The API runs at `http://localhost:5055`. Change the default password before real use.

## Project structure

```text
├── backend/
│   ├── Art.Api/        Routes, middleware setup, and startup
│   ├── Art.Core/       Business services and background workers
│   ├── Art.Domain/     Entities, enums, and exceptions, with no dependency on other layers
│   └── Art.Infra/      Database, Redis, logging, and task scheduling
├── web-admin/          Vue 3 admin
├── database/           Schema, seed data, and upgrade scripts
├── docs/               Website and docs in Chinese and English
└── deploy/             K3s manifests and release script
```

| | Stack |
| --- | --- |
| Backend | .NET 10 Minimal API · EF Core 9 · MySQL 8 · FreeRedis · Serilog |
| Admin | Vue 3.5 · TypeScript · Element Plus · Tailwind CSS 4 · Vite 7 · Pinia 3 |

It is a modular monolith by choice. Here is [why it doesn't start with microservices](https://aftbay.com/en/guide/why-not-microservices).

## Deployment

```bash
docker build -t art-api backend
docker run -d -p 5055:80 \
  -e ConnectionStrings__DefaultConnection="server=...;database=art;user=...;password=..." \
  -e ConnectionStrings__Redis="redis:6379" \
  art-api

docker build -t art-web-admin web-admin
docker run -d -p 8080:80 -e VITE_API_URL="https://api.example.com" art-web-admin
```

See [Docker](https://aftbay.com/en/deployment/docker), [Kubernetes](https://aftbay.com/en/deployment/kubernetes), and [manual releases](https://aftbay.com/en/deployment/ci-cd) for more. To run a public demo, set `Settings__DemoMode=true` to [block writes](https://aftbay.com/en/guide/introduction#demo-mode) everywhere except the lab pages.

## Contributing

[Issues](https://github.com/rain7788/art-admin/issues) and pull requests are welcome. Before changing code, read the `AGENTS.md` in that directory for the conventions and the checks to run. The rules are written in Chinese, and AI agents can follow them as they are.

## License

[MIT](LICENSE), free for commercial use.
