using Art.Core.Services.Admin.Demo;
using Xunit;

namespace Art.Tests.Integration;

[Trait("Category", "Integration")]
public class DemoDistributedLockTests
{
    [IntegrationFact(IntegrationDependency.Redis)]
    public async Task WaitLock_Concurrent_RunsOneByOneAndReportsRealWait()
    {
        using var redis = IntegrationEnvironment.CreateRedis();
        var service = new DemoDistributedLockService(redis);

        var results = await Task.WhenAll(Enumerable.Range(0, 3).Select(_ =>
            service.WaitLockDemoAsync(new DemoWaitLockRequest { HoldSeconds = 1, WaitSeconds = 15 })));

        Assert.All(results, x => Assert.True(x.Acquired));
        var ordered = results.OrderBy(x => x.WaitedMs).ToArray();

        // 第一个直接拿到；后面的至少等前面的持有时间全部结束（留 50ms 计时误差）
        Assert.Contains("无需等待", ordered[0].Message);
        Assert.InRange(ordered[1].WaitedMs, 950, long.MaxValue);
        Assert.InRange(ordered[2].WaitedMs, 1950, long.MaxValue);
        Assert.All(ordered.Skip(1), x => Assert.Contains($"排队等待 {x.WaitedMs}ms", x.Message));
    }
}
