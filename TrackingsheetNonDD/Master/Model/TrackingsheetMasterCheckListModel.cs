using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace TrackingsheetNonDD.Master.Model
{
    // Checklist Master Grid and Edit Binding
    public class ChecklistMasterDto
    {
        public long ChecklistMID { get; set; }
        public long? ProjectID { get; set; }
        public string? ProjectName { get; set; }
        public string? Checklist { get; set; }
        public string? ClientName { get; set; }
        public string? Status { get; set; }
        public bool? IsDelete { get; set; }
        public long? AddedBy { get; set; }
        public DateTime? AddedDate { get; set; }
        public long? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public long? DeletedBy { get; set; }
        public DateTime? DeletedDate { get; set; }
    }

    // Insert and Update Request
    public class SaveChecklistMasterRequest
    {
        public long? ChecklistMID { get; set; }

        [Range(typeof(long), "1", "9223372036854775807",
            ErrorMessage = "Please select project.")]
        public long ProjectID { get; set; }

        [Required(ErrorMessage = "Please enter checklist.")]
        public string Checklist { get; set; } = string.Empty;
        public string? ClientName { get; set; }
        public string? Status { get; set; }

    }

    // Search and Pagination Request
    public class ChecklistMasterSearchRequest
    {
        public long? ProjectID { get; set; }

        [StringLength(200)]
        public string? SearchText { get; set; }

        [Range(1, int.MaxValue)]
        public int PageNumber { get; set; } = 1;

        [Range(1, 100)]
        public int PageSize { get; set; } = 20;
    }

    // Paginated Grid Response
    public class ChecklistMasterPagedResponse
    {
        public List<ChecklistMasterDto> Data { get; set; } = new List<ChecklistMasterDto>();
        public int TotalRecords { get; set; }
        public int PageNumber { get; set; }
        public int PageSize { get; set; }
        public int TotalPages => PageSize > 0 ? (int)Math.Ceiling((double)TotalRecords / PageSize) : 0;
    }

    // Insert, Update and Delete Response
    public class ChecklistMasterResponse
    {
        public long ChecklistMID { get; set; }
        public bool IsSuccess { get; set; }
        public string Message { get; set; } = string.Empty;
    }
}