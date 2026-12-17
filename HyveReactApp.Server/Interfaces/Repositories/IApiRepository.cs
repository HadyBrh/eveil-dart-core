using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using System.Linq.Expressions;

namespace HyveReactApp.Repositories
{

    public interface IApiRepository
    {
        Task<List<TEntity>> GetAllAsync<TEntity>() where TEntity : Entity<TEntity>;
        Task<TEntity> GetAsync<TEntity>(Guid id) where TEntity : Entity<TEntity>;
        Task<PagedResult<TEntity>> GetPagedAsync<TEntity>(PagingModel<TEntity> paging) where TEntity : Entity<TEntity>;
        EntityEntry<TEntity> Add<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        TEntity Update<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        TEntity Delete<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        void Remove<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        TEntity Restore<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        TEntity EnableDisable<TEntity>(TEntity entity) where TEntity : Entity<TEntity>;
        Task<TEntity> FindAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>;
        Task<List<TEntity>> FindManyAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>;
        Task<int> CountAsync<TEntity>(Expression<Func<TEntity, bool>> expression) where TEntity : Entity<TEntity>;
        Task SaveChangesAsync();
    }
}
