using HyveReactApp.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using System.Linq.Expressions;

namespace HyveReactApp.Repositories
{
    public class ApiRepository : IApiRepository
    {
        private readonly AppDbContext context;
        private readonly UserManager<ApplicationUser> userManager;
        private readonly IHttpContextAccessor httpContextAccessor;
        public ApiRepository(AppDbContext context, UserManager<ApplicationUser> userManager, IHttpContextAccessor httpContextAccessor)
        {
            this.context = context;
            this.userManager = userManager;
            this.httpContextAccessor = httpContextAccessor;
        }

        public DbSet<TEntity> DbSet<TEntity>() where TEntity : Entity<TEntity>
        {
            return context.Set<TEntity>();
        }

        public TEntity Entry<TEntity>(TEntity entity, EntityState entityState) where TEntity : Entity<TEntity>
        {
            context.Entry(entity).State = entityState;
            return entity;
        }

        public virtual EntityEntry<TEntity> Add<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            entity = this.Entry(entity, EntityState.Unchanged);
            return DbSet<TEntity>().Add(entity);
        }

        public virtual TEntity Update<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            return this.Entry(entity, EntityState.Modified);
        }

        public virtual async Task<List<TEntity>> GetAllAsync<TEntity>() where TEntity : Entity<TEntity>
        {
            if (DbSet<TEntity>() != null && await DbSet<TEntity>().AnyAsync())
            {
                return await DbSet<TEntity>().ToListAsync();
            }
            return new List<TEntity>();
        }

        public virtual async Task<TEntity> GetAsync<TEntity>(Guid id) where TEntity : Entity<TEntity>
        {
            return await DbSet<TEntity>().FindAsync(id);
        }

        public virtual async Task<PagedResult<TEntity>> GetPagedAsync<TEntity>(PagingModel<TEntity> paging) where TEntity : Entity<TEntity>
        {
            var query = DbSet<TEntity>().AsQueryable();

            var user = await userManager.GetUserAsync(httpContextAccessor.HttpContext.User);

            if (user == null) { throw new UnauthorizedAccessException("User is not logged in."); }

            var userRoles = await userManager.GetRolesAsync(user);

            if (!userRoles.Contains(Enums.ApplicationRole.SuperUser.ToString()))
            {
                query = query.Where(s => !s.IsDeleted);
            }

            // Apply dynamic column filter
            query = ApplyDynamicFilter(query, paging.FilterColumn, paging.FilterValue);

            if (!string.IsNullOrWhiteSpace(paging.Search) && typeof(TEntity).GetProperty("Name") != null)
            {
                string keyword = paging.Search.ToLower();
                // 1. Search in the base table (Name field)
                var baseMatches = query.Where(e => EF.Property<string>(e, "Name").ToLower().Contains(keyword));
                // 2. Search in translations table (EntityValues)
                var translationMatches =
                    from e in context.Set<TEntity>()
                    join v in context.EntityValues
                      on e.Id equals v.EntityId
                    join p in context.EntityPropertyDefinitions
                      on v.EntityPropertyDefinitionId equals p.Id
                    where p.PropertyName == "Name" &&
                          v.Value.ToLower().Contains(keyword)
                    select e;

                // 3. Combine both
                query = baseMatches.Union(translationMatches);
            }


            var totalItems = await query.CountAsync();
            var items = await query.OrderByDescending(u => u.DateUpdated).Skip((paging.PageNumber - 1) * paging.PageSize).Take(paging.PageSize).ToListAsync();

            return new PagedResult<TEntity>
            {
                TotalCount = totalItems,
                Items = items,
                PageNumber = paging.PageNumber,
                PageSize = paging.PageSize
            };
        }

        public TEntity Delete<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            entity.IsDeleted = true;
            entity.DateUpdated = DateTime.UtcNow;
            return this.Entry(entity, EntityState.Modified);
        }

        public void Remove<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            DbSet<TEntity>().Remove(entity);
        }

        public TEntity Restore<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            entity.IsDeleted = false;
            entity.DateUpdated = DateTime.UtcNow;
            return this.Entry(entity, EntityState.Modified);
        }
        
        public TEntity EnableDisable<TEntity>(TEntity entity) where TEntity : Entity<TEntity>
        {
            entity.IsDisabled = !entity.IsDisabled;
            entity.DateUpdated = DateTime.UtcNow;
            return this.Entry(entity, EntityState.Modified);
        }

        public virtual async Task<List<TEntity>> FindManyAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>
        {
            if (DbSet<TEntity>() != null && await DbSet<TEntity>().AnyAsync())
            {
                return await DbSet<TEntity>().Where(expression).ToListAsync();
            }
            return new List<TEntity>();
        }

        public virtual async Task<TEntity> FindAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>
        {
            if (DbSet<TEntity>() != null && await DbSet<TEntity>().AnyAsync())
            {
                return await DbSet<TEntity>().FirstOrDefaultAsync(expression);
            }
            return null;
        }

        public virtual async Task<int> CountAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>
        {
            return (DbSet<TEntity>() != null && await DbSet<TEntity>().AnyAsync()) ? ((expression == null) ? (await DbSet<TEntity>().CountAsync()) : (await DbSet<TEntity>().Where(expression).CountAsync())) : 0;
        }

        public async Task SaveChangesAsync()
        {
            await context.SaveChangesAsync();
        }

        private static IQueryable<TEntity> ApplyDynamicFilter<TEntity>(IQueryable<TEntity> query, string column, string value)
        {
            if (string.IsNullOrWhiteSpace(column) || string.IsNullOrWhiteSpace(value))
                return query;

            var param = Expression.Parameter(typeof(TEntity), "x");
            var property = Expression.PropertyOrField(param, column);

            var propertyType = property.Type;
            var underlyingType = Nullable.GetUnderlyingType(propertyType) ?? propertyType;

            object typedValue;

            if (underlyingType == typeof(Guid))
                typedValue = Guid.Parse(value);
            else if (underlyingType == typeof(int))
                typedValue = int.Parse(value);
            else if (underlyingType == typeof(bool))
                typedValue = bool.Parse(value);
            else
                typedValue = value;

            var constant = Expression.Constant(typedValue, propertyType);

            var body = Expression.Equal(property, constant);
            var lambda = Expression.Lambda<Func<TEntity, bool>>(body, param);

            return query.Where(lambda);
        }
    }
}
