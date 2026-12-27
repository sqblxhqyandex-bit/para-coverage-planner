"use client";

import { useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type Status = "idle" | "sending" | "ok" | "error";

export function ContactForm({ t }: { t: UiStrings }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [notice, setNotice] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setStatus("error");
      setNotice(t.contactNeedEmail);
      return;
    }
    if (!message.trim()) {
      setStatus("error");
      setNotice(t.contactNeedMessage);
      return;
    }
    setStatus("sending");
    setNotice(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("ok");
      setNotice(t.contactOk);
      setMessage("");
    } catch {
      setStatus("error");
      setNotice(t.contactError);
    }
  }

  return (
    <form className="pcp-contact-form" data-shipsite-contact="" onSubmit={onSubmit} noValidate>
      <div className="pcp-field">
        <label className="pcp-label" htmlFor="contact-name">
          {t.contactNameLabel}
        </label>
        <input
          className="pcp-input"
          id="contact-name"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="pcp-field">
        <label className="pcp-label" htmlFor="contact-email">
          {t.contactEmailLabel}
        </label>
        <input
          className="pcp-input"
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="pcp-field">
        <label className="pcp-label" htmlFor="contact-message">
          {t.contactMessageLabel}
        </label>
        <textarea
          className="pcp-input pcp-textarea"
          id="contact-message"
          name="message"
          rows={6}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <button
        className="ss-primary primary pcp-submit"
        type="submit"
        aria-busy={status === "sending" ? "true" : undefined}
      >
        {status === "sending" ? t.contactSending : t.contactSubmit}
      </button>
      <p
        className={`pcp-status${status === "error" ? " pcp-status-error" : ""}${status === "ok" ? " pcp-status-ok" : ""}`}
        data-shipsite-status=""
        role="status"
        aria-live="polite"
      >
        {notice}
      </p>
    </form>
  );
}

export default ContactForm;
