import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import type { User } from '@/types';

export function UserInfo({
    user,
    showEmail = false,
    showName = true,
    showRole = false,
}: {
    user: User;
    showEmail?: boolean;
    showName?: boolean;
    showRole?: boolean;
}) {
    const getInitials = useInitials();

    return (
        <>
            <Avatar className="h-7 w-7 overflow-hidden rounded-full md:h-8 md:w-8">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            {showName || showEmail || showRole ? (
                <div className="grid flex-1 text-neutral-400 text-left text-[13px] leading-tight md:text-sm">
                    {showName && (
                        <span className="truncate font-semibold text-sidebar-background">
                            {user.name}
                        </span>
                    )}
                    {showEmail && (
                        <span className="truncate text-[11px] text-muted-foreground md:text-xs">
                            {user.email}
                        </span>
                    )}
                    {showRole && (
                        <span className="truncate text-[11px] text-muted-foreground md:text-xs">
                            {user.role}
                        </span>
                    )}
                </div>
                ) : null
            }
        </>
    );
}
