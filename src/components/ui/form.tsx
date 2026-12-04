"use client";

import { Slot } from "@radix-ui/react-slot";
import { createContext, useContext, useId, type ComponentProps } from "react";
import {
  Controller, FormProvider, useFormContext, useFormState,
  type ControllerProps, type FieldPath, type FieldValues,
} from "react-hook-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Form = FormProvider;
const FieldContext = createContext<string | null>(null);
const ItemContext = createContext<string | null>(null);

export function FormField<TValues extends FieldValues, TName extends FieldPath<TValues>>(
  props: ControllerProps<TValues, TName>
) {
  return (
    <FieldContext.Provider value={props.name}>
      <Controller {...props} />
    </FieldContext.Provider>
  );
}

function useFormField() {
  const name = useContext(FieldContext);
  const id = useContext(ItemContext);
  const { getFieldState } = useFormContext();
  const state = useFormState({ name: name ?? undefined });

  if (!name || !id) throw new Error("Form controls require a FormField and FormItem.");
  return { id, messageId: `${id}-error`, error: getFieldState(name, state).error };
}

export function FormItem({ className, ...props }: ComponentProps<"div">) {
  const id = useId();
  return (
    <ItemContext.Provider value={id}>
      <div className={cn("grid gap-2", className)} {...props} />
    </ItemContext.Provider>
  );
}

export function FormLabel(props: ComponentProps<typeof Label>) {
  const { id } = useFormField();
  return <Label {...props} htmlFor={id} />;
}

export function FormControl(props: ComponentProps<typeof Slot>) {
  const { id, messageId, error } = useFormField();
  return <Slot {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={error ? messageId : undefined} />;
}

export function FormMessage() {
  const { messageId, error } = useFormField();
  if (!error?.message) return null;
  return <p id={messageId} className="text-sm text-destructive">{error.message}</p>;
}
