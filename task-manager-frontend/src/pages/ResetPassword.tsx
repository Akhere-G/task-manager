import { getRateLimitMessage } from "../utils/errors";
import { useState } from "react";
import { FormInput, InlineError } from "../components/ui";
import AuthPage from "../features/auth/components/AuthPage";
import { useSearchParams, useNavigate } from "react-router-dom";
import { validateResetPassword } from "../features/auth/schemas";
import axios from "axios";
import { authService } from "../features/auth/api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });

  const [errorMessages, setErrorMessages] = useState({
    password: "",
    confirmPassword: "",
  });
  const [touched, setTouched] = useState({
    password: false,
    confirmPassword: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const validateForm = (data: typeof formData) => {
    const validationErrors = validateResetPassword(data);
    setErrorMessages({
      password: validationErrors.password || "",
      confirmPassword: validationErrors.confirmPassword || "",
    });

    return (
      Boolean(validationErrors.password) ||
      Boolean(validationErrors.confirmPassword)
    );
  };

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = e.target;
    const newFormData = { ...formData, [name]: value };
    setFormData(newFormData);
    validateForm(newFormData);
  }

  function handleBlur(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  }

  async function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setTouched({ password: true, confirmPassword: true });
    const hasErrors = validateForm(formData);

    if (hasErrors) return;

    if (!token) return setServerError("Invalid or missing reset token.");

    setIsLoading(true);
    setServerError("");

    try {
      await authService.resetPassword(token, formData.password);
      navigate("/login", {
        state: { message: "Password updated successfully!" },
      });
    } catch (err) {
      console.error(err);
      if (!axios.isAxiosError(err)) {
        return;
      } else if (err.status === 400) {
        const passwordError: string = err.response?.data?.errors?.password;
        setErrorMessages({
          password: passwordError || "",
          confirmPassword: "",
        });
        if (!passwordError) {
          setServerError(
            "Failed to reset password. The link may have expired or is invalid.",
          );
        }
      } else {
        setServerError(
          getRateLimitMessage(err) ??
            "Failed to reset password. Something went wrong.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthPage title="Choose a new password">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        {serverError && <InlineError>{serverError}</InlineError>}
        <FormInput
          label="New password"
          name="password"
          type="password"
          value={formData.password}
          errorMessage={errorMessages.password}
          touched={touched.password}
          handleChange={handleChange}
          handleBlur={handleBlur}
        />
        <FormInput
          label="Confirm Password"
          name="confirmPassword"
          type="password"
          value={formData.confirmPassword}
          errorMessage={errorMessages.confirmPassword}
          touched={touched.confirmPassword}
          handleChange={handleChange}
          handleBlur={handleBlur}
        />
        <button className="btn-primary w-full" disabled={isLoading}>
          {isLoading ? "Updating..." : "Update password"}
        </button>
      </form>
    </AuthPage>
  );
}
