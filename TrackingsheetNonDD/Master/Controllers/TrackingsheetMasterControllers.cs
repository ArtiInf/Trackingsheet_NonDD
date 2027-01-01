using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
//using System.Data.SqlClient;
using System.Security.Claims;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Services;

namespace TrackingsheetNonDD.Master.Controllers
{

    [ApiController]
    [Route("api/TrackingsheetMaster")]
#if DEBUG
    [AllowAnonymous]
#else
    [Authorize(Policy = "TrackingSheetMasterAdmin")]
#endif
    public class TrackingsheetMasterControllers : ControllerBase
    {
        private readonly ITrackingsheetMasterService _service;
        public TrackingsheetMasterControllers(ITrackingsheetMasterService service)
        {
            _service = service;
        }

        //  GET PROJECTS
        [HttpGet("GetProjects")]
        public async Task<IActionResult> GetProjects([FromQuery] long employeeId)
        {
            long userId = GetCurrentUserId(employeeId);
            if (userId <= 0)
            {
                return Unauthorized(new
                {
                    message = "Invalid logged-in user."
                });
            }
            try
            {
                var result = await _service.GetProjectsAsync(userId.ToString());
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    message = ex.Message
                });
            }
        }


        //  GET PROJECT-WISE VISIBLE FIELDS

        [HttpGet("GetClientFields/{projectId:long}")]
        public IActionResult GetClientFields(long projectId)
        {
            if (projectId <= 0)
            {
                return BadRequest(new
                {
                    message = "Please select a valid project."
                });
            }
            var result = _service.GetClientFields(projectId);
            return Ok(result);
        }


        //  GET CLIENTS WITH SEARCH AND PAGINATION

        [HttpGet("GetClients")]
        public async Task<IActionResult> GetClients([FromQuery] ClientMasterSearchRequest request)
        {
            try
            {
                var result = await _service.GetClientsAsync(request);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    message = ex.Message
                });
            }
        }


        //  GET CLIENT BY ID
        [HttpGet("GetClientById/{clientId:long}")]
        public async Task<IActionResult> GetClientById(long clientId)
        {
            if (clientId <= 0)
            {
                return BadRequest(new
                {
                    message = "Invalid ClientID."
                });
            }
            var result = await _service.GetClientByIdAsync(clientId);
            if (result == null)
            {
                return NotFound(new
                {
                    message = "Client record not found."
                });
            }
            return Ok(result);
        }

        //  SAVE CLIENT
        [HttpPost("SaveClient")]
        public async Task<IActionResult> SaveClient([FromBody] SaveClientMasterRequest request, [FromQuery] long employeeId)
        {
            long userId = GetCurrentUserId(employeeId);
            if (userId <= 0)
            {
                return Unauthorized(new
                {
                    message = "Invalid logged-in user."
                });
            }
            try
            {
                var result = await _service.InsertClientAsync(request, userId);
                if (!result.IsSuccess)
                {
                    return BadRequest(result);
                }
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    message = ex.Message
                });
            }
            catch (SqlException ex) when (ex.Number >= 50001 && ex.Number <= 50007)
            {
                return HandleDatabaseError(ex);
            }
        }

        //  UPDATE CLIENT
        [HttpPut("UpdateClient/{clientId:long}")]
        public async Task<IActionResult> UpdateClient(long clientId, [FromBody] SaveClientMasterRequest request, [FromQuery] long employeeId)
        {
            long userId = GetCurrentUserId(employeeId);
            if (userId <= 0)
            {
                return Unauthorized(new
                {
                    message = "Invalid logged-in user."
                });
            }
            try
            {
                var result = await _service.UpdateClientAsync(clientId, request, userId);
                if (!result.IsSuccess)
                {
                    return BadRequest(result);
                }
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new
                {
                    message = ex.Message
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    message = ex.Message
                });
            }
            catch (SqlException ex) when (ex.Number >= 50001 && ex.Number <= 50007)
            {
                return HandleDatabaseError(ex);
            }
        }


        // 7. DELETE CLIENT (SOFT DELETE)
        [HttpDelete("DeleteClient/{clientId:long}")]
        public async Task<IActionResult> DeleteClient(long clientId, [FromQuery] long projectId, [FromQuery] long employeeId)
        {
            long userId = GetCurrentUserId(employeeId);
            if (userId <= 0)
            {
                return Unauthorized(new
                {
                    message = "Invalid logged-in user."
                });
            }
            try
            {
                var result = await _service.DeleteClientAsync(clientId, projectId, userId);
                if (!result.IsSuccess)
                {
                    return BadRequest(result);
                }
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    message = ex.Message
                });
            }
            catch (SqlException ex) when (ex.Number >= 50001 && ex.Number <= 50007)
            {
                return HandleDatabaseError(ex);
            }
        }
        //  GET LOGGED-IN USER ID
        //private long GetCurrentUserId(long employeeId)
        //{
        // Future JWT authentication
        //if (User.Identity?.IsAuthenticated == true)
        //{
        //    var userId = User.FindFirst("UserID")?.Value
        //              ?? User.FindFirst("EmployeeID")?.Value
        //              ?? User.FindFirst(
        //                  ClaimTypes.NameIdentifier)?.Value
        //              ?? User.FindFirst("sub")?.Value;

        //    return long.TryParse(userId, out long id) && id > 0
        //        ? id
        //        : 0;
        //}
        //#if DEBUG
        // Temporary fallback for isolated test environments only
        //   var configuration = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        //  var environment = HttpContext.RequestServices.GetRequiredService<IWebHostEnvironment>();
        //  if (environment.IsDevelopment() && configuration.GetValue<bool>("MasterTesting:AllowEmployeeIdFallback"))
        // {
        //     return employeeId > 0 ? employeeId : 0;
        //   }
        //#endif

        //    bool isDevelopment = environment.IsDevelopment();
        //    bool allowFallback = configuration.GetValue<bool>("MasterTesting:AllowEmployeeIdFallback");
        //    Console.WriteLine($"EmployeeID: {employeeId}");
        //    Console.WriteLine($"IsDevelopment: {isDevelopment}");
        //    Console.WriteLine($"AllowFallback: {allowFallback}");
        //    return 0;
        //}

        private long GetCurrentUserId(long employeeId)
        {
            
            if (User.Identity?.IsAuthenticated == true)
            {
                var rawId = User.FindFirst("UserID")?.Value
                          ?? User.FindFirst("EmployeeID")?.Value
                          ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                          ?? User.FindFirst("sub")?.Value;

                if (long.TryParse(rawId, out var claimUserId) && claimUserId > 0)
                {
                    return claimUserId;
                }
            }

            var configuration = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
            var environment = HttpContext.RequestServices.GetRequiredService<IWebHostEnvironment>();
            var allowFallback = configuration.GetValue<bool>("MasterTesting:AllowEmployeeIdFallback");

            if ((environment.IsDevelopment() || allowFallback) && employeeId > 0)
            {
                return employeeId;
            }

            return 0;
        }

        //  HANDLE STORED PROCEDURE ERRORS
        private IActionResult HandleDatabaseError(SqlException ex)
        {
            if (ex.Number == 50005 || ex.Number == 50006)
            {
                return NotFound(new
                {
                    isSuccess = false,
                    message = ex.Message
                });
            }
            return BadRequest(new
            {
                isSuccess = false,
                message = ex.Message
            });
        }

        
        [HttpGet("GetProcessTypesByProjectId")]
        public async Task<IActionResult> GetProcessTypesByProjectId([FromQuery] long projectId)
        {
            if (projectId <= 0)
            {
                return BadRequest(new { isSuccess = false, message = "Valid projectId is required." });
            }

            try
            {
                var processMasterService = HttpContext.RequestServices.GetRequiredService<ITrackingsheetProcessMasterService>();
                var data = await processMasterService.GetProcessTypesByProjectIdAsync(projectId);
                return Ok(data);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { isSuccess = false, message = ex.Message });
            }
        }
    }
}