import SignupForm from "./SignupForm";
import "./newsletter.css";

const username =
  process.env.NEXT_PUBLIC_BUTTONDOWN_USERNAME?.trim() || "";

export default function NewsletterSection() {
  return (
    <section id="newsletter" className="gnl">
      <div className="gnl-main">
        <div className="gnl-inline">
          <div className="gnl-subscribe">
            <label className="gnl-emailnote" htmlFor="gnl-email">
              newsletter:
            </label>
            <SignupForm username={username} />
          </div>

          <p className="gnl-intro">
            Sometimes I make something, sometimes I find
            something. Maybe I’ll email you about it.
          </p>
        </div>
      </div>
    </section>
  );
}
