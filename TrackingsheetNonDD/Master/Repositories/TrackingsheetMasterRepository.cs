
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
//using System.Data.SqlClient;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public class TrackingsheetMasterRepository : ITrackingsheetMasterRepository
    {
        private readonly string _connectionString;
        private const string GetProjectsSP = "dbo.WBT_usp_GetAllProjectByUserRightsFor_OnlineTracking_NEWERP";
        private const string ClientMasterSP = "dbo.WBT_usp_ClientMasterOperation";
        public TrackingsheetMasterRepository(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("InfinityERP")
                ?? throw new InvalidOperationException("Database connection string is missing.");
        }

        //  GET PROJECTS 
        public async Task<List<MasterProjectDto>> GetProjectsAsync(string employeeId)
        {
            var projects = new List<MasterProjectDto>();
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(GetProjectsSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            cmd.Parameters.Add("@EmployeeID", SqlDbType.NVarChar, 10).Value = employeeId;
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                projects.Add(new MasterProjectDto
                {
                    ProjectID = Convert.ToInt64(reader["ProjectID"]),
                    ProjectName = Convert.ToString(reader["ProjectName"]) ?? ""
                });
            }
            return projects;
        }

        //  GET CLIENTS WITH SEARCH AND PAGINATION
  
        public async Task<ClientMasterPagedResponse> GetClientsAsync(ClientMasterSearchRequest request)
        {
            int pageNumber = Math.Max(1, request.PageNumber);
            int pageSize = request.PageSize < 1 ? 20 : Math.Min(request.PageSize, 100);
            var response = new ClientMasterPagedResponse
            {
                PageNumber = pageNumber,
                PageSize = pageSize
            };
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ClientMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            string action = request.ProjectID.HasValue && request.ProjectID.Value > 0 ? "GETBYPROJECT" : "GETALL";
            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = action;
            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = (object?)request.ProjectID ?? DBNull.Value;
            cmd.Parameters.Add("@SearchText", SqlDbType.NVarChar, 200).Value = string.IsNullOrWhiteSpace(request.SearchText) ? DBNull.Value : request.SearchText.Trim();
            cmd.Parameters.Add("@PageNumber", SqlDbType.Int).Value = pageNumber;
            cmd.Parameters.Add("@PageSize", SqlDbType.Int).Value = pageSize;
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            // Result Set 1: Client records
            while (await reader.ReadAsync())
            {
                response.Data.Add(MapClient(reader));
            }
            // Result Set 2: Total records
            if (await reader.NextResultAsync())
            {
                if (await reader.ReadAsync())
                {
                    response.TotalRecords = Convert.ToInt32(reader["TotalRecords"]);
                }
            }
            return response;
        }

        //  GET CLIENT BY ID
        public async Task<ClientMasterDto?> GetClientByIdAsync(long clientId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ClientMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "GETBYID";
            cmd.Parameters.Add("@ClientID", SqlDbType.BigInt).Value = clientId;
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                return MapClient(reader);
            }
            return null;
        }

        //  INSERT CLIENT MASTER
     
        public async Task<ClientMasterResponse> InsertClientAsync(SaveClientMasterRequest request, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ClientMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "INSERT";
            AddClientParameters(cmd, request, userId);
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        //  UPDATE CLIENT MASTER   
        public async Task<ClientMasterResponse> UpdateClientAsync(long clientId, SaveClientMasterRequest request, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ClientMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "UPDATE";
            cmd.Parameters.Add("@ClientID", SqlDbType.BigInt).Value = clientId;
            AddClientParameters(cmd, request, userId);
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        //  SOFT DELETE CLIENT MASTER


        public async Task<ClientMasterResponse> DeleteClientAsync(long clientId, long projectId, long userId)
        {
            using var con = new SqlConnection(_connectionString);
            using var cmd = new SqlCommand(ClientMasterSP, con);
            cmd.CommandType = CommandType.StoredProcedure;
            cmd.Parameters.Add("@Action", SqlDbType.VarChar, 30).Value = "DELETE";
            cmd.Parameters.Add("@ClientID", SqlDbType.BigInt).Value = clientId;
            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = projectId;
            cmd.Parameters.Add("@UserID", SqlDbType.BigInt).Value = userId;
            await con.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            return await ReadOperationResponse(reader);
        }

        //  COMMON INSERT / UPDATE PARAMETERS
        private static void AddClientParameters(SqlCommand cmd, SaveClientMasterRequest request, long userId)
        {

            cmd.Parameters.Add("@ProjectID", SqlDbType.BigInt).Value = request.ProjectID;
            cmd.Parameters.Add("@ClientName", SqlDbType.NVarChar, -1).Value = (object?)request.ClientName ?? DBNull.Value;
            cmd.Parameters.Add("@ClientCode", SqlDbType.NVarChar, -1).Value = (object?)request.ClientCode ?? DBNull.Value;
            cmd.Parameters.Add("@Delivery", SqlDbType.NVarChar, -1).Value = (object?)request.Delivery ?? DBNull.Value;
            cmd.Parameters.Add("@FloodMap", SqlDbType.NVarChar, -1).Value = (object?)request.FloodMap ?? DBNull.Value;
            cmd.Parameters.Add("@Product_Type", SqlDbType.NVarChar, -1).Value = (object?)request.Product_Type ?? DBNull.Value;
            cmd.Parameters.Add("@Software", SqlDbType.NVarChar, -1).Value = (object?)request.Software ?? DBNull.Value;
            cmd.Parameters.Add("@AerialMapfromACI", SqlDbType.NVarChar, -1).Value = (object?)request.AerialMapfromACI ?? DBNull.Value;
            cmd.Parameters.Add("@EffectiveFromDate", SqlDbType.DateTime).Value = (object?)request.EffectiveFromDate ?? DBNull.Value;
            cmd.Parameters.Add("@Process", SqlDbType.NVarChar, -1).Value = (object?)request.Process ?? DBNull.Value;
            cmd.Parameters.Add("@Credits", SqlDbType.NVarChar, -1).Value = (object?)request.Credits ?? DBNull.Value;
            cmd.Parameters.Add("@UserID", SqlDbType.BigInt).Value = userId;

        }

        //  MAP DATABASE RECORD TO DTO

        private static ClientMasterDto MapClient(SqlDataReader reader)
        {
            return new ClientMasterDto
            {
                ClientID = Convert.ToInt64(reader["ClientID"]),
                ProjectID = GetNullableLong(reader, "ProjectID"),
                ProjectName = GetNullableString(reader, "ProjectName"),
                ClientName = GetNullableString(reader, "ClientName"),
                ClientCode = GetNullableString(reader, "ClientCode"),
                Delivery = GetNullableString(reader, "Delivery"),
                FloodMap = GetNullableString(reader, "FloodMap"),
                Product_Type = GetNullableString(reader, "Product_Type"),
                Software = GetNullableString(reader, "Software"),
                AerialMapfromACI = GetNullableString(reader, "AerialMapfromACI"),
                EffectiveFromDate = GetNullableDateTime(reader, "EffectiveFromDate"),
                Process = GetNullableString(reader, "Process"),
                Credits = GetNullableString(reader, "Credits"),
                AddedBy = GetNullableLong(reader, "AddedBy"),
                AddedDate = GetNullableDateTime(reader, "AddedDate"),
                UpdatedBy = GetNullableLong(reader, "UpdatedBy"),
                UpdatedDate = GetNullableDateTime(reader, "UpdatedDate")

            };
        }

        //  COMMON OPERATION RESPONSE
        private static async Task<ClientMasterResponse> ReadOperationResponse(SqlDataReader reader)
        {
            if (await reader.ReadAsync())
            {
                return new ClientMasterResponse
                {
                    ClientID = Convert.ToInt64(reader["ClientID"]),
                    IsSuccess = Convert.ToBoolean(reader["IsSuccess"]),
                    Message = Convert.ToString(reader["Message"]) ?? ""
                };
            }
            return new ClientMasterResponse
            {
                ClientID = 0,
                IsSuccess = false,
                Message = "No response received from database."
            };
        }
        // NULL HANDLING METHOD
        private static string? GetNullableString(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToString(reader[columnName]);
        }
        private static long? GetNullableLong(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToInt64(reader[columnName]);       
        }
        private static DateTime? GetNullableDateTime(SqlDataReader reader, string columnName)
        {
            return reader[columnName] == DBNull.Value ? null : Convert.ToDateTime(reader[columnName]);
        }
    }
}