using System.Diagnostics;
using Art.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace Art.Api.Hosting;

/// <summary>
/// 启动时通过请求使用的 DbContext 池执行一次只读查询，预热模型和查询管道。
/// </summary>
internal sealed class EfCoreWarmup(IServiceScopeFactory scopes, ILogger<EfCoreWarmup> logger) : IHostedService
{
    /// <summary>
    /// 连接数据库、执行查询各自的时限，防止数据库不可用时卡住启动。
    /// 构建模型和编译查询只消耗本机 CPU，CPU 受限的容器里可能要几秒，不计入时限。
    /// 数据库接受连接却不应答时，驱动不响应取消，由连接字符串的 ConnectionTimeout（默认 15 秒）兜底。
    /// </summary>
    internal TimeSpan DatabaseTimeout { get; init; } = TimeSpan.FromSeconds(5);

    public async Task StartAsync(CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var timer = Stopwatch.StartNew();
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ArtDbContext>();
            _ = db.Model;
            var modelMs = timer.ElapsedMilliseconds;

            using (var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken))
            {
                timeout.CancelAfter(DatabaseTimeout);
                await db.Database.OpenConnectionAsync(timeout.Token);
            }
            var connectMs = timer.ElapsedMilliseconds - modelMs;

            // 归还连接池时会恢复默认值
            db.Database.SetCommandTimeout(DatabaseTimeout);
            await db.SysMenu.OrderBy(menu => menu.Id)
                .Select(menu => menu.Id)
                .FirstOrDefaultAsync(cancellationToken);
            logger.LogInformation("EF Core 预热完成，模型初始化 {ModelMs} ms，连接数据库 {ConnectMs} ms，总耗时 {TotalMs} ms",
                modelMs, connectMs, timer.ElapsedMilliseconds);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "EF Core 预热失败，耗时 {TotalMs} ms，继续启动", timer.ElapsedMilliseconds);
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
