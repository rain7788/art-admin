export type LocaleKey = 'zh' | 'en'

interface Link {
  text: string
  link: string
}

export interface HomeLocaleContent {
  hero: {
    title: [string, string]
    lead: string
    demo: Link
    start: Link
    note: string
  }
  stage: {
    screens: Array<{ id: 'home' | 'log' | 'role' | 'lock'; name: string; text: string; alt: string }>
  }
  rules: {
    title: string
    lead: string
    source: string
    /** lines 为右侧代码行号（router 与 service 各自从 1 开始） */
    items: Array<{ text: string; file: 'router' | 'service'; lines: number[] }>
    link: Link
  }
  layers: {
    title: string
    lead: string
    database: string
    items: Array<{ name: string; text: string; code: string }>
    domain: { name: string; text: string; code: string }
    link: Link
  }
  infra: {
    title: string
    lead: string
    lock: {
      title: string
      text: string
      speed: string
      holding: string
      waiting: string
      down: string
      crash: string
      crashed: string
      log: { acquire: string; renew: string; release: string; crash: string; expire: string }
      link: string
    }
    delay: {
      title: string
      text: string
      now: string
      add: string
      consumed: string
      waitingCount: string
      link: string
    }
    queue: { title: string; text: string; action: string; length: string; link: string }
    id: { title: string; text: string; action: string; time: string; seq: string; link: string }
    task: { title: string; text: string; items: [string, string]; link: string }
    log: { title: string; text: string; today: string; link: string }
    moreTitle: string
    more: Array<{ name: string; text: string; link: string }>
  }
  choices: {
    title: string
    items: Array<{ title: string; text: string }>
    link: Link
  }
  start: {
    title: string
    lead: string
    copy: string
    copied: string
    steps: Array<{ title: string; command: string; note: string }>
    stack: Array<{ name: string; items: string[] }>
    link: Link
  }
  final: {
    title: string
    lead: string
  }
}

const DEMO_URL = 'https://admin.aftbay.com'
const REPO_URL = 'https://github.com/rain7788/dotnet10-vue3-admin-clean-architecture'

/** 摘自 backend/Art.Api/Routes/Admin/System/SysRoleRouter.cs */
export const ROUTER_CODE = `public class SysRoleRouter : IAdminRouterBase
{
    public void AddRoutes(RouteGroupBuilder group)
    {
        var roleGroup = group.MapGroup("system/role")
            .WithGroupName(ApiGroups.Admin)
            .WithTags("角色管理");

        // 获取角色列表
        roleGroup.MapPost("list", async (RoleListRequest request, SysRoleService service) =>
            await service.GetRoleListAsync(request))
            .RequireMenu(PermissionCodes.RolePage)
            .WithSummary("获取角色列表");`

/** 摘自 backend/Art.Core/Services/Admin/System/SysRoleService.cs，⋯ 处有省略 */
export const SERVICE_CODE = `[Service(ServiceLifetime.Scoped)]
public class SysRoleService
{
    ⋯
    public async Task<RoleListResponse> GetRoleListAsync(RoleListRequest request)
    {
        var predicate = PredicateBuilder.New<SysRole>(true);

        if (!string.IsNullOrWhiteSpace(request.Name))
            predicate = predicate.And(x => x.Name.Contains(request.Name));
        ⋯
        var query = _context.SysRole
            .AsExpandable()
            .Where(predicate)
            .OrderByDescending(x => x.CreatedTime)
            .ThenByDescending(x => x.Id);`

const SETUP_COMMANDS = {
  database: `git clone ${REPO_URL}.git
cd dotnet10-vue3-admin-clean-architecture
mysql -u root -p -e "CREATE DATABASE art DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p art < database/schemas/01_core_tables.sql
mysql -u root -p art < database/seeds/01_sys_user.sql`,
  backend: `cd backend/Art.Api
ASPNETCORE_ENVIRONMENT=Development dotnet run`,
  frontend: `cd web-admin
pnpm install
pnpm dev`,
}

const STACK = {
  backend: ['.NET 10 Minimal API', 'EF Core 9', 'MySQL 8', 'FreeRedis', 'Serilog', 'LinqKit'],
  frontend: ['Vue 3.5', 'TypeScript', 'Element Plus', 'Tailwind CSS 4', 'Vite 7', 'Pinia 3'],
}

export const homeContent: Record<LocaleKey, HomeLocaleContent> = {
  zh: {
    hero: {
      title: ['为 AI 协作而生的', '全栈后台框架'],
      lead: '.NET 10 与 Vue 3 写成的后台底座。权限、日志、队列和分布式锁都已就绪，人和 AI 照着同一套约定写代码。',
      demo: { text: '进入在线演示', link: DEMO_URL },
      start: { text: '快速开始', link: '/zh/guide/quick-start' },
      note: '演示账号 admin / 123456，只读。MIT 开源，可商用。',
    },
    stage: {
      screens: [
        { id: 'home', name: '总览', text: '请求趋势、健康状态和队列，打开就能看到。', alt: '管理后台总览页' },
        { id: 'log', name: '系统日志', text: '每天一张表，多个条件一起查。', alt: '管理后台系统日志页' },
        {
          id: 'role',
          name: '角色权限',
          text: '授权细到每个按钮，保存后立即生效。',
          alt: '管理后台角色权限抽屉',
        },
        {
          id: 'lock',
          name: '分布式实验室',
          text: '锁和队列可以在页面上直接动手试。',
          alt: '管理后台分布式锁实验页',
        },
      ],
    },
    rules: {
      title: '规则写进仓库，AI 照着写',
      lead: '仓库里有四份 AGENTS.md，按目录生效，写明用哪个基类、参考哪段实现。下面每条都是规则原文，点一条，就能看到它在真实代码里的落点。',
      source: '摘自 backend/AGENTS.md',
      items: [
        { text: 'Router 只负责映射、绑定和元数据，业务放 Service', file: 'router', lines: [11] },
        { text: '列表查询统一 POST，筛选和分页放请求体', file: 'router', lines: [10] },
        { text: '后台接口必须显式声明访问规则', file: 'router', lines: [12] },
        {
          text: '常规 Service 使用 [Service(ServiceLifetime.Scoped)] 自动注册',
          file: 'service',
          lines: [1, 2],
        },
        {
          text: '多条件查询沿用 PredicateBuilder + AsExpandable',
          file: 'service',
          lines: [7, 9, 10, 13, 14],
        },
      ],
      link: { text: '阅读设计理念', link: '/zh/guide/design-philosophy' },
    },
    layers: {
      title: '一个请求，穿过四层',
      lead: '每层只做一件事。引用方向写在项目文件里，写反了编译就不会通过。',
      database: 'MySQL',
      items: [
        { name: 'Art.Api', text: '匹配路由，校验登录与权限', code: 'SysRoleRouter' },
        { name: 'Art.Core', text: '拼条件、排序、分页', code: 'SysRoleService' },
        { name: 'Art.Infra', text: '访问数据库与 Redis，记录请求日志', code: 'ArtDbContext' },
      ],
      domain: {
        name: 'Art.Domain',
        text: '实体、枚举与业务异常。上面三层都用它，它不依赖任何一层。',
        code: 'SysRole',
      },
      link: { text: '查看架构总览', link: '/zh/backend/architecture' },
    },
    infra: {
      title: '最难写对的部分，已经写好了',
      lead: '分布式锁、延迟队列、雪花 ID 这些容易出错的代码，仓库里都有现成实现。下面的演示按源码规则在浏览器里模拟，可以动手试。',
      lock: {
        title: '分布式锁',
        text: '持有者每隔三分之一有效期自动续期。一旦宕机，续期停止，锁到期后由下一个实例接手。',
        speed: '演示为 6 倍速',
        holding: '持有锁',
        waiting: '等待',
        down: '宕机',
        crash: '让持有者宕机',
        crashed: '等待锁到期',
        log: {
          acquire: '{pod} 拿到锁',
          renew: '{pod} 自动续期到 30 秒',
          release: '{pod} 处理完成，释放锁',
          crash: '{pod} 宕机，不再续期',
          expire: '锁到期，自动释放',
        },
        link: '/zh/backend/distributed-lock',
      },
      delay: {
        title: '延迟队列',
        text: '消息按到期时间排队。到点后由一段 Lua 脚本取出并删除，多个消费者也不会重复拿到。',
        now: '现在',
        add: '{n} 秒后',
        consumed: '已消费',
        waitingCount: '等待中',
        link: '/zh/backend/delay-queue',
      },
      queue: {
        title: '消息队列',
        text: 'Redis List 先进先出，用来削峰。',
        action: '投递 8 条',
        length: '队列长度',
        link: '/zh/backend/message-queue',
      },
      id: {
        title: '雪花 ID',
        text: 'WorkerId 由 Redis 自动分配，不用手工配置。',
        action: '生成一个',
        time: '时间',
        seq: '序号',
        link: '/zh/backend/snowflake-id',
      },
      task: {
        title: '任务调度',
        text: '限定时段执行，多个实例同时在线也只跑一次。',
        items: ['清理日志', '清理过期令牌'],
        link: '/zh/backend/task-scheduler',
      },
      log: {
        title: '按天分表日志',
        text: '每天一张表，清理旧日志只需删表。',
        today: '今天',
        link: '/zh/backend/logging',
      },
      moreTitle: '这些也不用再写一遍',
      more: [
        { name: '多端隔离', text: '管理端、应用端各用各的令牌', link: '/zh/backend/authentication' },
        {
          name: '多租户',
          text: '实体实现 ITenantEntity，过滤与填充自动完成',
          link: '/zh/backend/multi-tenancy',
        },
        { name: '动态查询', text: '条件按需拼接，保持类型安全', link: '/zh/backend/ef-core/dynamic-query' },
        { name: '乐观锁', text: '并发更新时，后写的一方会得到提示', link: '/zh/backend/ef-core/concurrency' },
        { name: '统一异常', text: '抛出业务异常，中间件转成统一格式', link: '/zh/backend/exception' },
        { name: 'JSON 序列化', text: '超长整数自动转字符串，前端不丢精度', link: '/zh/backend/json' },
      ],
    },
    choices: {
      title: '三个刻意的选择',
      items: [
        {
          title: '用 Reference Token，不用 JWT',
          text: '令牌存在 Redis，踢人下线、禁用账号、修改权限都立即生效。',
        },
        {
          title: 'Router 直接调用 Service，不经 MediatR',
          text: '跳转一次就到业务代码，人和 AI 都少绕一层。',
        },
        { title: '先做模块化单体，不急着上微服务', text: '四层边界保持清楚，等业务真的长大了再拆。' },
      ],
      link: { text: '为什么不用微服务', link: '/zh/guide/why-not-microservices' },
    },
    start: {
      title: '三步跑起来',
      lead: '先准备好 .NET 10 SDK、Node.js 20、pnpm、MySQL 8.0 和 Redis 6.0，或更新的版本。',
      copy: '复制',
      copied: '已复制',
      steps: [
        {
          title: '克隆仓库，导入数据库',
          command: SETUP_COMMANDS.database,
          note: '全新安装只需要这些，不用逐个执行迁移。',
        },
        { title: '启动后端', command: SETUP_COMMANDS.backend, note: '接口运行在 :5055。' },
        {
          title: '启动管理端',
          command: SETUP_COMMANDS.frontend,
          note: '打开 :5173，用 admin / 123456 登录。',
        },
      ],
      stack: [
        { name: '后端', items: STACK.backend },
        { name: '管理端', items: STACK.frontend },
      ],
      link: { text: '阅读完整步骤', link: '/zh/guide/quick-start' },
    },
    final: {
      title: '进去看看',
      lead: '演示站开着只读保护，每个页面都可以随便点。',
    },
  },
  en: {
    hero: {
      title: ['The full-stack admin', 'built for AI teamwork'],
      lead: 'An admin foundation written in .NET 10 and Vue 3. Permissions, logging, queues, and distributed locks are ready to use, and people and AI write code by the same conventions.',
      demo: { text: 'Open the live demo', link: DEMO_URL },
      start: { text: 'Get started', link: '/en/guide/quick-start' },
      note: 'Demo login admin / 123456, read-only. MIT licensed for commercial use.',
    },
    stage: {
      screens: [
        {
          id: 'home',
          name: 'Overview',
          text: 'Request trend, health, and queues at a glance.',
          alt: 'Admin overview page',
        },
        {
          id: 'log',
          name: 'System logs',
          text: 'One table per day, searchable by several filters.',
          alt: 'Admin system log page',
        },
        {
          id: 'role',
          name: 'Role permissions',
          text: 'Grant access down to each button, effective on save.',
          alt: 'Admin role permission drawer',
        },
        {
          id: 'lock',
          name: 'Distributed lab',
          text: 'Try locks and queues right on the page.',
          alt: 'Admin distributed lock lab',
        },
      ],
    },
    rules: {
      title: 'Rules live in the repo, so AI follows them',
      lead: 'Four AGENTS.md files apply by directory and name the base class to use and the code to follow. Pick a rule to see where it lands in the real code.',
      source: 'Translated from backend/AGENTS.md',
      items: [
        {
          text: 'Routers only map, bind, and add metadata. Business logic goes in services',
          file: 'router',
          lines: [11],
        },
        { text: 'List queries use POST, with filters and paging in the body', file: 'router', lines: [10] },
        { text: 'Admin endpoints must declare their access rule', file: 'router', lines: [12] },
        {
          text: 'Services register themselves with [Service(ServiceLifetime.Scoped)]',
          file: 'service',
          lines: [1, 2],
        },
        {
          text: 'Multi-filter queries use PredicateBuilder + AsExpandable',
          file: 'service',
          lines: [7, 9, 10, 13, 14],
        },
      ],
      link: { text: 'Read the design philosophy', link: '/en/guide/design-philosophy' },
    },
    layers: {
      title: 'One request, four layers',
      lead: 'Each layer does one job. Project files fix the direction of references, so a wrong one does not compile.',
      database: 'MySQL',
      items: [
        { name: 'Art.Api', text: 'Matches the route, checks login and permissions', code: 'SysRoleRouter' },
        { name: 'Art.Core', text: 'Builds filters, sorting, and paging', code: 'SysRoleService' },
        { name: 'Art.Infra', text: 'Talks to the database and Redis, logs requests', code: 'ArtDbContext' },
      ],
      domain: {
        name: 'Art.Domain',
        text: 'Entities, enums, and business exceptions. All three layers use it, and it depends on none of them.',
        code: 'SysRole',
      },
      link: { text: 'See the architecture', link: '/en/backend/architecture' },
    },
    infra: {
      title: 'The hard parts are already written',
      lead: 'Distributed locks, delay queues, and snowflake IDs are easy to get wrong, so the repo ships working versions. These demos simulate the source code’s rules in your browser. Try them.',
      lock: {
        title: 'Distributed lock',
        text: 'The holder renews after every third of the expiry time. If it crashes, renewal stops and the next instance takes over once the lock expires.',
        speed: 'Shown at 6× speed',
        holding: 'Holds the lock',
        waiting: 'Waiting',
        down: 'Down',
        crash: 'Crash the holder',
        crashed: 'Waiting for expiry',
        log: {
          acquire: '{pod} got the lock',
          renew: '{pod} renewed to 30 s',
          release: '{pod} finished and released it',
          crash: '{pod} crashed, no more renewals',
          expire: 'Lock expired and was released',
        },
        link: '/en/backend/distributed-lock',
      },
      delay: {
        title: 'Delay queue',
        text: 'Messages line up by due time. A Lua script takes and removes them in one step, so consumers never get the same one twice.',
        now: 'Now',
        add: 'In {n} s',
        consumed: 'Consumed',
        waitingCount: 'Waiting',
        link: '/en/backend/delay-queue',
      },
      queue: {
        title: 'Message queue',
        text: 'A first-in, first-out Redis List that absorbs spikes.',
        action: 'Push 8',
        length: 'Queue length',
        link: '/en/backend/message-queue',
      },
      id: {
        title: 'Snowflake ID',
        text: 'Redis assigns the WorkerId, so there is nothing to configure.',
        action: 'Generate one',
        time: 'Time',
        seq: 'Sequence',
        link: '/en/backend/snowflake-id',
      },
      task: {
        title: 'Task scheduler',
        text: 'Runs in a set time window, once, however many instances are up.',
        items: ['Clean up logs', 'Clean up expired tokens'],
        link: '/en/backend/task-scheduler',
      },
      log: {
        title: 'Daily log tables',
        text: 'One table per day. Cleaning up means dropping old ones.',
        today: 'Today',
        link: '/en/backend/logging',
      },
      moreTitle: 'You can skip writing these too',
      more: [
        {
          name: 'Client isolation',
          text: 'Admin and app clients use separate tokens',
          link: '/en/backend/authentication',
        },
        {
          name: 'Multi-tenancy',
          text: 'Implement ITenantEntity for automatic filtering',
          link: '/en/backend/multi-tenancy',
        },
        {
          name: 'Dynamic queries',
          text: 'Combine filters as needed and stay type-safe',
          link: '/en/backend/ef-core/dynamic-query',
        },
        {
          name: 'Optimistic locking',
          text: 'The later of two conflicting writes is told',
          link: '/en/backend/ef-core/concurrency',
        },
        {
          name: 'Unified errors',
          text: 'Throw an exception, get one response format',
          link: '/en/backend/exception',
        },
        {
          name: 'JSON',
          text: 'Oversized integers become strings to keep precision',
          link: '/en/backend/json',
        },
      ],
    },
    choices: {
      title: 'Three deliberate choices',
      items: [
        {
          title: 'Reference tokens over JWT',
          text: 'Tokens live in Redis, so sign-outs, bans, and permission changes apply at once.',
        },
        {
          title: 'Routers call services directly, no MediatR',
          text: 'One jump reaches the business code, for people and for AI.',
        },
        {
          title: 'A modular monolith before microservices',
          text: 'The four layers keep boundaries clear until growth calls for a split.',
        },
      ],
      link: { text: 'Why not microservices', link: '/en/guide/why-not-microservices' },
    },
    start: {
      title: 'Running in three steps',
      lead: 'You need .NET 10 SDK, Node.js 20, pnpm, MySQL 8.0, and Redis 6.0, or newer.',
      copy: 'Copy',
      copied: 'Copied',
      steps: [
        {
          title: 'Clone and import the database',
          command: SETUP_COMMANDS.database,
          note: 'A fresh install needs no migrations.',
        },
        {
          title: 'Start the backend',
          command: SETUP_COMMANDS.backend,
          note: 'The API runs on :5055.',
        },
        {
          title: 'Start the admin',
          command: SETUP_COMMANDS.frontend,
          note: 'Open :5173 and sign in with admin / 123456.',
        },
      ],
      stack: [
        { name: 'Backend', items: STACK.backend },
        { name: 'Admin', items: STACK.frontend },
      ],
      link: { text: 'Read the full guide', link: '/en/guide/quick-start' },
    },
    final: {
      title: 'Take a look inside',
      lead: 'The demo is read-only, so click anything you like.',
    },
  },
}
