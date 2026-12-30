using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public interface ITrackingsheetMasterRepository
    {

        Task<List<MasterProjectDto>> GetProjectsAsync(string employeeId);

        // Grid Binding, Search and Pagination
        Task<ClientMasterPagedResponse> GetClientsAsync(ClientMasterSearchRequest request);
        Task<ClientMasterDto?> GetClientByIdAsync(long clientId);
        Task<ClientMasterResponse> InsertClientAsync(SaveClientMasterRequest request, long userId);
        Task<ClientMasterResponse> UpdateClientAsync(long clientId, SaveClientMasterRequest request, long userId);
        Task<ClientMasterResponse> DeleteClientAsync(long clientId, long projectId, long userId);

    }
}