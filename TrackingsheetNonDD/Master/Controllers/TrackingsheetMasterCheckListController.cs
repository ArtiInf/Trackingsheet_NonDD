using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using TrackingsheetNonDD.Master.Model;
using TrackingsheetNonDD.Master.Services;

namespace TrackingsheetNonDD.Master.Controllers
{
    [ApiController]
    [Route("api/TrackingsheetMasterCheckList")]
    #if DEBUG
    [AllowAnonymous]
    #else
    [Authorize(Policy = "TrackingSheetMasterAdmin")]
    #endif
    public class TrackingsheetMasterCheckListController : ControllerBase
    {
        private readonly ITrackingsheetMasterCheckListService _service;

        public TrackingsheetMasterCheckListController(ITrackingsheetMasterCheckListService service)
        {
            _service = service;
        }

        //  GET CHECKLISTS WITH SEARCH AND PAGINATION
        [HttpGet("GetChecklists")]
        public async Task<IActionResult> GetChecklists([FromQuery] ChecklistMasterSearchRequest request)
        {
            try
            {
                var result = await _service.GetChecklistsAsync(request);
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

        //  GET CHECKLIST BY ID
        [HttpGet("GetChecklistById/{checklistMId:long}")]
        public async Task<IActionResult> GetChecklistById(long checklistMId)
        {
            if (checklistMId <= 0)
            {
                return BadRequest(new
                {
                    message = "Invalid ChecklistMID."
                });
            }

            var result = await _service.GetChecklistByIdAsync(checklistMId);
            if (result == null)
            {
                return NotFound(new
                {
                    message = "Checklist record not found."
                });
            }

            return Ok(result);
        }

        //  SAVE CHECKLIST
        [HttpPost("SaveChecklist")]
        public async Task<IActionResult> SaveChecklist([FromBody] SaveChecklistMasterRequest request, [FromQuery] long employeeId)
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
                var result = await _service.InsertChecklistAsync(request, userId);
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

        //  UPDATE CHECKLIST
        [HttpPut("UpdateChecklist/{checklistMId:long}")]
        public async Task<IActionResult> UpdateChecklist(long checklistMId, [FromBody] SaveChecklistMasterRequest request, [FromQuery] long employeeId)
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
                var result = await _service.UpdateChecklistAsync(checklistMId, request, userId);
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

        //  DELETE CHECKLIST (SOFT DELETE)
        [HttpDelete("DeleteChecklist/{checklistMId:long}")]
        public async Task<IActionResult> DeleteChecklist(long checklistMId, [FromQuery] long projectId, [FromQuery] long employeeId)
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
                var result = await _service.DeleteChecklistAsync(checklistMId, projectId, userId);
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

        // GET LOGGED-IN USER ID
        private long GetCurrentUserId(long employeeId)
        {
            if (User.Identity?.IsAuthenticated == true)
            {
                var userId = User.FindFirst("UserID")?.Value
                          ?? User.FindFirst("EmployeeID")?.Value
                          ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                          ?? User.FindFirst("sub")?.Value;

                return long.TryParse(userId, out long id) && id > 0 ? id : 0;
            }

        #if DEBUG
            var configuration = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
            var environment = HttpContext.RequestServices.GetRequiredService<IWebHostEnvironment>();
            bool isDevelopment = environment.IsDevelopment();
            bool allowFallback = configuration.GetValue<bool>("MasterTesting:AllowEmployeeIdFallback");

            if (isDevelopment && allowFallback)
            {
                return employeeId > 0 ? employeeId : 0;
            }
        #endif

            return 0;
        }

        // HANDLE STORED PROCEDURE ERRORS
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
    }
}