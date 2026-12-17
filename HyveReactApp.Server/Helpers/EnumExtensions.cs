using HyveReactApp.Models;
using System.ComponentModel;
using System.Reflection;

namespace HyveReactApp.Helpers
{
    public static class EnumExtensions
    {
        public static string GetDescription(this Enum value)
        {
            if (value == null)
                return string.Empty;

            var enumType = value.GetType();

            if (!Enum.IsDefined(enumType, value))
                return value.ToString();

            var enumName = Enum.GetName(enumType, value);
            if (string.IsNullOrWhiteSpace(enumName))
                return value.ToString();

            var member = enumType.GetMember(enumName).FirstOrDefault();
            if (member == null)
                return value.ToString();

            var description = member
                .GetCustomAttribute<DescriptionAttribute>();

            return description?.Description ?? enumName;
        }

        // ✅ FIXED
        public static List<KeyValueObject> EnumToKeyValueObject<T>(this T enumValue)
            where T : Enum
        {
            var results = new List<KeyValueObject>();

            foreach (var item in Enum.GetValues(typeof(T)).Cast<T>())
            {
                results.Add(new KeyValueObject(
                    item.ToString(),
                    item.GetDescription()
                ));
            }

            return results;
        }

        // Same shape as EnumToKeyValueObject but for an explicit subset of members, so an entity
        // can offer only the statuses relevant to it (e.g. one kind of record vs another).
        public static List<KeyValueObject> ToKeyValueObjects<T>(this IEnumerable<T> values)
            where T : Enum
            => values.Select(v => new KeyValueObject(v.ToString(), v.GetDescription())).ToList();
    }
}
