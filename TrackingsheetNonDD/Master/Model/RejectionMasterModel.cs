using System;

namespace TrackingsheetNonDD.Master.Model
{
    public class RejectionMasterModel
    {
        public long RejectionId { get; set; }
        public string Rejection { get; set; } = string.Empty;
        public string? AddedBy { get; set; }
        public DateTime? AddedDate { get; set; }
        public bool IsDuplicate { get; set; }
        public string? StatusMessage { get; set; }
    }

    public class AddRejectionMasterRequest
    {
        public string Rejection { get; set; } = string.Empty;
        public string? AddedBy { get; set; }
    }
}