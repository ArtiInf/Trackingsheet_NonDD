using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Services
{
    public interface ITrackingsheetMasterRejectionService
    {
        Task<List<RejectionMasterModel>> GetRejectionsAsync(string? search);
        Task<RejectionMasterModel> AddRejectionAsync(AddRejectionMasterRequest request, string? fallbackUser);
    }
}