using TrackingsheetNonDD.Master.Repositories;
using TrackingsheetNonDD.Master.Services;
var builder = WebApplication.CreateBuilder(args);
// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddScoped<TrackingsheetNonDD.DBClass.Tracking>();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular",
        policy =>
        {
            policy.WithOrigins("http://localhost:4200")
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        });
});

// Tracking Sheet Master
builder.Services.AddScoped<ITrackingsheetMasterRepository, TrackingsheetMasterRepository>();

builder.Services.AddScoped<ITrackingsheetMasterService, TrackingsheetMasterService>();

builder.Services.AddScoped<ITrackingsheetProcessMaster, TrackingsheetProcessMaster>();

builder.Services.AddScoped<ITrackingsheetProcessMasterService, TrackingsheetProcessMasterService>();

builder.Services.AddScoped<ITrackingsheetMasterCheckListRepository, TrackingsheetMasterCheckListRepository>();

builder.Services.AddScoped<ITrackingsheetMasterCheckListService, TrackingsheetMasterCheckListService>();

builder.Services.AddScoped<ITrackingsheetMasterRejectionRepository, TrackingsheetMasterRejectionRepository>();

builder.Services.AddScoped<ITrackingsheetMasterRejectionService, TrackingsheetMasterRejectionService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.MapOpenApi();
}

app.UseCors("AllowAngular");
app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.Run();
