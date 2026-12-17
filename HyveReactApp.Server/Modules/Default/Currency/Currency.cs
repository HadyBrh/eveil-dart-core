using HyveReactApp.Models;
using HyveReactApp.Modules;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    public class Currency : Entity<Currency>
    {
        [Key]
        public override Guid Id { get; set; }

        public string Code { get; set; }
        public string Name { get; set; }
        public string Symbol { get; set; }
        public decimal ToUSDRate { get; set; }
        public bool IsMain { get; set; }
        public virtual List<Country> Countries { get; set; }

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

        public override void Update(Currency item)
        {
            this.Name = item.Name;
            this.Code = item.Code;
            this.Symbol = item.Symbol;
            this.ToUSDRate = item.ToUSDRate;
            this.IsMain = item.IsMain;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
