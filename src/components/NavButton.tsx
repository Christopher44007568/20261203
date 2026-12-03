import type { ButtonHTMLAttributes, ReactNode } from "react";
import { routeMeta } from "../app/routeMeta";
import { useNavigationTimeline } from "../navigation/TimelineContext";

interface NavButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  to: string;
  fromLabel: string;
  reason?: string;
  children: ReactNode;
}

export function NavButton({ to, fromLabel, reason, children, className = "", ...props }: NavButtonProps) {
  const { requestNavigation } = useNavigationTimeline();
  const target = routeMeta(to);

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        requestNavigation({
          to,
          toLabel: target.label,
          fromLabel,
          reason,
          trigger: "click",
        });
      }}
      {...props}
    >
      {children}
    </button>
  );
}
