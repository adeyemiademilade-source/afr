import { Link, router } from '@inertiajs/react';
import { Grid2X2, LogOut, Settings } from 'lucide-react';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import { getDashboardHref } from '@/constants/nav-data';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const cleanup = useMobileNavigation();

    const handleLogout = () => {
        cleanup();
        router.flushAll();
    };

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-[13px] md:text-sm">
                    <UserInfo user={user} showRole={true} />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup className="">
                <DropdownMenuItem className="" asChild>
                    <Link
                        className="block w-full cursor-pointer text-[13px] text-neutral-300 md:text-sm"
                        href={edit()}
                        prefetch
                        onClick={cleanup}
                    >
                        <Settings className="mr-2 size-3.5 md:size-4" />
                        Settings
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <Link
                    className="block w-full cursor-pointer text-[13px] text-neutral-300 md:text-sm"
                    href={getDashboardHref(user.role)}
                    as="button"
                    data-test="logout-button"
                >
                    <Grid2X2 className="mr-2 size-3.5 md:size-4" />
                    Dashboard
                </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <Link
                    className="block w-full cursor-pointer text-[13px] text-neutral-300 md:text-sm"
                    href={logout()}
                    as="button"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2 size-3.5 md:size-4" />
                    Log out
                </Link>
            </DropdownMenuItem>
        </>
    );
}