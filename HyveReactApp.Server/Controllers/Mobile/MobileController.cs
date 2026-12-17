using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Controllers.Mobile
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]

    public partial class MobileController : BaseController
    {
        public MobileController(IServiceProvider provider) : base(provider)
        {
        }
    }
}