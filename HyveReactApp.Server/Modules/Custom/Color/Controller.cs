using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text.RegularExpressions;

namespace HyveReactApp.Modules
{
    // API address: /api/Color/...
    [Route("api/[controller]")]
    [ApiController]
    public class ColorController : AbstractController<Color>
    {
        public ColorController(IServiceProvider provider) : base(provider) { }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Color model)
        {
            var errors = Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Add(model);
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Color model)
        {
            var errors = Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Update(model);
        }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Color> paging) => await base.GetPaged(paging);

        [HttpPost("Delete")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Delete([FromBody] Color model) => await base.Delete(model);

        [HttpPost("Restore")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Restore([FromBody] Color model) => await base.Restore(model);

        [HttpPost("EnableDisable")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> EnableDisable([FromBody] Color model) => await base.EnableDisable(model);

        private static FieldErrors Validate(Color model)
        {
            var errors = new FieldErrors();
            if (model == null) { errors.Add("name", "Missing data."); return errors; }

            model.Name = model.Name?.Trim();
            model.NameAr = string.IsNullOrWhiteSpace(model.NameAr) ? null : model.NameAr.Trim();
            if (model.NameAr?.Length > 100) errors.Add("nameAr", "100 characters at most.");
            model.Hex = model.Hex?.Trim().ToUpperInvariant();

            // "#ABC" is short for "#AABBCC": expand it so every color is stored the same way.
            if (model.Hex != null && Regex.IsMatch(model.Hex, "^#[0-9A-F]{3}$"))
                model.Hex = "#" + string.Concat(model.Hex.Skip(1).Select(c => $"{c}{c}"));

            if (string.IsNullOrWhiteSpace(model.Name)) errors.Add("name", "Name is required.");
            if (string.IsNullOrWhiteSpace(model.Hex) || !Regex.IsMatch(model.Hex, "^#[0-9A-F]{6}$"))
                errors.Add("hex", "Enter a valid hex code, e.g. #5C3D2E.");

            return errors;
        }
    }
}
