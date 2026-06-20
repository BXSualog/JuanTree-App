import type { ZodError } from "zod";

export function formatZodError(error: ZodError): string {
  const first = error.issues[0];
  if (!first) {
    return "Please check your input and try again.";
  }

  const field = first.path.length > 0 ? String(first.path[0]) : "input";
  const label = field === "fullName" ? "Full name" : field.charAt(0).toUpperCase() + field.slice(1);
  return `${label}: ${first.message}`;
}

export function formatZodFlatten(error: {
  formErrors: string[];
  fieldErrors: Record<string, string[]>;
}): string {
  const formError = error.formErrors[0];
  if (formError) {
    return formError;
  }

  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (messages[0]) {
      const label = field === "fullName" ? "Full name" : field.charAt(0).toUpperCase() + field.slice(1);
      return `${label}: ${messages[0]}`;
    }
  }

  return "Please check your input and try again.";
}

export function parseApiError(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }

  if (error && typeof error === "object") {
    const flattened = error as { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
    if (flattened.formErrors || flattened.fieldErrors) {
      return formatZodFlatten({
        formErrors: flattened.formErrors ?? [],
        fieldErrors: flattened.fieldErrors ?? {},
      });
    }
  }

  return "Something went wrong. Please try again.";
}
