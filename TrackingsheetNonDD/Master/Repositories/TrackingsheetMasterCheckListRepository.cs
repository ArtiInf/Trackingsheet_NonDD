using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public class TrackingsheetMasterCheckListRepository : ITrackingsheetMasterCheckListRepository
    {
        private readonly string _connectionString;
        private const string ChecklistMasterSP = "dbo.WBT_usp_ChecklistMasterOperation";

        public TrackingsheetMasterCheckListRepository(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("InfinityERP")
                ?? throw new InvalidOperationException("Database connection string is missing.");
        }

        // GET CHECKLISTS WITH SEARCH AND PAGINATION
        public async Task<ChecklistMasterPagedResponse> GetChecklistsAsync(ChecklistMasterSearchRequest request)
        {
            int pageNumber = Math.Max(1, request.PageNumber);
            int pageSize = request.PageSize < 1 ? 20 : Math.Min(request.PageSize, 100);

            var response = new ChecklistMasterPagedResponse
            {
                PageNumber = pageNumber,
                PageSize = pageSize
            };

            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ChecklistMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;

            string action = request.ProjectID.HasValue && request.ProjectID.Value > 0 ? "GETBYPROJECT" : "GETALL";

            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = action;
            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = (object?)request.ProjectID ?? DBNull.Value;
            cmd.Parameters.Add("@SearchText", SqlDbType.NVarChar, 200).Value =
                string.IsNullOrWhiteSpace(request.SearchText) ? DBNull.Value : request.SearchText.Trim();
            cmd.Parameters.Add("@PageNumber", SqlDbType.Int).Value = pageNumber;
            cmd.Parameters.Add("@PageSize", SqlDbType.Int).Value = pageSize;

            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();

            // Result set : Checklist records
            while (await reader.ReadAsync())
            {
                response.Data.Add(MapChecklist(reader));
            }

            // Result Set : Total records
            if (await reader.NextResultAsync())
            {
                if (await reader.ReadAsync())
                {
                    response.TotalRecords = Convert.ToInt32(reader["TotalRecords"]);
                }
            }

            return response;
        }

        // GET CHECKLIST BY ID
        public async Task<ChecklistMasterDto?> GetChecklistByIdAsync(long checklistMId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ChecklistMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;

            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "GETBYID";
            cmd.Parameters.Add("@ChecklistMID", SqlDbType.BigInt).Value = checklistMId;

            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();

            if (await reader.ReadAsync())
            {
                return MapChecklist(reader);
            }

            return null;
        }

        // INSERT CHECKLIST MASTER
        public async Task<ChecklistMasterResponse> InsertChecklistAsync(SaveChecklistMasterRequest request, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ChecklistMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;

            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "INSERT";
            AddChecklistParameters(cmd, request, userId);

            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        // UPDATE CHECKLIST MASTER
        public async Task<ChecklistMasterResponse> UpdateChecklistAsync(long checklistMId, SaveChecklistMasterRequest request, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ChecklistMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;

            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "UPDATE";
            cmd.Parameters.Add("@ChecklistMID", SqlDbType.BigInt).Value = checklistMId;
            AddChecklistParameters(cmd, request, userId);

            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        // SOFT DELETE CHECKLIST MASTER
        public async Task<ChecklistMasterResponse> DeleteChecklistAsync(long checklistMId, long projectId, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ChecklistMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;

            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "DELETE";
            cmd.Parameters.Add("@ChecklistMID", SqlDbType.BigInt).Value = checklistMId;
            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = projectId;
            cmd.Parameters.Add("@UserID", SqlDbType.BigInt).Value = userId;

            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        // COMMON INSERT / UPDATE PARAMETERS
        private static void AddChecklistParameters(SqlCommand cmd, SaveChecklistMasterRequest request, long userId)
        {
            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = request.ProjectID;
            cmd.Parameters.Add("@Checklist", SqlDbType.NVarChar, -1).Value = (object?)request.Checklist ?? DBNull.Value;
            cmd.Parameters.Add("@ClientName", SqlDbType.NVarChar, -1).Value = (object?)request.ClientName ?? DBNull.Value;
            cmd.Parameters.Add("@Status", SqlDbType.NVarChar, 500).Value =
                string.IsNullOrWhiteSpace(request.Status) ? DBNull.Value : request.Status.Trim();
            cmd.Parameters.Add("@UserID", SqlDbType.BigInt).Value = userId;
        }

        // MAP DATABASE RECORD TO DTO
        private static ChecklistMasterDto MapChecklist(SqlDataReader reader)
        {
            return new ChecklistMasterDto
            {
                ChecklistMID = Convert.ToInt64(reader["ChecklistMID"]),
                ProjectID = GetNullableLong(reader, "ProjectID"),
                ProjectName = GetNullableString(reader, "ProjectName"),
                Checklist = GetNullableString(reader, "Checklist"),
                ClientName = GetNullableString(reader, "ClientName"),
                Status = GetNullableString(reader, "Status"),
                IsDelete = GetNullableBool(reader, "IsDelete"),
                AddedBy = GetNullableLong(reader, "AddedBy"),
                AddedDate = GetNullableDateTime(reader, "AddedDate"),
                UpdatedBy = GetNullableLong(reader, "UpdatedBy"),
                UpdatedDate = GetNullableDateTime(reader, "UpdatedDate"),
                DeletedBy = GetNullableLong(reader, "DeletedBy"),
                DeletedDate = GetNullableDateTime(reader, "DeletedDate")
            };
        }

        // COMMON OPERATION RESPONSE
        private static async Task<ChecklistMasterResponse> ReadOperationResponse(SqlDataReader reader)
        {
            if (await reader.ReadAsync())
            {
                return new ChecklistMasterResponse
                {
                    ChecklistMID = Convert.ToInt64(reader["ChecklistMID"]),
                    IsSuccess = Convert.ToBoolean(reader["IsSuccess"]),
                    Message = Convert.ToString(reader["Message"]) ?? ""
                };
            }

            return new ChecklistMasterResponse
            {
                ChecklistMID = 0,
                IsSuccess = false,
                Message = "No response received from database."
            };
        }

        // NULL HANDLING METHODS
        private static string? GetNullableString(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToString(reader[columnName]);
        }

        private static long? GetNullableLong(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToInt64(reader[columnName]);
        }

        private static bool? GetNullableBool(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToBoolean(reader[columnName]);
        }

        private static DateTime? GetNullableDateTime(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToDateTime(reader[columnName]);
        }
    }
}