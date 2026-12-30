using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Repositories;

namespace TrackingsheetNonDD.Master.Services
{
    public class TrackingsheetMasterCheckListService : ITrackingsheetMasterCheckListService
    {
        private readonly ITrackingsheetMasterCheckListRepository _repository;

        public TrackingsheetMasterCheckListService(ITrackingsheetMasterCheckListRepository repository)
        {
            _repository = repository;
        }

        // GET CHECKLISTS WITH SEARCH AND PAGINATION
        public async Task<ChecklistMasterPagedResponse> GetChecklistsAsync(ChecklistMasterSearchRequest request)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (request.ProjectID.HasValue && request.ProjectID.Value < 0)
            {
                throw new ArgumentException("Invalid ProjectID.");
            }

            request.PageNumber = Math.Max(1, request.PageNumber);
            request.PageSize = request.PageSize < 1 ? 20 : Math.Min(request.PageSize, 100);
            request.SearchText = CleanValue(request.SearchText);

            return await _repository.GetChecklistsAsync(request);
        }

        // GET CHECKLIST BY ID
        public async Task<ChecklistMasterDto?> GetChecklistByIdAsync(long checklistMId)
        {
            if (checklistMId <= 0)
            {
                throw new ArgumentException("Invalid ChecklistMID.");
            }

            return await _repository.GetChecklistByIdAsync(checklistMId);
        }

        // INSERT CHECKLIST
        public async Task<ChecklistMasterResponse> InsertChecklistAsync(SaveChecklistMasterRequest request, long userId)
        {
            ValidateRequest(request, userId);

            request.Checklist = CleanValue(request.Checklist) ?? string.Empty;
            request.ClientName = CleanValue(request.ClientName);
            request.Status = CleanValue(request.Status);

            if (string.IsNullOrWhiteSpace(request.Checklist))
            {
                throw new ArgumentException("Please enter checklist.");
            }

            return await _repository.InsertChecklistAsync(request, userId);
        }

        // UPDATE CHECKLIST
        public async Task<ChecklistMasterResponse> UpdateChecklistAsync(long checklistMId, SaveChecklistMasterRequest request, long userId)
        {
            ValidateRequest(request, userId);

            if (checklistMId <= 0)
            {
                throw new ArgumentException("Invalid ChecklistMID.");
            }

            var existingChecklist = await _repository.GetChecklistByIdAsync(checklistMId);
            if (existingChecklist == null)
            {
                throw new KeyNotFoundException("Checklist record not found.");
            }

            if (existingChecklist.ProjectID.HasValue && existingChecklist.ProjectID.Value != request.ProjectID)
            {
                throw new ArgumentException("Project cannot be changed while updating.");
            }

            request.Checklist = CleanValue(request.Checklist) ?? string.Empty;
            request.ClientName = CleanValue(request.ClientName);
            request.Status = CleanValue(request.Status);

            if (string.IsNullOrWhiteSpace(request.Checklist))
            {
                throw new ArgumentException("Please enter checklist.");
            }

            return await _repository.UpdateChecklistAsync(checklistMId, request, userId);
        }

        // SOFT DELETE CHECKLIST
        public async Task<ChecklistMasterResponse> DeleteChecklistAsync(long checklistMId, long projectId, long userId)
        {
            if (checklistMId <= 0)
            {
                throw new ArgumentException("Invalid ChecklistMID.");
            }

            if (projectId <= 0)
            {
                throw new ArgumentException("Invalid ProjectID.");
            }

            if (userId <= 0)
            {
                throw new ArgumentException("Invalid UserID.");
            }

            return await _repository.DeleteChecklistAsync(checklistMId, projectId, userId);
        }

        // COMMON REQUEST VALIDATION
        private static void ValidateRequest(SaveChecklistMasterRequest request, long userId)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (request.ProjectID <= 0)
            {
                throw new ArgumentException("Please select project.");
            }

            if (userId <= 0)
            {
                throw new ArgumentException("Invalid UserID.");
            }
        }

        // CLEAN TEXT VALUES
        private static string? CleanValue(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}