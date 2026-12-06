import { createContext, useContext } from "react";

export type ToastTone = "success" | "info";
export type Notify = (message: string, tone?: ToastTone) => void;

// Without a provider (e.g. a page rendered alone in a test), notifications are simply dropped.
export const ToastContext = createContext<Notify>(() => {});

/** Show a short confirmation in the corner, e.g. "Password changed". */
export function useToast(): Notify {
  return useContext(ToastContext);
}
