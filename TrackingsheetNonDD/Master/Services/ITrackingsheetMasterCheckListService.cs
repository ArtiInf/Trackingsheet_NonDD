using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Services
{
    public interface ITrackingsheetMasterCheckListService
    {
        // Grid, Search and Pagination
        Task<ChecklistMasterPagedResponse> GetChecklistsAsync(ChecklistMasterSearchRequest request);

        // Get Checklist Details
        Task<ChecklistMasterDto?> GetChecklistByIdAsync(long checklistMId);

        // Create, Update and Soft Delete
        Task<ChecklistMasterResponse> InsertChecklistAsync(SaveChecklistMasterRequest request, long userId);
        Task<ChecklistMasterResponse> UpdateChecklistAsync(long checklistMId, SaveChecklistMasterRequest request, long userId);
        Task<ChecklistMasterResponse> DeleteChecklistAsync(long checklistMId, long projectId, long userId);
    }
}