using Art.Core.Services.Admin.System;
using Art.Domain.Models.Admin;
using Art.Infra.Framework;
using Art.Infra.Logging;
using MySqlConnector;
using Xunit;
using static Art.Tests.Integration.IntegrationEnvironment;

namespace Art.Tests.Integration;

/// <summary>
/// 按天分表的每小时请求量统计。使用远期日期，避免与 API 容器写入和清理的日志表冲突
/// </summary>
[Trait("Category", "Integration")]
public class MySqlLogTrendTests
{
    [IntegrationFact(IntegrationDependency.MySql)]
    public async Task Trend_CrossesMidnight_AndCountsOnlyRequests()
    {
        var yesterday = new DateTime(2099, 3, 1);
        var today = yesterday.AddDays(1);
        var tables = new DailyLogTableManager(MySql!);
        try
        {
            await tables.EnsureTableExistsAsync(yesterday);
            await tables.EnsureTableExistsAsync(today);
            // 窗口为前一天 15:00 至当天 02:59
            await InsertAsync(yesterday.AddHours(14).AddMinutes(59), "/admin/system/user/list", 200);
            await InsertAsync(yesterday.AddHours(15), "/admin/system/user/list", 200);
            await InsertAsync(yesterday.AddHours(23), "/admin/system/role/list", 500);
            await InsertAsync(today.AddMinutes(5), "/admin/system/menu/tree", 200);
            await InsertAsync(today.AddHours(2).AddMinutes(10), "/admin/system/user/info", 200);
            await InsertAsync(today.AddHours(2).AddMinutes(20), "/admin/system/user/info", 401);
            // 日志查询自身和应用日志不计入
            await InsertAsync(today.AddHours(2), "/admin/system/log/list", 200);
            await InsertAsync(today.AddHours(2), null, null);
            await InsertAsync(today.AddHours(2), "/admin/system/user/info", null);

            var trend = await GetTrendAsync(today.AddHours(2).AddMinutes(30));

            Assert.Equal([15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2], trend.Select(x => x.Hour));
            Assert.Equal([1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 2], trend.Select(x => x.Count));
        }
        finally
        {
            await tables.DropTableAsync(yesterday);
            await tables.DropTableAsync(today);
        }
    }

    [IntegrationFact(IntegrationDependency.MySql)]
    public async Task Trend_WithoutLogTables_ReturnsZeros()
    {
        var trend = await GetTrendAsync(new DateTime(2099, 6, 1, 23, 59, 59));

        Assert.Equal(Enumerable.Range(12, 12), trend.Select(x => x.Hour));
        Assert.All(trend, x => Assert.Equal(0, x.Count));
    }

    [IntegrationFact(IntegrationDependency.MySql)]
    public async Task List_RequestsOnly_MatchesTrendAndExcludesApplicationLogs()
    {
        var day = new DateTime(2099, 9, 1);
        var tables = new DailyLogTableManager(MySql!);
        try
        {
            await tables.EnsureTableExistsAsync(day);
            await InsertAsync(day.AddHours(1), "/admin/system/user/list", 200);
            await InsertAsync(day.AddHours(2), "/admin/system/role/list", 500);
            await InsertAsync(day.AddHours(2), "/admin/system/log/list", 200);
            for (var i = 0; i < 5; i++)
                await InsertAsync(day.AddHours(3), null, null);

            await using var context = CreateMySqlContext();
            var service = new SysLogService(new RequestContext(), context);
            var all = await service.GetListAsync(new SysLogListRequest { QueryDate = day });
            var requests = await service.GetListAsync(new SysLogListRequest { QueryDate = day, RequestsOnly = true });
            var trend = await service.GetTrendAsync(day.AddHours(3));

            Assert.Equal(7, all.Total);
            Assert.Equal(2, requests.Total);
            Assert.Equal(["/admin/system/role/list", "/admin/system/user/list"], requests.Data.Select(x => x.RequestPath));
            Assert.Equal(requests.Total, trend.Sum(x => x.Count));
        }
        finally
        {
            await tables.DropTableAsync(day);
        }
    }

    private static async Task<List<SysLogTrendItem>> GetTrendAsync(DateTime now)
    {
        await using var context = CreateMySqlContext();
        return await new SysLogService(new RequestContext(), context).GetTrendAsync(now);
    }

    private static async Task InsertAsync(DateTime time, string? path, int? statusCode)
    {
        await using var connection = new MySqlConnection(MySql);
        await connection.OpenAsync();
        await using var command = new MySqlCommand(
            $"INSERT INTO `{DailyLogTableManager.GetTableName(time)}` (_ts, request_path, status_code) VALUES (@time, @path, @status)",
            connection);
        command.Parameters.AddWithValue("@time", time);
        command.Parameters.AddWithValue("@path", path);
        command.Parameters.AddWithValue("@status", statusCode);
        await command.ExecuteNonQueryAsync();
    }
}
