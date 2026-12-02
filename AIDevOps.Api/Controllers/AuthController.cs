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
        var username = (req.Username ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest("Username and password are required.");

        if (req.Password.Length < 6)
            return BadRequest("Password must be at least 6 characters.");

        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == username.ToLower()))
            return Conflict("Username is already taken.");

        var user = new User { Username = username };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            user.Id,
            user.Username,
            token = Convert.ToBase64String(Guid.NewGuid().ToByteArray())
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] AuthRequest req)
    {
        var username = (req.Username ?? string.Empty).Trim();
        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.Username.ToLower() == username.ToLower()
        );

        if (user is null)
            return Unauthorized("Invalid username or password.");

        var verification = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password);
        if (verification == PasswordVerificationResult.Failed)
            return Unauthorized("Invalid username or password.");

        return Ok(new
        {
            user.Id,
            user.Username,
            token = Convert.ToBase64String(Guid.NewGuid().ToByteArray())
        });
    }
}