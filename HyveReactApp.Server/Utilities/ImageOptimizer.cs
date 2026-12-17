using SkiaSharp;

namespace HyveReactApp.Utilities
{
    // ============================================================================
    //  Makes uploaded photos small enough for phones.
    //
    //  A photo straight from a phone is often 4000px wide and 5 MB. We save two copies
    //  as WebP (the modern, light photo format every browser reads):
    //
    //     ab12….webp      — at most 1600px, for the product page / big pictures
    //     ab12…-sm.webp   — at most 640px, for product grids and small pictures
    //
    //  The shop asks for the "-sm" copy where a picture is shown small (see Shop/lib/images.js).
    //  SVG and GIF are kept as they are (logos / animations).
    // ============================================================================
    public static class ImageOptimizer
    {
        public const int LargeSize = 1600;
        public const int SmallSize = 640;
        private const int Quality = 82;

        // Saves the upload in `folder` and returns the file name ("ab12….webp").
        // photosOnly: refuse SVG / GIF (used for customers' review photos).
        public static async Task<string> SaveAsync(IFormFile file, string folder, bool photosOnly = false)
        {
            var original = UploadSafety.ImageFileName(file);           // checks type + size
            Directory.CreateDirectory(folder);
            var ext = Path.GetExtension(original);
            if (photosOnly && ext is ".svg" or ".gif")
                throw new InvalidOperationException("Please send a photo (JPG, PNG or WEBP).");

            if (ext is ".svg" or ".gif")
            {
                await using var raw = new FileStream(Path.Combine(folder, original), FileMode.CreateNew);
                await file.CopyToAsync(raw);
                return original;
            }

            await using var input = file.OpenReadStream();
            using var memory = new MemoryStream();
            await input.CopyToAsync(memory);

            var name = Path.GetFileNameWithoutExtension(original) + ".webp";
            if (!WriteBoth(memory.ToArray(), folder, name))
                throw new InvalidOperationException("This picture couldn't be read. Try saving it as JPG or PNG first.");
            return name;
        }

        // An existing photo (e.g. "/uploads/products/x.jpg") → the WebP copies, next to it.
        // Returns the new file name, or null if it can't be converted.
        public static string ConvertExisting(string path)
        {
            if (!File.Exists(path)) return null;
            var name = Path.GetFileNameWithoutExtension(path) + ".webp";
            return WriteBoth(File.ReadAllBytes(path), Path.GetDirectoryName(path), name) ? name : null;
        }

        // "x.webp" → "x-sm.webp"
        public static string SmallName(string name) =>
            Path.GetFileNameWithoutExtension(name) + "-sm" + Path.GetExtension(name);

        private static bool WriteBoth(byte[] bytes, string folder, string name)
        {
            using var bitmap = DecodeUpright(bytes);
            if (bitmap == null) return false;
            File.WriteAllBytes(Path.Combine(folder, name), Encode(bitmap, LargeSize));
            File.WriteAllBytes(Path.Combine(folder, SmallName(name)), Encode(bitmap, SmallSize));
            return true;
        }

        private static byte[] Encode(SKBitmap source, int maxSize)
        {
            var scale = Math.Min(1.0, (double)maxSize / Math.Max(source.Width, source.Height));
            var w = Math.Max(1, (int)Math.Round(source.Width * scale));
            var h = Math.Max(1, (int)Math.Round(source.Height * scale));

            using var resized = scale < 1.0
                ? source.Resize(new SKImageInfo(w, h), new SKSamplingOptions(SKCubicResampler.Mitchell))
                : source.Copy();
            using var image = SKImage.FromBitmap(resized);
            using var data = image.Encode(SKEncodedImageFormat.Webp, Quality);
            return data.ToArray();
        }

        // Phones save photos sideways and add a "rotate me" note (EXIF). Apply it, so the
        // picture isn't shown on its side once that note is gone.
        private static SKBitmap DecodeUpright(byte[] bytes)
        {
            using var codec = SKCodec.Create(new MemoryStream(bytes));
            if (codec == null) return null;
            var bitmap = SKBitmap.Decode(codec);
            if (bitmap == null) return null;

            var origin = codec.EncodedOrigin;
            if (origin == SKEncodedOrigin.TopLeft) return bitmap;

            var swap = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
            var rotated = new SKBitmap(swap ? bitmap.Height : bitmap.Width, swap ? bitmap.Width : bitmap.Height);
            using (var canvas = new SKCanvas(rotated))
            {
                var w = bitmap.Width; var h = bitmap.Height;
                switch (origin)
                {
                    case SKEncodedOrigin.TopRight: canvas.Translate(w, 0); canvas.Scale(-1, 1); break;
                    case SKEncodedOrigin.BottomRight: canvas.Translate(w, h); canvas.RotateDegrees(180); break;
                    case SKEncodedOrigin.BottomLeft: canvas.Translate(0, h); canvas.Scale(1, -1); break;
                    case SKEncodedOrigin.LeftTop: canvas.Scale(-1, 1); canvas.RotateDegrees(90); break;
                    case SKEncodedOrigin.RightTop: canvas.Translate(h, 0); canvas.RotateDegrees(90); break;
                    case SKEncodedOrigin.RightBottom: canvas.Translate(h, w); canvas.Scale(1, -1); canvas.RotateDegrees(90); break;
                    case SKEncodedOrigin.LeftBottom: canvas.Translate(0, w); canvas.RotateDegrees(270); break;
                }
                canvas.DrawBitmap(bitmap, 0, 0);
            }
            bitmap.Dispose();
            return rotated;
        }
    }
}
