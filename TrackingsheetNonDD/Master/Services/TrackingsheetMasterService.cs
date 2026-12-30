using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Repositories;

namespace TrackingsheetNonDD.Master.Services
{
    public class TrackingsheetMasterService : ITrackingsheetMasterService
    {
        private readonly ITrackingsheetMasterRepository _repository;

        public TrackingsheetMasterService(ITrackingsheetMasterRepository repository)
        {
            _repository = repository;
        }

        // PROJECT-WISE EXCEPTION FIELDS 
        private static readonly Dictionary<long, string[]> ProjectFields = new Dictionary<long, string[]>
        {
            {  1,  new[] { "ClientName", "Software" }  },
            { 2,  new[]{ "ClientName", "FloodMap", "Software", "AerialMapfromACI", "Credits" }    },
            {  18,   new[] { "ClientName", "ClientCode", "Delivery", "Product_Type", "EffectiveFromDate" } },
            { 20, new[] { "ClientName", "Process" } }
        };
        // DEFAULT FIELDS FOR ALL OTHER PROJECTS    
        private static readonly string[] DefaultFields =
        {
            "ClientName",
            "ClientCode",
            "Delivery",
            "Process",
            "FloodMap",
            "Product_Type",
            "Software",
            "AerialMapfromACI",
            "Credits"
        };
        // FIELD LABEL CONFIGURATION
        private static readonly Dictionary<string, string> FieldLabels = new Dictionary<string, string>
        {
            { "ClientName", "Client Name" },
            { "ClientCode", "Client Code" },
            { "Delivery", "Delivery" },
            { "Process", "Process" },
            { "FloodMap", "FloodMap" },
            { "Product_Type", "Product Type" },
            { "Software", "Software" },
            { "AerialMapfromACI", "AerialMapfromACI" },
            { "Credits", "Credits" },
            { "EffectiveFromDate", "Effective From Date" }
        };

        //  GET PROJECT
        public async Task<List<MasterProjectDto>> GetProjectsAsync(string employeeId)
        {
            if (string.IsNullOrWhiteSpace(employeeId) || employeeId.Length > 10 || !long.TryParse(employeeId, out long id) || id <= 0)
            {
                throw new ArgumentException("Invalid EmployeeID.");
            }
            return await _repository.GetProjectsAsync(employeeId);
        }

        //  GET PROJECT-WISE VISIBLE FIELDS
        public List<ClientMasterFieldDto> GetClientFields(long projectId)
        {
            if (projectId <= 0)
            {
                return new List<ClientMasterFieldDto>();
            }

            string[] fields = ProjectFields.TryGetValue(projectId, out var configuredFields) ? configuredFields : DefaultFields;
            return fields.Select((field, index) =>
                new ClientMasterFieldDto
                {
                    FieldName = field,
                    FieldLabel = FieldLabels.TryGetValue(field, out var label) ? label : field,
                    DataType = field == "EffectiveFromDate" ? "date" : "text",
                    IsRequired = false,
                    DisplayOrder = index + 1
                }).ToList();
        }

        //  GET CLIENTS WITH SEARCH AND PAGINATION  
        public async Task<ClientMasterPagedResponse> GetClientsAsync(ClientMasterSearchRequest request)
        {
            if (request.ProjectID < 0)
            {
                throw new ArgumentException("Invalid ProjectID.");

            }
            request.PageNumber = Math.Max(1, request.PageNumber);
            request.PageSize = request.PageSize < 1 ? 20 : Math.Min(request.PageSize, 100);
            request.SearchText = string.IsNullOrWhiteSpace(request.SearchText) ? null : request.SearchText.Trim();
            return await _repository.GetClientsAsync(request);
        }

        //  GET CLIENT BY ID 
        public async Task<ClientMasterDto?> GetClientByIdAsync(long clientId)
        {
            if (clientId <= 0)
            {
                throw new ArgumentException("Invalid ClientID.");
            }
            return await _repository.GetClientByIdAsync(clientId);

        }
        // INSERT CLIENT
        public async Task<ClientMasterResponse> InsertClientAsync(SaveClientMasterRequest request, long userId)
        {
            ValidateRequest(request, userId);
            ApplyProjectFields(request);
            return await _repository.InsertClientAsync(request, userId);
        }

        //  UPDATE CLIENT
      
        public async Task<ClientMasterResponse> UpdateClientAsync(long clientId, SaveClientMasterRequest request, long userId)
        {
            ValidateRequest(request, userId);
            if (clientId <= 0)
            {
                throw new ArgumentException("Invalid ClientID");
            }
            var existingClient = await _repository.GetClientByIdAsync(clientId);
            if (existingClient == null)
            {
                throw new KeyNotFoundException("Client record not found.");
            }
            if (existingClient.ProjectID != request.ProjectID)
            {
                throw new ArgumentException("Project cannot be changed while updating.");
            }
            // Preserve existing hidden field values
            ApplyProjectFields(request, existingClient);
            return await _repository.UpdateClientAsync(clientId, request, userId);
        }


        //  SOFT DELETE CLIENT  
        public async Task<ClientMasterResponse> DeleteClientAsync(long clientId, long projectId, long userId)
        {
            if (clientId <= 0)
            {
                throw new ArgumentException("Invalid ClientID.");
            }
            if (projectId <= 0)
            {
                throw new ArgumentException("Invalid ProjectID.");
            }
            if (userId <= 0)
            {
                throw new ArgumentException("Invalid UserID.");
            }
            return await _repository.DeleteClientAsync(clientId, projectId, userId);
        }


        // . COMMON REQUEST VALIDATION
        private static void ValidateRequest(SaveClientMasterRequest request, long userId)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (request.ProjectID <= 0)
            {
                throw new ArgumentException("Please select project.");
            }
            if (userId <= 0)
            {
                throw new ArgumentException("Invalid UserID.");
            }
            if (request.EffectiveFromDate.HasValue && request.EffectiveFromDate.Value < new DateTime(1753, 1, 1))
            {
                throw new ArgumentException("Invalid Effective From Date.");

            }
        }

        // . APPLY PROJECT-WISE FIELD RULES
      
        private void ApplyProjectFields(SaveClientMasterRequest request, ClientMasterDto? existingClient = null)
        {
            var visibleFields = GetClientFields(request.ProjectID).Select(x => x.FieldName).ToHashSet(StringComparer.OrdinalIgnoreCase);
            request.ClientName = visibleFields.Contains("ClientName") ? CleanValue(request.ClientName) : existingClient?.ClientName;
            request.ClientCode = visibleFields.Contains("ClientCode") ? CleanValue(request.ClientCode) : existingClient?.ClientCode;
            request.Delivery = visibleFields.Contains("Delivery") ? CleanValue(request.Delivery) : existingClient?.Delivery;
            request.Process = visibleFields.Contains("Process") ? CleanValue(request.Process) : existingClient?.Process;
            request.FloodMap = visibleFields.Contains("FloodMap") ? CleanValue(request.FloodMap) : existingClient?.FloodMap;
            request.Product_Type = visibleFields.Contains("Product_Type") ? CleanValue(request.Product_Type) : existingClient?.Product_Type;
            request.Software = visibleFields.Contains("Software") ? CleanValue(request.Software) : existingClient?.Software;
            request.AerialMapfromACI = visibleFields.Contains("AerialMapfromACI") ? CleanValue(request.AerialMapfromACI) : existingClient?.AerialMapfromACI;
            request.Credits = visibleFields.Contains("Credits") ? CleanValue(request.Credits) : existingClient?.Credits;
            request.EffectiveFromDate = visibleFields.Contains("EffectiveFromDate") ? request.EffectiveFromDate : existingClient?.EffectiveFromDate;
        }
        //  CLEAN TEXT VALUES
        private static string? CleanValue(string? value)
        { 
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}