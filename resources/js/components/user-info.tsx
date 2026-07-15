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
            <Avatar className="h-8 w-8 overflow-hidden rounded-full">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            {showName || showEmail || showRole ? (
                <div className="grid flex-1 text-neutral-400 text-left text-sm leading-tight">
                    {showName && (
                        <span className="truncate font-semibold text-sidebar-background">
                            {user.name}
                        </span>
                    )}
                    {showEmail && (
                        <span className="truncate text-xs text-muted-foreground">
                            {user.email}
                        </span>
                    )}
                    {showRole && (
                        <span className="truncate text-xs text-muted-foreground">
                            ({user.role} user)
                        </span>
                    )}
                </div>
                ) : null
            }
        </>
    );
}
