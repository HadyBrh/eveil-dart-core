using HyveReactApp.Enums;
using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class Setting : Entity<Setting>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
        public string Logo { get; set; }
        // Phone numbers accepted from these countries (ISO codes, comma-separated, e.g. "LB" or "LB,AE").
        public string PhoneCountries { get; set; } = HyveReactApp.Helpers.PhonePolicy.Default;
        public string PhoneNumber { get; set; }
        public string CountryCode { get; set; }
        public string PhoneNumberCode { get; set; }
        public string PhoneNumberWithCode { get; set; }
        public string Email { get; set; }
        // Public address of the web app (e.g. https://myapp.com) — used for the links in
        // e-mails and phone messages.  Empty = appsettings "AppUrl".
        public string PublicUrl { get; set; }
        public bool IsPhoneNumberVisible { get; set; }
        public bool IsPhoneNumberRequired { get; set; }
        public bool IsFullNameVisible { get; set; }
        public bool IsFullNameRequired { get; set; }
        public bool IsAlternatePhoneNumberVisible { get; set; }
        public bool IsAlternatePhoneNumberRequired { get; set; }
        public bool IsAlternateFullNameVisible { get; set; }
        public bool IsAlternateFullNameRequired { get; set; }
        public bool IsCountryVisible { get; set; }
        public bool IsCountryRequired { get; set; }
        public bool IsStateVisible { get; set; }
        public bool IsStateRequired { get; set; }
        public bool IsCityVisible { get; set; }
        public bool IsCityRequired { get; set; }
        public bool IsAreaVisible { get; set; }
        public bool IsAreaRequired { get; set; }
        public bool IsStreetVisible { get; set; }
        public bool IsStreetRequired { get; set; }
        public bool IsBuildingVisible { get; set; }
        public bool IsBuildingRequired { get; set; }
        public bool IsFloorVisible { get; set; }
        public bool IsFloorRequired { get; set; }
        public bool IsDoorVisible { get; set; }
        public bool IsDoorRequired { get; set; }
        public bool IsPostalCodeVisible { get; set; }
        public bool IsPostalCodeRequired { get; set; }
        public bool GoogleAddressValidation { get; set; }
        public bool HasDayLightSaving { get; set; }
        public bool IsEmailVerificationRequired { get; set; }
        public bool IsPhoneNumberVerificationRequired { get; set; }
        // DEPRECATED — superseded by TwoFactorMode. Column kept to avoid a destructive migration;
        // no longer read by the auth flow. TwoFactorMode is the single source of truth for 2FA.
        public bool EnableEmailTwoFactor { get; set; }

        // Second-factor challenge applied after a successful PASSWORD login.
        // Off / Email / Phone / Based on Login Type. Default Off.
        public TwoFactorMode TwoFactorMode { get; set; } = TwoFactorMode.Off;

        // Where the forgot-password code is sent: Email / Phone / Both / user's choice.
        public PasswordResetMode PasswordResetMode { get; set; } = PasswordResetMode.Email;

        // Which login methods users may use. At least one must stay enabled or nobody can log in;
        // Email + Password defaults on to preserve existing behaviour.
        public bool AllowEmailPasswordLogin { get; set; } = true;
        public bool AllowPhonePasswordLogin { get; set; }
        // Passwordless one-time-code logins (no password).
        public bool AllowEmailOtpLogin { get; set; }
        public bool AllowPhoneOtpLogin { get; set; }

        // Verification-code limits (Settings → Sign-in & security). 0 = no limit for that window.
        // Per account: codes of one type (login / verification / password reset) for one user.
        public int CodeLimitPer5Min { get; set; } = 3;
        public int CodeLimitPerHour { get; set; } = 6;
        public int CodeLimitPerDay { get; set; } = 10;
        // Per IP address: all codes requested from one IP, for any account.
        public int CodeIpLimitPer5Min { get; set; } = 10;
        public int CodeIpLimitPerHour { get; set; } = 30;
        public int CodeIpLimitPerDay { get; set; } = 100;

        // Failed sign-in protection (Settings → Sign-in & security). See LoginProtection.
        // Wrong passwords / sign-in codes before the account is locked (0 = never lock).
        public int LockoutMaxFailedAttempts { get; set; } = 5;
        // First lock length; repeats within 24 h escalate to 1 h then 24 h when LockoutEscalate.
        public int LockoutMinutes { get; set; } = 15;
        public bool LockoutEscalate { get; set; } = true;
        // Wrong tries before a verification code is cancelled (0 = unlimited).
        public int MaxWrongCodeAttempts { get; set; } = 5;
        // Failed sign-ins from one IP (any accounts) within IpWindowMinutes that block it (0 = off).
        public int IpMaxFailedAttempts { get; set; } = 20;
        public int IpWindowMinutes { get; set; } = 15;
        public int IpBlockMinutes { get; set; } = 15;
        // Tell the account owner (e-mail / phone) when the account gets locked.
        public bool NotifyOnLockout { get; set; } = true;
        // When true, entity changes are recorded to the AuditLog table by the
        // AuditSaveChangesInterceptor; when false, auditing is skipped entirely.
        public bool EnableAuditLog { get; set; }
        public bool CheckUpdateVersion { get; set; }
        public bool UpdateRequired { get; set; }
        public bool InitializeFirebase { get; set; }
        public bool ShowSingupPage { get; set; }
        // Dashboard (web) settings. When true, the CMS login page offers a Sign Up button.
        public bool ShowDashboardSignup { get; set; }
        public int ImageQuality { get; set; }
        public string AndroidAppLink { get; set; }
        public string IOSAppLink { get; set; }

        [ForeignKey("Currency")]
        public Guid CurrencyId { get; set; }
        public virtual Currency Currency { get; set; }

        [ForeignKey("TimeZone")]
        public Guid TimeZoneId { get; set; }
        public virtual Modules.TimeZone TimeZone { get; set; }

        [NotMapped]
        public IFormFile Image { get; set; }




        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################
        //####################    CUSTOM    #########################
        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################

        // COMPANY/STORE
        public int CompnayLogoWidth { get; set; }
        public int CompnayLogoHeight { get; set; }
        public int CompnayBackgroundWidth { get; set; }
        public int CompnayBackgroundHeight { get; set; }


        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Name;
        }

        public override Guid GetId()
        {
            return base.GetId();
        }

        public override void Initialize()
        {
            base.Initialize();
        }

        public override void SetId()
        {
            throw new NotImplementedException();
        }

        public override void Update(Setting item)
        {
            this.Name = item.Name;
            this.Logo = item.Logo;
            if (!string.IsNullOrWhiteSpace(item.PhoneCountries)) this.PhoneCountries = HyveReactApp.Helpers.PhonePolicy.Normalize(item.PhoneCountries);
            this.PhoneNumber = item.PhoneNumber;
            this.CountryCode = item.CountryCode;
            this.PhoneNumberCode = item.PhoneNumberCode;
            this.PhoneNumberWithCode = item.PhoneNumberWithCode;
            this.Email = item.Email;
            this.PublicUrl = string.IsNullOrWhiteSpace(item.PublicUrl) ? null : item.PublicUrl.Trim().TrimEnd('/');
            this.IsPhoneNumberVisible = item.IsPhoneNumberVisible;
            this.IsPhoneNumberRequired = item.IsPhoneNumberRequired;
            this.IsFullNameVisible = item.IsFullNameVisible;
            this.IsFullNameRequired = item.IsFullNameRequired;
            this.IsAlternatePhoneNumberVisible = item.IsAlternatePhoneNumberVisible;
            this.IsAlternatePhoneNumberRequired = item.IsAlternatePhoneNumberRequired;
            this.IsAlternateFullNameVisible = item.IsAlternateFullNameVisible;
            this.IsAlternateFullNameRequired = item.IsAlternateFullNameRequired;
            this.IsCountryVisible = item.IsCountryVisible;
            this.IsCountryRequired = item.IsCountryRequired;
            this.IsStateVisible = item.IsStateVisible;
            this.IsStateRequired = item.IsStateRequired;
            this.IsCityVisible = item.IsCityVisible;
            this.IsCityRequired = item.IsCityRequired;
            this.IsAreaVisible = item.IsAreaVisible;
            this.IsAreaRequired = item.IsAreaRequired;
            this.IsStreetVisible = item.IsStreetVisible;
            this.IsStreetRequired = item.IsStreetRequired;
            this.IsBuildingVisible = item.IsBuildingVisible;
            this.IsBuildingRequired = item.IsBuildingRequired;
            this.IsFloorVisible = item.IsFloorVisible;
            this.IsFloorRequired = item.IsFloorRequired;
            this.IsDoorVisible = item.IsDoorVisible;
            this.IsDoorRequired = item.IsDoorRequired;
            this.IsPostalCodeVisible = item.IsPostalCodeVisible;
            this.IsPostalCodeRequired = item.IsPostalCodeRequired;
            this.GoogleAddressValidation = item.GoogleAddressValidation;
            this.IsEmailVerificationRequired = item.IsEmailVerificationRequired;
            this.IsPhoneNumberVerificationRequired = item.IsPhoneNumberVerificationRequired;
            this.EnableEmailTwoFactor = item.EnableEmailTwoFactor;
            this.TwoFactorMode = item.TwoFactorMode;
            this.PasswordResetMode = item.PasswordResetMode;
            this.AllowEmailPasswordLogin = item.AllowEmailPasswordLogin;
            this.AllowPhonePasswordLogin = item.AllowPhonePasswordLogin;
            this.AllowEmailOtpLogin = item.AllowEmailOtpLogin;
            this.AllowPhoneOtpLogin = item.AllowPhoneOtpLogin;
            this.CodeLimitPer5Min = Math.Max(0, item.CodeLimitPer5Min);
            this.CodeLimitPerHour = Math.Max(0, item.CodeLimitPerHour);
            this.CodeLimitPerDay = Math.Max(0, item.CodeLimitPerDay);
            this.CodeIpLimitPer5Min = Math.Max(0, item.CodeIpLimitPer5Min);
            this.CodeIpLimitPerHour = Math.Max(0, item.CodeIpLimitPerHour);
            this.CodeIpLimitPerDay = Math.Max(0, item.CodeIpLimitPerDay);
            this.LockoutMaxFailedAttempts = Math.Clamp(item.LockoutMaxFailedAttempts, 0, 100000);
            this.LockoutMinutes = Math.Clamp(item.LockoutMinutes, 0, 100000);
            this.LockoutEscalate = item.LockoutEscalate;
            this.MaxWrongCodeAttempts = Math.Clamp(item.MaxWrongCodeAttempts, 0, 100000);
            this.IpMaxFailedAttempts = Math.Clamp(item.IpMaxFailedAttempts, 0, 100000);
            this.IpWindowMinutes = Math.Clamp(item.IpWindowMinutes, 0, 100000);
            this.IpBlockMinutes = Math.Clamp(item.IpBlockMinutes, 0, 100000);
            this.NotifyOnLockout = item.NotifyOnLockout;
            this.EnableAuditLog = item.EnableAuditLog;
            this.HasDayLightSaving = item.HasDayLightSaving;
            this.CurrencyId = item.CurrencyId;
            this.TimeZoneId = item.TimeZoneId;
            this.CheckUpdateVersion = item.CheckUpdateVersion;
            this.UpdateRequired = item.UpdateRequired;
            this.InitializeFirebase = item.InitializeFirebase;
            this.ShowSingupPage = item.ShowSingupPage;
            this.ShowDashboardSignup = item.ShowDashboardSignup;
            this.ImageQuality = item.ImageQuality;
            this.AndroidAppLink = item.AndroidAppLink;
            this.IOSAppLink = item.IOSAppLink;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;




            //###########################################################
            //###########################################################
            //###########################################################
            //###########################################################
            //####################    CUSTOM    #########################
            //###########################################################
            //###########################################################
            //###########################################################
            //###########################################################

            this.CompnayLogoWidth = item.CompnayLogoWidth;
            this.CompnayLogoHeight = item.CompnayLogoHeight;
            this.CompnayBackgroundWidth = item.CompnayBackgroundWidth;
            this.CompnayBackgroundHeight = item.CompnayBackgroundHeight;
        }
    }
}
