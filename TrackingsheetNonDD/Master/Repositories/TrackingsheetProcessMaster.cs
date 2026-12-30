using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public class TrackingsheetProcessMaster : ITrackingsheetProcessMaster
    {
        private readonly string _connectionString;

        public TrackingsheetProcessMaster(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("InfinityERP")
                ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        }

        public async Task<List<ProcessMaster>> GetProcessTypesByProjectIdAsync(long projectId)
        {
            var list = new List<ProcessMaster>();

            using var conn = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand("WBT_usp_GetProcessTypesByProjectId", conn)
            {
                CommandType = CommandType.StoredProcedure
            };
            cmd.Parameters.AddWithValue("@ProjectId", projectId);

            await conn.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                list.Add(new ProcessMaster
                {
                    ProcessId = Convert.ToInt32(reader["ProcessID"]),
                    ProjectId = Convert.ToInt64(reader["ProjectID"]),
                    ProcessName = reader["ProcessName"]?.ToString() ?? string.Empty,
                    ProcessAlias = reader["ProcessAlias"]?.ToString() ?? string.Empty
                });
            }

            return list;
        }
    }
}