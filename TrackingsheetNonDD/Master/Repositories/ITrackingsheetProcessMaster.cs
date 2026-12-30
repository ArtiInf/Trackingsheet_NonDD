using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public interface ITrackingsheetProcessMaster
    {
        Task<List<ProcessMaster>> GetProcessTypesByProjectIdAsync(long projectId);
    }
}
