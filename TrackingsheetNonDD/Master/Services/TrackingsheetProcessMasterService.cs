using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Repositories;

namespace TrackingsheetNonDD.Master.Services
{
    public class TrackingsheetProcessMasterService : ITrackingsheetProcessMasterService
    {
        private readonly ITrackingsheetProcessMaster _processMasterRepository;

        public TrackingsheetProcessMasterService(ITrackingsheetProcessMaster processMasterRepository)
        {
            _processMasterRepository = processMasterRepository;
        }
        public Task<List<ProcessMaster>> GetProcessTypesByProjectIdAsync(long projectId)
        {
            return _processMasterRepository.GetProcessTypesByProjectIdAsync(projectId);
        }

    }
}