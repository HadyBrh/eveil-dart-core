using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class SliderItem : Entity<SliderItem>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Title { get; set; }
        public string SubTitle { get; set; }
        public string Image { get; set; }
        public string ButtonText { get; set; }
        public Guid? ActionEntityId { get; set; }
        public string ActionUrl { get; set; }
        public SliderItemType ItemType { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }


        [ForeignKey("Slider")]
        public Guid SliderId { get; set; }
        public virtual Slider Slider { get; set; }

        [ForeignKey("SliderActionDefinition")]
        public Guid SliderActionDefinitionId { get; set; }
        public virtual SliderActionDefinition SliderActionDefinition { get; set; }

        [NotMapped]
        public IFormFile ImageFile { get; set; }

        [NotMapped]
        public bool IsActive => !IsDisabled && !IsDeleted && (ItemType != SliderItemType.Ad || (ItemType == SliderItemType.Ad && (!StartDate.HasValue || StartDate <= DateTimeUtility.ConvertUtcToLocal(DateTime.UtcNow)) && (!EndDate.HasValue || EndDate >= DateTimeUtility.ConvertUtcToLocal(DateTime.UtcNow))));

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Title;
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

        public override void Update(SliderItem item)
        {
            this.Title = item.Title;
            this.SubTitle = item.SubTitle;
            //this.Image = item.Image;
            this.ButtonText = item.ButtonText;
            this.SliderActionDefinitionId = item.SliderActionDefinitionId;
            this.ActionEntityId = item.ActionEntityId;
            this.ActionUrl = item.ActionUrl;
            this.ItemType = item.ItemType;
            this.StartDate = item.StartDate;
            this.EndDate = item.EndDate;
            this.Index = item.Index;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
