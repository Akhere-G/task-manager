import { getRateLimitMessage } from "../utils/errors";
import React, { useState } from "react";
import { isAxiosError } from "axios";
import { FormInput, InlineError, PageHeader } from "../components/ui";
import { validateContact } from "../features/contact/schemas";
import { contactService, type ContactEnquiry } from "../features/contact/api";

export default function ContactPage() {
  const [status, setStatus] = useState<"idle" | "sending" | "success">("idle");
  const [errorMessages, setErrorMessages] = useState<Record<string, string>>({
    fullName: "",
    email: "",
    subject: "",
    message: "",
    general: "",
  });

  const [formData, setFormData] = useState<ContactEnquiry>({
    fullName: "",
    email: "",
    subject: "General Support",
    message: "",
  });

  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    subject: false,
    message: false,
  });

  const defaultErrorMessages = {
    fullName: "",
    email: "",
    subject: "",
    message: "",
    general: "",
  };

  const validateForm = (data: typeof formData) => {
    setErrorMessages({
      ...defaultErrorMessages,
      ...validateContact(data),
    });
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    const newFormData = { ...formData, [name]: value };
    setFormData(newFormData);
    validateForm(newFormData);
  };

  function handleBlur(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  }

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setTouched({
      fullName: true,
      email: true,
      subject: true,
      message: true,
    });

    if (
      Object.entries(errorMessages).some(
        ([k, v]) => v !== "" && k !== "general",
      )
    )
      return;

    setStatus("sending");
    try {
      await contactService.sendEnquiry(formData);
      setStatus("success");
      setFormData({
        fullName: "",
        email: "",
        subject: "General Support",
        message: "",
      });
      setErrorMessages({ ...defaultErrorMessages });
    } catch (error: unknown) {
      setStatus("idle");
      if (
        isAxiosError(error) &&
        error.response &&
        error.response.status === 400
      ) {
        setErrorMessages({
          ...defaultErrorMessages,
          ...error?.response?.data.errors,
        });
      } else {
        setErrorMessages((prev) => ({
          ...prev,
          general: getRateLimitMessage(error) ?? "Something went wrong.",
        }));
      }
    }
  };

  const subjectOptions = [
    { name: "General Support", value: "General Support" },
    { name: "Feature Suggestion", value: "Feature Suggestion" },
    { name: "Bug Report", value: "Bug Report" },
    { name: "Account & Data", value: "Account & Data" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-8">
      <PageHeader title="Contact" />
      <p className="text-sm text-text-sub">Questions, bugs or ideas.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errorMessages.general && (
          <InlineError>{errorMessages.general}</InlineError>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput
            label="Full name"
            name="fullName"
            formClassNames="w-full"
            value={formData.fullName}
            handleChange={handleChange}
            errorMessage={errorMessages.fullName}
            touched={touched.fullName}
            handleBlur={handleBlur}
          />
          <FormInput
            label="Email"
            name="email"
            type="email"
            formClassNames="w-full"
            value={formData.email}
            handleChange={handleChange}
            errorMessage={errorMessages.email}
            touched={touched.email}
            handleBlur={handleBlur}
          />
        </div>

        <FormInput
          label="Subject"
          name="subject"
          value={formData.subject}
          handleChange={handleChange}
          options={subjectOptions}
          errorMessage={errorMessages.subject}
          touched={touched.subject}
          handleBlur={handleBlur}
        />
        <FormInput
          label="Message"
          name="message"
          value={formData.message}
          handleChange={handleChange}
          errorMessage={errorMessages.message}
          textarea
          touched={touched.message}
          handleBlur={handleBlur}
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={status !== "idle"}
            className="btn-primary"
          >
            {status === "idle" && "Send message"}
            {status === "sending" && "Sending..."}
            {status === "success" && "Message sent"}
          </button>
        </div>
      </form>
    </div>
  );
}
