using System.Security.Cryptography;

namespace HyveReactApp.Helpers
{
    public static class AppHelper
    {
        public static string GenerateVerificationCode()
        {
            return RandomNumberGenerator.GetInt32(100000, 999999).ToString();
        }
    }
}
