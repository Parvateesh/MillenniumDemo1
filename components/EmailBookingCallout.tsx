// Pink neon "Book by email" box. Server component.
// Used under the homepage marquee (full) and in the Parties page hero (compact).

const EMAIL = 'info@millenniumbowllr.com';
const MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent('Party / Event Booking')}`;

export default function EmailBookingCallout({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'email-callout email-callout-compact' : 'email-callout'} data-animate="">
      <div className="email-callout-text">
        <span className="email-callout-eyebrow">Book by email</span>
        <div className="email-callout-tags">
          <span>Birthday Parties</span><span aria-hidden="true">·</span>
          <span>Corporate Bookings</span><span aria-hidden="true">·</span>
          <span>Events</span>
        </div>
        {!compact && (
          <p className="email-callout-note">Tell us the date, headcount and occasion. We reply within 1 business day.</p>
        )}
      </div>
      <a className="btn btn-primary email-callout-btn" href={MAILTO} data-confetti="">
        {EMAIL} <span className="btn-arrow">→</span>
      </a>
      {compact && <p className="email-callout-note">We reply within 1 business day.</p>}
    </div>
  );
}
