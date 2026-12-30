using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;

namespace TrackingsheetNonDD.Master.Repositories
{
    public interface ITrackingsheetMasterCheckListRepository
    {
        // Grid Binding, Search and Pagination
        Task<ChecklistMasterPagedResponse> GetChecklistsAsync(ChecklistMasterSearchRequest request);
        Task<ChecklistMasterDto?> GetChecklistByIdAsync(long checklistMId);
        Task<ChecklistMasterResponse> InsertChecklistAsync(SaveChecklistMasterRequest request, long userId);
        Task<ChecklistMasterResponse> UpdateChecklistAsync(long checklistMId, SaveChecklistMasterRequest request, long userId);
        Task<ChecklistMasterResponse> DeleteChecklistAsync(long checklistMId, long projectId, long userId);
    }
}