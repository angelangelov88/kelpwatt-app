import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import type { RuleId } from "./Api";

type SpinnerProps = { className?: string };

// label: what's loading, e.g. "Loading your dashboard…".
type PageLoadingProps = { label: string };

type AppLogoProps = { className?: string };

type NotReadYetProps = {
  isReading: boolean;
  loadingMessage: string;
  emptyMessage: string;
  hint: string;
};

// A form's problems: one message per field, by field name.
type FieldErrors = Partial<Record<string, string>>;

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  // Shown inside the input, at its right edge (e.g. a show-password button).
  trailing?: ReactNode;
};

// A multi-line TextField, e.g. the contact form's message.
type TextAreaFieldProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "id"
> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

// The type is chosen by the show/hide button.
type PasswordFieldProps = Omit<TextFieldProps, "type" | "trailing">;

// A 6-digit code from an authenticator app.
type CodeFieldProps = {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
  disabled?: boolean;
};

type SubmitButtonProps = {
  label: string;
  pendingLabel: string;
  isPending: boolean;
};

type FormAlertProps = { message: string; tone?: "error" | "success" };

// The header's menu on small screens: the signed-in user's email and links.
type AccountMenuProps = {
  email: string | null | undefined;
  onLogout: () => void;
  isLoggingOut: boolean;
};

// An ⓘ button that explains a card. label names the card, e.g. "Battery First".
type InfoTipProps = { label: string; children: ReactNode };

// How long ago something happened, e.g. "read 2 min ago". at: the time, in
// ms. prefix: the word in front, such as "read" or "Checked".
type TimeAgoProps = { at: number; prefix: string };

// The heading above a dashboard column: the provider, what it covers, an ⓘ
// tip and one button that reloads that provider's cards.
type ColumnHeaderProps = {
  id: string;
  provider: string;
  covers: string;
  tip: ReactNode;
  buttonLabel: string;
  busyLabel: string;
  isBusy: boolean;
  onClick: () => void;
};

type HoverTipProps = {
  tip: string | null;
  children: (describedBy: string | undefined) => ReactNode;
};

// The rules a dashboard card's footer shows; its link opens the first.
type RuleFooterProps = { rules: RuleId[] };

export type {
  SpinnerProps,
  PageLoadingProps,
  AppLogoProps,
  NotReadYetProps,
  FieldErrors,
  TextFieldProps,
  TextAreaFieldProps,
  PasswordFieldProps,
  CodeFieldProps,
  SubmitButtonProps,
  FormAlertProps,
  InfoTipProps,
  ColumnHeaderProps,
  TimeAgoProps,
  HoverTipProps,
  AccountMenuProps,
  RuleFooterProps,
};
