/** Three-line icon for menu buttons. Hidden from assistive tech when the button has an accessible name. */
export default function HamburgerIcon() {
  return (
    <span className="hamburger-icon" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}
