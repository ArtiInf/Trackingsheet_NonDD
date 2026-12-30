using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Services;

namespace TrackingsheetNonDD.Master.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TrackingsheetMasterRejectionController : ControllerBase
    {
        private readonly ITrackingsheetMasterRejectionService _service;

        public TrackingsheetMasterRejectionController(ITrackingsheetMasterRejectionService service)
        {
            _service = service;
        }

        [HttpGet("GetRejectionMaster")]
        public async Task<IActionResult> GetRejectionMaster([FromQuery] string? search = null)
        {
            try
            {
                var items = await _service.GetRejectionsAsync(search);
                return Ok(items);
            }
            catch (SqlException ex)
            {
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }

        [HttpPost("AddRejectionMaster")]
        public async Task<IActionResult> AddRejectionMaster([FromBody] AddRejectionMasterRequest request)
        {
            try
            {
                var user = User?.Identity?.Name;
                var result = await _service.AddRejectionAsync(request, user);

                return Ok(new
                {
                    success = true,
                    duplicate = result.IsDuplicate,
                    message = result.StatusMessage,
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (SqlException ex)
            {
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }
    }
}