using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Services
{
    public interface ITrackingsheetProcessMasterService
    {
        Task<List<ProcessMaster>> GetProcessTypesByProjectIdAsync(long projectId);
    }
}