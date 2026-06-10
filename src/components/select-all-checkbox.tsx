"use client";

import { useEffect, useRef } from "react";

export function SelectAllCheckbox({
  checkboxName,
  ariaLabel,
}: {
  checkboxName: string;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkbox = ref.current;
    if (!checkbox) return;

    const form = checkbox.closest("form");
    if (!form) return;

    const getItems = () =>
      Array.from(
        form.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${checkboxName}"]`),
      ).filter((item) => item !== checkbox);

    const sync = () => {
      const items = getItems();
      const checkedCount = items.filter((item) => item.checked).length;
      checkbox.checked = items.length > 0 && checkedCount === items.length;
      checkbox.indeterminate = checkedCount > 0 && checkedCount < items.length;
    };

    const handleChange = () => sync();
    form.addEventListener("change", handleChange);
    sync();

    return () => {
      form.removeEventListener("change", handleChange);
    };
  }, [checkboxName]);

  return (
    <input
      ref={ref}
      aria-label={ariaLabel}
      type="checkbox"
      onChange={(event) => {
        const form = event.currentTarget.closest("form");
        if (!form) return;

        const items = Array.from(
          form.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${checkboxName}"]`),
        ).filter((item) => item !== event.currentTarget);

        for (const item of items) {
          item.checked = event.currentTarget.checked;
        }
      }}
    />
  );
}
