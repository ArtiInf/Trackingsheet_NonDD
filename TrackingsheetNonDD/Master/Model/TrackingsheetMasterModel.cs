using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace TrackingsheetNonDD.Master.Model
{
    // Project Dropdown Binding
    public class MasterProjectDto
    {
        public long ProjectID { get; set; }
        public string ProjectName { get; set; } = string.Empty;
    }


    //  Project-wise Dynamic Field Configuration
    public class ClientMasterFieldDto
    {
        public string FieldName { get; set; } = string.Empty;
        public string FieldLabel { get; set; } = string.Empty;
        public string DataType { get; set; } = "text";
        public bool IsRequired { get; set; }
        public int DisplayOrder { get; set; }
    }


    //  Client Master Grid and Edit Binding

    public class ClientMasterDto
    {
        public long ClientID { get; set; }
        public long? ProjectID { get; set; }
        public string? ProjectName { get; set; }
        public string? ClientName { get; set; }
        public string? ClientCode { get; set; }
        public string? Delivery { get; set; }
        public string? FloodMap { get; set; }
        public string? Product_Type { get; set; }
        public string? Software { get; set; }
        public string? AerialMapfromACI { get; set; }
        public DateTime? EffectiveFromDate { get; set; }
        public string? Process { get; set; }
        public string? Credits { get; set; }
        public long? AddedBy { get; set; }
        public DateTime? AddedDate { get; set; }
        public long? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }


    //  Insert and Update Request
    public class SaveClientMasterRequest
    {
        [Range(typeof(long), "1", "9223372036854775807",
            ErrorMessage = "Please select project.")]
        public long ProjectID { get; set; }
        public string? ClientName { get; set; }
        public string? ClientCode { get; set; }
        public string? Delivery { get; set; }
        public string? FloodMap { get; set; }
        public string? Product_Type { get; set; }
        public string? Software { get; set; }
        public string? AerialMapfromACI { get; set; }
        public DateTime? EffectiveFromDate { get; set; }
        public string? Process { get; set; }
        public string? Credits { get; set; }
    }

    //  Search and Pagination Request
    public class ClientMasterSearchRequest
    {
        public long? ProjectID { get; set; }
        [StringLength(200)]
        public string? SearchText { get; set; }

        [Range(1, int.MaxValue)]
        public int PageNumber { get; set; } = 1;

        [Range(1, 100)]
        public int PageSize { get; set; } = 20;
    }


    //  Paginated Grid Response
    public class ClientMasterPagedResponse
    {
        public List<ClientMasterDto> Data { get; set; } = new List<ClientMasterDto>();
        public int TotalRecords { get; set; }
        public int PageNumber { get; set; }
        public int PageSize { get; set; }
        public int TotalPages => PageSize > 0 ? (int)Math.Ceiling((double)TotalRecords / PageSize) : 0;
    }


    // Insert, Update and Delete Response
    public class ClientMasterResponse
    {
        public long ClientID { get; set; }
        public bool IsSuccess { get; set; }
        public string Message { get; set; } = string.Empty;
    }


    public class ProcessMaster
    {
        public int ProcessId { get; set; }
        public long ProjectId { get; set; }
        public string ProcessName { get; set; } = string.Empty;
        public string ProcessAlias { get; set; } = string.Empty;
    }



}