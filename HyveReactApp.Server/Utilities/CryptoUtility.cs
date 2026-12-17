using System.Security.Cryptography;
using System.Text;
using Newtonsoft.Json;

namespace HyveReactApp.Utilities
{
    public static class CryptoUtility
    {
        private static byte[] GetDailyKey()
        {
            var today = DateTime.UtcNow.ToString("yyyyMMdd");
            var rawKey = $"{today}";

            using var sha = SHA256.Create();
            return sha.ComputeHash(Encoding.UTF8.GetBytes(rawKey)); // 32 bytes
        }

        public static string Encrypt(object data)
        {
            var json = JsonConvert.SerializeObject(data);
            var plainBytes = Encoding.UTF8.GetBytes(json);

            using var aes = Aes.Create();
            aes.Key = GetDailyKey();
            aes.Mode = CipherMode.CBC;
            aes.Padding = PaddingMode.PKCS7;
            aes.GenerateIV();

            using var encryptor = aes.CreateEncryptor();
            var cipherBytes = encryptor.TransformFinalBlock(
                plainBytes, 0, plainBytes.Length
            );

            // IV + Cipher
            var result = new byte[aes.IV.Length + cipherBytes.Length];
            Buffer.BlockCopy(aes.IV, 0, result, 0, aes.IV.Length);
            Buffer.BlockCopy(cipherBytes, 0, result, aes.IV.Length, cipherBytes.Length);

            return Convert.ToBase64String(result);
        }

        public static T Decrypt<T>(string encrypted)
        {
            var fullBytes = Convert.FromBase64String(encrypted);

            using var aes = Aes.Create();
            aes.Key = GetDailyKey();
            aes.Mode = CipherMode.CBC;
            aes.Padding = PaddingMode.PKCS7;

            var iv = new byte[16];
            var cipher = new byte[fullBytes.Length - 16];

            Buffer.BlockCopy(fullBytes, 0, iv, 0, 16);
            Buffer.BlockCopy(fullBytes, 16, cipher, 0, cipher.Length);

            aes.IV = iv;

            using var decryptor = aes.CreateDecryptor();
            var plainBytes = decryptor.TransformFinalBlock(
                cipher, 0, cipher.Length
            );

            var json = Encoding.UTF8.GetString(plainBytes);
            return JsonConvert.DeserializeObject<T>(json)!;
        }
    }
}
