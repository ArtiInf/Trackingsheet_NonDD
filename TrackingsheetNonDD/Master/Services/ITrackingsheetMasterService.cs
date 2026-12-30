using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Services
{
    public interface ITrackingsheetMasterService
    {

        Task<List<MasterProjectDto>> GetProjectsAsync(string employeeId);
        List<ClientMasterFieldDto> GetClientFields(long projectId);    
        // Grid, Search and Pagination
        Task<ClientMasterPagedResponse> GetClientsAsync(ClientMasterSearchRequest request);
        // Get Client Details
        Task<ClientMasterDto?> GetClientByIdAsync(long clientId);
        Task<ClientMasterResponse> InsertClientAsync(SaveClientMasterRequest request, long userId);
        Task<ClientMasterResponse> UpdateClientAsync(long clientId, SaveClientMasterRequest request, long userId);
        Task<ClientMasterResponse> DeleteClientAsync(long clientId, long projectId, long userId);
    }
}