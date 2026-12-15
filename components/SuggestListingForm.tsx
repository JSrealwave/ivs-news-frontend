"use client";

import { type FormEvent, useState } from "react";

import { CONTACT_EMAIL } from "../lib/site";
import {
  DESCRIPTION_MAX,
  RELATIONSHIPS,
  REQUEST_TYPES,
  SUGGEST_LISTING_CATEGORIES,
  listingSuggestionMailto,
  validateListingSuggestion,
  type ListingSuggestion,
  type ListingSuggestionErrors,
  type SuggestListingCategory,
} from "../lib/suggest-listing";

const controlClass =
  "w-full scroll-mt-28 rounded-xl border bg-zinc-900 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0";

const choiceClass =
  "size-4 shrink-0 scroll-mt-28 border-zinc-600 bg-zinc-950 text-blue-500 accent-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

function fieldClass(invalid: boolean): string {
  return [
    controlClass,
    invalid
      ? "border-red-400 focus-visible:border-red-400 focus-visible:outline-red-400/40"
      : "border-zinc-800 focus-visible:border-blue-500 focus-visible:outline-blue-500/40",
  ].join(" ");
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm text-red-300">
      {message}
    </p>
  );
}

function describedBy(...ids: Array<string | false | undefined>): string | undefined {
  const value = ids.filter(Boolean).join(" ");
  return value || undefined;
}

function categoryDomId(category: string): string {
  return `category-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

const FIELD_ORDER: Array<keyof ListingSuggestion> = [
  "requestType",
  "company",
  "website",
  "categories",
  "description",
  "source",
  "name",
  "email",
  "role",
  "relationship",
];

function focusSuggestionField(key: keyof ListingSuggestion) {
  const id =
    key === "requestType"
      ? "request-suggest"
      : key === "name"
        ? "your-name"
        : key === "categories"
          ? categoryDomId(SUGGEST_LISTING_CATEGORIES[0])
          : key === "relationship"
            ? "relationship-0"
            : key;
  document.getElementById(id)?.focus();
}

const emptySuggestion = {
  requestType: "",
  company: "",
  website: "",
  categories: [],
  description: "",
  source: "",
  name: "",
  email: "",
  role: "",
  relationship: "",
} satisfies ListingSuggestion;

export default function SuggestListingForm() {
  const [suggestion, setSuggestion] =
    useState<ListingSuggestion>(emptySuggestion);
  const [errors, setErrors] = useState<ListingSuggestionErrors>({});
  const [mailOpened, setMailOpened] = useState(false);

  function update<K extends keyof ListingSuggestion>(
    key: K,
    value: ListingSuggestion[K],
  ) {
    setSuggestion((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setMailOpened(false);
  }

  function toggleCategory(category: SuggestListingCategory) {
    const next = suggestion.categories.includes(category)
      ? suggestion.categories.filter((item) => item !== category)
      : [...suggestion.categories, category];
    update("categories", next);
  }

  function handleInvalidCapture(event: FormEvent<HTMLFormElement>) {
    const field = event.target;
    if (
      !(field instanceof HTMLInputElement) &&
      !(field instanceof HTMLTextAreaElement)
    ) {
      return;
    }
    const key = field.name as keyof ListingSuggestionErrors;
    if (!key) return;
    const message =
      validateListingSuggestion(suggestion)[key] || field.validationMessage;
    if (!message) return;
    setErrors((current) =>
      current[key] === message ? current : { ...current, [key]: message },
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateListingSuggestion(suggestion);
    setErrors(nextErrors);
    const firstError = FIELD_ORDER.find((key) => nextErrors[key]);
    if (firstError) {
      focusSuggestionField(firstError);
      return;
    }

    setMailOpened(true);
    window.location.href = listingSuggestionMailto(suggestion);
  }

  const errorList = Object.entries(errors).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  const descriptionCount = suggestion.description.length;

  return (
    <form
      className="mt-6 space-y-8"
      onSubmit={handleSubmit}
      onInvalidCapture={handleInvalidCapture}
    >
      {errorList.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100"
        >
          <p className="font-medium">
            This suggestion was not sent. Fix the fields below.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorList.map(([key, message]) => (
              <li key={key}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <fieldset
        aria-invalid={errors.requestType ? true : undefined}
        aria-describedby={describedBy(
          errors.requestType && "requestType-error",
        )}
      >
        <legend className="text-sm font-medium text-zinc-200">
          Request type <span className="font-normal text-zinc-400">(required)</span>
        </legend>
        <div className="mt-3 space-y-2">
          {REQUEST_TYPES.map((type) => (
            <label
              key={type.value}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-100"
            >
              <input
                id={`request-${type.value}`}
                className={`${choiceClass} mt-0.5`}
                type="radio"
                name="requestType"
                value={type.value}
                required
                checked={suggestion.requestType === type.value}
                onChange={() => update("requestType", type.value)}
              />
              {type.label}
            </label>
          ))}
        </div>
        <FieldError id="requestType-error" message={errors.requestType} />
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="company" className="block text-sm font-medium text-zinc-200">
            Company name{" "}
            <span className="font-normal text-zinc-400">(required)</span>
          </label>
          <input
            id="company"
            name="company"
            type="text"
            required
            autoComplete="organization"
            value={suggestion.company}
            aria-invalid={errors.company ? true : undefined}
            aria-describedby={describedBy(errors.company && "company-error")}
            onChange={(event) => update("company", event.target.value)}
            className={`${fieldClass(Boolean(errors.company))} mt-2`}
          />
          <FieldError id="company-error" message={errors.company} />
        </div>

        <div>
          <label htmlFor="website" className="block text-sm font-medium text-zinc-200">
            Website URL{" "}
            <span className="font-normal text-zinc-400">(required)</span>
          </label>
          <input
            id="website"
            name="website"
            type="url"
            required
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com"
            value={suggestion.website}
            aria-invalid={errors.website ? true : undefined}
            aria-describedby={describedBy(errors.website && "website-error")}
            onChange={(event) => update("website", event.target.value)}
            className={`${fieldClass(Boolean(errors.website))} mt-2`}
          />
          <FieldError id="website-error" message={errors.website} />
        </div>
      </div>

      <fieldset
        aria-invalid={errors.categories ? true : undefined}
        aria-describedby={describedBy(
          "categories-hint",
          errors.categories && "categories-error",
        )}
      >
        <legend className="text-sm font-medium text-zinc-200">
          Categories{" "}
          <span className="font-normal text-zinc-400">(optional)</span>
        </legend>
        <p id="categories-hint" className="mt-1 text-sm text-zinc-400">
          Select every area this company builds or sells.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {SUGGEST_LISTING_CATEGORIES.map((category) => {
            const checked = suggestion.categories.includes(category);
            return (
              <label
                key={category}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-100"
              >
                <input
                  id={categoryDomId(category)}
                  className={`${choiceClass} mt-0.5 rounded`}
                  type="checkbox"
                  name="categories"
                  value={category}
                  checked={checked}
                  onChange={() => toggleCategory(category)}
                />
                {category}
              </label>
            );
          })}
        </div>
        <FieldError id="categories-error" message={errors.categories} />
      </fieldset>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-zinc-200">
          Short description{" "}
          <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <p id="description-hint" className="mt-1 text-sm text-zinc-400">
          What the company builds or sells. The editor may edit this for
          neutrality.
        </p>
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={DESCRIPTION_MAX}
          value={suggestion.description}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy(
            "description-hint",
            "description-count",
            errors.description && "description-error",
          )}
          onChange={(event) =>
            update("description", event.target.value.slice(0, DESCRIPTION_MAX))
          }
          className={`${fieldClass(Boolean(errors.description))} mt-2 resize-y`}
        />
        <p
          id="description-count"
          className={
            descriptionCount >= DESCRIPTION_MAX
              ? "mt-2 text-xs text-amber-200"
              : "mt-2 text-xs text-zinc-400"
          }
        >
          {descriptionCount} / {DESCRIPTION_MAX}
        </p>
        <FieldError id="description-error" message={errors.description} />
      </div>

      <div>
        <label htmlFor="source" className="block text-sm font-medium text-zinc-200">
          Primary source link{" "}
          <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <p id="source-hint" className="mt-1 text-sm text-zinc-400">
          A public page that supports the claims, such as a product page or
          announcement.
        </p>
        <input
          id="source"
          name="source"
          type="url"
          inputMode="url"
          placeholder="https://example.com/product"
          value={suggestion.source}
          aria-invalid={errors.source ? true : undefined}
          aria-describedby={describedBy(
            "source-hint",
            errors.source && "source-error",
          )}
          onChange={(event) => update("source", event.target.value)}
          className={`${fieldClass(Boolean(errors.source))} mt-2`}
        />
        <FieldError id="source-error" message={errors.source} />
      </div>

      <fieldset className="space-y-6">
        <legend className="text-base font-semibold text-white">
          About you
        </legend>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="your-name" className="block text-sm font-medium text-zinc-200">
              Your name{" "}
              <span className="font-normal text-zinc-400">(required)</span>
            </label>
            <input
              id="your-name"
              name="name"
              type="text"
              required
              autoComplete="name"
              value={suggestion.name}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy(errors.name && "name-error")}
              onChange={(event) => update("name", event.target.value)}
              className={`${fieldClass(Boolean(errors.name))} mt-2`}
            />
            <FieldError id="name-error" message={errors.name} />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-200">
              Work email{" "}
              <span className="font-normal text-zinc-400">(required)</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="name@company.com"
              value={suggestion.email}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy(errors.email && "email-error")}
              onChange={(event) => update("email", event.target.value)}
              className={`${fieldClass(Boolean(errors.email))} mt-2`}
            />
            <FieldError id="email-error" message={errors.email} />
          </div>
        </div>

        <div>
          <label htmlFor="role" className="block text-sm font-medium text-zinc-200">
            Role / company{" "}
            <span className="font-normal text-zinc-400">(optional)</span>
          </label>
          <input
            id="role"
            name="role"
            type="text"
            autoComplete="organization-title"
            value={suggestion.role}
            aria-invalid={errors.role ? true : undefined}
            aria-describedby={describedBy(errors.role && "role-error")}
            onChange={(event) => update("role", event.target.value)}
            className={`${fieldClass(Boolean(errors.role))} mt-2`}
          />
          <FieldError id="role-error" message={errors.role} />
        </div>

        <fieldset
          aria-invalid={errors.relationship ? true : undefined}
          aria-describedby={describedBy(
            errors.relationship && "relationship-error",
          )}
        >
          <legend className="text-sm font-medium text-zinc-200">
            Relationship{" "}
            <span className="font-normal text-zinc-400">(required)</span>
          </legend>
          <div className="mt-3 space-y-2">
            {RELATIONSHIPS.map((relationship, index) => (
              <label
                key={relationship}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-100"
              >
                <input
                  id={`relationship-${index}`}
                  className={`${choiceClass} mt-0.5`}
                  type="radio"
                  name="relationship"
                  value={relationship}
                  required
                  checked={suggestion.relationship === relationship}
                  onChange={() => update("relationship", relationship)}
                />
                {relationship}
              </label>
            ))}
          </div>
          <FieldError id="relationship-error" message={errors.relationship} />
        </fieldset>
      </fieldset>

      <div className="space-y-3">
        <button
          type="submit"
          className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        >
          Email this suggestion
        </button>
        <p className="text-sm text-zinc-400">
          This opens your email app with a message to {CONTACT_EMAIL}. Nothing
          from this form is saved on the site.
        </p>
        {mailOpened ? (
          <p
            role="status"
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-200"
          >
            If your email app did not open, send the same details to{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        ) : null}
      </div>
    </form>
  );
}
