using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Repositories;

namespace TrackingsheetNonDD.Master.Services
{
    public class TrackingsheetMasterRejectionService : ITrackingsheetMasterRejectionService
    {
        private readonly ITrackingsheetMasterRejectionRepository _repository;

        public TrackingsheetMasterRejectionService(ITrackingsheetMasterRejectionRepository repository)
        {
            _repository = repository;
        }

        public Task<List<RejectionMasterModel>> GetRejectionsAsync(string? search)
        {
            return _repository.GetRejectionsAsync(search);
        }

        public Task<RejectionMasterModel> AddRejectionAsync(AddRejectionMasterRequest request, string? fallbackUser)
        {
            var text = (request?.Rejection ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(text))
                throw new ArgumentException("Rejection text is required.");

            var addedBy = string.IsNullOrWhiteSpace(request?.AddedBy)
                ? (string.IsNullOrWhiteSpace(fallbackUser) ? "System" : fallbackUser.Trim())
                : request!.AddedBy.Trim();

            return _repository.AddRejectionAsync(text, addedBy);
        }
    }
}