using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class SettingObjectOutput : AbstractObjectOutput<Setting>
    {
        public override List<object> Web(List<Setting> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Setting item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Logo,
                PhoneCountries = HyveReactApp.Helpers.PhonePolicy.Normalize(item.PhoneCountries),
                item.PhoneNumber,
                item.CountryCode,
                item.PhoneNumberCode,
                item.PhoneNumberWithCode,
                item.Email,
                item.PublicUrl,
                item.IsPhoneNumberVisible,
                item.IsPhoneNumberRequired,
                item.IsFullNameVisible,
                item.IsFullNameRequired,
                item.IsAlternatePhoneNumberVisible,
                item.IsAlternatePhoneNumberRequired,
                item.IsAlternateFullNameVisible,
                item.IsAlternateFullNameRequired,
                item.IsCountryVisible,
                item.IsCountryRequired,
                item.IsStateVisible,
                item.IsStateRequired,
                item.IsCityVisible,
                item.IsCityRequired,
                item.IsAreaVisible,
                item.IsAreaRequired,
                item.IsStreetVisible,
                item.IsStreetRequired,
                item.IsBuildingVisible,
                item.IsBuildingRequired,
                item.IsFloorVisible,
                item.IsFloorRequired,
                item.IsDoorVisible,
                item.IsDoorRequired,
                item.IsPostalCodeVisible,
                item.IsPostalCodeRequired,
                item.GoogleAddressValidation,
                item.IsEmailVerificationRequired,
                item.IsPhoneNumberVerificationRequired,
                item.EnableEmailTwoFactor,
                // Enum exposed as its string KEY (e.g. "Email") to match the dropdown option ids.
                TwoFactorMode = item.TwoFactorMode.ToString(),
                PasswordResetMode = item.PasswordResetMode.ToString(),
                item.AllowEmailPasswordLogin,
                item.AllowPhonePasswordLogin,
                item.AllowEmailOtpLogin,
                item.AllowPhoneOtpLogin,
                item.CodeLimitPer5Min,
                item.CodeLimitPerHour,
                item.CodeLimitPerDay,
                item.CodeIpLimitPer5Min,
                item.CodeIpLimitPerHour,
                item.CodeIpLimitPerDay,
                item.LockoutMaxFailedAttempts,
                item.LockoutMinutes,
                item.LockoutEscalate,
                item.MaxWrongCodeAttempts,
                item.IpMaxFailedAttempts,
                item.IpWindowMinutes,
                item.IpBlockMinutes,
                item.NotifyOnLockout,
                item.HasDayLightSaving,
                item.CurrencyId,
                item.TimeZoneId,
                item.CheckUpdateVersion,
                item.UpdateRequired,
                item.InitializeFirebase,
                item.ShowSingupPage,
                item.ShowDashboardSignup,
                item.ImageQuality,
                item.AndroidAppLink,
                item.IOSAppLink,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = HyveReactApp.Utilities.DateTimeUtility.Local(item.DateCreated),



                //###########################################################
                //###########################################################
                //###########################################################
                //###########################################################
                //####################    CUSTOM    #########################
                //###########################################################
                //###########################################################
                //###########################################################
                //###########################################################


                item.CompnayLogoWidth,
                item.CompnayLogoHeight,
                item.CompnayBackgroundWidth,
                item.CompnayBackgroundHeight,
            };
        }

        public override List<object> Mobile(List<Setting> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Setting item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Logo,
                PhoneCountries = HyveReactApp.Helpers.PhonePolicy.Normalize(item.PhoneCountries),
                item.PhoneNumber,
                item.CountryCode,
                item.PhoneNumberCode,
                item.PhoneNumberWithCode,
                item.Email,
                item.PublicUrl,
                item.IsPhoneNumberVisible,
                item.IsPhoneNumberRequired,
                item.IsFullNameVisible,
                item.IsFullNameRequired,
                item.IsAlternatePhoneNumberVisible,
                item.IsAlternatePhoneNumberRequired,
                item.IsAlternateFullNameVisible,
                item.IsAlternateFullNameRequired,
                item.IsCountryVisible,
                item.IsCountryRequired,
                item.IsStateVisible,
                item.IsStateRequired,
                item.IsCityVisible,
                item.IsCityRequired,
                item.IsAreaVisible,
                item.IsAreaRequired,
                item.IsStreetVisible,
                item.IsStreetRequired,
                item.IsBuildingVisible,
                item.IsBuildingRequired,
                item.IsFloorVisible,
                item.IsFloorRequired,
                item.IsDoorVisible,
                item.IsDoorRequired,
                item.IsPostalCodeVisible,
                item.IsPostalCodeRequired,
                item.GoogleAddressValidation,
                item.IsEmailVerificationRequired,
                item.IsPhoneNumberVerificationRequired,
                item.HasDayLightSaving,
                item.CurrencyId,
                item.TimeZoneId,
                item.CheckUpdateVersion,
                item.UpdateRequired,
                item.InitializeFirebase,
                item.ShowSingupPage,
                item.ShowDashboardSignup,
                item.ImageQuality,
                item.AndroidAppLink,
                item.IOSAppLink,
            };
        }




        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################
        //####################    CUSTOM    #########################
        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################


        public virtual List<object> CompanyWeb(List<Setting> items)
        {
            return (items != null) ? items.Select(item => CompanyWeb(item)).ToList() : null;
        }

        public virtual object CompanyWeb(Setting item)
        {
            return item == null ? null : new
            {
                item.CompnayLogoWidth,
                item.CompnayLogoHeight,
                item.CompnayBackgroundWidth,
                item.CompnayBackgroundHeight,
            };
        }
    }
}
