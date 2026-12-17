using HyveReactApp.Helpers;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class ItemAddressObjectOutput : AbstractObjectOutput<ItemAddress>
    {
        public override List<object> Web(List<ItemAddress> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(ItemAddress item)
        {
            if (item == null) return null;

            var formattedAddress = AddressHelper.BuildFormattedAddress(item, new AddressFormatOptions
            {
                IncludeFloor = true,
                IncludeDoor = true,
                IncludePostalCode = false
            }, out _);

            return new
            {
                item.Id,
                item.AddressTitle,
                item.FullName,
                item.PhoneNumberWithCode,
                item.CountryCode,
                item.PhoneNumberCode,
                item.PhoneNumber,
                item.AlternateFullName,
                item.AlternatePhoneNumber,
                item.AlternateCountryCode,
                item.AlternatePhoneNumberWithCode,
                item.CountryId,
                item.StateId,
                item.CityId,
                item.AreaId,
                item.Street,
                item.Building,
                item.Floor,
                item.Door,
                item.PostalCode,
                item.IsDefault,
                item.IsDeleted,
                item.IsDisabled,
                FormattedAddress = formattedAddress,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<ItemAddress> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(ItemAddress item)
        {
            var options = new AddressFormatOptions
            {
                IncludeStreet = true,
                IncludeDoor = true,
                IncludeCity = true,
                IncludeState = true,
                IncludeCountry = true,
                AllFieldsRequired = false
            };

            return item == null ? null : new
            {
                item.Id,
                item.AddressTitle,
                item.FullName,
                item.PhoneNumberWithCode,
                item.CountryCode,
                item.PhoneNumberCode,
                item.AlternateFullName,
                item.AlternatePhoneNumber,
                item.AlternateCountryCode,
                item.AlternatePhoneNumberWithCode,
                item.CountryId,
                item.StateId,
                item.CityId,
                item.AreaId,
                item.Street,
                item.Building,
                item.Floor,
                item.Door,
                FormattedAddress = AddressHelper.BuildFormattedAddress(item, options, out _),
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }
    }
}
