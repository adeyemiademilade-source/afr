import { Link, usePage } from "@inertiajs/react";
import {
  Archive,
  ArrowRight,
  Ban,
  Bell,
  CheckCircle2,
  Eye,
  FileText,
  MoreHorizontal,
  Pencil,
  Power,
  PowerOff,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * A list table that renders as a normal <table> from `md` (768px) up and as a
 * stack of cards below it — same markup, no JS layout switching. The card
 * styling lives in resources/css/app.css under "Responsive list tables".
 *
 * Usage: swap `<table>` for `<ResponsiveTable>` and tag each <td> with a role:
 *
 *   data-cell="title"    primary field; top left of the card. The first link
 *                        inside it stretches over the whole card, so tapping
 *                        the card opens the record.
 *   data-cell="status"   status badge / select; top right.
 *   data-cell="meta"     a "Label: value" row. Needs data-label="Label".
 *   data-cell="actions"  row actions (use <RowActions>); top right, after status.
 *                        On phones every action lives in one "⋯" menu.
 *   data-cell="hidden"   not shown on phones (still a normal column on desktop).
 *
 * A secondary line under the title (an email under a name) takes `data-rt-sub`
 * so it renders smaller and muted.
 *
 * An extra row that belongs to the row above it (an expanded accordion panel,
 * say) takes `data-rt-detail` and renders full width under that card.
 *
 * Keep the <thead>: it is hidden visually on phones but still read by screen
 * readers, and it is the normal header row on desktop.
 */
export default function ResponsiveTable({ className, ...props }: ComponentProps<"table">) {
  return <table className={cn("rt w-full text-left text-[13.5px]", className)} {...props} />;
}

/**
 * Wrapper for tables that stay as horizontally scrolling tables on phones
 * (quote lines, comparison and permission matrices). Pins the first column so
 * the row's name stays visible while the rest scrolls.
 */
export function ScrollTable({ className, ...props }: ComponentProps<"table">) {
  return <table className={cn("table-scroll w-full text-left text-[13.5px]", className)} {...props} />;
}

export type RowAction = {
  label: string;
  onClick?: () => void;
  /** Renders an Inertia link instead of a button. */
  href?: string;
  /** Desktop icon button. Without it the desktop button shows `label` as text. */
  icon?: ReactNode;
  /**
   * default: neutral. accent: brand colour. caution / danger: red text; danger
   * also gets a red hover wash.
   */
  tone?: "default" | "accent" | "caution" | "danger";
  /** Drop the action entirely (e.g. "Disable" on your own account). */
  hidden?: boolean;
  /** Greyed out and not selectable (e.g. the status a row already has). */
  disabled?: boolean;
  /**
   * "mobile": only in the "⋯" menu (the desktop table has another way to do
   * it: a link on the name, an inline select). "desktop": only the desktop
   * button. Omit for both.
   */
  only?: "mobile" | "desktop";
  /** Phone menu only: turns this entry into a sub-menu of these actions. */
  children?: RowAction[];
};

const ICON_TONE: Record<NonNullable<RowAction["tone"]>, string> = {
  default: "text-[#0A1F1C]/50 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C]",
  accent: "text-[#373461] hover:bg-[#0A1F1C]/[0.06]",
  caution: "text-[#B3401F]/80 hover:bg-[#0A1F1C]/[0.06]",
  danger: "text-[#B3401F]/80 hover:bg-[#B3401F]/10",
};

// Text-only desktop buttons keep their tone too (a red "Delete", a brand-coloured "Verify").
const TEXT_TONE: Record<NonNullable<RowAction["tone"]>, string> = {
  default: "font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]",
  accent: "font-semibold text-[#373461] hover:underline",
  caution: "font-semibold text-[#B3401F]",
  danger: "font-semibold text-[#B3401F]",
};
const ITEM_CLASS = "min-h-10 text-[13px]";

/**
 * Icon for a "⋯" menu entry, picked from its label so every list looks the same
 * (an "Edit" is always a pencil). Order matters: the first match wins. A label
 * nothing matches falls back to the action's own `icon`, then to an arrow.
 */
const MENU_ICONS: [RegExp, typeof Pencil][] = [
  [/^(delete|remove)\b/i, Trash2],
  [/^void\b/i, Ban],
  [/^archive\b/i, Archive],
  [/^reject\b/i, XCircle],
  [/^refund\b/i, RotateCcw],
  [/^(disable|deactivate)\b/i, PowerOff],
  [/^(enable|activate)\b/i, Power],
  [/^verify\b/i, ShieldCheck],
  [/^(approve|confirm|mark done)\b/i, CheckCircle2],
  [/^send reminder\b/i, Bell],
  [/^(renew|change status)\b/i, RefreshCw],
  [/^assign\b/i, UserPlus],
  [/^(view|preview)\b.*\b(proof|receipt|invoice)\b/i, FileText],
  [/^(view|preview)\b/i, Eye],
  [/^edit\b/i, Pencil],
];

function MenuIcon({ action }: { action: RowAction }) {
  const Match = MENU_ICONS.find(([re]) => re.test(action.label))?.[1];
  if (Match) return <Match aria-hidden="true" />;
  if (action.icon) return <span aria-hidden="true" className="inline-flex [&_svg]:size-4">{action.icon}</span>;
  return <ArrowRight aria-hidden="true" />;
}

function MenuItem({ action, plain = false }: { action: RowAction; plain?: boolean }) {
  const variant = action.tone === "danger" || action.tone === "caution" ? "destructive" : "default";

  if (action.children?.length) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className={ITEM_CLASS}>
          {!plain && <MenuIcon action={action} />}
          <span>{action.label}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-40">
          {action.children
            .filter((c) => !c.hidden)
            .map((c) => (
              <MenuItem key={c.label} action={c} plain />
            ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  if (action.href) {
    return (
      <DropdownMenuItem asChild variant={variant} disabled={action.disabled} className={ITEM_CLASS}>
        <Link href={action.href}>
          {!plain && <MenuIcon action={action} />}
          <span>{action.label}</span>
        </Link>
      </DropdownMenuItem>
    );
  }

  return (
    <DropdownMenuItem
      variant={variant}
      disabled={action.disabled}
      onSelect={() => action.onClick?.()}
      className={ITEM_CLASS}
    >
      {!plain && <MenuIcon action={action} />}
      <span>{action.label}</span>
    </DropdownMenuItem>
  );
}

/**
 * The phone-only "⋯" menu. Use on its own when the desktop cell is something
 * else (client Orders keeps its "View" link), or via <RowActions>.
 */
export function RowMenu({
  actions,
  label = "Row actions",
  className,
  always = false,
}: {
  actions: RowAction[];
  label?: string;
  className?: string;
  /**
   * Show the menu from `md` up as well (it is phone-only by default). Every
   * action goes in it, including the `only: "desktop"` ones.
   */
  always?: boolean;
}) {
  const visible = actions.filter((a) => !a.hidden && (always || a.only !== "desktop"));
  if (visible.length === 0) return null;

  return (
    <div className={cn(always ? "md:flex md:justify-end" : "md:hidden", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(
              "-mr-2.5 -mt-2.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0A1F1C]/55 active:bg-[#0A1F1C]/[0.06]",
              // Desktop: a normal-sized button, no phone-card offsets.
              always && "md:m-0 md:h-9 md:w-9 md:hover:bg-[#0A1F1C]/[0.06] md:hover:text-[#0A1F1C]",
            )}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {visible.map((a, i) => (
            <div key={a.label}>
              {/* A rule before the destructive entries, so Delete is never next to Edit. */}
              {a.tone === "danger" && i > 0 && <DropdownMenuSeparator />}
              <MenuItem action={a} />
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Row actions from one list. In the admin portal every action lives in one
 * "⋯" menu at all widths, which leaves the row free to be clicked through to
 * its show page. Elsewhere (client pages) it is individual buttons from `md`
 * up and the "⋯" menu below it.
 */
export function RowActions({
  actions,
  label = "Row actions",
  className,
}: {
  actions: RowAction[];
  /** Accessible name of the "⋯" button, e.g. `Actions for ${user.name}`. */
  label?: string;
  className?: string;
}) {
  const { url } = usePage();
  const desktop = actions.filter((a) => !a.hidden && a.only !== "mobile" && !a.children);

  if (url.startsWith("/admin")) {
    return <RowMenu actions={actions} label={label} className={className} always />;
  }

  return (
    <>
      {desktop.length > 0 && (
        <div className={cn("hidden items-center justify-end gap-1 md:flex", className)}>
          {desktop.map((a) => {
            const tone = a.tone ?? "default";
            const cls = a.icon ? cn("rounded-lg p-1.5", ICON_TONE[tone]) : TEXT_TONE[tone];
            const content = a.icon ?? a.label;

            return a.href ? (
              <Link key={a.label} href={a.href} title={a.label} aria-label={a.label} className={cls}>
                {content}
              </Link>
            ) : (
              <button
                key={a.label}
                type="button"
                onClick={a.onClick}
                title={a.label}
                aria-label={a.label}
                className={cls}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}

      <RowMenu actions={actions} label={label} />
    </>
  );
}
