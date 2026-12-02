using AIDevOps.Api.Data;
using AIDevOps.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AIDevOps.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PasswordHasher<User> _hasher = new();

    public AuthController(AppDbContext db)
    {
        _db = db;
    }

    public record AuthRequest(string Username, string Password);

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] AuthRequest req)
    {
        var username = req.Username?.Trim() ?? string.Empty;
        if (username.Length < 3 || string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest("Username must be at least 3 characters and password at least 6 characters.");

        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == username.ToLower()))
            return Conflict("Username is already taken.");

        var isFirstUser = !await _db.Users.AnyAsync();

        var user = new User
        {
            Username = username,
            IsAdmin = isFirstUser,
            LastActiveAt = DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            user.Id,
            user.Username,
            user.IsAdmin,
            Token = Convert.ToBase64String(Guid.NewGuid().ToByteArray())
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] AuthRequest req)
    {
        var username = req.Username?.Trim() ?? string.Empty;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == username.ToLower());

        if (user is null)
            return Unauthorized("Invalid username or password.");

        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password ?? string.Empty);
        if (result == PasswordVerificationResult.Failed)
            return Unauthorized("Invalid username or password.");

        user.LastActiveAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new
        {
            user.Id,
            user.Username,
            user.IsAdmin,
            Token = Convert.ToBase64String(Guid.NewGuid().ToByteArray())
        });
    }

    [HttpPost("heartbeat/{id:int}")]
    public async Task<IActionResult> Heartbeat(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is null)
            return Unauthorized("Account no longer exists.");

        user.LastActiveAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok();
    }

    [HttpPost("logout/{id:int}")]
    public async Task<IActionResult> Logout(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is not null)
        {
            user.LastActiveAt = null;
            await _db.SaveChangesAsync();
        }
        return Ok();
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        var cutoff = DateTime.UtcNow.AddMinutes(-5);
        var users = await _db.Users
            .OrderBy(u => u.Id)
            .Select(u => new
            {
                u.Id,
                u.Username,
                u.IsAdmin,
                u.CreatedAt,
                u.LastActiveAt,
                IsOnline = u.LastActiveAt != null && u.LastActiveAt >= cutoff
            })
            .ToListAsync();

        return Ok(users);
    }

    [HttpPut("users/{id:int}/toggle-admin")]
    public async Task<IActionResult> ToggleAdmin(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is null)
            return NotFound("User not found.");

        if (user.IsAdmin && await _db.Users.CountAsync(u => u.IsAdmin) <= 1)
            return BadRequest("At least one admin must remain in the system.");

        user.IsAdmin = !user.IsAdmin;
        await _db.SaveChangesAsync();

        return Ok(new
        {
            user.Id,
            user.Username,
            user.IsAdmin
        });
    }

    [HttpDelete("users/{id:int}")]
    public async Task<IActionResult> DeleteUser(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is null)
            return NotFound("User not found.");

        if (user.IsAdmin && await _db.Users.CountAsync(u => u.IsAdmin) <= 1)
            return BadRequest("Cannot delete the last remaining admin.");

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();

        return NoContent();
    }
}