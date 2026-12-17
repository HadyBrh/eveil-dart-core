using System.ComponentModel;
using System.Text.Json.Serialization;

namespace HyveReactApp.Enums
{
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum ApplicationRole
    {
        [Description("SuperUser")]
        SuperUser = 0,
        [Description("Admin")]
        Admin = 1,
        [Description("Customer")]
        Customer = 2,
        [Description("Employee")]
        Employee = 3,
    }

    public static class RoleIds
    {
        public static readonly Guid SuperUser = Guid.Parse("a1b2c3d4-0000-0000-0000-000000000001");
        public static readonly Guid Admin = Guid.Parse("a1b2c3d4-0000-0000-0000-000000000002");
        public static readonly Guid Customer = Guid.Parse("a1b2c3d4-0000-0000-0000-000000000003");
        public static readonly Guid Employee = Guid.Parse("a1b2c3d4-0000-0000-0000-000000000004");
    }
}
