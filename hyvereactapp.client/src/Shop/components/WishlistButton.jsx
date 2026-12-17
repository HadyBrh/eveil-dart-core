import { Heart } from 'lucide-react';
import { useIsSaved, useWishlistStore } from '../store/wishlist';
import { useT } from '../lib/i18n';

// The heart: tap to save a piece for later (or to remove it).
// variant "overlay" = round white button on top of a photo; "inline" = bordered pill with words.
export default function WishlistButton({ product, variant = 'overlay', className = '' }) {
    const { t, pick } = useT();
    const saved = useIsSaved(product.id);
    const toggle = useWishlistStore((s) => s.toggle);
    const name = pick(product, 'name');
    const label = saved ? t('Remove {name} from your wishlist', { name }) : t('Save {name} to your wishlist', { name });

    const onClick = (e) => {
        e.preventDefault();          // the heart sits on a link to the product — don't open it
        e.stopPropagation();
        toggle(product.id);
    };

    if (variant === 'inline') {
        return (
            <button type="button" onClick={onClick} aria-pressed={saved} aria-label={label}
                className={`tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:border tw:px-5 tw:py-2.5 tw:text-sm tw:font-medium tw:transition-all tw:hover:scale-105 tw:active:scale-95 ${saved ? 'tw:border-accent tw:text-accent' : 'tw:border-accent-muted tw:text-foreground tw:hover:border-accent tw:hover:text-accent'} ${className}`}>
                <Heart className={`tw:h-4 tw:w-4 ${saved ? 'tw:fill-accent' : ''}`} />
                {saved ? t('Saved to wishlist') : t('Save for later')}
            </button>
        );
    }

    return (
        <button type="button" onClick={onClick} aria-pressed={saved} aria-label={label} title={saved ? t('Saved') : t('Save for later')}
            className={`tw:flex tw:h-9 tw:w-9 tw:items-center tw:justify-center tw:rounded-full tw:bg-background/85 tw:backdrop-blur-sm tw:transition-all tw:duration-300 tw:hover:scale-110 tw:active:scale-90 ${saved ? 'tw:text-accent' : 'tw:text-foreground/70 tw:hover:text-accent'} ${className}`}>
            <Heart className={`tw:h-[18px] tw:w-[18px] tw:transition-transform ${saved ? 'tw:scale-110 tw:fill-accent' : ''}`} />
        </button>
    );
}
