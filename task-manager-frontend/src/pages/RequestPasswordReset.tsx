import { getRateLimitMessage } from "../utils/errors";
import { useState } from "react";
import { FormInput, InlineError } from "../components/ui";
import AuthPage from "../features/auth/components/AuthPage";
import axios from "axios";
import { Link, useLocation } from "react-router-dom";
import { authService } from "../features/auth/api";
import { trackEvent } from "../services/analytics";

export default function RequestPasswordReset() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const validate = (email: string) => {
    if (!email.trim()) {
      setError("Please enter email.");
      return false;
    } else {
      setError("");
      return true;
    }
  };

  async function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setIsLoading(true);
    setTouched(true);
    const noErrors = validate(email);

    if (!noErrors) return setIsLoading(false);

    try {
      await authService.requestPasswordReset(email);
      trackEvent("password_reset_requested");
      setSuccess(true);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          getRateLimitMessage(err) ??
            "Unable to process request. Please check your email and try again.",
        );
      } else {
        setError("Sorry, something went wrong. Please try again later.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthPage title="Reset password">
      <p className="text-sm text-text-sub">
        Enter your email address and we will send you a link to reset your
        password.
      </p>

      {success ? (
        <div className="p-4 bg-success/10 text-success rounded-md border-l-4 border-l-success">
          If an account exists for that email, you will receive a reset link
          shortly.
          <div className="mt-4">
            <Link to="/login" className="text-link underline">
              Back to log in
            </Link>
          </div>
        </div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          {error && <InlineError>{error}</InlineError>}
          <FormInput
            handleChange={(e) => {
              setEmail(e.target.value);
              validate(e.target.value);
            }}
            label="Email"
            name="email"
            value={email}
            type="email"
            touched={touched}
            handleBlur={() => setTouched(true)}
          />
          <button className="btn-primary w-full" disabled={isLoading}>
            {isLoading ? "Sending..." : "Send reset link"}
          </button>
        </form>
      )}
    </AuthPage>
  );
}
