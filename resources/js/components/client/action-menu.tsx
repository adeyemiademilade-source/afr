import { Link } from "@inertiajs/react";
import { MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type MenuAction = {
  label: string;
  icon?: ReactNode;
  /** Internal Inertia link. */
  href?: string;
  /** Opens `href` in a new tab as a plain anchor instead of an Inertia visit. */
  external?: boolean;
  onClick?: () => void;
  /** danger: red text + red hover wash, and a rule above it in the menu. */
  tone?: "default" | "danger";
  disabled?: boolean;
  hidden?: boolean;
};

const ITEM = "min-h-10 gap-2 text-[13px] md:min-h-9";

/**
 * A "⋯" button that opens a dropdown of actions, at every screen size.
 * Used where a row would otherwise carry a cluster of View / Replace /
 * Remove links (client documents). Renders nothing when every action is hidden.
 */
export default function ActionMenu({
  actions,
  label = "Actions",
  className,
}: {
  actions: MenuAction[];
  /** Accessible name of the "⋯" button, e.g. `Actions for ${doc.label}`. */
  label?: string;
  className?: string;
}) {
  const visible = actions.filter((a) => !a.hidden);
  if (visible.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C] active:bg-[#0A1F1C]/[0.06] data-[state=open]:bg-[#0A1F1C]/[0.06]",
            className,
          )}
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-44">
        {visible.map((a, i) => {
          const variant = a.tone === "danger" ? "destructive" : "default";
          const content = (
            <>
              {a.icon}
              {a.label}
            </>
          );

          return (
            <div key={a.label}>
              {a.tone === "danger" && i > 0 && <DropdownMenuSeparator />}

              {a.href && a.external ? (
                <DropdownMenuItem asChild variant={variant} disabled={a.disabled} className={ITEM}>
                  <a href={a.href} target="_blank" rel="noopener noreferrer">
                    {content}
                  </a>
                </DropdownMenuItem>
              ) : a.href ? (
                <DropdownMenuItem asChild variant={variant} disabled={a.disabled} className={ITEM}>
                  <Link href={a.href}>{content}</Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  variant={variant}
                  disabled={a.disabled}
                  onSelect={() => a.onClick?.()}
                  className={ITEM}
                >
                  {content}
                </DropdownMenuItem>
              )}
            </div>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
