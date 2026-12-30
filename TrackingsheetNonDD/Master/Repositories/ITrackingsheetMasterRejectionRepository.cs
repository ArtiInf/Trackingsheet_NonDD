using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public interface ITrackingsheetMasterRejectionRepository
    {
        Task<List<RejectionMasterModel>> GetRejectionsAsync(string? search);
        Task<RejectionMasterModel> AddRejectionAsync(string rejection, string? addedBy);
    }
}