import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BadgeCheck, Camera, Star, X } from 'lucide-react';
import Stars from './Stars';
import { errorMessage } from '../lib/api';
import { inputClass, primaryButton } from '../lib/auth';
import { small } from '../lib/images';
import { useT } from '../lib/i18n';

/*
  "Reviews" on a product page: the star summary, the approved reviews, and a form to write one.
  New reviews are hidden until the admin approves them (Dashboard → Store → Reviews).
*/
// data = the answer of /api/Store/Products/{slug}/Reviews (loaded by the product page)
export default function Reviews({ product, data }) {
    const { t, lang } = useT();
    const [writing, setWriting] = useState(false);
    const [zoom, setZoom] = useState(null);

    const date = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-LB' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <section id="reviews" className="tw:mx-auto tw:w-full tw:max-w-5xl tw:scroll-mt-28 tw:px-6 tw:py-14">
            <div className="tw:grid tw:gap-10 tw:md:grid-cols-[260px_1fr] tw:md:gap-14">
                {/* summary */}
                <div className="tw:flex tw:flex-col tw:gap-4">
                    <h2 className="tw:font-serif tw:text-3xl tw:font-light tw:text-foreground">{t('Reviews')}</h2>
                    {data && data.count > 0 ? (
                        <>
                            <div className="tw:flex tw:items-center tw:gap-3">
                                <span className="tw:font-serif tw:text-5xl tw:font-light tw:text-foreground">{data.average.toFixed(1)}</span>
                                <div className="tw:flex tw:flex-col tw:gap-1">
                                    <Stars value={data.average} />
                                    <span className="tw:text-sm tw:text-foreground/60">
                                        {data.count === 1 ? t('1 review') : t('{n} reviews', { n: data.count })}
                                    </span>
                                </div>
                            </div>
                            <ul className="tw:flex tw:flex-col tw:gap-1.5">
                                {data.stars.map((s) => (
                                    <li key={s.stars} className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-foreground/70">
                                        <span className="tw:w-3 tw:text-end">{s.stars}</span>
                                        <Star className="tw:h-3.5 tw:w-3.5 tw:fill-accent tw:text-accent" />
                                        <span className="tw:h-1.5 tw:flex-1 tw:overflow-hidden tw:rounded-full tw:bg-sand">
                                            <span className="tw:block tw:h-full tw:rounded-full tw:bg-accent" style={{ width: `${(s.count / data.count) * 100}%` }} />
                                        </span>
                                        <span className="tw:w-6 tw:text-end tw:tabular-nums">{s.count}</span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        data && <p className="tw:text-foreground/60">{t('No reviews yet — be the first to share what you think.')}</p>
                    )}
                    {!writing && (
                        <button type="button" onClick={() => setWriting(true)}
                            className="tw:mt-2 tw:self-start tw:rounded-full tw:border tw:border-foreground/25 tw:px-5 tw:py-2.5 tw:text-sm tw:font-medium tw:transition-all tw:hover:border-accent tw:hover:bg-accent tw:hover:text-white tw:active:scale-95">
                            {t('Write a review')}
                        </button>
                    )}
                </div>

                {/* list + form */}
                <div className="tw:flex tw:flex-col tw:gap-8">
                    {writing && <ReviewForm product={product} onClose={() => setWriting(false)} />}

                    {data?.items.map((r) => (
                        <article key={r.id} className="tw:flex tw:flex-col tw:gap-2 tw:border-b tw:border-accent-muted/40 tw:pb-8 tw:last:border-0">
                            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1">
                                <Stars value={r.rating} className="tw:h-3.5 tw:w-3.5" />
                                <span className="tw:font-medium tw:text-foreground">{r.name}</span>
                                {r.verifiedBuyer && (
                                    <span className="tw:inline-flex tw:items-center tw:gap-1 tw:text-xs tw:text-forest">
                                        <BadgeCheck className="tw:h-3.5 tw:w-3.5" /> {t('Verified buyer')}
                                    </span>
                                )}
                                <span className="tw:text-xs tw:text-foreground/50">{date(r.date)}</span>
                            </div>
                            <p className="tw:whitespace-pre-line tw:leading-relaxed tw:text-foreground/80">{r.text}</p>
                            {r.photoUrl && (
                                <button type="button" onClick={() => setZoom(r.photoUrl)} aria-label={t('Open the photo')}
                                    className="tw:mt-1 tw:h-24 tw:w-24 tw:overflow-hidden tw:rounded-md tw:bg-sand tw:transition tw:hover:opacity-90">
                                    <img src={small(r.photoUrl)} alt={t('Photo from {name}', { name: r.name })} loading="lazy" className="tw:h-full tw:w-full tw:object-cover" />
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            </div>

            {zoom && (
                <div role="dialog" aria-modal="true" onClick={() => setZoom(null)}
                    className="tw:fixed tw:inset-0 tw:z-[60] tw:flex tw:items-center tw:justify-center tw:bg-foreground/80 tw:p-6">
                    <button type="button" aria-label={t('Close')} className="tw:absolute tw:end-4 tw:top-4 tw:rounded-full tw:bg-background tw:p-2"><X className="tw:h-5 tw:w-5" /></button>
                    <img src={zoom} alt="" className="tw:max-h-full tw:max-w-full tw:rounded-md tw:object-contain" />
                </div>
            )}
        </section>
    );
}

function ReviewForm({ product, onClose }) {
    const { t } = useT();
    const [rating, setRating] = useState(0);
    const [hover, setHover] = useState(0);
    const [photo, setPhoto] = useState(null);
    const [preview, setPreview] = useState(null);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState('');
    const fileInput = useRef(null);

    useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

    const pickPhoto = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) { setErrors({ ...errors, photo: t('The photo is too large (10 MB at most).') }); return; }
        setPhoto(file);
        setPreview(URL.createObjectURL(file));
        setErrors({ ...errors, photo: undefined });
    };

    const submit = async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const local = {};
        if (!form.get('name')?.toString().trim()) local.name = t('Please enter your name.');
        if (rating < 1) local.rating = t('Choose 1 to 5 stars.');
        if ((form.get('text')?.toString().trim() || '').length < 3) local.text = t('Tell us a little about it.');
        setErrors(local);
        if (Object.keys(local).length) return;

        form.set('productId', product.id);
        form.set('rating', String(rating));
        if (photo) form.set('photo', photo); else form.delete('photo');

        setSending(true);
        setMessage('');
        try {
            await axios.post('/api/Store/Review', form);
            setDone(t("Thank you! Your review will appear once we've had a look at it."));
        } catch (err) {
            const fe = err?.response?.data?.fieldErrors || err?.response?.data?.errors;
            if (fe && typeof fe === 'object') setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), t(Array.isArray(v) ? v[0] : v)])));
            setMessage(err?.response?.status === 429 ? t('Too many tries — please wait a little and try again.') : t(errorMessage(err)));
        } finally {
            setSending(false);
        }
    };

    if (done) {
        return (
            <div className="tw:rounded-lg tw:bg-sand tw:p-6">
                <p className="tw:font-serif tw:text-xl tw:text-foreground">{done}</p>
                <button type="button" onClick={onClose} className="tw:mt-3 tw:text-sm tw:text-accent tw:underline">{t('Close')}</button>
            </div>
        );
    }

    const shown = hover || rating;
    return (
        <form onSubmit={submit} noValidate className="tw:flex tw:flex-col tw:gap-4 tw:rounded-lg tw:bg-sand tw:p-6">
            <div className="tw:flex tw:items-center tw:justify-between">
                <h3 className="tw:font-serif tw:text-xl tw:text-foreground">{t('Your review')}</h3>
                <button type="button" onClick={onClose} aria-label={t('Close')} className="tw:rounded-full tw:p-1 tw:text-foreground/60 tw:hover:text-accent"><X className="tw:h-5 tw:w-5" /></button>
            </div>

            <div>
                <div className="tw:flex tw:gap-1" role="radiogroup" aria-label={t('Your rating')} onMouseLeave={() => setHover(0)}>
                    {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={n === 1 ? t('1 star') : t('{n} stars', { n })}
                            onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} className="tw:p-0.5 tw:transition-transform tw:hover:scale-110">
                            <Star className={`tw:h-7 tw:w-7 ${n <= shown ? 'tw:fill-accent tw:text-accent' : 'tw:text-accent-muted'}`} strokeWidth={1.5} />
                        </button>
                    ))}
                </div>
                {errors.rating && <p className="tw:mt-1 tw:text-sm tw:text-red-700">{errors.rating}</p>}
            </div>

            <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
                <span className="tw:text-foreground/70">{t('Your name')}</span>
                <input name="name" maxLength={60} className={inputClass} placeholder={t('e.g. Rania K.')} />
                {errors.name && <span className="tw:text-red-700">{errors.name}</span>}
            </label>

            <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
                <span className="tw:text-foreground/70">{t('Your review')}</span>
                <textarea name="text" rows={4} maxLength={1500} className={inputClass} placeholder={t('What did you like about it?')} />
                {errors.text && <span className="tw:text-red-700">{errors.text}</span>}
            </label>

            {/* robots fill in every box; people never see this one */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="tw:hidden" />

            <div className="tw:flex tw:flex-col tw:gap-2 tw:text-sm">
                <span className="tw:text-foreground/70">{t('Add a photo (optional)')}</span>
                <div className="tw:flex tw:items-center tw:gap-3">
                    {preview ? (
                        <span className="tw:relative tw:h-20 tw:w-20 tw:overflow-hidden tw:rounded-md">
                            <img src={preview} alt="" className="tw:h-full tw:w-full tw:object-cover" />
                            <button type="button" aria-label={t('Remove the photo')} onClick={() => { setPhoto(null); setPreview(null); fileInput.current.value = ''; }}
                                className="tw:absolute tw:end-1 tw:top-1 tw:rounded-full tw:bg-background/90 tw:p-0.5"><X className="tw:h-3.5 tw:w-3.5" /></button>
                        </span>
                    ) : (
                        <button type="button" onClick={() => fileInput.current?.click()}
                            className="tw:flex tw:h-20 tw:w-20 tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-md tw:border tw:border-dashed tw:border-accent-muted tw:bg-white tw:text-xs tw:text-foreground/60 tw:hover:border-accent tw:hover:text-accent">
                            <Camera className="tw:h-5 tw:w-5" /> {t('Photo')}
                        </button>
                    )}
                    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} className="tw:hidden" />
                </div>
                {errors.photo && <span className="tw:text-red-700">{errors.photo}</span>}
            </div>

            {message && <p className="tw:text-sm tw:text-red-700">{message}</p>}
            <button type="submit" disabled={sending} className={`${primaryButton} tw:sm:w-auto tw:sm:self-start`}>
                {sending ? t('Sending…') : t('Send review')}
            </button>
            <p className="tw:text-xs tw:text-foreground/55">{t('Reviews appear on the shop after a quick check.')}</p>
        </form>
    );
}
