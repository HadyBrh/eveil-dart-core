import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Small uppercase link with an underline and an arrow that slides on hover ("View all →", "Our story →")
export default function ArrowLink({ to, children, className = '' }) {
    return (
        <Link to={to} className={`tw:group tw:inline-flex tw:items-center tw:gap-2 tw:border-b tw:border-current tw:pb-1 tw:text-[12px] tw:font-medium tw:uppercase tw:tracking-[0.18em] tw:transition-colors ${className}`}>
            {children}
            <ArrowRight className="tw:h-3.5 tw:w-3.5 tw:transition-transform tw:duration-300 tw:group-hover:translate-x-1 tw:rtl:rotate-180 tw:rtl:group-hover:-translate-x-1" />
        </Link>
    );
}
