import { Camera, MessageCircle } from 'lucide-react';
import { siteConfig } from '../lib/site';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

export default function ContactPage() {
    const { t } = useT();
    useTitle(t('Contact'));

    return (
        <div className="tw:mx-auto tw:flex tw:max-w-xl tw:flex-col tw:gap-8 tw:px-6 tw:py-14 tw:text-center">
            <div>
                <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Get in touch')}</h1>
                <p className="tw:mt-3 tw:text-foreground/70">
                    {t("Questions about a piece, a custom order, or your delivery? Message us directly and we'll get back to you as soon as we can.")}
                </p>
            </div>

            <div className="tw:flex tw:flex-col tw:gap-4 tw:sm:flex-row tw:sm:justify-center">
                <a href={siteConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95">
                    <MessageCircle className="tw:h-4 tw:w-4" />
                    {t('Chat on WhatsApp')}
                </a>
                <a href={siteConfig.instagramUrl} target="_blank" rel="noopener noreferrer" className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:border tw:border-accent-muted tw:px-6 tw:py-3 tw:font-medium tw:text-foreground tw:transition tw:hover:border-accent tw:hover:text-accent">
                    <Camera className="tw:h-4 tw:w-4" />
                    {t('Follow on Instagram')}
                </a>
            </div>

            <div className="tw:rounded-lg tw:bg-surface tw:p-6 tw:text-start tw:text-sm tw:text-foreground/70">
                <p className="tw:font-medium tw:text-foreground">{t('How ordering works')}</p>
                <ol className="tw:mt-2 tw:list-decimal tw:space-y-1 tw:ps-4">
                    <li>{t('Browse the shop and add pieces to your cart.')}</li>
                    <li>{t('Check out from the cart page, or message us directly.')}</li>
                    <li>{t('Each piece is handmade to order — please allow 1–2 weeks for it to be prepared.')}</li>
                    <li>{t("Pay cash on delivery, or send payment by Whish or OMT — we'll confirm once it's received.")}</li>
                </ol>
            </div>
        </div>
    );
}
