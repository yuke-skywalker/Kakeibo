using System.Security.Claims;
using Kakeibo.Infrastructure.Data;
using Kakeibo.Infrastructure.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

[ApiController]
[Authorize]
[Route("api/category-groups")]
public class CategoryGroupsController : ControllerBase
{
    private readonly AppDbContext _db;

    public CategoryGroupsController(AppDbContext db) => _db = db;

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("Missing user id claim.");

    public record GroupResponse(int Id, string Name, decimal? MonthlyBudget, List<string> Members);
    public record CreateGroupRequest(string Name, decimal? MonthlyBudget);
    public record UpdateGroupRequest(string? Name, decimal? MonthlyBudget);

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var groups = await _db.CategoryGroups
            .Where(g => g.UserId == CurrentUserId)
            .Include(g => g.Members)
            .OrderBy(g => g.Name)
            .ToListAsync(ct);

        var result = groups
            .Select(g => new GroupResponse(
                g.Id,
                g.Name,
                g.MonthlyBudget,
                g.Members.Select(m => m.Name).OrderBy(n => n).ToList()))
            .ToList();
        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateGroupRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { error = "Name required." });

        var name = req.Name.Trim();
        var dup = await _db.CategoryGroups.AnyAsync(g => g.UserId == CurrentUserId && g.Name == name, ct);
        if (dup) return BadRequest(new { error = $"A group named \"{name}\" already exists." });

        var group = new CategoryGroup
        {
            UserId = CurrentUserId,
            Name = name,
            MonthlyBudget = req.MonthlyBudget,
        };
        _db.CategoryGroups.Add(group);
        await _db.SaveChangesAsync(ct);
        return Ok(new GroupResponse(group.Id, group.Name, group.MonthlyBudget, new List<string>()));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateGroupRequest req, CancellationToken ct)
    {
        var group = await _db.CategoryGroups
            .Include(g => g.Members)
            .FirstOrDefaultAsync(g => g.Id == id && g.UserId == CurrentUserId, ct);
        if (group is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(req.Name))
        {
            var name = req.Name.Trim();
            if (name != group.Name)
            {
                var dup = await _db.CategoryGroups.AnyAsync(g => g.UserId == CurrentUserId && g.Id != id && g.Name == name, ct);
                if (dup) return BadRequest(new { error = $"A group named \"{name}\" already exists." });
                group.Name = name;
            }
        }
        if (req.MonthlyBudget is not null)
            group.MonthlyBudget = req.MonthlyBudget < 0 ? null : req.MonthlyBudget;

        await _db.SaveChangesAsync(ct);
        return Ok(new GroupResponse(group.Id, group.Name, group.MonthlyBudget,
            group.Members.Select(m => m.Name).OrderBy(n => n).ToList()));
    }

    public record SetMembersRequest(List<string> MemberNames);

    [HttpPut("{id:int}/members")]
    public async Task<IActionResult> SetMembers(int id, SetMembersRequest req, CancellationToken ct)
    {
        var group = await _db.CategoryGroups
            .FirstOrDefaultAsync(g => g.Id == id && g.UserId == CurrentUserId, ct);
        if (group is null) return NotFound();

        var wanted = new HashSet<string>(
            (req.MemberNames ?? new List<string>()).Select(n => n.Trim()).Where(n => n.Length > 0),
            StringComparer.OrdinalIgnoreCase);

        // Detach any current members not in the wanted set.
        var currentMembers = await _db.CategorySettings
            .Where(s => s.UserId == CurrentUserId && s.CategoryGroupId == id)
            .ToListAsync(ct);
        foreach (var m in currentMembers)
        {
            if (!wanted.Contains(m.Name)) m.CategoryGroupId = null;
        }

        // Attach each wanted category to this group (creating settings rows as needed).
        var existingSettings = await _db.CategorySettings
            .Where(s => s.UserId == CurrentUserId)
            .ToDictionaryAsync(s => s.Name, StringComparer.OrdinalIgnoreCase, ct);
        foreach (var name in wanted)
        {
            if (existingSettings.TryGetValue(name, out var setting))
            {
                setting.CategoryGroupId = id;
            }
            else
            {
                _db.CategorySettings.Add(new CategorySetting
                {
                    UserId = CurrentUserId,
                    Name = name,
                    CategoryGroupId = id,
                });
            }
        }

        await _db.SaveChangesAsync(ct);
        return Ok(new { memberCount = wanted.Count });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var group = await _db.CategoryGroups
            .FirstOrDefaultAsync(g => g.Id == id && g.UserId == CurrentUserId, ct);
        if (group is null) return NotFound();
        _db.CategoryGroups.Remove(group);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }
}
