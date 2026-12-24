using System.Data.Common;
using System.Linq.Expressions;
using Art.Api.Hosting;
using Art.Infra.Data;
using Art.Tests.TestSupport;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Art.Tests.Framework.Health;

public class EfCoreWarmupTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Start_ReadsMenuAndAllowsStartupEvenWhenQueryFails(bool failQuery)
    {
        using var db = new TestDatabase();
        var menu = db.AddMenu("warmup");
        var query = new OnceBeforeQuery("sys_menu", () =>
            failQuery ? throw new InvalidOperationException("Database unavailable") : Task.CompletedTask);
        await using var provider = new ServiceCollection()
            .AddScoped(_ => db.CreateDbContext(query))
            .BuildServiceProvider();
        var warmup = new EfCoreWarmup(provider.GetRequiredService<IServiceScopeFactory>(), NullLogger<EfCoreWarmup>.Instance);

        await warmup.StartAsync(CancellationToken.None);

        Assert.True(query.Fired);
        using var check = db.CreateDbContext();
        Assert.Equal(menu.Id, Assert.Single(check.SysMenu).Id);
    }

    [Fact]
    public async Task Start_SlowQueryCompilation_DoesNotConsumeDatabaseTimeout()
    {
        using var db = new TestDatabase();
        db.AddMenu("warmup");
        using var source = db.CreateDbContext();
        var compilation = new SlowCompilation(TimeSpan.FromMilliseconds(600));
        // 不共用 EF 内部缓存，否则会直接命中其他用例编译过的查询
        await using var provider = new ServiceCollection()
            .AddScoped(_ => new ArtDbContext(
                new DbContextOptionsBuilder<ArtDbContext>()
                    .UseSqlite(source.Database.GetDbConnection())
                    .EnableServiceProviderCaching(false)
                    .AddInterceptors(compilation)
                    .Options,
                new HttpContextAccessor()))
            .BuildServiceProvider();
        var logger = new LevelLogger();
        var warmup = new EfCoreWarmup(provider.GetRequiredService<IServiceScopeFactory>(), logger)
        {
            DatabaseTimeout = TimeSpan.FromMilliseconds(200)
        };

        await warmup.StartAsync(CancellationToken.None);

        Assert.True(compilation.Fired);
        Assert.Equal([LogLevel.Information], logger.Levels);
    }

    [Fact]
    public async Task Start_DatabaseConnectionHangs_GivesUpAfterTimeoutAndAllowsStartup()
    {
        await using var provider = new ServiceCollection()
            .AddScoped(_ => new ArtDbContext(
                new DbContextOptionsBuilder<ArtDbContext>()
                    .UseSqlite("DataSource=:memory:")
                    .AddInterceptors(new HangingConnection())
                    .Options,
                new HttpContextAccessor()))
            .BuildServiceProvider();
        var logger = new LevelLogger();
        var warmup = new EfCoreWarmup(provider.GetRequiredService<IServiceScopeFactory>(), logger)
        {
            DatabaseTimeout = TimeSpan.FromMilliseconds(200)
        };

        await warmup.StartAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Equal([LogLevel.Warning], logger.Levels);
    }

    [Fact]
    public async Task Start_PropagatesHostCancellation()
    {
        await using var provider = new ServiceCollection().BuildServiceProvider();
        var warmup = new EfCoreWarmup(provider.GetRequiredService<IServiceScopeFactory>(), NullLogger<EfCoreWarmup>.Instance);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => warmup.StartAsync(new CancellationToken(true)));
    }

    private sealed class SlowCompilation(TimeSpan delay) : IQueryExpressionInterceptor
    {
        public bool Fired { get; private set; }

        public Expression QueryCompilationStarting(Expression queryExpression, QueryExpressionEventData eventData)
        {
            Fired = true;
            Thread.Sleep(delay);
            return queryExpression;
        }
    }

    private sealed class HangingConnection : DbConnectionInterceptor
    {
        public override async ValueTask<InterceptionResult> ConnectionOpeningAsync(DbConnection connection,
            ConnectionEventData eventData, InterceptionResult result, CancellationToken cancellationToken = default)
        {
            await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
            return result;
        }
    }

    private sealed class LevelLogger : ILogger<EfCoreWarmup>
    {
        public List<LogLevel> Levels { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter) => Levels.Add(logLevel);
    }
}
