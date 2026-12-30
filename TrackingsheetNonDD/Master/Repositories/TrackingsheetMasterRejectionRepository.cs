using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public class TrackingsheetMasterRejectionRepository : ITrackingsheetMasterRejectionRepository
    {
        private readonly string _connectionString;

        public TrackingsheetMasterRejectionRepository(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("InfinityERP")
                ?? configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("Database connection string is not configured.");
        }

        public async Task<List<RejectionMasterModel>> GetRejectionsAsync(string? search)
        {
            var list = new List<RejectionMasterModel>();

            await using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();

            await using var cmd = new SqlCommand("[dbo].[WBT_usp_RejectionMasterOperations]", conn)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Mode", SqlDbType.NVarChar, 20).Value = "GET";
            cmd.Parameters.Add("@Search", SqlDbType.NVarChar, -1).Value = string.IsNullOrWhiteSpace(search) ? DBNull.Value : search.Trim();
            cmd.Parameters.Add("@Rejection", SqlDbType.NVarChar, -1).Value = DBNull.Value;
            cmd.Parameters.Add("@AddedBy", SqlDbType.NVarChar, 50).Value = DBNull.Value;

            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                list.Add(new RejectionMasterModel
                {
                    RejectionId = reader.GetInt64(reader.GetOrdinal("RejectionId")),
                    Rejection = reader.IsDBNull(reader.GetOrdinal("Rejection")) ? string.Empty : reader.GetString(reader.GetOrdinal("Rejection")),
                    AddedBy = reader.IsDBNull(reader.GetOrdinal("AddedBy")) ? null : reader.GetString(reader.GetOrdinal("AddedBy")),
                    AddedDate = reader.IsDBNull(reader.GetOrdinal("AddedDate")) ? null : reader.GetDateTime(reader.GetOrdinal("AddedDate"))
                });
            }

            return list;
        }

        public async Task<RejectionMasterModel> AddRejectionAsync(string rejection, string? addedBy)
        {
            await using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();

            await using var cmd = new SqlCommand("[dbo].[WBT_usp_RejectionMasterOperations]", conn)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Mode", SqlDbType.NVarChar, 20).Value = "ADD";
            cmd.Parameters.Add("@Search", SqlDbType.NVarChar, -1).Value = DBNull.Value;
            cmd.Parameters.Add("@Rejection", SqlDbType.NVarChar, -1).Value = rejection.Trim();
            cmd.Parameters.Add("@AddedBy", SqlDbType.NVarChar, 50).Value = string.IsNullOrWhiteSpace(addedBy) ? DBNull.Value : addedBy.Trim();
            await using var reader = await cmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                throw new InvalidOperationException("No row returned from WBT_usp_RejectionMasterOperations.");

            return new RejectionMasterModel
            {
                RejectionId = reader.GetInt64(reader.GetOrdinal("RejectionId")),
                Rejection = reader.IsDBNull(reader.GetOrdinal("Rejection")) ? string.Empty : reader.GetString(reader.GetOrdinal("Rejection")),
                AddedBy = reader.IsDBNull(reader.GetOrdinal("AddedBy")) ? null : reader.GetString(reader.GetOrdinal("AddedBy")),
                AddedDate = reader.IsDBNull(reader.GetOrdinal("AddedDate")) ? null : reader.GetDateTime(reader.GetOrdinal("AddedDate")),
                IsDuplicate = !reader.IsDBNull(reader.GetOrdinal("IsDuplicate")) && reader.GetBoolean(reader.GetOrdinal("IsDuplicate")),
                StatusMessage = reader.IsDBNull(reader.GetOrdinal("StatusMessage")) ? null : reader.GetString(reader.GetOrdinal("StatusMessage"))


            };
        }
    }
}