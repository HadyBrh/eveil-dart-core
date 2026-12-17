using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace HyveReactApp.Modules
{
    // API address: /api/Product/...
    //
    // How photos work:
    //   1. The admin picks photos → each one is sent to /api/Product/UploadImage right away,
    //      saved in wwwroot/uploads/products, and the server answers with its address.
    //   2. Clicking Save sends the product as normal JSON, with those addresses in "images".
    [Route("api/[controller]")]
    [ApiController]
    public class ProductController : AbstractController<Product>
    {
        private const string UploadFolder = "uploads/products";

        public ProductController(IServiceProvider provider) : base(provider) { }

        // Lists for the form's dropdowns: categories and colors.
        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            var categories = await _appDbContext.Categories
                .Where(c => !c.IsDeleted)
                .OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
                .Select(c => new { c.Id, c.Name })
                .ToListAsync();

            var colors = await _appDbContext.Colors
                .Where(c => !c.IsDeleted && !c.IsDisabled)
                .OrderBy(c => c.Name)
                .Select(c => new { c.Id, c.Name, c.Hex })
                .ToListAsync();

            return Ok(new { categories, colors });
        }

        [HttpPost("UploadImage")]
        [Authorize(Roles = "SuperUser,Admin")]
        [RequestSizeLimit(UploadSafety.MaxBytes + 1024 * 1024)]
        public async Task<IActionResult> UploadImage(IFormFile file)
        {
            try
            {
                var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
                // checks type + size, picks a safe name, shrinks it to WebP (see ImageOptimizer.cs)
                var fileName = await ImageOptimizer.SaveAsync(file, Path.Combine(webRoot, "uploads", "products"));

                return Ok(new { url = $"/{UploadFolder}/{fileName}" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Product model)
        {
            await AddLock.WaitAsync();
            try
            {
                var errors = await Validate(model);
                if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

                model.Initialize();
                model.Index = (await _appDbContext.Products.CountAsync()) + 1;
                model.Images = BuildImages(model.Id, model.Images);
                model.Variants = BuildVariants(model.Id, model.Variants);
                model.ColorOptions = model.ColorOptions
                    .Select(c => new ProductColorOption { Id = Guid.NewGuid(), ProductId = model.Id, ColorId = c.ColorId, InStock = c.InStock })
                    .ToList();
                Stock.ApplyFlags(model, model.Variants);       // stock counting on → "In stock" from the numbers

                _appDbContext.Products.Add(model);           // saves the product AND its 3 lists
                await _appDbContext.SaveChangesAsync();
                return Ok(new { model.Id });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
            finally
            {
                AddLock.Release();
            }
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Product model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                var existing = await _appDbContext.Products
                    .Include(p => p.Images).Include(p => p.Variants).Include(p => p.ColorOptions)
                    .FirstOrDefaultAsync(p => p.Id == model.Id);
                if (existing == null) return NotFound();

                var errors = await Validate(model);
                if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

                existing.Update(model);

                // Photos and variants: simplest is "remove the old list, add the new one".
                _appDbContext.ProductImages.RemoveRange(existing.Images);
                _appDbContext.ProductImages.AddRange(BuildImages(existing.Id, model.Images));
                // Options keep their id when edited (carts and past orders point to it).
                var keptVariants = new List<ProductVariant>();
                var incomingVariants = model.Variants.Select((v, i) => (v, i)).ToList();
                foreach (var old in existing.Variants.ToList())
                {
                    var match = incomingVariants.FirstOrDefault(x => x.v.Id != Guid.Empty && x.v.Id == old.Id);
                    if (match.v == null) { _appDbContext.ProductVariants.Remove(old); continue; }
                    old.Label = match.v.Label.Trim();
                    old.Sku = string.IsNullOrWhiteSpace(match.v.Sku) ? null : match.v.Sku.Trim();
                    old.InStock = match.v.InStock;
                    old.StockQuantity = match.v.StockQuantity;
                    old.SortOrder = match.i;
                    keptVariants.Add(old);
                }
                var existingIds = existing.Variants.Select(v => v.Id).ToHashSet();
                foreach (var (v, i) in incomingVariants.Where(x => x.v.Id == Guid.Empty || !existingIds.Contains(x.v.Id)))
                {
                    var added = BuildVariants(existing.Id, new List<ProductVariant> { v })[0];
                    added.SortOrder = i;
                    _appDbContext.ProductVariants.Add(added);
                    keptVariants.Add(added);
                }
                Stock.ApplyFlags(existing, keptVariants);

                // Colors: a product can't have the same color twice (unique index), so we
                // update matching rows in place instead of removing and re-adding them.
                var incoming = model.ColorOptions.ToDictionary(c => c.ColorId);
                foreach (var old in existing.ColorOptions.ToList())
                {
                    if (incoming.TryGetValue(old.ColorId, out var keep)) { old.InStock = keep.InStock; incoming.Remove(old.ColorId); }
                    else _appDbContext.ProductColorOptions.Remove(old);
                }
                foreach (var add in incoming.Values)
                    _appDbContext.ProductColorOptions.Add(new ProductColorOption { Id = Guid.NewGuid(), ProductId = existing.Id, ColorId = add.ColorId, InStock = add.InStock });

                await _appDbContext.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
            finally
            {
                UpdateLock.Release();
            }
        }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Product> paging) => await base.GetPaged(paging);

        [HttpPost("Delete")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Delete([FromBody] Product model) => await base.Delete(model);

        [HttpPost("Restore")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Restore([FromBody] Product model) => await base.Restore(model);

        [HttpPost("EnableDisable")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> EnableDisable([FromBody] Product model) => await base.EnableDisable(model);

        // ---------------------------------------------------------------- helpers

        private static List<ProductImage> BuildImages(Guid productId, List<ProductImage> images) =>
            images.Select((img, i) => new ProductImage
            {
                Id = Guid.NewGuid(),
                ProductId = productId,
                Url = img.Url,
                Alt = string.IsNullOrWhiteSpace(img.Alt) ? null : img.Alt.Trim(),
                SortOrder = i,                                // the order the admin arranged them in
            }).ToList();

        private static List<ProductVariant> BuildVariants(Guid productId, List<ProductVariant> variants) =>
            variants.Select((v, i) => new ProductVariant
            {
                Id = Guid.NewGuid(),
                ProductId = productId,
                Label = v.Label.Trim(),
                Sku = string.IsNullOrWhiteSpace(v.Sku) ? null : v.Sku.Trim(),
                InStock = v.InStock,
                StockQuantity = v.StockQuantity,
                SortOrder = i,
            }).ToList();

        private async Task<FieldErrors> Validate(Product model)
        {
            var errors = new FieldErrors();
            if (model == null) { errors.Add("name", "Missing data."); return errors; }

            model.Images ??= new();
            model.Variants ??= new();
            model.ColorOptions ??= new();
            model.Name = model.Name?.Trim();
            model.Description = string.IsNullOrWhiteSpace(model.Description) ? null : model.Description.Trim();
            model.NameAr = string.IsNullOrWhiteSpace(model.NameAr) ? null : model.NameAr.Trim();
            model.DescriptionAr = string.IsNullOrWhiteSpace(model.DescriptionAr) ? null : model.DescriptionAr.Trim();
            if (model.NameAr?.Length > 200) errors.Add("nameAr", "200 characters at most.");
            model.Slug = string.IsNullOrWhiteSpace(model.Slug) ? Slugify(model.Name) : model.Slug.Trim().ToLowerInvariant();

            if (string.IsNullOrWhiteSpace(model.Name)) errors.Add("name", "Name is required.");

            if (string.IsNullOrWhiteSpace(model.Slug))
                errors.Add("slug", "Slug is required.");
            else if (!Regex.IsMatch(model.Slug, "^[a-z0-9-]+$"))
                errors.Add("slug", "Slug must be lowercase letters, numbers, and hyphens only.");
            else if (await _appDbContext.Products.AnyAsync(p => p.Slug == model.Slug && p.Id != model.Id && !p.IsDeleted))
                errors.Add("slug", "Another product already uses this slug.");

            if (model.Price <= 0) errors.Add("price", "Price must be greater than 0.");
            if (model.CompareAtPrice is decimal was && was <= model.Price)
                errors.Add("compareAtPrice", "The \"was\" price must be higher than the price.");

            if (model.HeightCm is <= 0) errors.Add("heightCm", "Must be greater than 0.");
            if (model.WidthCm is <= 0) errors.Add("widthCm", "Must be greater than 0.");
            if (model.DepthCm is <= 0) errors.Add("depthCm", "Must be greater than 0.");

            if (model.CategoryId is Guid catId && !await _appDbContext.Categories.AnyAsync(c => c.Id == catId && !c.IsDeleted))
                errors.Add("categoryId", "Choose a valid category.");

            // Photos: at least one, and only files we uploaded ourselves (no links to other sites).
            if (model.Images.Count == 0)
                errors.Add("images", "Add at least one photo.");
            else if (model.Images.Any(i => string.IsNullOrWhiteSpace(i.Url) || !Regex.IsMatch(i.Url, $"^/{UploadFolder}/[a-f0-9]{{32}}\\.[a-z]+$")))
                errors.Add("images", "One of the photos is invalid. Remove it and upload it again.");

            if (model.TrackStock)
            {
                if (model.StockQuantity < 0 || model.StockQuantity > 100000) errors.Add("stockQuantity", "Enter a number between 0 and 100000.");
                if (model.Variants.Any(v => v.StockQuantity < 0 || v.StockQuantity > 100000)) errors.Add("variants", "Option quantities must be between 0 and 100000.");
                if (model.LowStockAlert < 0 || model.LowStockAlert > 1000) errors.Add("lowStockAlert", "Enter a number between 0 and 1000.");
            }

            if (model.Variants.Any(v => string.IsNullOrWhiteSpace(v.Label)))
                errors.Add("variants", "Every option needs a name.");

            var colorIds = model.ColorOptions.Select(c => c.ColorId).ToList();
            if (colorIds.Distinct().Count() != colorIds.Count)
                errors.Add("colorOptions", "A color is selected twice.");
            else if (colorIds.Count > 0 && await _appDbContext.Colors.CountAsync(c => colorIds.Contains(c.Id) && !c.IsDeleted) != colorIds.Count)
                errors.Add("colorOptions", "One of the colors no longer exists.");

            return errors;
        }

        private static string Slugify(string text) =>
            string.IsNullOrWhiteSpace(text) ? "" : Regex.Replace(text.Trim().ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');
    }
}
